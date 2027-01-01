import { Prisma } from '@prisma/client';
import { MeasureFilters, FilterDim, dayAdd } from './filters';

/**
 * T17 parts 4 and 5: the facts every money measure is summed from. Each source gives the same
 * columns, one row per fact, so a figure is the sum of its rows (`figureOf` = sum of `rowsFor`)
 * and the kept day totals are the same rows grouped (part 5).
 *
 * Dating (T17-D21, the code wins over 02's OM-2 where they differ): a line, a bill and a void are
 * dated by the business day stamped on their bill (`orders.trading_day`, OM-1); a payment by its
 * own stamped day, else its bill's; a refund by the business day it was completed on (L1 part 0,
 * as `GET /money/day-tax` dates it). Sales count lines of paid bills (a bill voided after it was
 * paid stays sold: its money back is a refund, T19 0b) and, while the day is open, the sent lines
 * of bills still open (T19 0a; the answer says how much of it is not paid yet). Day-tax counts
 * paid bills only. Times are Kampala's (UTC+3, no summer time) with the venue's
 * cut-off hour.
 */
export type Fact = 'LINE' | 'BILL' | 'PAYMENT' | 'REFUND' | 'VOID';
export const FACTS: Fact[] = ['LINE', 'BILL', 'PAYMENT', 'REFUND', 'VOID'];

export type Col =
  | 'net'
  | 'charged'
  | 'gross'
  | 'tax'
  | 'discounts'
  | 'cost'
  | 'amount'
  | 'qty'
  | 'count'
  | 'covers'
  | 'no_covers'
  | 'no_cost';
export const COLS: Col[] = [
  'net',
  'charged',
  'gross',
  'tax',
  'discounts',
  'cost',
  'amount',
  'qty',
  'count',
  'covers',
  'no_covers',
  'no_cost',
];

/** What each source can be filtered by. A payment belongs to no section. */
export const DIMS: Record<Fact, FilterDim[]> = {
  LINE: ['section', 'person', 'hour'],
  BILL: ['section', 'person', 'hour'],
  PAYMENT: ['person', 'hour'],
  REFUND: ['section', 'person', 'hour'],
  VOID: ['section', 'person', 'hour'],
};

/** The bill-size bands of `sales.by_bill_size`, VAT in. */
export const BILL_BANDS = [
  'under 20,000',
  '20,000 to 50,000',
  '50,000 to 100,000',
  '100,000 to 200,000',
  '200,000 and over',
];

/** Kampala's offset from UTC, in hours (no summer time). */
export const ZONE_HOURS = 3;

/** The UTC instant a business day starts at, with the venue's cut-off hour (as day-tax does). */
export function dayStart(day: string, endsHour: number): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) + (endsHour - ZONE_HOURS) * 3_600_000);
}

const exVat = (v: string, rate: string, _tax?: string) =>
  Prisma.raw(
    // To the whole shilling, as the bill's own tax is kept (610 on 4,000 at 18 %).
    `(CASE WHEN COALESCE(${rate}, 0) = 0 THEN ${v} ELSE round(${v} * 100 / (100 + ${rate}), 0) END)`,
  );

/**
 * T19 0b: a bill voided after it was paid stays sold on its own day; what it handed back is a
 * refund, shared over its lines with their tax, on the day it was handed back.
 */
export const SOLD_BILL = Prisma.raw(
  `(o.status = 'CLOSED' OR (o.status = 'VOIDED' AND EXISTS (SELECT 1 FROM refunds pv WHERE pv.order_id = o.id AND pv.metadata->>'postCloseVoid' = 'true')))`,
);

/**
 * T19 0a: while a day is open (no CLOSED business day for the bill's branch and day), a bill
 * still open counts too, by what was sent and not voided: the evening's figure, its change and
 * its forecast are tonight's, not only what has been paid. A closed day counts paid bills only
 * and does not change; day-tax counts paid bills only.
 */
export const OPEN_DAY_BILL = Prisma.raw(
  `(o.status NOT IN ('CLOSED', 'VOIDED') AND o.merged_into_order_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM business_days bd WHERE bd.branch_id = o.branch_id AND bd.day = o.trading_day AND bd.status IN ('CLOSED', 'SIGNED')))`,
);

/** One source's rows for the days and branches; the other filters are applied by `rowsSql`. */
export function inner(fact: Fact, f: MeasureFilters, endsHour: number): Prisma.Sql {
  const B = Prisma.join(f.branchIds);
  const lineNet = Prisma.raw('COALESCE(i.net_amount, i.payable - i.tax_amount, i.subtotal)');
  // What was given away on the line, before VAT: its share of a bill discount, or the whole line
  // when it went on the house. Gross = net + this, so a bill with no discount has gross = net.
  const lineOff = exVat(
    "(COALESCE(i.discount_share, 0) + CASE WHEN i.fate::text = 'ON_THE_HOUSE' THEN COALESCE(i.normal_price, i.price) * i.quantity ELSE 0 END)",
    'i.tax_rate_pct',
    'i.tax_amount',
  );
  switch (fact) {
    case 'LINE':
      return Prisma.sql`
        SELECT i.id, o.trading_day AS business_day, o.branch_id,
               COALESCE(i.made_section_id, '') AS section_id,
               EXTRACT(HOUR FROM COALESCE(i.sent_at, i.created_at) + interval '3 hours')::int AS hour,
               COALESCE(i.sent_by_id, o.user_id, '') AS person_id,
               COALESCE(i.menu_item_id, '') AS item_id,
               CASE WHEN COALESCE(o.guest_count, 0) > 0 THEN 'COVERS' ELSE 'NO_COVERS' END AS method,
               o.id AS bill_id, COALESCE(i.sent_at, i.created_at) AS at,
               ${lineNet}::numeric(18,2) AS net,
               COALESCE(i.payable, i.subtotal)::numeric(18,2) AS charged,
               (${lineNet} + ${lineOff})::numeric(18,2) AS gross,
               COALESCE(i.tax_amount, 0)::numeric(18,2) AS tax,
               ${lineOff}::numeric(18,2) AS discounts,
               COALESCE(i.cost_total, 0)::numeric(18,2) AS cost,
               0::numeric(18,2) AS amount, i.quantity::int AS qty, 1 AS count, 0 AS covers, 0 AS no_covers,
               (CASE WHEN i.cost_state::text = 'KNOWN' THEN 0 ELSE 1 END) AS no_cost,
               (o.tax_state::text = 'KEPT') AS kept, (i.cost_state::text = 'KNOWN') AS cost_known,
               ${SOLD_BILL} AS paid
          FROM order_items i JOIN orders o ON o.id = i.order_id
         WHERE o.branch_id IN (${B}) AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}
           AND i.voided_at IS NULL
           AND (${SOLD_BILL} OR (${OPEN_DAY_BILL} AND i.sent_at IS NOT NULL))`;
    case 'REFUND': {
      const from = dayStart(f.from, endsHour);
      const to = dayStart(dayAdd(f.to, 1), endsHour);
      return Prisma.sql`
        SELECT l.id, to_char(r.completed_at + make_interval(hours => ${ZONE_HOURS - endsHour}::int), 'YYYY-MM-DD') AS business_day,
               r.branch_id, COALESCE(i.made_section_id, '') AS section_id,
               EXTRACT(HOUR FROM r.completed_at + interval '3 hours')::int AS hour,
               COALESCE(r.created_by_id, '') AS person_id, COALESCE(i.menu_item_id, '') AS item_id,
               '' AS method, r.order_id AS bill_id, r.completed_at AS at,
               (l.amount - l.tax)::numeric(18,2) AS net, l.amount::numeric(18,2) AS charged,
               (l.amount - l.tax)::numeric(18,2) AS gross, l.tax::numeric(18,2) AS tax,
               0::numeric(18,2) AS discounts, 0::numeric(18,2) AS cost, l.amount::numeric(18,2) AS amount,
               l.quantity::int AS qty, 1 AS count, 0 AS covers, 0 AS no_covers, 0 AS no_cost,
               (o.tax_state::text = 'KEPT') AS kept, true AS cost_known, true AS paid
          FROM refund_lines l JOIN refunds r ON r.id = l.refund_id JOIN orders o ON o.id = r.order_id
          LEFT JOIN order_items i ON i.id = l.order_item_id
         WHERE r.branch_id IN (${B}) AND r.status = 'COMPLETED'
           AND r.completed_at >= ${from} AND r.completed_at < ${to}
        UNION ALL
        -- T17-D37: money handed back with no lines (a refund of an amount, a post-close void) is
        -- one row at its amount; no VAT goes back for it, as GET /api/money/day-tax gives none.
        SELECT r.id, to_char(r.completed_at + make_interval(hours => ${ZONE_HOURS - endsHour}::int), 'YYYY-MM-DD') AS business_day,
               r.branch_id, '' AS section_id,
               EXTRACT(HOUR FROM r.completed_at + interval '3 hours')::int AS hour,
               COALESCE(r.created_by_id, '') AS person_id, '' AS item_id,
               '' AS method, r.order_id AS bill_id, r.completed_at AS at,
               r.amount::numeric(18,2) AS net, r.amount::numeric(18,2) AS charged,
               r.amount::numeric(18,2) AS gross, 0::numeric(18,2) AS tax,
               0::numeric(18,2) AS discounts, 0::numeric(18,2) AS cost, r.amount::numeric(18,2) AS amount,
               0 AS qty, 1 AS count, 0 AS covers, 0 AS no_covers, 0 AS no_cost,
               (o.tax_state::text = 'KEPT') AS kept, true AS cost_known, true AS paid
          FROM refunds r JOIN orders o ON o.id = r.order_id
         WHERE r.branch_id IN (${B}) AND r.status = 'COMPLETED'
           AND r.completed_at >= ${from} AND r.completed_at < ${to}
           AND NOT EXISTS (SELECT 1 FROM refund_lines x WHERE x.refund_id = r.id)`;
    }
    case 'BILL':
      return Prisma.sql`
        SELECT o.id, o.trading_day AS business_day, o.branch_id,
               COALESCE((SELECT x.sold_section_id FROM order_items x
                          WHERE x.order_id = o.id AND x.voided_at IS NULL AND x.sold_section_id IS NOT NULL
                          ORDER BY x.created_at, x.id LIMIT 1), '') AS section_id,
               EXTRACT(HOUR FROM o.created_at + interval '3 hours')::int AS hour,
               COALESCE(o.user_id, '') AS person_id, COALESCE(o.table_id, '') AS item_id,
               CASE WHEN o.total < 20000 THEN ${BILL_BANDS[0]} WHEN o.total < 50000 THEN ${BILL_BANDS[1]}
                    WHEN o.total < 100000 THEN ${BILL_BANDS[2]} WHEN o.total < 200000 THEN ${BILL_BANDS[3]}
                    ELSE ${BILL_BANDS[4]} END AS method,
               o.id AS bill_id, o.created_at AS at,
               COALESCE((SELECT sum(COALESCE(x.net_amount, x.payable - x.tax_amount, x.subtotal)) FROM order_items x
                          WHERE x.order_id = o.id AND x.voided_at IS NULL
                            AND (${SOLD_BILL} OR x.sent_at IS NOT NULL)), 0)::numeric(18,2) AS net,
               (CASE WHEN ${SOLD_BILL} THEN o.total ELSE COALESCE((SELECT sum(COALESCE(x.payable, x.subtotal)) FROM order_items x
                          WHERE x.order_id = o.id AND x.voided_at IS NULL AND x.sent_at IS NOT NULL), 0) END)::numeric(18,2) AS charged,
               0::numeric(18,2) AS gross, 0::numeric(18,2) AS tax,
               0::numeric(18,2) AS discounts, 0::numeric(18,2) AS cost,
               (CASE WHEN ${SOLD_BILL} THEN o.total ELSE COALESCE((SELECT sum(COALESCE(x.payable, x.subtotal)) FROM order_items x
                          WHERE x.order_id = o.id AND x.voided_at IS NULL AND x.sent_at IS NOT NULL), 0) END)::numeric(18,2) AS amount,
               0 AS qty, 1 AS count, COALESCE(o.guest_count, 0)::int AS covers,
               CASE WHEN COALESCE(o.guest_count, 0) > 0 THEN 0 ELSE 1 END AS no_covers, 0 AS no_cost,
               (o.tax_state::text = 'KEPT') AS kept, true AS cost_known, ${SOLD_BILL} AS paid
          FROM orders o
         WHERE o.branch_id IN (${B}) AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}
           AND (${SOLD_BILL} OR (${OPEN_DAY_BILL} AND EXISTS (
                 SELECT 1 FROM order_items s WHERE s.order_id = o.id AND s.sent_at IS NOT NULL AND s.voided_at IS NULL)))`;
    case 'PAYMENT':
      return Prisma.sql`
        SELECT p.id, COALESCE(p.trading_day, o.trading_day) AS business_day, p.branch_id, '' AS section_id,
               EXTRACT(HOUR FROM COALESCE(p.posted_at, p.created_at) + interval '3 hours')::int AS hour,
               COALESCE(p.entered_by_id, '') AS person_id,
               COALESCE(p.momo_network::text, p.card_scheme::text, '') AS item_id,
               p.method::text || ':' || p.verification_status::text || ':' || p.status::text AS method,
               p.order_id AS bill_id, COALESCE(p.posted_at, p.created_at) AS at,
               0::numeric(18,2) AS net, 0::numeric(18,2) AS charged, 0::numeric(18,2) AS gross,
               0::numeric(18,2) AS tax, 0::numeric(18,2) AS discounts, 0::numeric(18,2) AS cost,
               p.amount::numeric(18,2) AS amount, 0 AS qty, 1 AS count, 0 AS covers, 0 AS no_covers, 0 AS no_cost,
               true AS kept, true AS cost_known, true AS paid
          FROM payments p LEFT JOIN orders o ON o.id = p.order_id
         WHERE p.branch_id IN (${B})
           AND ((p.trading_day >= ${f.from} AND p.trading_day <= ${f.to})
             OR (p.trading_day IS NULL AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}))`;
    case 'VOID':
      return Prisma.sql`
        SELECT i.id, o.trading_day AS business_day, o.branch_id,
               COALESCE(i.made_section_id, '') AS section_id,
               EXTRACT(HOUR FROM COALESCE(i.voided_at, ov.at) + interval '3 hours')::int AS hour,
               COALESCE(i.voided_by_id, ov.by_id, '') AS person_id, COALESCE(i.menu_item_id, '') AS item_id,
               (CASE WHEN EXISTS (SELECT 1 FROM bill_prints bp WHERE bp.order_id = o.id AND bp.created_at < COALESCE(i.voided_at, ov.at))
                     THEN 'PRINTED' ELSE 'SENT' END)
                 || ':' || (CASE WHEN COALESCE(i.was_made, false) THEN 'MADE' ELSE 'NOT_MADE' END) AS method,
               o.id AS bill_id, COALESCE(i.voided_at, ov.at) AS at,
               ${exVat('i.subtotal', 'i.tax_rate_pct', 'i.tax_amount')}::numeric(18,2) AS net,
               i.subtotal::numeric(18,2) AS charged, ${exVat('i.subtotal', 'i.tax_rate_pct', 'i.tax_amount')}::numeric(18,2) AS gross,
               0::numeric(18,2) AS tax, 0::numeric(18,2) AS discounts, COALESCE(i.cost_total, 0)::numeric(18,2) AS cost,
               i.subtotal::numeric(18,2) AS amount, i.quantity::int AS qty, 1 AS count, 0 AS covers, 0 AS no_covers, 0 AS no_cost,
               true AS kept, true AS cost_known, true AS paid
          FROM order_items i JOIN orders o ON o.id = i.order_id
          -- A whole bill voided after sending: its sent lines are voided with it, at the time and
          -- by the person its ORDER_VOIDED trail line names (orders keep no void time of their own).
          LEFT JOIN LATERAL (
            SELECT a.created_at AS at, a.actor_user_id AS by_id FROM audit_logs a
             WHERE o.status = 'VOIDED' AND a.action = 'ORDER_VOIDED' AND a.entity_id = o.id
             ORDER BY a.created_at DESC LIMIT 1) ov ON true
         WHERE o.branch_id IN (${B}) AND o.trading_day >= ${f.from} AND o.trading_day <= ${f.to}
           AND i.sent_at IS NOT NULL
           AND (i.voided_at IS NOT NULL OR (o.status = 'VOIDED' AND ov.at IS NOT NULL))`;
  }
}

/** A source's rows under every filter: the one place the five filters are applied. */
export function rowsSql(fact: Fact, f: MeasureFilters, endsHour: number): Prisma.Sql {
  const w: Prisma.Sql[] = [Prisma.sql`true`];
  if (f.sectionId) w.push(Prisma.sql`r.section_id = ${f.sectionId}`);
  if (f.personId) w.push(Prisma.sql`r.person_id = ${f.personId}`);
  if (f.hour != null) w.push(Prisma.sql`r.hour = ${f.hour}`);
  if (f.upToMinute != null)
    w.push(
      Prisma.sql`EXTRACT(EPOCH FROM (r.at + interval '3 hours') - (r.business_day::date + make_interval(hours => ${endsHour}::int))) / 60 <= ${f.upToMinute}`,
    );
  return Prisma.sql`SELECT ${fact}::text AS fact, r.* FROM (${inner(fact, f, endsHour)}) r WHERE ${Prisma.join(w, ' AND ')}`;
}

/** The same filters over the kept totals (part 5). `upToMinute` cannot be read from them. */
export function keptWhere(f: MeasureFilters, days: string[]): Prisma.Sql {
  const w: Prisma.Sql[] = [
    Prisma.sql`t.branch_id IN (${Prisma.join(f.branchIds)})`,
    Prisma.sql`t.business_day IN (${Prisma.join(days)})`,
  ];
  if (f.sectionId) w.push(Prisma.sql`t.section_id = ${f.sectionId}`);
  if (f.personId) w.push(Prisma.sql`t.person_id = ${f.personId}`);
  if (f.hour != null) w.push(Prisma.sql`t.hour = ${f.hour}`);
  return Prisma.join(w, ' AND ');
}
