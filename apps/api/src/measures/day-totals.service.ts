import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { businessDayOf } from '../modules/approval-requests/business-day';
import { JobsService } from '../modules/jobs/jobs.service';
import { dayAdd } from './filters';
import { COLS, FACTS, dayStart, rowsSql } from './sources';

type Db = Prisma.TransactionClient | PrismaService;
export type BuildWhy = 'OPEN' | 'CLOSE' | 'LATE' | 'REBUILD';

/** How far back the refresh looks for a day to build or a late fact (the comparison's 35 days). */
export const KEPT_DAYS_BACK = 35;

/**
 * T17 part 5: the kept totals of each business day, by branch, section, hour, method, person and
 * item, one set per fact (sources.ts). Built from the same rows as `rowsFor`, so a closed day's
 * figure is read from here and never by adding raw lines of more than one day.
 *
 *  - while a day is open the clock refreshes it (`totals.refresh`, every 5 minutes): OPEN;
 *  - when it closes it is built again: CLOSE;
 *  - when a fact of a closed day changes afterwards through the API (a mobile-money payment
 *    confirmed the next morning, a bill's line changed on a day opened again), it is built again
 *    for that day: LATE, and its figures carry "changed after close" (OM-8).
 *
 * A late fact is told from a change made behind the API's back by `updated_at`: the API stamps it
 * on every write (Prisma's @updatedAt); a raw SQL UPDATE does not. So a SQL change is never folded
 * into the kept totals here; the nightly comparison finds it and tells (part 7, T17-D24).
 *
 * Nothing is deleted: a rebuild writes only the rows whose values changed and zeroes the rows the
 * day no longer has (rule 4).
 */
@Injectable()
export class DayTotalsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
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

  /** The clock's job: today OPEN; closed days at close; late facts; missing days of the window. */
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
      where: { branchId, day: { gte: since, lt: today } },
      select: { day: true, closedAt: true },
    });
    const closedOf = new Map(closed.map((c) => [c.day, c.closedAt]));

    // Days of the window that had sales and no build yet (a server that was off): REBUILD, a few a run.
    const had = await db.$queryRaw<{ d: string }[]>`
      SELECT DISTINCT trading_day AS d FROM orders
       WHERE branch_id = ${branchId} AND trading_day >= ${since} AND trading_day < ${today} ORDER BY 1`;
    let catchUp = 0;
    for (const { d } of had) {
      if (lastOf.has(d) || catchUp >= 5) continue;
      await this.build(db, orgId, branchId, d, closedOf.has(d) ? 'CLOSE' : 'REBUILD');
      built.push({ day: d, why: closedOf.has(d) ? 'CLOSE' : 'REBUILD' });
      catchUp++;
    }

    for (const [d, closedAt] of closedOf) {
      const l = lastOf.get(d);
      if (!l) continue;
      if (l.closes === 0 || l.at < closedAt) {
        // Closed (or closed again) since its last build.
        const why: BuildWhy = l.closes === 0 ? 'CLOSE' : 'LATE';
        await this.build(db, orgId, branchId, d, why);
        built.push({ day: d, why });
      } else if (await this.lateFact(db, branchId, d, E, l.at)) {
        await this.build(db, orgId, branchId, d, 'LATE');
        built.push({ day: d, why: 'LATE' });
      }
    }
    // A day of the window still open (not closed, before today): refreshed like today.
    for (const [d, l] of lastOf) {
      if (closedOf.has(d)) continue;
      if (await this.lateFact(db, branchId, d, E, l.at)) {
        await this.build(db, orgId, branchId, d, 'REBUILD');
        built.push({ day: d, why: 'REBUILD' });
      }
    }
    return { today, built };
  }

  /** A fact of the day written through the API after the day's last build. */
  async lateFact(db: Db, branchId: string, day: string, E: number, since: Date): Promise<boolean> {
    const from = dayStart(day, E);
    const to = dayStart(dayAdd(day, 1), E);
    const [r] = await db.$queryRaw<{ late: boolean }[]>`
      SELECT (EXISTS (SELECT 1 FROM orders o WHERE o.branch_id = ${branchId} AND o.trading_day = ${day} AND o.updated_at > ${since})
           OR EXISTS (SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
                       WHERE o.branch_id = ${branchId} AND o.trading_day = ${day} AND i.updated_at > ${since})
           OR EXISTS (SELECT 1 FROM payments p WHERE p.branch_id = ${branchId} AND p.trading_day = ${day} AND p.updated_at > ${since})
           OR EXISTS (SELECT 1 FROM refunds r WHERE r.branch_id = ${branchId} AND r.completed_at >= ${from}
                         AND r.completed_at < ${to} AND r.updated_at > ${since})) AS late`;
    return r.late;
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
