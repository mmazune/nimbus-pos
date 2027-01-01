import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../common/prisma';
import { businessDayOf } from '../modules/approval-requests/business-day';
import { JobsService } from '../modules/jobs/jobs.service';
import { StaffAlertsService } from '../modules/staff-alerts/staff-alerts.service';
import { dayAdd } from './filters';
import { MeasuresService } from './measures.service';
import { SUMMED } from './register';
import { COLS, FACTS, ZONE_HOURS, rowsSql } from './sources';

type Db = Prisma.TransactionClient | PrismaService;
export type BuildWhy = 'OPEN' | 'CLOSE' | 'LATE' | 'REBUILD';

/** How far back the refresh looks for a late fact (the comparison's 35 days). */
export const KEPT_DAYS_BACK = 35;
/** Days never built that one beat builds (a venue's first year comes in over a few hours). */
export const CATCH_UP_PER_BEAT = 10;

/**
 * T17 part 5: the kept totals of each business day, by branch, section, hour, method, person and
 * item, one set per fact (sources.ts). Built from the same rows as `rowsFor`, so a closed day's
 * figure is read from here and never by adding raw lines of more than one day.
 *
 *  - while a day is open the clock refreshes it (`totals.refresh`, every 5 minutes): OPEN;
 *  - when it closes it is built again: CLOSE;
 *  - when a fact of a closed day changes afterwards (a mobile-money payment confirmed the next
 *    morning, a refund dated that day, a change in raw SQL), it is built again for that day: LATE,
 *    its figures carry "changed after close" (OM-8), and every figure that moved is told
 *    (`rebuildLate`, T17-D24).
 *
 * Nothing is deleted: a rebuild writes only the rows whose values changed and zeroes the rows the
 * day no longer has (rule 4).
 */
@Injectable()
export class DayTotalsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly measures: MeasuresService,
    private readonly alerts: StaffAlertsService,
  ) {}

  onModuleInit() {
    this.jobs.register('totals.refresh', async (c) => {
      if (!c.run.orgId || !c.run.branchId) return { skipped: 'no venue' };
      return this.refresh(c.tx as unknown as Db, c.run.orgId, c.run.branchId, c.now);
    });
  }

  async endsHour(db: Db, orgId: string) {
    const s = await db.orgSettings.findUnique({
      where: { orgId },
      select: { businessDayEndsHour: true },
    });
    return s?.businessDayEndsHour ?? 5;
  }

  /** One build of one day of one branch. Returns the number of kept rows the day has. */
  async build(
    db: Db,
    orgId: string,
    branchId: string,
    day: string,
    why: BuildWhy,
  ): Promise<number> {
    const E = await this.endsHour(db, orgId);
    const f = { from: day, to: day, branchIds: [branchId] };
    const started = new Date();
    const sums = Prisma.raw(COLS.map((c) => `COALESCE(sum(r.${c}), 0)`).join(', '));
    const cols = Prisma.raw(COLS.join(', '));
    const changed = Prisma.raw(
      COLS.map((c) => `day_totals.${c} IS DISTINCT FROM EXCLUDED.${c}`).join(' OR '),
    );
    const set = Prisma.raw(COLS.map((c) => `${c} = EXCLUDED.${c}`).join(', '));
    for (const fact of FACTS) {
      await db.$executeRaw`
        INSERT INTO day_totals (id, org_id, branch_id, business_day, fact, section_id, hour, method, person_id, item_id, ${cols}, built_at)
        SELECT gen_random_uuid()::text, ${orgId}, ${branchId}, ${day}, ${fact}, r.section_id, COALESCE(r.hour, -1), r.method,
               r.person_id, r.item_id, ${sums}, ${started}
          FROM (${rowsSql(fact, f, E)}) r
         WHERE r.business_day = ${day}
         GROUP BY r.section_id, COALESCE(r.hour, -1), r.method, r.person_id, r.item_id
        ON CONFLICT (branch_id, business_day, fact, section_id, hour, method, person_id, item_id)
        DO UPDATE SET ${set}, built_at = EXCLUDED.built_at WHERE ${changed}`;
    }
    const zero = Prisma.raw(COLS.map((c) => `${c} = 0`).join(', '));
    const nonzero = Prisma.raw(COLS.map((c) => `${c} <> 0`).join(' OR '));
    // A row the day no longer has: neither inserted nor touched by this build, and not yet zero.
    await db.$executeRaw`
      UPDATE day_totals SET ${zero}, built_at = ${started}
       WHERE branch_id = ${branchId} AND business_day = ${day} AND built_at < ${started} AND (${nonzero})
         AND (fact, section_id, hour, method, person_id, item_id) NOT IN (
           ${Prisma.join(
             FACTS.map(
               (fact) => Prisma.sql`
                 SELECT ${fact}::text, r.section_id, COALESCE(r.hour, -1), r.method, r.person_id, r.item_id
                   FROM (${rowsSql(fact, f, E)}) r WHERE r.business_day = ${day}`,
             ),
             ' UNION ALL ',
           )})`;
    const [{ n }] = await db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM day_totals WHERE branch_id = ${branchId} AND business_day = ${day}`;
    await db.dayTotalBuild.create({ data: { orgId, branchId, businessDay: day, why, rows: n } });
    return n;
  }

  /**
   * The clock's job: today OPEN; a day closed since its last build CLOSE; a closed day with a late
   * fact LATE (told); a day before today still open REBUILD; days never built (a server that was
   * off, a venue's first year) a few a beat, oldest last.
   */
  async refresh(db: Db, orgId: string, branchId: string, now: Date) {
    const E = await this.endsHour(db, orgId);
    const today = businessDayOf(now, E);
    const since = dayAdd(today, -KEPT_DAYS_BACK);
    const built: { day: string; why: BuildWhy }[] = [];
    await this.build(db, orgId, branchId, today, 'OPEN');
    built.push({ day: today, why: 'OPEN' });

    const last = await db.$queryRaw<{ d: string; at: Date; closes: number }[]>`
      SELECT business_day AS d, max(built_at) AS at, count(*) FILTER (WHERE why IN ('CLOSE', 'LATE'))::int AS closes
        FROM day_total_builds WHERE branch_id = ${branchId} AND business_day >= ${since} AND business_day < ${today}
       GROUP BY 1`;
    const lastOf = new Map(last.map((r) => [r.d, r]));
    const closed = await db.businessDay.findMany({
      where: { branchId, status: { in: ['CLOSED', 'SIGNED'] }, day: { gte: since, lt: today } },
      select: { day: true, closedAt: true },
    });
    const closedOf = new Map(closed.map((c) => [c.day, c.closedAt]));

    // Days that had sales and were never built, whatever their age: CLOSE or REBUILD, a few a beat.
    const never = await db.$queryRaw<{ d: string; closed: boolean }[]>`
      SELECT DISTINCT o.trading_day AS d,
             EXISTS (SELECT 1 FROM business_days bd WHERE bd.branch_id = o.branch_id AND bd.day = o.trading_day AND bd.status IN ('CLOSED', 'SIGNED')) AS closed
        FROM orders o
       WHERE o.branch_id = ${branchId} AND o.trading_day < ${today}
         AND NOT EXISTS (SELECT 1 FROM day_total_builds b WHERE b.branch_id = o.branch_id AND b.business_day = o.trading_day)
       ORDER BY 1 DESC LIMIT ${CATCH_UP_PER_BEAT}`;
    for (const { d, closed: c } of never) {
      const why: BuildWhy = c ? 'CLOSE' : 'REBUILD';
      await this.build(db, orgId, branchId, d, why);
      built.push({ day: d, why });
    }

    const late = await this.lateDays(db, branchId, E, today, last);
    for (const [d, closedAt] of closedOf) {
      const l = lastOf.get(d);
      if (!l) continue;
      if (l.closes === 0) {
        await this.build(db, orgId, branchId, d, 'CLOSE');
        built.push({ day: d, why: 'CLOSE' });
      } else if ((closedAt && l.at < closedAt) || late.has(d)) {
        await this.rebuildLate(db, orgId, branchId, d, l.at);
        built.push({ day: d, why: 'LATE' });
      }
    }
    // A day before today still open: refreshed like today, without a word (its figures say so far).
    for (const [d] of lastOf) {
      if (closedOf.has(d) || !late.has(d)) continue;
      await this.build(db, orgId, branchId, d, 'REBUILD');
      built.push({ day: d, why: 'REBUILD' });
    }
    return { today, built };
  }

  /**
   * T17-D24: the days of the window with a fact written after the day's last build, read from
   * `change_log`, which the database itself writes for every change, through the API or in raw SQL.
   * (`updated_at` is not enough: the API writes some rows in raw SQL without it.) A refund belongs
   * to the day it was given, every other fact to its bill's business day.
   */
  async lateDays(
    db: Db,
    branchId: string,
    E: number,
    today: string,
    last: { d: string; at: Date }[],
  ) {
    if (!last.length) return new Set<string>();
    const since = last.reduce((a, l) => (l.at < a ? l.at : a), last[0].at);
    const rows = await db.$queryRaw<{ d: string; at: Date }[]>`
      SELECT x.d, max(x.at) AS at FROM (
        SELECT c.at, COALESCE(o.trading_day, io.trading_day, p.trading_day,
                 to_char(COALESCE(r.completed_at, lr.completed_at) + make_interval(hours => ${ZONE_HOURS - E}::int), 'YYYY-MM-DD')) AS d
          FROM change_log c
          LEFT JOIN orders o ON c.record_type = 'orders' AND o.id = c.record_id AND o.branch_id = ${branchId}
          LEFT JOIN order_items i ON c.record_type = 'order_items' AND i.id = c.record_id
          LEFT JOIN orders io ON io.id = i.order_id AND io.branch_id = ${branchId}
          LEFT JOIN payments p ON c.record_type = 'payments' AND p.id = c.record_id AND p.branch_id = ${branchId}
          LEFT JOIN refunds r ON c.record_type = 'refunds' AND r.id = c.record_id AND r.branch_id = ${branchId}
          LEFT JOIN refund_lines l ON c.record_type = 'refund_lines' AND l.id = c.record_id
          LEFT JOIN refunds lr ON lr.id = l.refund_id AND lr.branch_id = ${branchId}
         WHERE c.at > ${since} AND c.record_type IN ('orders', 'order_items', 'payments', 'refunds', 'refund_lines')
      ) x WHERE x.d IS NOT NULL AND x.d < ${today} GROUP BY 1`;
    const builtAt = new Map(last.map((l) => [l.d, l.at]));
    return new Set(
      rows.filter((r) => builtAt.has(r.d) && r.at > builtAt.get(r.d)!).map((r) => r.d),
    );
  }

  /** The records of a day that changed after a moment, for the words of a late rebuild. */
  private async changedSince(db: Db, branchId: string, day: string, E: number, since: Date) {
    return db.$queryRaw<{ recordType: string; recordId: string; columns: string[]; at: Date }[]>`
      SELECT c.record_type AS "recordType", c.record_id AS "recordId", c.columns, c.at
        FROM change_log c
        LEFT JOIN orders o ON c.record_type = 'orders' AND o.id = c.record_id
        LEFT JOIN order_items i ON c.record_type = 'order_items' AND i.id = c.record_id
        LEFT JOIN orders io ON io.id = i.order_id
        LEFT JOIN payments p ON c.record_type = 'payments' AND p.id = c.record_id
        LEFT JOIN refunds r ON c.record_type = 'refunds' AND r.id = c.record_id
        LEFT JOIN refund_lines l ON c.record_type = 'refund_lines' AND l.id = c.record_id
        LEFT JOIN refunds lr ON lr.id = l.refund_id
       WHERE c.at > ${since} AND c.record_type IN ('orders', 'order_items', 'payments', 'refunds', 'refund_lines')
         AND COALESCE(o.branch_id, io.branch_id, p.branch_id, r.branch_id, lr.branch_id) = ${branchId}
         AND COALESCE(o.trading_day, io.trading_day, p.trading_day,
               to_char(COALESCE(r.completed_at, lr.completed_at) + make_interval(hours => ${ZONE_HOURS - E}::int), 'YYYY-MM-DD')) = ${day}
       ORDER BY c.at LIMIT 50`;
  }

  /** Every summed figure of one day as its kept totals give it. */
  async keptFigures(db: Db, branchId: string, day: string, E: number) {
    const f = { from: day, to: day, branchIds: [branchId] };
    const out = new Map<string, Decimal>();
    for (const d of SUMMED)
      out.set(d.id, (await this.measures.sumOf(db, d.terms!, f, E, dayAdd(day, 1))).total);
    return out;
  }

  /**
   * T17-D24: a closed day built again for a late fact is never changed in silence. Its figures are
   * read before and after; each figure that moved raises one MEASURES_DIFFER notice to the owner and
   * the accountant ("changed after close", before and after, the records that changed), and one line
   * goes on the trail. A raw SQL change is told here when the clock sees it first, and by the nightly
   * comparison when it comes first; it is never folded into the kept totals unsaid.
   */
  async rebuildLate(db: Db, orgId: string, branchId: string, day: string, lastBuilt: Date) {
    const E = await this.endsHour(db, orgId);
    const before = await this.keptFigures(db, branchId, day, E);
    await this.build(db, orgId, branchId, day, 'LATE');
    const after = await this.keptFigures(db, branchId, day, E);
    const moved = SUMMED.filter((d) => !before.get(d.id)!.equals(after.get(d.id)!));
    if (!moved.length) return [];
    const records = await this.changedSince(db, branchId, day, E, lastBuilt);
    const ctx = { organizationId: orgId, branchId };
    const changes = moved.map((d) => ({
      measureId: d.id,
      name: d.name,
      before: before.get(d.id)!.toFixed(2),
      after: after.get(d.id)!.toFixed(2),
    }));
    for (const c of changes)
      await this.alerts.raise(db, ctx, {
        kind: 'MEASURES_DIFFER',
        subjectType: 'MeasureLate',
        subjectId: `${c.measureId}@${day}`,
        summary: `${c.name} for ${day} changed after the day was closed: ${c.before} became ${c.after}`,
        payload: {
          ...c,
          businessDay: day,
          records: records.map((r) => `${r.recordType}:${r.recordId}`),
        },
      });
    await db.auditLog.create({
      data: {
        actorUserId: null,
        action: 'MEASURES_CHANGED_AFTER_CLOSE',
        entityType: 'BusinessDay',
        entityId: `${branchId}:${day}`,
        orgId,
        branchId,
        metadata: {
          businessDay: day,
          changes,
          records: records.map((r) => ({ ...r, at: new Date(r.at).toISOString() })),
        } as unknown as Prisma.InputJsonValue,
      },
    });
    return changes;
  }

  /** The kept total of one measure term for a day, for the comparison. */
  async kept(db: Db, branchId: string, day: string, fact: string, col: string, method?: string[]) {
    const meth = method?.length
      ? Prisma.sql`AND (${Prisma.join(
          method.map((p) => Prisma.sql`method LIKE ${p}`),
          ' OR ',
        )})`
      : Prisma.empty;
    const [r] = await db.$queryRaw<{ v: string | null; n: number }[]>`
      SELECT COALESCE(sum(${Prisma.raw(col)}), 0)::text AS v, count(*)::int AS n FROM day_totals
       WHERE branch_id = ${branchId} AND business_day = ${day} AND fact = ${fact} ${meth}`;
    return r;
  }
}
