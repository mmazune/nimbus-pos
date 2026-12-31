import { Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { JobHandler, JobRunner, JobRunRow, TickOptions } from './job-runner';

/**
 * T17 part 1: the runner inside the API. Every module gives its job a handler here
 * (`register`); the one loop below beats every 15 seconds. It does not start under
 * `NODE_ENV=test` or `JOBS_RUNNER=off` (T17-D4): the e2e suites boot the whole app 129 times and
 * call `tick(at)` themselves, with the clock they choose.
 *
 * This is the only timer in the API that does work (Done-when 7; `tools/check-timers.mjs`).
 */
@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Jobs');
  readonly runner: JobRunner;
  private beat: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {
    this.runner = new JobRunner(prisma, { onGaveUp: (run, error) => this.gaveUp(run, error) });
  }

  register(code: string, handler: JobHandler) {
    this.runner.register(code, handler);
  }

  /** One beat, with the clock given (tests) or now. */
  tick(at?: Date, o: TickOptions = {}) {
    return this.runner.tick(at ?? new Date(), o);
  }

  /** A runner of its own, as a second server would be (tests: two servers on one database). */
  serverOf(opts: { server: string; fence?: boolean; now?: () => Date }) {
    const r = new JobRunner(this.prisma, { ...opts, onGaveUp: (run, e) => this.gaveUp(run, e) });
    for (const [code, h] of (this.runner as any).handlers as Map<string, JobHandler>) r.register(code, h);
    return r;
  }

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.JOBS_RUNNER === 'off') return;
    this.beat = setInterval(() => {
      if (this.busy) return;
      this.busy = true;
      this.runner
        .tick(new Date())
        .then((r) => {
          if (r.failed.length || r.gaveUp.length)
            this.log.warn(`tick: ${r.done.length} done, ${r.failed.length} failed, ${r.gaveUp.length} gave up`);
        })
        .catch((e) => this.log.error(`tick failed: ${e instanceof Error ? e.message : String(e)}`))
        .finally(() => (this.busy = false));
    }, 15_000);
    this.beat.unref();
  }

  onModuleDestroy() {
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
  }

  /** Three tries and it stopped: the venue is told once (the alert's own once-per-crossing). */
  private async gaveUp(run: JobRunRow, error: string) {
    await this.audit.log({
      action: 'JOB_GAVE_UP',
      actorUserId: null,
      entityType: 'JobRun',
      entityId: run.id,
      metadata: { orgId: run.orgId, branchId: run.branchId, job: run.jobCode, error },
    } as any);
    // T17-D15: a venue's run tells that venue; a company's run (the nightly check of the books)
    // tells every branch of the company; a run for the whole system tells every venue that has
    // a branch (it stops for all of them). Once per job and venue while it stays open.
    const branches = run.branchId
      ? [{ id: run.branchId, organizationId: run.orgId! }]
      : await this.prisma.branch.findMany({
          where: { ...(run.orgId ? { organizationId: run.orgId } : {}), status: 'ACTIVE' },
          select: { id: true, organizationId: true },
        });
    for (const b of branches) {
      await this.alerts.raise(this.prisma, { organizationId: b.organizationId, branchId: b.id }, {
        kind: 'JOB_GAVE_UP' as any,
        subjectType: 'Job',
        subjectId: run.jobCode,
        summary: `"${run.jobCode}" stopped after ${run.tries} tries; it needs a look`,
        payload: { runId: run.id, error: error.slice(0, 300) },
      });
    }
  }

  // ── C-GAP-025: what runs by itself, its last and next run; run it again ──

  async list(ctx: { organizationId: string; branchId: string }) {
    const jobs = await this.prisma.job.findMany({ orderBy: { code: 'asc' } });
    const out = [];
    for (const j of jobs) {
      const scopeId = j.scope === 'GLOBAL' ? '*' : j.scope === 'ORG' ? ctx.organizationId : ctx.branchId;
      const [last, next, failed] = await Promise.all([
        this.prisma.jobRun.findFirst({
          where: { jobCode: j.code, scopeId, state: { in: ['DONE', 'FAILED', 'GAVE_UP'] } },
          orderBy: { dueAt: 'desc' },
        }),
        this.prisma.jobRun.findFirst({
          where: { jobCode: j.code, scopeId, state: { in: ['DUE', 'RUNNING', 'FAILED'] } },
          orderBy: { dueAt: 'asc' },
        }),
        this.prisma.jobRun.count({ where: { jobCode: j.code, scopeId, state: 'GAVE_UP' } }),
      ]);
      out.push({
        code: j.code,
        name: j.name,
        what: j.what,
        scope: j.scope,
        when: j.atLocal ? `every day at ${j.atLocal}, the venue's time` : `every ${j.everyMinutes} min`,
        catchUp: j.catchUp,
        enabled: j.enabled,
        handled: this.runner.has(j.code),
        last: last && {
          id: last.id,
          dueAt: last.dueAt,
          state: last.state,
          finishedAt: last.finishedAt,
          tries: last.tries,
          error: last.error,
          by: last.claimedBy,
        },
        next: next ? { id: next.id, dueAt: next.dueAt, state: next.state } : null,
        gaveUp: failed,
      });
    }
    return { at: new Date().toISOString(), jobs: out };
  }

  /** "Run it again": a run due now for this venue, asked by the person, then one beat. */
  async runNow(ctx: { organizationId: string; branchId: string }, userId: string, code: string) {
    const j = await this.prisma.job.findUnique({ where: { code } });
    if (!j) throw new NotFoundException(`No job "${code}"`);
    const scopeId = j.scope === 'GLOBAL' ? '*' : j.scope === 'ORG' ? ctx.organizationId : ctx.branchId;
    const now = new Date();
    const id = await this.runner.askNow(code, scopeId, userId, now, {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
    });
    await this.audit.log({
      action: 'JOB_RUN_ASKED',
      actorUserId: userId,
      entityType: 'JobRun',
      entityId: id,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, job: code },
    } as any);
    await this.runner.tick(now, { runIds: [id] });
    return this.prisma.jobRun.findUniqueOrThrow({ where: { id } });
  }
}
