import { rightsHere } from '../../common/auth/rights-here';
import { Injectable, NotFoundException } from '@nestjs/common';
import { JobRole, Prisma, StaffAlertKind } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma';
import { ALERT_KINDS, audienceOf } from './alert-kinds';

type Db = Prisma.TransactionClient | PrismaService;
type Ctx = { organizationId: string; branchId: string };
const createId = () => `c${Date.now().toString(36)}${randomBytes(9).toString('hex')}`;

export interface RaiseInput {
  kind: StaffAlertKind;
  subjectType: string;
  subjectId: string;
  summary: string;
  payload?: Record<string, unknown>;
}

/**
 * T9 phase 2 — the alert engine of docs/direction/04-alerts.md.
 *  1. Once per crossing: `raise` inserts only if no OPEN alert of that kind exists for the
 *     subject (a partial unique index, ON CONFLICT DO NOTHING), so the next sale repeats nothing.
 *  2. It clears itself: the engine that knows the cause is gone calls `clear`.
 *  3. It climbs: `climbs_at` is set from the kind's wait; it is applied on read (no queue).
 * Both are safe inside another transaction (no statement can abort it).
 */
@Injectable()
export class StaffAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  /** T13 (RT9 F30): an alert is told to the job roles a person holds in this branch. */
  private async here(ctx: Ctx, me: { id: string; roles: JobRole[] }) {
    return { id: me.id, roles: (await rightsHere(this.prisma, me.id, ctx)).jobRoles };
  }

  async raise(db: Db, ctx: Ctx, a: RaiseInput): Promise<boolean> {
    const row = ALERT_KINDS[a.kind];
    if (!row) return false;
    const climbsAt =
      row.climbAfterMin !== null ? new Date(Date.now() + row.climbAfterMin * 60_000) : null;
    const n = await db.$executeRaw`
      INSERT INTO "staff_alerts" ("id","org_id","branch_id","kind","subject_type","subject_id",
                                  "state","summary","payload","raised_at","climbs_at")
      VALUES (${createId()}, ${ctx.organizationId}, ${ctx.branchId},
              ${a.kind}::"StaffAlertKind", ${a.subjectType}, ${a.subjectId}, 'OPEN',
              ${a.summary}, ${JSON.stringify(a.payload ?? {})}::jsonb, (now() AT TIME ZONE 'UTC'),
              (${climbsAt ? climbsAt.toISOString() : null}::timestamptz AT TIME ZONE 'UTC'))
      ON CONFLICT ("branch_id","kind","subject_type","subject_id") WHERE "state" = 'OPEN'
      DO NOTHING`;
    return n === 1;
  }

  async clear(
    db: Db,
    ctx: Ctx,
    kind: StaffAlertKind,
    subjectType: string,
    subjectId: string,
    by = 'cause gone',
  ): Promise<number> {
    const r = await db.staffAlert.updateMany({
      where: { branchId: ctx.branchId, kind, subjectType, subjectId, state: 'OPEN' },
      data: { state: 'CLEARED', clearedAt: new Date(), clearedBy: by },
    });
    return r.count;
  }

  /** Raise when the condition holds, clear when it does not. */
  async set(db: Db, ctx: Ctx, holds: boolean, a: RaiseInput) {
    if (holds) await this.raise(db, ctx, a);
    else await this.clear(db, ctx, a.kind, a.subjectType, a.subjectId);
  }

  private async sweepClimbs(ctx: Ctx) {
    await this.prisma.staffAlert.updateMany({
      where: {
        branchId: ctx.branchId,
        state: 'OPEN',
        climbedAt: null,
        climbsAt: { lte: new Date() },
      },
      data: { climbedAt: new Date() },
    });
  }

  private shape(a: Prisma.StaffAlertGetPayload<{ include: { reads: true } }>, userId: string) {
    const row = ALERT_KINDS[a.kind];
    return {
      id: a.id,
      kind: a.kind,
      subjectType: a.subjectType,
      subjectId: a.subjectId,
      state: a.state,
      summary: a.summary,
      payload: a.payload,
      raisedAt: a.raisedAt,
      climbsAt: a.climbsAt,
      climbedAt: a.climbedAt,
      clearedAt: a.clearedAt,
      section: row.section,
      toldTo: [...audienceOf(a.kind, !!a.climbedAt)],
      seen: a.reads.some((r) => r.userId === userId),
    };
  }

  private async openFor(ctx: Ctx, roles: JobRole[], userId: string) {
    await this.sweepClimbs(ctx);
    const open = await this.prisma.staffAlert.findMany({
      where: { branchId: ctx.branchId, orgId: ctx.organizationId, state: 'OPEN' },
      include: { reads: { where: { userId } } },
      orderBy: { raisedAt: 'desc' },
    });
    const mine = new Set(roles);
    return open.filter((a) => [...audienceOf(a.kind, !!a.climbedAt)].some((r) => mine.has(r)));
  }

  /** GET /api/alerts/mine — the open alerts told to this person's roles. */
  async mine(ctx: Ctx, me: { id: string; roles: JobRole[] }) {
    me = await this.here(ctx, me);
    const rows = await this.openFor(ctx, me.roles, me.id);
    return { data: rows.map((a) => this.shape(a, me.id)), total: rows.length };
  }

  /**
   * GET /api/alerts/needs-you — the role's "Needs you" list: open alerts for this person that
   * have not been seen yet first, then the seen ones.
   */
  async needsYou(ctx: Ctx, me: { id: string; roles: JobRole[] }) {
    me = await this.here(ctx, me);
    const rows = (await this.openFor(ctx, me.roles, me.id)).map((a) => this.shape(a, me.id));
    rows.sort((a, b) => Number(a.seen) - Number(b.seen));
    return { data: rows, total: rows.length };
  }

  /** GET /api/alerts/counts — badge numbers per bottom-bar section. */
  async counts(ctx: Ctx, me: { id: string; roles: JobRole[] }) {
    me = await this.here(ctx, me);
    const rows = (await this.openFor(ctx, me.roles, me.id)).map((a) => this.shape(a, me.id));
    const bySection: Record<string, { open: number; unseen: number }> = {};
    for (const r of rows) {
      const s = (bySection[r.section] ??= { open: 0, unseen: 0 });
      s.open++;
      if (!r.seen) s.unseen++;
    }
    return { open: rows.length, unseen: rows.filter((r) => !r.seen).length, bySection };
  }

  /** POST /api/alerts/:id/seen — read per person. A manager seeing REQUEST_SHORT clears it. */
  async seen(ctx: Ctx, me: { id: string; roles: JobRole[] }, id: string) {
    me = await this.here(ctx, me);
    const a = await this.prisma.staffAlert.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    // T9 self-review: only someone the alert is told to may mark it (and read its payload).
    if (!a || ![...audienceOf(a.kind, !!a.climbedAt)].some((r) => me.roles.includes(r))) {
      throw new NotFoundException('Alert not found');
    }
    await this.prisma.staffAlertRead.upsert({
      where: { alertId_userId: { alertId: id, userId: me.id } },
      update: {},
      create: { alertId: id, userId: me.id },
    });
    if (
      a.kind === 'REQUEST_SHORT' &&
      a.state === 'OPEN' &&
      me.roles.some((r) => r === 'MANAGER' || r === 'OWNER')
    ) {
      await this.clear(this.prisma, ctx, a.kind, a.subjectType, a.subjectId, 'manager saw it');
    }
    const fresh = await this.prisma.staffAlert.findUniqueOrThrow({
      where: { id },
      include: { reads: { where: { userId: me.id } } },
    });
    return this.shape(fresh, me.id);
  }

  /** The kinds table, with what each unwired kind waits for (for the report and the screens). */
  kinds() {
    return Object.entries(ALERT_KINDS).map(([kind, r]) => ({ kind, ...r }));
  }
}
