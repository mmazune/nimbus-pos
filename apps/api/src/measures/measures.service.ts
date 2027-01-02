import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../common/prisma';
import { businessDayOf } from '../modules/approval-requests/business-day';
import { MeasureFilters, dayAdd, daysBetween, unsupported, weekdayOf } from './filters';
import { KITCHEN_LATE_AFTER_MINUTES, allowedMinutesFor, minutesLate } from './late';
import { GroupBy, MeasureDef, REGISTER, Term, measureOf } from './register';
import { DIMS, Fact, ZONE_HOURS, dayStart, keptWhere, rowsSql } from './sources';
import { DayFlagsService } from './day-flags.service';

type Db = Prisma.TransactionClient | PrismaService;

export interface Ctx {
  organizationId: string;
  branchId: string;
  /** The caller's rights here; a pay measure needs `pos:hr:compensation:read`. */
  rights?: string[];
}

export interface Part {
  key: string;
  label?: string;
  value: string | null;
}

export interface Answer {
  id: string;
  name: string;
  unit: string;
  status: 'ok' | 'not-set-up' | 'not-by-filter' | 'not-shown';
  value: string | null;
  by?: Part[];
  extra?: Record<string, unknown>;
  asAt: string;
  missing: string[];
  /** OM-8: false while any day of the range is open ("so far, figures may change"). */
  final: boolean;
  changedAfterClose: boolean;
  compare?: Compare;
  /**
   * T19 0a: of the value, how much is on bills not paid yet (sent, not voided, the day open).
   * Present on summed figures; "0.00" when everything counted is paid.
   */
  notPaidYet?: string;
  why?: string;
  needs?: string[];
  phase?: string;
  filters: MeasureFilters;
}

export interface Compare {
  label: string;
  usual: string | null;
  change: string | null;
  changePct: string | null;
  days: string[];
  leftOut: { day: string; why: string }[];
  note?: string;
}

export interface Row {
  fact: string;
  id: string;
  businessDay: string;
  sectionId: string;
  hour: number | null;
  personId: string;
  itemId: string;
  method: string;
  billId: string | null;
  at: string | null;
  value: string;
  [k: string]: unknown;
}

export interface RowsAnswer {
  id: string;
  status: Answer['status'];
  rows: Row[];
  count: number;
  /** The sum of every row's value (not only this page): equal to the figure of a summed measure. */
  sum: string | null;
  limit: number;
  offset: number;
  why?: string;
}

const ZERO = new Decimal(0);
const D = (v: unknown) => (v == null ? ZERO : new Decimal(String(v)));
const money = (v: Decimal | null) => (v == null ? null : v.toDecimalPlaces(2).toFixed(2));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PAY_RIGHT = 'pos:hr:compensation:read';
const GROUP_COL: Record<Exclude<GroupBy, 'category'>, string> = {
  hour: 'hour',
  section: 'section_id',
  person: 'person_id',
  item: 'item_id',
  method: 'method',
  day: 'business_day',
};

/**
 * T17 part 4: the one place a figure is worked out. `figureOf` and `rowsFor` take the same
 * filters; for a summed measure the figure is the sum of the rows, by construction (one SQL per
 * source, `sources.ts`). A closed day is read from its kept totals (part 5); an open day from its
 * rows. `raw: true` reads every day from its rows (the nightly comparison, part 7).
 */
@Injectable()
export class MeasuresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: DayFlagsService,
  ) {}

  list() {
    return REGISTER.map(({ terms: _t, ...d }) => d);
  }

  def(id: string): MeasureDef {
    const d = measureOf(id);
    if (!d) throw new NotFoundException(`No measure ${id}`);
    return d;
  }

  async endsHour(orgId: string): Promise<number> {
    const s = await this.prisma.orgSettings.findUnique({
      where: { orgId },
      select: { businessDayEndsHour: true },
    });
    return s?.businessDayEndsHour ?? 5;
  }

  async today(orgId: string, now = new Date()): Promise<string> {
    return businessDayOf(now, await this.endsHour(orgId));
  }

  // ── figureOf ───────────────────────────────────────────────────────────────────────────────

  async figureOf(
    ctx: Ctx,
    id: string,
    f: MeasureFilters,
    opts: { compare?: boolean; raw?: boolean; now?: Date; db?: Db } = {},
  ): Promise<Answer> {
    const d = this.def(id);
    const now = opts.now ?? new Date();
    const db = opts.db ?? this.prisma;
    const E = await this.endsHour(ctx.organizationId);
    const today = businessDayOf(now, E);
    const head = await this.head(db, d, ctx, f, E, today, now);
    if (head.status !== 'ok') return head;

    let value: Decimal | null = null;
    let by: Part[] | undefined;
    let extra: Record<string, unknown> | undefined;
    let notPaidYet: Decimal | null = null;
    if (d.kind === 'sum') {
      const r = await this.sumOf(db, d.terms!, f, E, today, d.groupBy, opts.raw);
      value = r.total;
      by = r.by;
      notPaidYet = await this.notPaidYet(db, d.terms!, f, E);
    } else if (d.kind === 'ratio') {
      const r = await this.ratioOf(db, d, ctx, f, E, today, opts.raw);
      value = r.value;
      by = r.by;
    } else {
      const own = await this.own(db, d, ctx, f, E, today, now);
      value = own.value;
      by = own.by;
      extra = own.extra;
    }
    if (d.groupBy === 'category' && by) by = await this.byCategory(db, by);
    const out: Answer = { ...head, value: money(value), by, extra };
    if (notPaidYet) out.notPaidYet = money(notPaidYet)!;
    out.missing.push(...(await this.missing(db, d, f, E, today, now)));
    if (opts.compare && f.from === f.to && !d.now)
      out.compare = await this.usual(ctx, d, f, E, today, now, value);
    return out;
  }

  /** The answer's frame: the filters it cannot answer, "not set up", pay, final or so far. */
  private async head(
    db: Db,
    d: MeasureDef,
    ctx: Ctx,
    f: MeasureFilters,
    E: number,
    today: string,
    now: Date,
  ): Promise<Answer> {
    const days = daysBetween(f.from, f.to);
    const closed = await this.closedDays(db, f.branchIds, days);
    const late = await this.lateDays(db, f.branchIds, days);
    const base: Answer = {
      id: d.id,
      name: d.name,
      unit: d.unit,
      status: 'ok',
      value: null,
      asAt: now.toISOString(),
      missing: [],
      final: !d.now && days.every((x) => closed.has(x)),
      changedAfterClose: late.length > 0,
      filters: f,
    };
    if (late.length) base.missing.push(`Changed after close: ${late.join(', ')}`);
    if (d.kind === 'not-set-up')
      return {
        ...base,
        status: 'not-set-up',
        why: d.notSetUpText ?? 'Not set up',
        needs: d.needs,
        phase: d.phase,
        final: false,
      };
    if (d.pay && !(ctx.rights ?? []).includes(PAY_RIGHT))
      return {
        ...base,
        status: 'not-shown',
        why: 'This figure shows pay: only whoever holds the pay right sees it',
      };
    const not = unsupported(f, d.dims);
    if (not.length)
      return {
        ...base,
        status: 'not-by-filter',
        why: `This figure is not kept by ${not.join(' or ')}`,
      };
    if (days.some((x) => x > today) && !d.now)
      base.missing.push('Days after today have no figures yet');
    return base;
  }

  /**
   * T19 0a: the part of a summed figure on bills not paid yet. Read from the rows (only an open
   * day has any), whatever the kept totals say.
   */
  async notPaidYet(db: Db, terms: Term[], f: MeasureFilters, E: number): Promise<Decimal> {
    let total = ZERO;
    for (const t of terms) {
      if ((t.fact !== 'LINE' && t.fact !== 'BILL') || t.paidOnly) continue;
      const meth = t.method?.length
        ? Prisma.sql`AND (${Prisma.join(
            t.method.map((p) => Prisma.sql`x.method LIKE ${p}`),
            ' OR ',
          )})`
        : Prisma.empty;
      const [r] = await db.$queryRaw<{ v: unknown }[]>`
        SELECT COALESCE(sum(x.${Prisma.raw(t.col)}), 0)::text AS v
          FROM (${rowsSql(t.fact, f, E)}) x WHERE NOT x.paid ${meth}`;
      total = t.sign === 1 ? total.add(D(r.v)) : total.sub(D(r.v));
    }
    return total;
  }

  /** The sum of terms: kept totals for closed days that have them, rows for the rest. */
  async sumOf(
    db: Db,
    terms: Term[],
    f: MeasureFilters,
    E: number,
    today: string,
    groupBy?: GroupBy,
    raw = false,
  ) {
    const days = daysBetween(f.from, f.to);
    const keptDays =
      raw || f.upToMinute != null ? [] : await this.keptDays(db, f.branchIds, days, today);
    const rawDays = days.filter((x) => !keptDays.includes(x));
    const g = groupBy === 'category' ? 'item' : groupBy;
    const kx = Prisma.raw(g ? `x.${GROUP_COL[g]}` : `''`);
    const kt = Prisma.raw(g ? `t.${GROUP_COL[g]}` : `''`);
    const acc = new Map<string, Decimal>();
    const add = (k: string, v: unknown) => acc.set(k, (acc.get(k) ?? ZERO).add(D(v)));
    for (const t of terms) {
      const meth = t.method?.length
        ? Prisma.sql`AND (${Prisma.join(
            t.method.map((p) => Prisma.sql`x.method LIKE ${p}`),
            ' OR ',
          )})`
        : Prisma.empty;
      // T19 0a: a paid-only term (the day's tax) is read from its rows on every day.
      const paid = t.paidOnly ? Prisma.sql`AND x.paid` : Prisma.empty;
      for (const [a, b] of runs(t.paidOnly ? days : rawDays)) {
        const rs = await db.$queryRaw<{ k: unknown; v: unknown }[]>`
          SELECT ${kx}::text AS k, COALESCE(sum(x.${Prisma.raw(t.col)}), 0)::text AS v
            FROM (${rowsSql(t.fact, { ...f, from: a, to: b }, E)}) x WHERE true ${meth} ${paid} GROUP BY 1`;
        for (const r of rs) add(String(r.k ?? ''), t.sign === 1 ? r.v : D(r.v).neg());
      }
      if (keptDays.length && !t.paidOnly) {
        const kmeth = t.method?.length
          ? Prisma.sql`AND (${Prisma.join(
              t.method.map((p) => Prisma.sql`t.method LIKE ${p}`),
              ' OR ',
            )})`
          : Prisma.empty;
        const rs = await db.$queryRaw<{ k: unknown; v: unknown }[]>`
          SELECT ${kt}::text AS k, COALESCE(sum(t.${Prisma.raw(t.col)}), 0)::text AS v
            FROM day_totals t WHERE t.fact = ${t.fact} AND ${keptWhere(f, keptDays)} ${kmeth} GROUP BY 1`;
        for (const r of rs) add(String(r.k ?? ''), t.sign === 1 ? r.v : D(r.v).neg());
      }
    }
    let total = ZERO;
    for (const v of acc.values()) total = total.add(v);
    const by = g
      ? [...acc.entries()]
          .map(([key, v]) => ({ key, value: money(v) }))
          .sort((x, y) => (x.key < y.key ? -1 : 1))
      : undefined;
    return { total, by, keptDays, rawDays };
  }

  private async ratioOf(
    db: Db,
    d: MeasureDef,
    ctx: Ctx,
    f: MeasureFilters,
    E: number,
    today: string,
    raw?: boolean,
  ) {
    const n = this.def(d.num!);
    const m = this.def(d.den!);
    const scale = new Decimal(d.scale ?? 1);
    const num = await this.sumOf(db, n.terms!, f, E, today, d.groupBy, raw);
    const den = await this.sumOf(db, m.terms!, f, E, today, d.groupBy, raw);
    const div = (a: Decimal, b: Decimal) => (b.isZero() ? null : a.mul(scale).div(b));
    let by: Part[] | undefined;
    if (d.groupBy) {
      const dm = new Map((den.by ?? []).map((p) => [p.key, D(p.value)]));
      by = (num.by ?? []).map((p) => ({
        key: p.key,
        value: money(div(D(p.value), dm.get(p.key) ?? ZERO)),
      }));
    }
    return { value: div(num.total, den.total), by };
  }

  private async byCategory(db: Db, by: Part[]): Promise<Part[]> {
    const ids = by.map((p) => p.key).filter(Boolean);
    const items = ids.length
      ? await db.menuItem.findMany({
          where: { id: { in: ids } },
          select: { id: true, categoryId: true },
        })
      : [];
    const cat = new Map(items.map((i) => [i.id, i.categoryId ?? '']));
    const acc = new Map<string, Decimal>();
    for (const p of by) {
      const k = cat.get(p.key) ?? '';
      acc.set(k, (acc.get(k) ?? ZERO).add(D(p.value)));
    }
    const cats = await db.category.findMany({
      where: { id: { in: [...acc.keys()].filter(Boolean) } },
      select: { id: true, name: true },
    });
    const name = new Map(cats.map((c) => [c.id, c.name]));
    return [...acc.entries()].map(([key, v]) => ({
      key,
      label: name.get(key) ?? 'No category',
      value: money(v),
    }));
  }

  // ── rowsFor ────────────────────────────────────────────────────────────────────────────────

  async rowsFor(
    ctx: Ctx,
    id: string,
    f: MeasureFilters,
    page: { limit?: number; offset?: number; now?: Date; db?: Db } = {},
  ): Promise<RowsAnswer> {
    const d = this.def(id);
    const limit = Math.min(Math.max(page.limit ?? 200, 1), 5000);
    const offset = Math.max(page.offset ?? 0, 0);
    const now = page.now ?? new Date();
    const db = page.db ?? this.prisma;
    const E = await this.endsHour(ctx.organizationId);
    const today = businessDayOf(now, E);
    const head = await this.head(db, d, ctx, f, E, today, now);
    if (head.status !== 'ok')
      return {
        id,
        status: head.status,
        rows: [],
        count: 0,
        sum: null,
        limit,
        offset,
        why: head.why,
      };
    const terms = d.kind === 'sum' ? d.terms! : d.kind === 'ratio' ? this.def(d.num!).terms! : null;
    if (terms) {
      const parts = terms.map((t) => {
        const meth = t.method?.length
          ? Prisma.sql`AND (${Prisma.join(
              t.method.map((p) => Prisma.sql`x.method LIKE ${p}`),
              ' OR ',
            )})`
          : Prisma.empty;
        const paid = t.paidOnly ? Prisma.sql`AND x.paid` : Prisma.empty;
        return Prisma.sql`SELECT x.fact, x.id, x.business_day, x.section_id, x.hour, x.person_id, x.item_id, x.method, x.bill_id, x.at,
                                 (${t.sign} * x.${Prisma.raw(t.col)})::numeric(18,2) AS value, x.paid
                            FROM (${rowsSql(t.fact, f, E)}) x WHERE true ${meth} ${paid}`;
      });
      const all = Prisma.join(parts, ' UNION ALL ');
      const [tot] = await db.$queryRaw<{ n: number; s: unknown }[]>`
        SELECT count(*)::int AS n, COALESCE(sum(u.value), 0)::text AS s FROM (${all}) u`;
      const rows = await db.$queryRaw<Record<string, unknown>[]>`
        SELECT * FROM (${all}) u ORDER BY u.at DESC NULLS LAST, u.id LIMIT ${limit} OFFSET ${offset}`;
      return {
        id,
        status: 'ok',
        rows: rows.map(shape),
        count: tot.n,
        sum: money(D(tot.s)),
        limit,
        offset,
      };
    }
    const own = await this.own(db, d, ctx, f, E, today, now);
    const rows = own.rows.slice(offset, offset + limit);
    return { id, status: 'ok', rows, count: own.rows.length, sum: own.sumOfRows, limit, offset };
  }

  // ── the measures that are worked out from their own rows ──────────────────────────────────

  private async own(
    db: Db,
    d: MeasureDef,
    ctx: Ctx,
    f: MeasureFilters,
    E: number,
    today: string,
    now: Date,
  ): Promise<{
    value: Decimal | null;
    by?: Part[];
    extra?: Record<string, unknown>;
    rows: Row[];
    sumOfRows: string | null;
  }> {
    const B = Prisma.join(f.branchIds);
    const from = dayStart(f.from, E);
    const to = dayStart(dayAdd(f.to, 1), E);
    const summed = (rows: Row[], extra?: Record<string, unknown>, by?: Part[]) => {
      const s = rows.reduce((a, r) => a.add(D(r.value)), ZERO);
      return { value: s, rows, sumOfRows: money(s), extra, by };
    };
    const person = f.personId ? Prisma.sql`AND x.person_id = ${f.personId}` : Prisma.empty;
    const section = f.sectionId ? Prisma.sql`AND x.section_id = ${f.sectionId}` : Prisma.empty;
    const hour = f.hour != null ? Prisma.sql`AND x.hour = ${f.hour}` : Prisma.empty;
    // T16B part 0i (V3-108): a stock row is read by the day it stands on, stored when written;
    // rows without one (before T21A) by the moment, as before.
    const stockOnDays = Prisma.sql`(CASE WHEN s.business_day IS NOT NULL THEN s.business_day BETWEEN ${f.from} AND ${f.to} ELSE s.created_at >= ${from} AND s.created_at < ${to} END)`;
    const q = (sql: Prisma.Sql) =>
      db.$queryRaw<Record<string, unknown>[]>(sql).then((r) => r.map(shape));

    switch (d.id) {
      case 'sales.open_tabs':
      case 'guests.in_room': {
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT 'BILL' AS fact, o.id, COALESCE(o.trading_day, '') AS business_day,
                   COALESCE((SELECT x.sold_section_id FROM order_items x WHERE x.order_id = o.id AND x.voided_at IS NULL
                              AND x.sold_section_id IS NOT NULL ORDER BY x.created_at, x.id LIMIT 1), '') AS section_id,
                   EXTRACT(HOUR FROM o.created_at + interval '3 hours')::int AS hour, COALESCE(o.user_id, '') AS person_id,
                   COALESCE(o.table_id, '') AS item_id, '' AS method, o.id AS bill_id, o.created_at AS at,
                   ${
                     d.id === 'guests.in_room'
                       ? Prisma.sql`COALESCE(o.guest_count, 0)::numeric(18,2)`
                       : Prisma.sql`GREATEST(o.total - COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id AND p.status = 'COMPLETED'), 0), 0)::numeric(18,2)`
                   } AS value
              FROM orders o
             WHERE o.branch_id IN (${B}) AND o.status NOT IN ('CLOSED', 'VOIDED') AND o.merged_into_order_id IS NULL
          ) x WHERE true ${person} ${section} ORDER BY x.at`);
        const oldest = rows.length
          ? Math.floor((now.getTime() - Date.parse(String(rows[0].at))) / 60_000)
          : null;
        return summed(rows, { open: rows.length, oldestMinutes: oldest });
      }
      case 'menu.class': {
        const units = await this.sumOf(db, this.def('menu.units').terms!, f, E, today, 'item');
        const earned = await this.sumOf(
          db,
          this.def('menu.earned_total').terms!,
          f,
          E,
          today,
          'item',
        );
        const ids = (units.by ?? []).map((p) => p.key).filter(Boolean);
        const items = ids.length
          ? await db.menuItem.findMany({
              where: { id: { in: ids } },
              select: { id: true, categoryId: true, name: true },
            })
          : [];
        const cat = new Map(items.map((i) => [i.id, i.categoryId ?? '']));
        const em = new Map((earned.by ?? []).map((p) => [p.key, D(p.value)]));
        const groups = new Map<string, { id: string; units: Decimal; earned: Decimal }[]>();
        for (const p of units.by ?? []) {
          if (!p.key) continue;
          const g = cat.get(p.key) ?? '';
          groups.set(g, [
            ...(groups.get(g) ?? []),
            { id: p.key, units: D(p.value), earned: em.get(p.key) ?? ZERO },
          ]);
        }
        const rows: Row[] = [];
        for (const [g, list] of groups) {
          const avgUnits = list.reduce((a, x) => a.add(x.units), ZERO).div(list.length);
          const totUnits = list.reduce((a, x) => a.add(x.units), ZERO);
          const weighted = totUnits.isZero()
            ? ZERO
            : list.reduce((a, x) => a.add(x.earned), ZERO).div(totUnits);
          for (const x of list) {
            const per = x.units.isZero() ? ZERO : x.earned.div(x.units);
            const popular = x.units.gte(avgUnits.mul(0.7));
            const earns = per.gte(weighted);
            const klass =
              popular && earns ? 'Keep' : popular ? 'Reprice' : earns ? 'Promote' : 'Rethink';
            rows.push(
              row('ITEM', x.id, {
                itemId: x.id,
                sectionId: g,
                method: klass,
                value: '1.00',
                units: x.units.toFixed(0),
                earnedPerPortion: money(per),
              }),
            );
          }
        }
        const by = ['Keep', 'Promote', 'Reprice', 'Rethink'].map((k) => ({
          key: k,
          value: String(rows.filter((r) => r.method === k).length),
        }));
        return { value: new Decimal(rows.length), by, rows, sumOfRows: String(rows.length) };
      }
      case 'menu.sold_out': {
        const rows = await q(Prisma.sql`
          SELECT 'ALERT' AS fact, a.id, '' AS business_day, '' AS section_id, NULL::int AS hour, '' AS person_id,
                 a.subject_id AS item_id, a.state::text AS method, NULL AS bill_id, a.raised_at AS at,
                 floor(EXTRACT(EPOCH FROM (LEAST(COALESCE(a.cleared_at, ${now}), ${to}) - GREATEST(a.raised_at, ${from}))) / 60)::numeric(18,2) AS value
            FROM staff_alerts a
           WHERE a.branch_id IN (${B}) AND a.kind = 'ITEM_SOLD_OUT'
             AND a.raised_at < ${to} AND COALESCE(a.cleared_at, ${now}) > ${from}
           ORDER BY a.raised_at`);
        return summed(rows);
      }
      case 'stock.count_diff':
      case 'stock.waste':
      case 'stock.missing':
      case 'stock.loss': {
        const want =
          d.id === 'stock.loss'
            ? ['COUNT', 'WASTE', 'MISSING']
            : d.id === 'stock.count_diff'
              ? ['COUNT']
              : d.id === 'stock.waste'
                ? ['WASTE']
                : ['MISSING'];
        const parts: Prisma.Sql[] = [];
        if (want.includes('COUNT'))
          parts.push(Prisma.sql`
            SELECT 'COUNT' AS fact, l.id, '' AS business_day, COALESCE(c.store_id, '') AS section_id, NULL::int AS hour,
                   COALESCE(c.closed_by_id, '') AS person_id, l.inventory_item_id AS item_id, 'COUNT' AS method, NULL AS bill_id,
                   c.closed_at AS at,
                   ${d.id === 'stock.loss' ? Prisma.sql`GREATEST(-COALESCE(l.value, 0), 0)` : Prisma.sql`COALESCE(l.value, 0)`}::numeric(18,2) AS value
              FROM stock_count_lines l JOIN stock_counts c ON c.id = l.count_id
             WHERE c.branch_id IN (${B}) AND c.status = 'CLOSED' AND c.closed_at >= ${from} AND c.closed_at < ${to}`);
        for (const t of want.filter((x) => x !== 'COUNT'))
          parts.push(Prisma.sql`
            SELECT ${t} AS fact, s.id, COALESCE(s.business_day, '') AS business_day, COALESCE(s.store_id, '') AS section_id, NULL::int AS hour,
                   COALESCE(s.user_id, '') AS person_id, s.inventory_item_id AS item_id, COALESCE(s.reason, ${t}) AS method,
                   NULL AS bill_id, s.created_at AS at,
                   abs(COALESCE(s.value, s.amount * s.unit_cost, 0))::numeric(18,2) AS value
              FROM stock_movements s
             WHERE s.branch_id IN (${B}) AND s.type::text = ${t} AND ${stockOnDays}`);
        const rows = await q(
          Prisma.sql`SELECT * FROM (${Prisma.join(parts, ' UNION ALL ')}) x WHERE true ${person} ORDER BY x.at`,
        );
        return summed(rows);
      }
      case 'stock.value':
      case 'stock.days_cover': {
        const items = await q(Prisma.sql`
          SELECT 'STOCK' AS fact, s.inventory_item_id || ':' || COALESCE(s.store_id, '') AS id, '' AS business_day,
                 COALESCE(s.store_id, '') AS section_id, NULL::int AS hour, '' AS person_id, s.inventory_item_id AS item_id,
                 '' AS method, NULL AS bill_id, max(s.created_at) AS at,
                 (sum(s.amount) * COALESCE(max(ii.cost_per_base), max(ii.theoretical_unit_cost), 0))::numeric(18,2) AS value,
                 COALESCE((SELECT sum(abs(COALESCE(u.value, u.amount * u.unit_cost, 0))) FROM stock_movements u
                            WHERE u.inventory_item_id = s.inventory_item_id AND u.branch_id = s.branch_id
                              AND u.type::text IN ('SALE', 'WASTE', 'STAFF_MEAL', 'ON_THE_HOUSE', 'MISSING')
                              AND u.created_at >= ${new Date(now.getTime() - 28 * 86_400_000)}), 0)::numeric(18,2) AS used28
            FROM stock_movements s JOIN inventory_items ii ON ii.id = s.inventory_item_id
           WHERE s.branch_id IN (${B})
           GROUP BY s.inventory_item_id, s.store_id, s.branch_id`);
        if (d.id === 'stock.value') return summed(items);
        const value = items.reduce((a, r) => a.add(D(r.value)), ZERO);
        const daily = items.reduce((a, r) => a.add(D(r.used28)), ZERO).div(28);
        const rows = items.map((r) => ({
          ...r,
          days: D(r.used28).isZero() ? null : money(D(r.value).div(D(r.used28).div(28))),
        }));
        return {
          value: daily.isZero() ? null : value.div(daily),
          rows,
          sumOfRows: money(value),
          extra: { stockValue: money(value), usedPerDay: money(daily) },
        };
      }
      case 'stock.waste_day': {
        // Report 1's waste: thrown away, made again, and lost on the way between stores.
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT s.type::text AS fact, s.id, COALESCE(s.business_day, '') AS business_day, COALESCE(s.store_id, '') AS section_id,
                   EXTRACT(HOUR FROM s.created_at + interval '3 hours')::int AS hour,
                   COALESCE(s.user_id, '') AS person_id, s.inventory_item_id AS item_id,
                   COALESCE(s.reason, s.type::text) AS method, NULL AS bill_id, s.created_at AS at,
                   (-COALESCE(s.value, 0))::numeric(18,2) AS value
              FROM stock_movements s
             WHERE s.branch_id IN (${B}) AND ${stockOnDays}
               AND (s.type::text IN ('WASTE', 'REMAKE') OR (s.type::text = 'MISSING' AND s.reason = 'TRANSIT_LOSS'))) x
           WHERE true ${person} ${hour} ORDER BY x.at`);
        return summed(rows);
      }
      case 'money.tips':
      case 'money.tips_cash': {
        const cash =
          d.id === 'money.tips_cash' ? Prisma.sql`AND t.method::text = 'CASH'` : Prisma.empty;
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT 'TIP' AS fact, t.id, '' AS business_day, '' AS section_id,
                   EXTRACT(HOUR FROM t.created_at + interval '3 hours')::int AS hour,
                   COALESCE(t.by_user_id, '') AS person_id, COALESCE(t.order_id, '') AS item_id,
                   t.method::text AS method, t.order_id AS bill_id, t.created_at AS at, t.amount::numeric(18,2) AS value
              FROM tips t
             WHERE t.branch_id IN (${B}) AND t.created_at >= ${from} AND t.created_at < ${to} ${cash}) x
           WHERE true ${person} ${hour} ORDER BY x.at`);
        return summed(rows);
      }
      case 'loss.walk_outs': {
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT 'WALK_OUT' AS fact, o.id, o.trading_day AS business_day, '' AS section_id,
                   EXTRACT(HOUR FROM ((o.metadata::jsonb)->'walkOut'->>'at')::timestamptz + interval '3 hours')::int AS hour,
                   COALESCE((o.metadata::jsonb)->'walkOut'->>'byUserId', '') AS person_id, COALESCE(o.table_id, '') AS item_id,
                   'WALK_OUT' AS method, o.id AS bill_id, ((o.metadata::jsonb)->'walkOut'->>'at')::timestamptz AS at,
                   COALESCE(((o.metadata::jsonb)->'walkOut'->>'value')::numeric, 0)::numeric(18,2) AS value
              FROM orders o
             WHERE o.branch_id IN (${B}) AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}
               AND o.status = 'VOIDED' AND (o.metadata::jsonb) ? 'walkOut') x
           WHERE true ${person} ${hour} ORDER BY x.at`);
        return summed(rows);
      }
      case 'money.cash_expected': {
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT 'TILL' AS fact, t.id, '' AS business_day, '' AS section_id, NULL::int AS hour,
                   COALESCE(t.operator_user_id, '') AS person_id, t.till_code AS item_id, t.status::text AS method,
                   NULL AS bill_id, t.opened_at AS at,
                   COALESCE(t.expected_cash, COALESCE(t.opening_float, 0)
                     + COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.branch_id = t.branch_id AND p.till_code = t.till_code
                                  AND p.method = 'CASH' AND p.status = 'COMPLETED' AND p.created_at >= t.opened_at), 0))::numeric(18,2) AS value
              FROM till_sessions t WHERE t.branch_id IN (${B}) AND t.status = 'OPEN') x
           WHERE true ${person} ORDER BY x.at`);
        return summed(rows, { openTills: rows.length });
      }
      case 'money.till_diff': {
        const rows = await this.tillRows(db, f, from, to);
        return summed(
          rows.filter((r) => !f.personId || r.personId === f.personId),
          { sessions: rows.length },
        );
      }
      case 'money.held': {
        const rows = await q(Prisma.sql`
          SELECT 'DEPOSIT' AS fact, r.id, '' AS business_day, '' AS section_id, NULL::int AS hour,
                 COALESCE(r.recorded_by_id, '') AS person_id, r.reservation_id AS item_id, r.status::text AS method,
                 NULL AS bill_id, r.recorded_at AS at, r.amount::numeric(18,2) AS value
            FROM reservation_deposits r WHERE r.branch_id IN (${B}) AND r.status = 'RECEIVED' ORDER BY r.recorded_at`);
        return summed(rows, {
          notYetRecorded: ['vouchers', 'covered-tab deposits', 'guest credit'],
        });
      }
      case 'loss.at_risk': {
        const momo = await this.rowsFor(ctx, 'money.momo_unmatched', f, { limit: 5000, now, db });
        const voids = await this.rowsFor(ctx, 'loss.voids_printed', f, { limit: 5000, now, db });
        const tills = (await this.tillRows(db, f, from, to))
          .filter((r) => D(r.value).isNegative())
          .map((r) => ({ ...r, fact: 'TILL_SHORT', value: money(D(r.value).abs())! }));
        const rows = [...momo.rows, ...tills, ...voids.rows].filter(
          (r) => !f.personId || r.personId === f.personId,
        );
        return summed(rows, { notIn: ['count variance at selling price (T21)'] });
      }
      case 'kitchen.ticket_time':
      case 'kitchen.order_to_plate': {
        const rows = await q(Prisma.sql`
          SELECT * FROM (
            SELECT 'LINE' AS fact, i.id, o.trading_day AS business_day, COALESCE(i.made_section_id, '') AS section_id,
                   EXTRACT(HOUR FROM i.sent_at + interval '3 hours')::int AS hour, COALESCE(i.sent_by_id, o.user_id, '') AS person_id,
                   COALESCE(i.menu_item_id, '') AS item_id, '' AS method, o.id AS bill_id, i.sent_at AS at, i.ready_at AS ready,
                   (EXTRACT(EPOCH FROM (i.ready_at - i.sent_at)) / 60)::numeric(18,2) AS value,
                   (SELECT m.usual_minutes FROM menu_items m WHERE m.id = i.menu_item_id) AS usual_minutes
              FROM order_items i JOIN orders o ON o.id = i.order_id
             WHERE o.branch_id IN (${B}) AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}
               AND i.sent_at IS NOT NULL AND i.ready_at IS NOT NULL AND i.voided_at IS NULL) x
           WHERE true ${person} ${section} ${hour} ORDER BY x.at`);
        // T16B part 4: late is one function: the dish's usual minutes and the venue's extra
        // (15 for a dish without its own, as before).
        const extra =
          (
            await db.orgSettings.findUnique({
              where: { orgId: ctx.organizationId },
              select: { lateExtraMinutes: true },
            })
          )?.lateExtraMinutes ?? 5;
        for (const r of rows) {
          const usual = r.usual_minutes == null ? null : Number(r.usual_minutes);
          delete r.usual_minutes;
          r.minutesLate = minutesLate(
            new Date(String(r.at)),
            new Date(String(r.ready)),
            allowedMinutesFor(usual, extra),
          );
        }
        const mins = rows.map((r) => D(r.value)).sort((a, b) => a.cmp(b));
        const late = rows.filter((r) => Number(r.minutesLate) > 0).length;
        if (d.id === 'kitchen.order_to_plate') {
          const avg = mins.length ? mins.reduce((a, x) => a.add(x), ZERO).div(mins.length) : null;
          return {
            value: avg,
            rows,
            sumOfRows: money(mins.reduce((a, x) => a.add(x), ZERO)),
            extra: { lines: rows.length, late },
          };
        }
        return {
          value: pct(mins, 0.5),
          rows,
          sumOfRows: money(mins.reduce((a, x) => a.add(x), ZERO)),
          extra: {
            p90: money(pct(mins, 0.9)),
            lines: rows.length,
            late,
            lateAfterMinutes: KITCHEN_LATE_AFTER_MINUTES,
          },
        };
      }
      case 'floor.turns': {
        const bills = await this.sumOf(
          db,
          [{ fact: 'BILL', col: 'count', sign: 1 }],
          f,
          E,
          today,
          'item',
        );
        const tables = await db.table.count({
          where: { branchId: { in: f.branchIds }, isActive: true, isTab: false, putAwayAt: null },
        });
        const rows = (bills.by ?? [])
          .filter((p) => p.key)
          .map((p) => row('TABLE', p.key, { itemId: p.key, value: p.value ?? '0' }));
        const used = rows.reduce((a, r) => a.add(D(r.value)), ZERO);
        return {
          value: tables ? used.div(tables) : null,
          rows,
          sumOfRows: money(used),
          extra: { tables, billsAtTables: money(used) },
        };
      }
      case 'sales.forecast_close': {
        const net = this.def('sales.net');
        const soFar = (await this.sumOf(db, net.terms!, f, E, today)).total;
        const c = await this.usual(ctx, net, f, E, today, now, soFar);
        const whole = await this.usual(
          ctx,
          net,
          { ...f, upToMinute: null },
          E,
          today,
          now,
          null,
          true,
        );
        if (c.usual == null || whole.usual == null || D(c.usual).isZero())
          return {
            value: null,
            rows: [],
            sumOfRows: null,
            extra: { soFar: money(soFar), note: 'No comparison yet' },
          };
        const ratio = Decimal.min(Decimal.max(soFar.div(D(c.usual)), 0.7), 1.3);
        const rest = Decimal.max(D(whole.usual).sub(D(c.usual)), ZERO);
        return {
          value: soFar.add(rest.mul(ratio)),
          rows: [],
          sumOfRows: null,
          extra: { soFar: money(soFar), ratio: ratio.toFixed(2), usualRest: money(rest) },
        };
      }
      case 'money.clean_night': {
        const days = await db.businessDay.findMany({
          where: { branchId: { in: f.branchIds }, day: { lte: f.to }, status: { in: ['CLOSED', 'SIGNED'] } },
          orderBy: { day: 'desc' },
          take: 60,
          select: { day: true },
        });
        const rows: Row[] = [];
        let run = 0;
        let broken = false;
        for (const { day } of days) {
          const g = { ...f, from: day, to: day };
          const tills = await this.tillRows(db, g, dayStart(day, E), dayStart(dayAdd(day, 1), E));
          const unmatched = await this.sumOf(
            db,
            this.def('money.momo_unmatched').terms!,
            g,
            E,
            today,
            undefined,
            true,
          );
          const clean = tills.every((t) => D(t.value).abs().lte(5000)) && unmatched.total.isZero();
          rows.push(
            row('NIGHT', day, {
              businessDay: day,
              method: clean ? 'CLEAN' : 'NOT_CLEAN',
              value: clean ? '1.00' : '0.00',
            }),
          );
          if (!broken && clean) run++;
          else broken = true;
        }
        return {
          value: new Decimal(run),
          rows,
          sumOfRows: String(rows.filter((r) => r.method === 'CLEAN').length),
          extra: { nightsRead: rows.length },
        };
      }
      case 'ahead.due': {
        const rows = await q(Prisma.sql`
          SELECT 'SUPPLIER_BILL' AS fact, b.id, '' AS business_day, '' AS section_id, NULL::int AS hour, '' AS person_id,
                 b.supplier_id AS item_id,
                 CASE WHEN b.due_date <= ${new Date(now.getTime() + 7 * 86_400_000)} THEN 'IN_7_DAYS' ELSE 'IN_30_DAYS' END AS method,
                 NULL AS bill_id, b.due_date AS at, COALESCE(b.outstanding_amount, b.total_amount)::numeric(18,2) AS value
            FROM vendor_bills b
           WHERE b.org_id = ${ctx.organizationId} AND (b.branch_id IS NULL OR b.branch_id IN (${B}))
             AND b.status::text IN ('APPROVED', 'PARTIALLY_PAID', 'OVERDUE')
             AND b.due_date <= ${new Date(now.getTime() + 30 * 86_400_000)}
           ORDER BY b.due_date`);
        const held = await this.own(db, this.def('money.held'), ctx, f, E, today, now);
        const by = ['IN_7_DAYS', 'IN_30_DAYS'].map((k) => ({
          key: k,
          value: money(
            rows.filter((r) => r.method === k).reduce((a, r) => a.add(D(r.value)), ZERO),
          ),
        }));
        return { ...summed(rows, { depositsHeldApart: money(held.value) }), by };
      }
    }
    throw new NotFoundException(`${d.id} has no own working`);
  }

  private async tillRows(db: Db, f: MeasureFilters, from: Date, to: Date): Promise<Row[]> {
    const rows = await db.$queryRaw<Record<string, unknown>[]>`
      SELECT 'TILL' AS fact, t.id, '' AS business_day, '' AS section_id, NULL::int AS hour,
             COALESCE(t.operator_user_id, '') AS person_id, t.till_code AS item_id, t.status::text AS method, NULL AS bill_id,
             COALESCE(t.closed_at, t.reconciled_at) AS at,
             COALESCE(t.variance, t.counted_cash - t.expected_cash, 0)::numeric(18,2) AS value
        FROM till_sessions t
       WHERE t.branch_id IN (${Prisma.join(f.branchIds)}) AND t.status <> 'OPEN'
         AND COALESCE(t.closed_at, t.reconciled_at) >= ${from} AND COALESCE(t.closed_at, t.reconciled_at) < ${to}
       ORDER BY 10`;
    return rows.map(shape);
  }

  // ── OM-4, OM-5, OM-7: the usual ────────────────────────────────────────────────────────────

  /**
   * The average of the same weekday over the last 4 business weeks, leaving out flagged days; to
   * the same clock time while the day is open. A flagged day is compared with the last days that
   * carry the same flag. Under 2 usable days: "no comparison yet". Never a percentage of zero.
   */
  async usual(
    ctx: Ctx,
    d: MeasureDef,
    f: MeasureFilters,
    E: number,
    today: string,
    now: Date,
    value: Decimal | null,
    wholeDay = false,
  ): Promise<Compare> {
    const day = f.from;
    const flagsOf = await this.flagsOn(ctx.organizationId, f.branchIds);
    const mine = flagsOf(day);
    const first = await this.firstDay(f.branchIds);
    const leftOut: { day: string; why: string }[] = [];
    const candidates: string[] = [];
    if (mine.length) {
      for (let k = 1; k <= 364 && candidates.length < 4; k++) {
        const c = dayAdd(day, -k);
        if (first && c < first) break;
        if (flagsOf(c).some((x) => mine.includes(x))) candidates.push(c);
      }
    } else {
      for (const k of [7, 14, 21, 28]) {
        const c = dayAdd(day, -k);
        if (first && c < first) {
          leftOut.push({ day: c, why: 'before the first day of trading' });
          continue;
        }
        const fl = flagsOf(c);
        if (fl.length)
          leftOut.push({
            day: c,
            why: `flagged: ${fl.join(', ').toLowerCase().replace(/_/g, ' ')}`,
          });
        else candidates.push(c);
      }
    }
    const partial = !wholeDay && day === today;
    const upTo = partial ? Math.floor((now.getTime() - dayStart(day, E).getTime()) / 60_000) : null;
    const clock =
      upTo != null
        ? new Date(dayStart(day, E).getTime() + upTo * 60_000 + ZONE_HOURS * 3_600_000)
            .toISOString()
            .slice(11, 16)
        : null;
    const label =
      (mine.length
        ? `usual for days flagged ${mine.join(', ').toLowerCase().replace(/_/g, ' ')}`
        : `usual ${WEEKDAYS[weekdayOf(day)]}`) + (clock ? ` to ${clock}` : '');
    if (candidates.length < 2)
      return {
        label,
        usual: null,
        change: null,
        changePct: null,
        days: candidates,
        leftOut,
        note: 'No comparison yet',
      };
    const vals: Decimal[] = [];
    for (const c of candidates) {
      const g = { ...f, from: c, to: c, upToMinute: upTo };
      if (d.kind === 'sum') vals.push((await this.sumOf(this.prisma, d.terms!, g, E, today)).total);
      else if (d.kind === 'ratio') {
        const r = await this.ratioOf(this.prisma, d, ctx, g, E, today);
        if (r.value != null) vals.push(r.value);
      }
    }
    if (vals.length < 2)
      return {
        label,
        usual: null,
        change: null,
        changePct: null,
        days: candidates,
        leftOut,
        note: 'No comparison yet',
      };
    const usual = vals.reduce((a, x) => a.add(x), ZERO).div(vals.length);
    const change = value == null ? null : value.sub(usual);
    const floor = d.floorForPercent ?? 1;
    const changePct =
      change != null && usual.gte(floor) && !usual.isZero()
        ? change.mul(100).div(usual).toFixed(1)
        : null;
    return {
      label,
      usual: money(usual),
      change: money(change),
      changePct,
      days: candidates,
      leftOut,
    };
  }

  /** OM-7: the live flags of a day for this venue (its own, its branch's, and the national calendar). */
  private async flagsOn(orgId: string, branchIds: string[]) {
    return this.flags.kindsOf(orgId, branchIds);
  }

  private async firstDay(branchIds: string[]): Promise<string | null> {
    const r = await this.prisma.$queryRaw<{ d: string | null }[]>`
      SELECT min(trading_day) AS d FROM orders WHERE branch_id IN (${Prisma.join(branchIds)}) AND trading_day IS NOT NULL`;
    return r[0]?.d ?? null;
  }

  // ── OM-8, OM-10: final or so far, as at, and what is missing ──────────────────────────────

  private async closedDays(db: Db, branchIds: string[], days: string[]): Promise<Set<string>> {
    if (!days.length) return new Set();
    const rows = await db.businessDay.findMany({
      where: { branchId: { in: branchIds }, day: { in: days }, status: { in: ['CLOSED', 'SIGNED'] } },
      select: { branchId: true, day: true },
    });
    const n = new Map<string, number>();
    for (const r of rows) n.set(r.day, (n.get(r.day) ?? 0) + 1);
    return new Set([...n.entries()].filter(([, c]) => c >= branchIds.length).map(([d]) => d));
  }

  /** Days before today whose kept totals exist for every branch of the filter. */
  async keptDays(db: Db, branchIds: string[], days: string[], today: string): Promise<string[]> {
    const past = days.filter((d) => d < today);
    if (!past.length) return [];
    const rows = await db.$queryRaw<{ d: string; n: number }[]>`
      SELECT business_day AS d, count(DISTINCT branch_id)::int AS n FROM day_total_builds
       WHERE branch_id IN (${Prisma.join(branchIds)}) AND business_day IN (${Prisma.join(past)}) GROUP BY 1`;
    return rows.filter((r) => r.n >= branchIds.length).map((r) => r.d);
  }

  private async lateDays(db: Db, branchIds: string[], days: string[]): Promise<string[]> {
    if (!days.length) return [];
    const rows = await db.$queryRaw<{ d: string }[]>`
      SELECT DISTINCT business_day AS d FROM day_total_builds
       WHERE branch_id IN (${Prisma.join(branchIds)}) AND business_day IN (${Prisma.join(days)}) AND why = 'LATE' ORDER BY 1`;
    return rows.map((r) => r.d);
  }

  private async missing(
    db: Db,
    d: MeasureDef,
    f: MeasureFilters,
    E: number,
    today: string,
    now: Date,
  ): Promise<string[]> {
    const out: string[] = [];
    const B = Prisma.join(f.branchIds);
    if (f.from <= today && f.to >= today) {
      const from = dayStart(today, E);
      const [t] = await db.$queryRaw<{ all: number; open: number }[]>`
        SELECT count(*)::int AS all, count(*) FILTER (WHERE status = 'OPEN')::int AS open FROM till_sessions
         WHERE branch_id IN (${B}) AND (opened_at >= ${from} OR status = 'OPEN')`;
      if (t.all) out.push(`${t.all - t.open} of ${t.all} tills reported`);
      const [dv] = await db.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM devices WHERE branch_id IN (${B}) AND status = 'ACTIVE'
           AND last_seen_at IS NOT NULL AND last_seen_at < ${new Date(now.getTime() - 15 * 60_000)}`;
      if (dv.n) out.push(`${dv.n} device${dv.n === 1 ? '' : 's'} not seen for 15 minutes`);
    }
    if (d.kind === 'sum' || d.kind === 'ratio') {
      const terms =
        d.kind === 'sum' ? d.terms! : [...this.def(d.num!).terms!, ...this.def(d.den!).terms!];
      const facts = new Set(terms.map((t) => t.fact));
      // Kept days from their kept totals, the others from their rows, one run of days at a time:
      // never the raw lines of more than one day at once for a closed range (part 5).
      const days = daysBetween(f.from, f.to);
      const kept = f.upToMinute != null ? [] : await this.keptDays(db, f.branchIds, days, today);
      const raw = days.filter((x) => !kept.includes(x));
      const g = { ...f, sectionId: null, personId: null, hour: null, upToMinute: null };
      const count = async (fact: Fact, col: 'section' | 'no_cost' | 'no_covers') => {
        let n = 0;
        if (kept.length) {
          const what =
            col === 'section'
              ? Prisma.raw(`sum(CASE WHEN t.section_id = '' THEN t.count ELSE 0 END)`)
              : Prisma.raw(`sum(t.${col})`);
          const [x] = await db.$queryRaw<{ n: number }[]>`
            SELECT COALESCE(${what}, 0)::int AS n FROM day_totals t WHERE t.fact = ${fact} AND ${keptWhere(g, kept)}`;
          n += x.n;
        }
        for (const [a, b] of runs(raw)) {
          const what =
            col === 'section'
              ? Prisma.raw(`count(*) FILTER (WHERE r.section_id = '')`)
              : Prisma.raw(`sum(r.${col})`);
          const [x] = await db.$queryRaw<{ n: number }[]>`
            SELECT COALESCE(${what}, 0)::int AS n FROM (${rowsSql(fact, { ...g, from: a, to: b }, E)}) r`;
          n += x.n;
        }
        return n;
      };
      if (facts.has('LINE')) {
        const nosec = await count('LINE', 'section');
        if (nosec) out.push(`${nosec} line${nosec === 1 ? '' : 's'} with no section`);
        if (/cost|profit|earned|menu\.class/.test(d.id)) {
          const nocost = await count('LINE', 'no_cost');
          if (nocost)
            out.push(`Estimate: ${nocost} sold line${nocost === 1 ? '' : 's'} with no known cost`);
        }
      }
      if (/guests\.|covers/.test(d.id)) {
        const n = await count('BILL', 'no_covers');
        if (n) out.push(`${n} bill${n === 1 ? '' : 's'} with no covers, left out and counted here`);
      }
    }
    if (d.needs.length && d.kind !== 'not-set-up')
      out.push(...d.needs.map((n) => `Not in it yet: ${n}`));
    return out;
  }

  /**
   * T17 part 6: the values of several measures under one set of filters, for a page that shows them
   * in its own shape (the dashboards, report 1, day close, the KPI snapshots). The same working as
   * `figureOf`: kept totals for built closed days, rows for the rest; null where not set up.
   */
  async values(
    ctx: Ctx,
    ids: string[],
    f: MeasureFilters,
    opts: { db?: Db; now?: Date } = {},
  ): Promise<Record<string, Decimal | null>> {
    const db = opts.db ?? this.prisma;
    const now = opts.now ?? new Date();
    const E = await this.endsHour(ctx.organizationId);
    const today = businessDayOf(now, E);
    const out: Record<string, Decimal | null> = {};
    for (const id of ids) {
      const d = this.def(id);
      if (d.kind === 'sum') out[id] = (await this.sumOf(db, d.terms!, f, E, today)).total;
      else if (d.kind === 'ratio') out[id] = (await this.ratioOf(db, d, ctx, f, E, today)).value;
      else if (d.kind === 'own') out[id] = (await this.own(db, d, ctx, f, E, today, now)).value;
      else out[id] = null;
    }
    return out;
  }

  /** One summed measure split by a key (method, hour, person, item, section, day), for a page's rows. */
  async split(
    ctx: Ctx,
    id: string,
    f: MeasureFilters,
    by: GroupBy,
    opts: { db?: Db; now?: Date; keyOf?: (key: string) => string } = {},
  ) {
    const d = this.def(id);
    if (d.kind !== 'sum') throw new NotFoundException(`${id} is not summed`);
    const E = await this.endsHour(ctx.organizationId);
    const today = businessDayOf(opts.now ?? new Date(), E);
    const r = await this.sumOf(opts.db ?? this.prisma, d.terms!, f, E, today, by);
    // A page may fold keys together (report 4 drops the verification); the adding stays here.
    const out = new Map<string, Decimal>();
    for (const p of r.by ?? []) {
      const k = opts.keyOf ? opts.keyOf(p.key) : p.key;
      out.set(k, (out.get(k) ?? ZERO).add(new Decimal(p.value ?? 0)));
    }
    return out;
  }

  /** Every summed measure, under the same filters: what a page reads in one call. */
  async many(
    ctx: Ctx,
    ids: string[],
    f: MeasureFilters,
    opts: { compare?: boolean; now?: Date } = {},
  ) {
    const out: Record<string, Answer> = {};
    for (const id of ids) out[id] = await this.figureOf(ctx, id, f, opts);
    return out;
  }

  assertPay(ctx: Ctx, d: MeasureDef) {
    if (d.pay && !(ctx.rights ?? []).includes(PAY_RIGHT))
      throw new ForbiddenException('Pay is shown only to whoever holds the pay right');
  }
}

function* runs(days: string[]): Generator<[string, string]> {
  if (!days.length) return;
  const s = [...days].sort();
  let a = s[0];
  let b = s[0];
  for (const d of s.slice(1)) {
    if (d === dayAdd(b, 1)) b = d;
    else {
      yield [a, b];
      a = b = d;
    }
  }
  yield [a, b];
}

function pct(sorted: Decimal[], p: number): Decimal | null {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

function shape(r: Record<string, unknown>): Row {
  const {
    fact,
    id,
    business_day,
    section_id,
    hour,
    person_id,
    item_id,
    method,
    bill_id,
    at,
    value,
    ...rest
  } = r;
  return {
    fact: String(fact ?? ''),
    id: String(id),
    businessDay: String(business_day ?? ''),
    sectionId: String(section_id ?? ''),
    hour: hour == null ? null : Number(hour),
    personId: String(person_id ?? ''),
    itemId: String(item_id ?? ''),
    method: String(method ?? ''),
    billId: bill_id == null ? null : String(bill_id),
    at: at == null ? null : new Date(at as string).toISOString(),
    value: value == null ? '0.00' : new Decimal(String(value)).toFixed(2),
    ...Object.fromEntries(
      Object.entries(rest).map(([k, v]) => [
        k.replace(/_(\w)/g, (_m, c) => c.toUpperCase()),
        v instanceof Object && 'toFixed' in (v as object) ? String(v) : v,
      ]),
    ),
  };
}

function row(fact: string, id: string, x: Partial<Row>): Row {
  return {
    fact,
    id,
    businessDay: '',
    sectionId: '',
    hour: null,
    personId: '',
    itemId: '',
    method: '',
    billId: null,
    at: null,
    value: '0.00',
    ...x,
  };
}

export { Fact };
export const MEASURE_DIMS = DIMS;
