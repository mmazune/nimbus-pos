import { hostname } from 'os';
import { randomBytes } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { businessDayOf } from '../approval-requests/business-day';
import { zoneOffsetMinutes, resolveZone } from '../../common/day/branch-time';

/**
 * T17 part 1: THE CLOCK. A job runner on the Postgres we have, with no queue server.
 *
 * `jobs` says what runs, how often, on whose clock, on or off. `job_runs` holds one row per run:
 * its key is job + venue (scope) + due time, unique in the table, so a run is planned once
 * however many servers plan it. A run is claimed by one UPDATE whose inner SELECT takes
 * `FOR UPDATE SKIP LOCKED`, so two servers never take the same run. A claim gives a lease and a
 * fencing token (token + 1). The handler's writes and the finish are ONE transaction, and the
 * finish matches only the run's own token: a server that wakes after its lease ended and its run
 * was taken over finds 0 rows, throws, and its work rolls back (T17-D5). So a run's work is kept
 * once, by the server that finished it under its own token.
 *
 * Catch-up after a power cut: a job that must run for each day (EACH_DAY) gets one run for each
 * missed day, up to 35; a job that only matters now (ONCE) gets one run, for the latest due time.
 * Three tries, then it gives up and says so. Times are the venue's: its zone and its cut-off.
 * The clock is given (`now`), so a test moves it; nothing here sleeps.
 */

type Db = Prisma.TransactionClient;
export type RunnerDb = PrismaClient | Prisma.TransactionClient | any;

export interface JobRunRow {
  id: string;
  jobCode: string;
  scopeId: string;
  orgId: string | null;
  branchId: string | null;
  dueAt: Date;
  businessDay: string | null;
  tries: number;
  token: number;
  askedById: string | null;
}

export interface JobCtx {
  tx: Db;
  run: JobRunRow;
  now: Date;
  /** T19 0c: the wall clock (ms) at the moment the beat read `now`, so a handler that takes
   * something (the outbox's lock) counts from its own moment of taking. */
  wallAtNow?: number;
  /** The server that runs it. */
  server: string;
}

export type JobHandler = (c: JobCtx) => Promise<Record<string, unknown> | void>;

export interface JobDef {
  code: string;
  scope: 'GLOBAL' | 'ORG' | 'BRANCH';
  catchUp: 'EACH_DAY' | 'ONCE';
  everyMinutes: number | null;
  atLocal: string | null;
  maxTries: number;
  leaseSeconds: number;
  enabled: boolean;
}

export interface TickOptions {
  /** Only these jobs (tests, and "run it again"). */
  jobCodes?: string[];
  /** Only these venues (a test touches its own branch, never every branch in the database). */
  scopeIds?: string[];
  /** How many runs one tick takes at most. */
  limit?: number;
  /** Only these runs, and plan nothing ("run it again" takes the run it asked, no other). */
  runIds?: string[];
}

export interface TickResult {
  planned: number;
  claimed: number;
  done: string[];
  failed: { id: string; error: string }[];
  stale: string[];
  gaveUp: string[];
}

/** A finish that found its lease taken over: the work of this try is rolled back. */
export class StaleLease extends Error {
  constructor(runId: string) {
    super(`run ${runId} was taken over by another server; this try keeps nothing`);
  }
}

const MAX_CATCH_UP_DAYS = 35;
const id = () => `jr${Date.now().toString(36)}${randomBytes(8).toString('hex')}`;

/** "02:00" on a venue's calendar day, as a UTC instant, in the venue's own zone. */
export function localTimeOn(day: string, hhmm: string, zone: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const guess = new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
  const off = zoneOffsetMinutes(resolveZone(zone), guess);
  return new Date(guess.getTime() - off * 60_000);
}

/** The venue's calendar day of a moment (not the business day: the clock's day). */
export function localDayOf(at: Date, zone: string): string {
  const off = zoneOffsetMinutes(resolveZone(zone), at);
  return new Date(at.getTime() + off * 60_000).toISOString().slice(0, 10);
}

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export class JobRunner {
  readonly server: string;
  private readonly handlers = new Map<string, JobHandler>();

  constructor(
    private readonly db: RunnerDb,
    private readonly opts: {
      now?: () => Date;
      server?: string;
      /**
       * Only to show the test red (Done-when 3): without the lease a run that is RUNNING can be
       * claimed again at once and a finish ignores the token. Never false outside that test.
       */
      fence?: boolean;
      onGaveUp?: (run: JobRunRow, error: string) => Promise<void>;
      /** Told of every failed try, with why (the row keeps it only while the try still holds the run). */
      log?: (line: string) => void;
    } = {},
  ) {
    this.server = opts.server ?? `${hostname()}:${process.pid}:${randomBytes(3).toString('hex')}`;
  }

  get fence() {
    return this.opts.fence !== false;
  }

  register(code: string, handler: JobHandler) {
    this.handlers.set(code, handler);
  }

  has(code: string) {
    return this.handlers.has(code);
  }

  now() {
    return this.opts.now ? this.opts.now() : new Date();
  }

  async jobs(codes?: string[]): Promise<JobDef[]> {
    const rows = await this.db.$queryRaw<any[]>`
      SELECT code, scope::text AS scope, catch_up::text AS "catchUp", every_minutes AS "everyMinutes",
             at_local AS "atLocal", max_tries AS "maxTries", lease_seconds AS "leaseSeconds", enabled
        FROM jobs ORDER BY code`;
    return rows.filter((r: JobDef) => !codes || codes.includes(r.code));
  }

  /** The venues a job runs for: every branch, every organisation, or the whole system once. */
  private async scopes(job: JobDef, only?: string[]) {
    if (job.scope === 'GLOBAL') return [{ scopeId: '*', orgId: null, branchId: null, zone: 'Africa/Kampala', endsHour: 5 }];
    if (job.scope === 'ORG') {
      const orgs = await this.db.$queryRaw<{ id: string; ends: number | null }[]>`
        SELECT o.id, s.business_day_ends_hour AS ends
          FROM organizations o LEFT JOIN org_settings s ON s.org_id = o.id
         WHERE ${only ?? null}::text[] IS NULL OR o.id = ANY(${only ?? []}::text[])`;
      return orgs.map((o: { id: string; ends: number | null }) => ({ scopeId: o.id, orgId: o.id, branchId: null, zone: 'Africa/Kampala', endsHour: o.ends ?? 5 }));
    }
    const bs = await this.db.$queryRaw<{ id: string; org: string; tz: string; ends: number | null }[]>`
      SELECT b.id, b.organization_id AS org, b.timezone AS tz, s.business_day_ends_hour AS ends
        FROM branches b LEFT JOIN org_settings s ON s.org_id = b.organization_id
       WHERE ${only ?? null}::text[] IS NULL OR b.id = ANY(${only ?? []}::text[])`;
    return bs.map((b: { id: string; org: string; tz: string; ends: number | null }) => ({ scopeId: b.id, orgId: b.org, branchId: b.id, zone: b.tz, endsHour: b.ends ?? 5 }));
  }

  /** The due times of one job for one venue up to now, by its catch-up rule. */
  dueTimes(job: JobDef, now: Date, last: Date | null, zone: string): Date[] {
    if (job.atLocal) {
      // A daily job at a clock time of the venue.
      const today = localDayOf(now, zone);
      const latest = localTimeOn(today, job.atLocal, zone) <= now ? today : addDays(today, -1);
      if (!last || job.catchUp === 'ONCE') return [localTimeOn(latest, job.atLocal, zone)].filter((d) => !last || d > last);
      const out: Date[] = [];
      for (let i = MAX_CATCH_UP_DAYS - 1; i >= 0; i--) {
        const d = localTimeOn(addDays(latest, -i), job.atLocal, zone);
        if (d > last) out.push(d);
      }
      return out;
    }
    const every = Math.max(1, job.everyMinutes ?? 1) * 60_000;
    const slot = new Date(Math.floor(now.getTime() / every) * every);
    if (!last || job.catchUp === 'ONCE') return [slot].filter((d) => !last || d > last);
    const out: Date[] = [];
    for (let t = last.getTime() + every; t <= slot.getTime() && out.length < MAX_CATCH_UP_DAYS; t += every)
      out.push(new Date(t));
    return out;
  }

  /** Plans the runs that are due: one row per job, venue and due time (the unique key). */
  async plan(now = this.now(), o: TickOptions = {}): Promise<number> {
    let planned = 0;
    for (const job of await this.jobs(o.jobCodes)) {
      if (!job.enabled) continue;
      for (const s of await this.scopes(job, o.scopeIds)) {
        const lastRow = await this.db.$queryRaw<{ last: Date | null }[]>`
          SELECT max(due_at) AS last FROM job_runs
           WHERE job_code = ${job.code} AND scope_id = ${s.scopeId} AND asked_by_id IS NULL`;
        for (const due of this.dueTimes(job, now, lastRow[0]?.last ?? null, s.zone)) {
          const day = businessDayOf(due, s.endsHour);
          if (job.catchUp === 'ONCE' && !job.atLocal) {
            // T17-D16: a job that beats every few minutes keeps ONE row per venue, put back to
            // due for each beat once the last beat is done. A beat still running or waiting to try
            // again is left alone. A beat that gave up is KEPT as it is, with its error, for the
            // register of what went wrong (part 9), and the next beat gets a row of its own.
            const re = await this.db.$executeRaw`
              UPDATE job_runs SET state = 'DUE', due_at = ${due}, business_day = ${day}, tries = 0,
                     error = NULL, next_try_at = NULL, started_at = NULL, finished_at = NULL,
                     lease_until = NULL, result = NULL
               WHERE job_code = ${job.code} AND scope_id = ${s.scopeId} AND asked_by_id IS NULL
                 AND state = 'DONE' AND due_at < ${due}`;
            if (re) {
              planned += re;
              continue;
            }
            const live = await this.db.$queryRaw<{ n: number }[]>`
              SELECT count(*)::int AS n FROM job_runs
               WHERE job_code = ${job.code} AND scope_id = ${s.scopeId} AND asked_by_id IS NULL
                 AND state <> 'GAVE_UP'`;
            if (live[0].n > 0) continue;
          }
          planned += await this.db.$executeRaw`
            INSERT INTO job_runs (id, job_code, scope_id, org_id, branch_id, due_at, business_day, state)
            VALUES (${id()}, ${job.code}, ${s.scopeId}, ${s.orgId}, ${s.branchId}, ${due}, ${day}, 'DUE')
            ON CONFLICT (job_code, scope_id, due_at) DO NOTHING`;
        }
      }
    }
    return planned;
  }

  /** "Run it again": a run due now, asked by a person, with its own key (its due time). */
  async askNow(
    code: string,
    scopeId: string,
    byUserId: string | null,
    now = this.now(),
    /**
     * T17-D17: the venue that asks. A job for the whole system (GLOBAL), asked from one venue,
     * runs for that venue only: its run carries the venue, and its handler keeps to it.
     */
    venue?: { orgId: string; branchId: string | null },
  ) {
    const job = (await this.jobs([code]))[0];
    if (!job) throw new Error(`no job ${code}`);
    const s = (await this.scopes(job, scopeId === '*' ? undefined : [scopeId]))[0];
    if (!s) throw new Error(`no venue ${scopeId} for ${code}`);
    const rid = id();
    await this.db.$executeRaw`
      INSERT INTO job_runs (id, job_code, scope_id, org_id, branch_id, due_at, business_day, state, asked_by_id)
      VALUES (${rid}, ${code}, ${s.scopeId}, ${s.orgId ?? venue?.orgId ?? null}, ${s.branchId ?? venue?.branchId ?? null}, ${now},
              ${businessDayOf(now, s.endsHour)}, 'DUE', ${byUserId})`;
    return rid;
  }

  /** Takes up to `limit` due runs for this server: SKIP LOCKED, a lease, a new token. */
  async claim(now = this.now(), o: TickOptions = {}, takenAt: Date = now): Promise<JobRunRow[]> {
    const limit = o.limit ?? 20;
    const codes = o.jobCodes ?? null;
    const scopes = o.scopeIds ?? null;
    // T19 0c: a lease counts from the moment of taking (`takenAt`), not from the beat's start:
    // a beat that has already worked for a while gives a later run its whole lease, and a lease
    // that ended while the beat worked is seen as ended.
    const runningTakeable = this.fence
      ? Prisma.sql`(r2.state = 'RUNNING' AND r2.lease_until < ${takenAt})`
      : Prisma.sql`r2.state = 'RUNNING'`;
    return this.db.$queryRaw<JobRunRow[]>`
      UPDATE job_runs r
         SET state = 'RUNNING', tries = r.tries + 1, token = r.token + 1, claimed_by = ${this.server},
             started_at = ${takenAt}, lease_until = ${takenAt}::timestamp + make_interval(secs => j.lease_seconds),
             next_try_at = NULL
        FROM jobs j
       WHERE j.code = r.job_code AND r.id IN (
         SELECT r2.id FROM job_runs r2 JOIN jobs j2 ON j2.code = r2.job_code
          WHERE j2.enabled AND r2.due_at <= ${now}
            AND (r2.next_try_at IS NULL OR r2.next_try_at <= ${now})
            AND r2.tries < j2.max_tries
            AND (r2.state IN ('DUE', 'FAILED') OR ${runningTakeable})
            AND (${codes}::text[] IS NULL OR r2.job_code = ANY(${codes ?? []}::text[]))
            AND (${scopes}::text[] IS NULL OR r2.scope_id = ANY(${scopes ?? []}::text[]))
            AND (${o.runIds ?? null}::text[] IS NULL OR r2.id = ANY(${o.runIds ?? []}::text[]))
          ORDER BY r2.due_at, r2.id
          LIMIT ${limit}
          FOR UPDATE OF r2 SKIP LOCKED)
      RETURNING r.id, r.job_code AS "jobCode", r.scope_id AS "scopeId", r.org_id AS "orgId",
                r.branch_id AS "branchId", r.due_at AS "dueAt", r.business_day AS "businessDay",
                r.tries, r.token, r.asked_by_id AS "askedById"`;
  }

  /** Runs one claimed run: the handler and the finish in one transaction, under its token. */
  async execute(
    run: JobRunRow,
    now = this.now(),
    wallAtNow = Date.now(),
  ): Promise<'done' | 'stale' | 'failed'> {
    const handler = this.handlers.get(run.jobCode);
    try {
      if (!handler) throw new Error(`no handler for ${run.jobCode} on this server`);
      const lease = await this.db.$queryRaw<{ s: number }[]>`SELECT lease_seconds AS s FROM jobs WHERE code = ${run.jobCode}`;
      await this.db.$transaction(
        async (tx: Db) => {
          const result = (await handler({ tx, run, now, wallAtNow, server: this.server })) ?? {};
          const finished = new Date(Math.max(this.now().getTime(), now.getTime()));
          const n = this.fence
            ? await tx.$executeRaw`
                UPDATE job_runs SET state = 'DONE', finished_at = ${finished}, error = NULL,
                       result = ${JSON.stringify(result)}::jsonb
                 WHERE id = ${run.id} AND token = ${run.token} AND claimed_by = ${this.server}`
            : await tx.$executeRaw`
                UPDATE job_runs SET state = 'DONE', finished_at = ${finished}, error = NULL,
                       result = ${JSON.stringify(result)}::jsonb
                 WHERE id = ${run.id}`;
          if (n !== 1) throw new StaleLease(run.id);
          // A refusal at COMMIT is not seen by Prisma (reports/proof/T17/part0_commit_probe.txt):
          // every deferred check runs here, so a run is never reported done that was not kept.
          await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
        },
        { timeout: Math.max(5, lease[0]?.s ?? 300) * 1000, maxWait: 30_000 },
      );
      return 'done';
    } catch (e) {
      if (e instanceof StaleLease) return 'stale';
      const msg = (e instanceof Error ? e.message : String(e)).slice(0, 2000);
      this.opts.log?.(`${run.jobCode} ${run.id} try ${run.tries} failed: ${msg}`);
      await this.failed(run, msg, now);
      return 'failed';
    }
  }

  /** A try that failed: due again after a pause, or given up after the last try. */
  private async failed(run: JobRunRow, error: string, now: Date) {
    const job = (await this.jobs([run.jobCode]))[0];
    const max = job?.maxTries ?? 3;
    const last = run.tries >= max;
    const pause = Math.min(60, 2 ** run.tries) * 60_000; // 2, 4, 8 … minutes
    const n = await this.db.$executeRaw`
      UPDATE job_runs SET state = ${last ? 'GAVE_UP' : 'FAILED'}::"JobRunState", error = ${error},
             finished_at = ${now}, next_try_at = ${last ? null : new Date(now.getTime() + pause)}
       WHERE id = ${run.id} AND token = ${run.token}`;
    if (n === 1 && last && this.opts.onGaveUp) await this.opts.onGaveUp(run, error);
  }

  /** A run still RUNNING after its lease on its last try has nobody left to take it: it gave up. */
  private async sweepAbandoned(now: Date, o: TickOptions) {
    const codes = o.jobCodes ?? null;
    const scopes = o.scopeIds ?? null;
    const rows = await this.db.$queryRaw<JobRunRow[]>`
      UPDATE job_runs r SET state = 'GAVE_UP', finished_at = ${now},
             error = COALESCE(r.error, 'the server running it stopped on its last try')
        FROM jobs j
       WHERE j.code = r.job_code AND r.state = 'RUNNING' AND r.lease_until < ${now}
         AND r.tries >= j.max_tries
         AND (${codes}::text[] IS NULL OR r.job_code = ANY(${codes ?? []}::text[]))
         AND (${scopes}::text[] IS NULL OR r.scope_id = ANY(${scopes ?? []}::text[]))
      RETURNING r.id, r.job_code AS "jobCode", r.scope_id AS "scopeId", r.org_id AS "orgId",
                r.branch_id AS "branchId", r.due_at AS "dueAt", r.business_day AS "businessDay",
                r.tries, r.token, r.asked_by_id AS "askedById"`;
    for (const r of rows) if (this.opts.onGaveUp) await this.opts.onGaveUp(r, 'the server running it stopped on its last try');
    return rows.map((r: JobRunRow) => r.id);
  }

  /** One beat of the clock: plan, take, run, until nothing is due. */
  async tick(now = this.now(), o: TickOptions = {}): Promise<TickResult> {
    const out: TickResult = { planned: 0, claimed: 0, done: [], failed: [], stale: [], gaveUp: [] };
    // T19 0c: the beat's clock moved on by the time actually spent in it.
    const wall0 = Date.now();
    const takenAt = () => new Date(now.getTime() + (Date.now() - wall0));
    if (!o.runIds) {
      out.planned = await this.plan(now, o);
      out.gaveUp.push(...(await this.sweepAbandoned(now, o)));
    }
    for (let round = 0; round < 50; round++) {
      const runs = await this.claim(now, o, takenAt());
      if (!runs.length) break;
      out.claimed += runs.length;
      for (const r of runs) {
        const res = await this.execute(r, now, wall0);
        if (res === 'done') out.done.push(r.id);
        else if (res === 'stale') out.stale.push(r.id);
        else {
          const e = await this.db.$queryRaw<{ error: string; state: string }[]>`SELECT error, state::text FROM job_runs WHERE id = ${r.id}`;
          out.failed.push({ id: r.id, error: e[0]?.error ?? '' });
          if (e[0]?.state === 'GAVE_UP') out.gaveUp.push(r.id);
        }
      }
    }
    return out;
  }
}
