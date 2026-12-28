import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { businessDayOf } from '../approval-requests/business-day';
import { CostService } from './cost.service';

type Ctx = { organizationId: string; branchId: string };
type Row = Record<string, string | number | null>;

export interface ReportAnswer {
  report: string;
  number: number;
  title: string;
  question: string;
  branchId: string;
  from: string;
  to: string;
  window: { start: string; end: string };
  columns: string[];
  rows: Row[];
  totals: Row;
  notes: string[];
}

const KAMPALA_MS = 3 * 3600_000;
/** RF S3: money taken, in every report: a payment later refunded was still taken. */
const TAKEN_STATUSES: ('COMPLETED' | 'REFUNDED')[] = ['COMPLETED', 'REFUNDED'];
/**
 * RF S18: waste is WASTE and REMAKE as before, plus stock lost between stores (a MISSING movement
 * with reason TRANSIT_LOSS). A MISSING take-out by hand stays out, as it was before T15: it opens
 * a count task and an alert, and is not called waste until the count says so.
 */
const WASTE_WHERE: Prisma.StockMovementWhereInput[] = [
  { type: { in: ['WASTE', 'REMAKE'] } },
  { type: 'MISSING', reason: 'TRANSIT_LOSS' },
];
const money = (d: Decimal | number | string | null | undefined) =>
  new Decimal(d ?? 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
const sum = (xs: (Decimal | number | string | null | undefined)[]) =>
  xs.reduce<Decimal>((s, x) => s.add(new Decimal(x ?? 0)), new Decimal(0));
/** part of whole as a percentage with two places, '0.00' when there is no whole (counts, not money). */
const percent = (part: number, whole: number) =>
  whole > 0
    ? new Decimal(part).div(whole).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)
    : '0.00';

/**
 * The 24 reports of docs/direction/05-reports.md: key, number, title, the question, who reads;
 * then 25 to 29, ported in K4 from the old reports module. Those five are `undrawn`: they answer
 * at GET /api/report-book/:key, and the list keeps them apart until their screens are drawn.
 */
export const REPORTS: {
  key: string;
  number: number;
  title: string;
  question: string;
  key2: string;
  undrawn?: true;
}[] = [
  {
    key: 'day',
    number: 1,
    title: 'Day report',
    question: 'What did we sell, how was it paid, what went wrong today?',
    key2: 'pos:approvals:answer-manager',
  },
  {
    key: 'till',
    number: 2,
    title: 'Till report',
    question: 'Does the drawer match?',
    key2: 'pos:reports:cash-variance:generate',
  },
  {
    key: 'sales-by-item',
    number: 3,
    title: 'Sales by item and group',
    question: 'What sells, what does not',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'sales-by-hour',
    number: 4,
    title: 'Sales by hour',
    question: 'When are we busy',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'sales-by-waiter',
    number: 5,
    title: 'Sales by waiter',
    question: 'Who sold what; tables, average bill',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'payments-by-method',
    number: 6,
    title: 'Payments by method',
    question: 'Cash, mobile money, card; pending and failed',
    key2: 'pos:reports:payment-mix:generate',
  },
  {
    key: 'voids',
    number: 7,
    title: 'Voids',
    question: 'What was voided, by whom, why, made or not, value',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'discounts',
    number: 8,
    title: 'Discounts and on the house',
    question: 'Who gave what away, with which reason',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'refunds',
    number: 9,
    title: 'Refunds and reopened bills',
    question: 'Money that went back',
    key2: 'pos:reports:refunds:generate',
  },
  {
    key: 'exceptions',
    number: 10,
    title: 'Exceptions',
    question:
      'Price changes, open items, drawer opened with no sale, bills changed after printing, reprints, walk-outs',
    key2: 'pos:approvals:answer-manager',
  },
  {
    key: 'approvals',
    number: 11,
    title: 'Approvals log',
    question: 'Who asked, who answered, how long it took',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'ticket-times',
    number: 12,
    title: 'Ticket times',
    question: 'How long food and drinks take, by station and hour; how many late',
    key2: 'pos:dash:manager:read',
  },
  {
    key: 'sold-out',
    number: 13,
    title: 'Sold-out log',
    question: 'What ran out, from when to when, and the sales it probably cost',
    key2: 'pos:stock:read',
  },
  {
    key: 'stock-on-hand',
    number: 14,
    title: 'Stock on hand',
    question: 'What is in each store and what it is worth',
    key2: 'pos:stock:read',
  },
  {
    key: 'to-buy',
    number: 15,
    title: 'Low stock and To buy',
    question: 'What to order now',
    key2: 'pos:stock:read',
  },
  {
    key: 'stock-movements',
    number: 16,
    title: 'Stock movements',
    question: 'Everything in and out for one item',
    key2: 'pos:stock:read',
  },
  {
    key: 'requests',
    number: 17,
    title: 'Requests',
    question: 'Asked, issued, received, short, how long each took',
    key2: 'pos:stock:read',
  },
  {
    key: 'waste',
    number: 18,
    title: 'Waste by reason',
    question: 'What we threw away, why, what it cost; most wasted first',
    key2: 'pos:stock:read',
  },
  {
    key: 'staff-meals',
    number: 19,
    title: 'Staff meals',
    question: 'What staff ate and its cost',
    key2: 'pos:stock:read',
  },
  {
    key: 'count-differences',
    number: 20,
    title: 'Count differences',
    question: "What the count found against the books, with the manager's note",
    key2: 'pos:reports:stock-variance:generate',
  },
  {
    key: 'used-against-sold',
    number: 21,
    title: 'Used against sold',
    question: 'What the recipes say we should have used, against what left the store',
    key2: 'pos:reports:stock-variance:generate',
  },
  {
    key: 'cost-and-margin',
    number: 22,
    title: 'Cost and margin',
    question: 'Cost, price and margin per item; items with no cost',
    key2: 'pos:cost:read',
  },
  {
    key: 'purchases',
    number: 23,
    title: 'Purchases',
    question: 'What was bought, from whom, price changes',
    key2: 'pos:purchasing:read',
  },
  {
    key: 'bookings',
    number: 24,
    title: 'Bookings',
    question: 'Seated, no-shows, cancelled, deposits',
    key2: 'pos:dash:manager:read',
  },
  // K4 part 4: ported from the old reports module, each on the right its old route asked for.
  {
    key: 'event-summary',
    number: 25,
    title: 'Event summary',
    question: 'Each event made in the range: capacity, sold, checked in',
    key2: 'pos:reports:event-summary:generate',
    undrawn: true,
  },
  {
    key: 'event-bookings',
    number: 26,
    title: 'Event bookings',
    question: 'Every event booking made: tickets, value, deposit, status',
    key2: 'pos:reports:events:generate',
    undrawn: true,
  },
  {
    key: 'event-check-ins',
    number: 27,
    title: 'Event check-ins',
    question: 'Every check-in at the door, let in, refused or a second scan',
    key2: 'pos:reports:events:generate',
    undrawn: true,
  },
  {
    key: 'reservation-deposits',
    number: 28,
    title: 'Reservation deposits',
    question: 'Every deposit recorded, its amount and what became of it',
    key2: 'pos:reports:reservations:generate',
    undrawn: true,
  },
  {
    key: 'no-shows',
    number: 29,
    title: 'No-shows',
    question: 'Who booked and never came, the guests and the deposits held',
    key2: 'pos:reports:reservations:generate',
    undrawn: true,
  },
];

const COST_MASKED = new Set([
  'stock-on-hand',
  'stock-movements',
  'waste',
  'staff-meals',
  'requests',
  // T13 (RT9 F18): a delivery's cost per unit and value are cost too.
  'purchases',
]);

/** Exception events (report 10): audit actions that bend a rule, each with who and why. */
export const EXCEPTION_ACTIONS = [
  'LINE_PRICE_CHANGED',
  'OPEN_ITEM_ADDED',
  'ON_THE_HOUSE',
  'STAFF_MEAL_GIVEN',
  'DRAWER_OPENED_NO_SALE',
  'ORDER_WALKED_OUT',
  'PAYMENT_METHOD_CHANGED',
  'PAYMENT_PENDING_SETTLED',
  'BILL_REPRINTED',
  'BILL_CHANGED_AFTER_PRINT',
  'ORDER_CARRIED_OVER',
  'SERVICE_CHARGE_REMOVED',
  'HAPPY_HOUR_PRICE',
  'ORDER_SPLIT_BY_GUEST',
  'TIP_RECORDED',
];

/**
 * T9 phase 4 — the report book (05-reports.md). Every report has a date range (business days),
 * a branch (the caller's), CSV, and is built only from events: a number with no events behind
 * it is left out and named in `notes`, never estimated.
 */
@Injectable()
export class ReportBookService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cost: CostService,
  ) {}

  list() {
    const entry = ({ key, number, title, question, key2 }: (typeof REPORTS)[number]) => ({
      key,
      number,
      title,
      question,
      right: key2,
    });
    return {
      reports: REPORTS.filter((r) => !r.undrawn).map(entry),
      undrawn: REPORTS.filter((r) => r.undrawn).map(entry),
    };
  }

  private async endsHour(ctx: Ctx) {
    const s = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { businessDayEndsHour: true },
    });
    return s?.businessDayEndsHour ?? 5;
  }

  /** A business day D runs from D at the venue's hour (Kampala) to D+1 at that hour. */
  static dayStart(day: string, endsHour: number) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new BadRequestException('Days are YYYY-MM-DD');
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, endsHour) - KAMPALA_MS);
  }

  async window(ctx: Ctx, from?: string, to?: string) {
    const h = await this.endsHour(ctx);
    const today = businessDayOf(new Date(), h);
    const f = from || today;
    const t = to || f;
    if (t < f) throw new BadRequestException('to is before from');
    const start = ReportBookService.dayStart(f, h);
    const end = new Date(ReportBookService.dayStart(t, h).getTime() + 24 * 3600_000);
    return { from: f, to: t, start, end, endsHour: h };
  }

  async run(
    ctx: Ctx,
    key: string,
    q: { from?: string; to?: string; inventoryItemId?: string },
    permissions?: string[],
  ) {
    const meta = REPORTS.find((r) => r.key === key);
    if (!meta) throw new NotFoundException(`No report "${key}"`);
    const w = await this.window(ctx, q.from, q.to);
    const range = { gte: w.start, lt: w.end };
    const b = { branchId: ctx.branchId };
    const notes: string[] = [];
    let columns: string[] = [];
    let rows: Row[] = [];
    let totals: Row = {};

    switch (key) {
      case 'day': {
        const d = await this.dayFigures(ctx, w.start, w.end);
        columns = ['figure', 'value'];
        rows = Object.entries(d).map(([figure, value]) => ({ figure, value }));
        totals = d;
        break;
      }
      case 'till': {
        const tills = await this.prisma.tillSession.findMany({
          where: { ...b, openedAt: range },
          include: { cashMovements: true },
          orderBy: { openedAt: 'asc' },
        });
        const noSale = await this.prisma.auditLog.findMany({
          where: { action: 'DRAWER_OPENED_NO_SALE', entityId: { in: tills.map((t) => t.id) } },
          select: { entityId: true },
        });
        columns = [
          'tillCode',
          'openedAt',
          'status',
          'float',
          'cashIn',
          'paidOut',
          'dropped',
          'expected',
          'counted',
          'difference',
          'signedOffById',
          'noSaleOpenings',
        ];
        rows = tills.map((t) => ({
          tillCode: t.tillCode,
          openedAt: t.openedAt.toISOString(),
          status: t.status,
          float: money(t.openingFloat),
          cashIn: money(
            sum(t.cashMovements.filter((m) => m.type === 'PAID_IN').map((m) => m.amount)),
          ),
          paidOut: money(
            sum(
              t.cashMovements
                .filter((m) => m.type === 'PAID_OUT' || m.type === 'REFUND_PAYOUT')
                .map((m) => m.amount),
            ),
          ),
          dropped: money(
            sum(
              t.cashMovements
                .filter((m) => m.type === 'SAFE_DROP' || m.type === 'CASH_PICKUP')
                .map((m) => m.amount),
            ),
          ),
          expected: money(t.expectedCash),
          counted: t.countedCash === null ? null : money(t.countedCash),
          difference: t.variance === null ? null : money(t.variance),
          signedOffById: t.varianceSignedOffById,
          noSaleOpenings: noSale.filter((a) => a.entityId === t.id).length,
        }));
        totals = {
          tills: rows.length,
          difference: money(sum(rows.map((r) => r.difference as string))),
        };
        break;
      }
      case 'sales-by-item':
      case 'sales-by-hour': {
        const lines = await this.prisma.orderItem.findMany({
          where: { sentAt: range, voidedAt: null, order: { ...b, status: { not: 'VOIDED' } } },
          include: { menuItem: { select: { name: true, category: { select: { name: true } } } } },
        });
        const groups = new Map<string, { qty: number; value: Decimal; group?: string }>();
        for (const l of lines) {
          const k =
            key === 'sales-by-item'
              ? l.menuItem.name
              : String(new Date(l.sentAt!.getTime() + KAMPALA_MS).getUTCHours()).padStart(2, '0') +
                ':00';
          const g = groups.get(k) ?? {
            qty: 0,
            value: new Decimal(0),
            group: l.menuItem.category?.name,
          };
          g.qty += l.quantity;
          g.value = g.value.add(l.subtotal);
          groups.set(k, g);
        }
        columns =
          key === 'sales-by-item'
            ? ['item', 'group', 'quantity', 'value']
            : ['hour', 'quantity', 'value'];
        rows = [...groups.entries()]
          .sort((a, b2) =>
            key === 'sales-by-item' ? b2[1].value.cmp(a[1].value) : a[0].localeCompare(b2[0]),
          )
          .map(
            ([k, g]): Row =>
              key === 'sales-by-item'
                ? { item: k, group: g.group ?? null, quantity: g.qty, value: money(g.value) }
                : { hour: k, quantity: g.qty, value: money(g.value) },
          );
        totals = {
          quantity: lines.reduce((s, l) => s + l.quantity, 0),
          value: money(sum(lines.map((l) => l.subtotal))),
        };
        notes.push('Sent lines, not voided, at their line price (before bill-level discounts).');
        break;
      }
      case 'sales-by-waiter': {
        // RF S3: "taken" means one thing in every report: payments COMPLETED or REFUNDED in the
        // range (TAKEN_STATUSES), whatever became of the bill afterwards, as the day's paidTotal
        // and payments-by-method's taken count it. Refunds made in the range are their own
        // column, and net = value − refunded.
        const orders = await this.prisma.order.findMany({
          where: {
            ...b,
            payments: { some: { status: { in: TAKEN_STATUSES }, createdAt: range } },
          },
          include: {
            user: { select: { firstName: true, lastName: true } },
            // T13 (RT9 F18): what was paid in this range, not the whole bill in every range
            // that holds one of its payments.
            payments: {
              where: { status: { in: TAKEN_STATUSES }, createdAt: range },
              select: { amount: true },
            },
            refunds: {
              where: { status: 'COMPLETED', createdAt: range },
              select: { amount: true },
            },
          },
        });
        const by = new Map<
          string,
          { name: string; bills: number; tables: Set<string>; value: Decimal; refunded: Decimal }
        >();
        for (const o of orders) {
          const g = by.get(o.userId) ?? {
            name: `${o.user.firstName} ${o.user.lastName?.[0] ?? ''}.`.trim(),
            bills: 0,
            tables: new Set(),
            value: new Decimal(0),
            refunded: new Decimal(0),
          };
          g.bills++;
          if (o.tableId) g.tables.add(o.tableId);
          g.value = g.value.add(sum(o.payments.map((p) => p.amount)));
          g.refunded = g.refunded.add(sum(o.refunds.map((r) => r.amount)));
          by.set(o.userId, g);
        }
        columns = ['waiter', 'bills', 'tables', 'value', 'averageBill', 'refunded', 'net'];
        rows = [...by.entries()].map(([, g]) => ({
          waiter: g.name,
          bills: g.bills,
          tables: g.tables.size,
          value: money(g.value),
          averageBill: money(g.value.div(g.bills)),
          refunded: money(g.refunded),
          net: money(g.value.sub(g.refunded)),
        }));
        const value = sum(orders.flatMap((o) => o.payments.map((p) => p.amount)));
        const refunded = sum(orders.flatMap((o) => o.refunds.map((r) => r.amount)));
        totals = {
          bills: orders.length,
          value: money(value),
          refunded: money(refunded),
          net: money(value.sub(refunded)),
        };
        notes.push(
          "Value is what was taken in the range (the day report's paidTotal); refunds made in the range are apart, and net is value less refunds.",
        );
        break;
      }
      case 'payments-by-method': {
        const pays = await this.prisma.payment.findMany({ where: { ...b, createdAt: range } });
        const by = new Map<string, { n: number; value: Decimal }>();
        for (const p of pays) {
          const k = `${p.method}|${p.status}`;
          const g = by.get(k) ?? { n: 0, value: new Decimal(0) };
          g.n++;
          g.value = g.value.add(p.amount);
          by.set(k, g);
        }
        columns = ['method', 'status', 'count', 'value'];
        rows = [...by.entries()].sort().map(([k, g]) => {
          const [method, status] = k.split('|');
          return { method, status, count: g.n, value: money(g.value) };
        });
        totals = {
          completed: money(sum(pays.filter((p) => p.status === 'COMPLETED').map((p) => p.amount))),
          // T13 (RT9 F18, additive): everything taken in the range, as the day report's
          // paidTotal counts it (a payment later refunded was still taken; refunds are apart).
          taken: money(
            sum(
              pays
                .filter((p) => (TAKEN_STATUSES as string[]).includes(p.status))
                .map((p) => p.amount),
            ),
          ),
        };
        break;
      }
      case 'voids': {
        const lines = await this.prisma.orderItem.findMany({
          where: { voidedAt: range, order: b },
          include: { menuItem: { select: { name: true } } },
          orderBy: { voidedAt: 'asc' },
        });
        // T13 (RT9 F18): a whole bill voided after sending voids its live sent lines too (the
        // void marks only the order): they are listed at the order's void time.
        const voidedOrders = await this.prisma.auditLog.findMany({
          where: {
            action: 'ORDER_VOIDED',
            createdAt: range,
            metadata: { path: ['branchId'], equals: ctx.branchId },
          },
          select: { entityId: true, createdAt: true, actorUserId: true, metadata: true },
        });
        if (voidedOrders.length > 0) {
          const whole = await this.prisma.orderItem.findMany({
            where: {
              orderId: { in: voidedOrders.map((v) => v.entityId!).filter(Boolean) },
              voidedAt: null,
              sentAt: { not: null },
            },
            include: { menuItem: { select: { name: true } } },
          });
          const at = new Map(voidedOrders.map((v) => [v.entityId, v]));
          for (const l of whole) {
            const v = at.get(l.orderId)!;
            lines.push({
              ...l,
              voidedAt: v.createdAt,
              voidedById: v.actorUserId,
              voidReason: ((v.metadata ?? {}) as { reason?: string }).reason ?? 'ORDER_VOIDED',
              voidNote: 'whole bill voided',
            } as (typeof lines)[number]);
          }
        }
        columns = [
          'at',
          'item',
          'quantity',
          'value',
          'reason',
          'note',
          'made',
          'byUserId',
          'orderId',
        ];
        rows = lines.map((l) => ({
          at: l.voidedAt!.toISOString(),
          item: l.menuItem.name,
          quantity: l.quantity,
          value: money(l.subtotal),
          reason: l.voidReason,
          note: l.voidNote,
          made: l.wasMade === null ? null : l.wasMade ? 'yes' : 'no',
          byUserId: l.voidedById,
          orderId: l.orderId,
        }));
        totals = { lines: rows.length, value: money(sum(lines.map((l) => l.subtotal))) };
        break;
      }
      case 'discounts': {
        const ds = await this.prisma.discount.findMany({
          where: { ...b, createdAt: range },
          orderBy: { createdAt: 'asc' },
          include: { order: { select: { subtotal: true } } },
        });
        // T13 (RT9 F18, additive): `amount` is the shillings taken off (a percentage is worked
        // out on the bill's subtotal, capped at it); `value` stays what was asked.
        const off = (d: (typeof ds)[number]) =>
          d.type === 'PERCENTAGE'
            ? Decimal.min(
                new Decimal(d.order.subtotal).mul(d.value).div(100),
                new Decimal(d.order.subtotal),
              )
            : Decimal.min(new Decimal(d.value), new Decimal(d.order.subtotal));
        columns = [
          'at',
          'type',
          'value',
          'amount',
          'reason',
          'status',
          'byUserId',
          'approvedById',
          'orderId',
        ];
        rows = ds.map((d) => ({
          at: d.createdAt.toISOString(),
          type: d.type,
          value: money(d.value),
          amount: money(off(d)),
          reason: d.reason,
          status: d.status,
          byUserId: d.createdById,
          approvedById: d.approvedById,
          orderId: d.orderId,
        }));
        const comps = await this.prisma.auditLog.findMany({
          where: {
            action: { in: ['ON_THE_HOUSE', 'STAFF_MEAL_GIVEN'] },
            createdAt: range,
            metadata: { path: ['branchId'], equals: ctx.branchId },
          },
        });
        for (const c of comps) {
          const m = (c.metadata ?? {}) as Record<string, unknown>;
          rows.push({
            at: c.createdAt.toISOString(),
            type: c.action,
            value: money(m.value as string),
            reason: (m.reason as string) ?? null,
            status: 'GIVEN',
            byUserId: c.actorUserId,
            approvedById: null,
            orderId: (m.orderId as string) ?? null,
          });
        }
        totals = { entries: rows.length };
        break;
      }
      case 'refunds': {
        const rs = await this.prisma.refund.findMany({
          where: { ...b, createdAt: range },
          orderBy: { createdAt: 'asc' },
        });
        columns = [
          'at',
          'amount',
          'reason',
          'status',
          'byUserId',
          'approvedById',
          'orderId',
          'paymentId',
        ];
        rows = rs.map((r) => ({
          at: r.createdAt.toISOString(),
          amount: money(r.amount),
          reason: r.reason,
          status: r.status,
          byUserId: r.createdById,
          approvedById: r.approvedById,
          orderId: r.orderId,
          paymentId: r.paymentId,
        }));
        totals = {
          refunded: money(sum(rs.filter((r) => r.status === 'COMPLETED').map((r) => r.amount))),
        };
        notes.push(
          'Reopened bills: there is no reopen action yet (07, Sensitive actions); none can appear.',
        );
        break;
      }
      case 'exceptions': {
        const ev = await this.prisma.auditLog.findMany({
          where: {
            action: { in: EXCEPTION_ACTIONS },
            createdAt: range,
            metadata: { path: ['branchId'], equals: ctx.branchId },
          },
          include: { actor: { select: { firstName: true, lastName: true } } },
          orderBy: { createdAt: 'asc' },
        });
        columns = ['at', 'what', 'who', 'why', 'value', 'approvedById', 'orderId', 'detail'];
        rows = ev.map((e) => {
          const m = (e.metadata ?? {}) as Record<string, unknown>;
          return {
            at: e.createdAt.toISOString(),
            what: e.action,
            who: e.actor ? `${e.actor.firstName} ${e.actor.lastName?.[0] ?? ''}.`.trim() : null,
            why: (m.reason as string) ?? null,
            value: m.value !== undefined ? money(m.value as string) : null,
            approvedById: (m.approvedById as string) ?? null,
            orderId: (m.orderId as string) ?? e.entityId ?? null,
            detail: JSON.stringify(m.detail ?? {}),
          };
        });
        // Venue money settings (service charge, tips) are organisation-wide rows: listed too.
        const set = await this.prisma.auditLog.findMany({
          where: {
            action: 'ORG_SETTINGS_UPDATED',
            createdAt: range,
            metadata: { path: ['orgId'], equals: ctx.organizationId },
          },
          include: { actor: { select: { firstName: true, lastName: true } } },
          orderBy: { createdAt: 'asc' },
        });
        for (const e of set) {
          const fields = (((e.metadata ?? {}) as any).fields ?? []) as string[];
          const moneyFields = fields.filter((f) =>
            ['serviceChargePct', 'tipsAtPayment', 'openItemCap'].includes(f),
          );
          if (!moneyFields.length) continue;
          rows.push({
            at: e.createdAt.toISOString(),
            what: 'MONEY_SETTING_CHANGED',
            who: e.actor ? `${e.actor.firstName} ${e.actor.lastName?.[0] ?? ''}.`.trim() : null,
            why: null,
            value: null,
            approvedById: null,
            orderId: null,
            detail: JSON.stringify({ fields: moneyFields }),
          });
        }
        rows.sort((a, b2) => String(a.at).localeCompare(String(b2.at)));
        totals = { exceptions: rows.length };
        notes.push(
          'Bill reprints and bills changed after printing wait for a bill-print event (E4); none can appear yet.',
        );
        break;
      }
      case 'approvals': {
        const rs = await this.prisma.approvalRequest.findMany({
          where: { ...b, requestedAt: range },
          orderBy: { requestedAt: 'asc' },
        });
        columns = [
          'askedAt',
          'kind',
          'level',
          'summary',
          'askedBy',
          'status',
          'answeredBy',
          'via',
          'waitSeconds',
          'climbed',
        ];
        rows = rs.map((r) => ({
          askedAt: r.requestedAt.toISOString(),
          kind: r.kind,
          level: r.level,
          summary: r.summary,
          askedBy: r.requestedById,
          status: r.status,
          answeredBy: r.decidedById,
          via: r.decidedVia,
          waitSeconds: r.decidedAt
            ? Math.round((r.decidedAt.getTime() - r.requestedAt.getTime()) / 1000)
            : null,
          climbed: r.climbedAt ? 'yes' : 'no',
        }));
        totals = { requests: rows.length };
        break;
      }
      case 'ticket-times': {
        const late = 15;
        const ts = await this.prisma.kdsTicket.findMany({
          where: { ...b, startedAt: range, readyAt: { not: null } },
        });
        const by = new Map<string, { n: number; secs: number; late: number }>();
        for (const t of ts) {
          const hour = String(new Date(t.startedAt.getTime() + KAMPALA_MS).getUTCHours()).padStart(
            2,
            '0',
          );
          const k = `${t.station}|${hour}:00`;
          const secs = (t.readyAt!.getTime() - t.startedAt.getTime()) / 1000;
          const g = by.get(k) ?? { n: 0, secs: 0, late: 0 };
          g.n++;
          g.secs += secs;
          if (secs > late * 60) g.late++;
          by.set(k, g);
        }
        columns = ['station', 'hour', 'tickets', 'averageMinutes', 'late'];
        rows = [...by.entries()].sort().map(([k, g]) => {
          const [station, hour] = k.split('|');
          return {
            station,
            hour,
            tickets: g.n,
            averageMinutes: Math.round((g.secs / g.n / 60) * 10) / 10,
            late: g.late,
          };
        });
        totals = { tickets: ts.length };
        notes.push(
          `"Late" is more than ${late} minutes from sent to ready; a red time per station is a later setting (U5).`,
        );
        break;
      }
      case 'sold-out': {
        const logs = await this.prisma.menuAvailabilityLog.findMany({
          where: {
            ...b,
            createdAt: { lt: w.end },
            change: { in: ['SOLD_OUT', 'AVAILABLE', 'RESET'] },
          },
          orderBy: { createdAt: 'asc' },
        });
        const names = new Map(
          (
            await this.prisma.menuItem.findMany({
              where: { id: { in: [...new Set(logs.map((l) => l.menuItemId))] } },
              select: { id: true, name: true },
            })
          ).map((m) => [m.id, m.name]),
        );
        const open = new Map<string, Date>();
        rows = [];
        for (const l of logs) {
          if (l.change === 'SOLD_OUT') open.set(l.menuItemId, l.createdAt);
          else if (open.has(l.menuItemId)) {
            const from = open.get(l.menuItemId)!;
            open.delete(l.menuItemId);
            if (l.createdAt >= w.start)
              rows.push({
                item: names.get(l.menuItemId) ?? l.menuItemId,
                from: from.toISOString(),
                to: l.createdAt.toISOString(),
                salesProbablyLost: null,
              });
          }
        }
        for (const [id, from] of open)
          rows.push({
            item: names.get(id) ?? id,
            from: from.toISOString(),
            to: null,
            salesProbablyLost: null,
          });
        columns = ['item', 'from', 'to', 'salesProbablyLost'];
        totals = { times: rows.length };
        const first = await this.prisma.orderItem.findFirst({
          where: { order: b, sentAt: { not: null } },
          orderBy: { sentAt: 'asc' },
          select: { sentAt: true },
        });
        const weeks = first ? (Date.now() - first.sentAt!.getTime()) / (7 * 24 * 3600_000) : 0;
        notes.push(
          weeks >= 4
            ? 'salesProbablyLost is an ESTIMATE (usual sales of that item at that hour over four weeks); not yet computed here.'
            : 'salesProbablyLost is an estimate and stays empty until four weeks of sales exist.',
        );
        break;
      }
      case 'stock-on-hand':
      case 'to-buy': {
        const levels = await this.prisma.storeLevel.findMany({
          where: {
            storeId: {
              in: (await this.prisma.store.findMany({ where: b, select: { id: true } })).map(
                (s) => s.id,
              ),
            },
          },
        });
        const stores = new Map(
          (await this.prisma.store.findMany({ where: b })).map((s) => [s.id, s]),
        );
        const items = new Map(
          (
            await this.prisma.inventoryItem.findMany({
              where: b,
              select: { id: true, name: true, costPerBase: true },
            })
          ).map((i) => [i.id, i]),
        );
        const pick =
          key === 'to-buy'
            ? levels.filter((l) => l.minimum !== null && l.onHand < l.minimum)
            : levels;
        columns =
          key === 'to-buy'
            ? ['store', 'item', 'onHand', 'minimum', 'fillTo', 'need']
            : ['store', 'item', 'onHand', 'value'];
        rows = pick.map((l): Row => {
          const it = items.get(l.inventoryItemId);
          return key === 'to-buy'
            ? {
                store: stores.get(l.storeId)?.name ?? l.storeId,
                item: it?.name ?? l.inventoryItemId,
                onHand: l.onHand,
                minimum: l.minimum,
                fillTo: l.fillTo,
                need: Math.max(0, (l.fillTo ?? l.minimum ?? 0) - l.onHand),
              }
            : {
                store: stores.get(l.storeId)?.name ?? l.storeId,
                item: it?.name ?? l.inventoryItemId,
                onHand: l.onHand,
                value: money(new Decimal(it?.costPerBase ?? 0).mul(l.onHand)),
              };
        });
        totals =
          key === 'to-buy'
            ? { lines: rows.length }
            : { value: money(sum(rows.map((r) => r.value as string))) };
        notes.push(
          'Amounts are whole base units (grams, millilitres, thousandths of a piece). On hand is now, not at the end of the range.',
        );
        break;
      }
      case 'stock-movements':
      case 'waste':
      case 'staff-meals': {
        const types =
          key === 'waste'
            ? ['WASTE', 'REMAKE']
            : key === 'staff-meals'
              ? ['STAFF_MEAL']
              : undefined;
        if (key === 'stock-movements' && !q.inventoryItemId)
          throw new BadRequestException('Name the item: ?inventoryItemId=');
        const mv = await this.prisma.stockMovement.findMany({
          where: {
            ...b,
            createdAt: range,
            ...(key === 'waste'
              ? { OR: WASTE_WHERE }
              : types
                ? { type: { in: types as any } }
                : {}),
            ...(q.inventoryItemId ? { inventoryItemId: q.inventoryItemId } : {}),
          },
          orderBy: { createdAt: 'asc' },
        });
        const items = new Map(
          (
            await this.prisma.inventoryItem.findMany({
              where: { id: { in: [...new Set(mv.map((m) => m.inventoryItemId))] } },
              select: { id: true, name: true },
            })
          ).map((i) => [i.id, i.name]),
        );
        columns = ['at', 'item', 'type', 'reason', 'amount', 'value', 'byUserId', 'note'];
        rows = mv.map((m) => ({
          at: m.createdAt.toISOString(),
          item: items.get(m.inventoryItemId) ?? m.inventoryItemId,
          type: m.type,
          reason: m.reason,
          amount: m.amount,
          value: money(m.value),
          byUserId: m.userId,
          note: m.note,
        }));
        if (key === 'staff-meals') {
          // T13 (RT9 F18): a staff meal given on a bill left stock as its sale; it is listed here
          // from its own event, with who it was for.
          const given = await this.prisma.auditLog.findMany({
            where: {
              action: 'STAFF_MEAL_GIVEN',
              createdAt: range,
              metadata: { path: ['branchId'], equals: ctx.branchId },
            },
          });
          for (const g of given) {
            const m = (g.metadata ?? {}) as Record<string, any>;
            rows.push({
              at: g.createdAt.toISOString(),
              item: g.entityId,
              type: 'STAFF_MEAL_ON_BILL',
              reason: m.reason ?? null,
              amount: null,
              value: m.value ?? null,
              byUserId: g.actorUserId,
              note: m.detail?.forWhom ?? null,
            });
          }
        }
        if (key === 'waste') {
          // Voided lines marked "made" are waste too (05 report 18): their value at the cost recorded on the line.
          const made = await this.prisma.orderItem.findMany({
            where: { voidedAt: range, wasMade: true, order: b },
            include: { menuItem: { select: { name: true } } },
          });
          for (const l of made)
            rows.push({
              at: l.voidedAt!.toISOString(),
              item: l.menuItem.name,
              type: 'VOID_MADE',
              reason: l.voidReason,
              amount: l.quantity,
              value: l.costTotal ? money(new Decimal(l.costTotal).neg()) : null,
              byUserId: l.voidedById,
              note: l.voidNote,
            });
          rows.sort((a, b2) =>
            new Decimal((a.value as string) ?? 0).cmp(new Decimal((b2.value as string) ?? 0)),
          );
          notes.push(
            'The sales a waste would have made are left out: no price per stock item exists to say it.',
          );
        }
        totals = { rows: rows.length, value: money(sum(rows.map((r) => r.value as string))) };
        break;
      }
      case 'requests': {
        const rs = await this.prisma.storeRequest.findMany({
          where: { ...b, createdAt: range },
          include: { lines: true },
          orderBy: { createdAt: 'asc' },
        });
        columns = [
          'askedAt',
          'status',
          'toStoreId',
          'fromStoreId',
          'lines',
          'issuedAt',
          'receivedAt',
          'minutesToIssue',
          'minutesToReceive',
          'shortValue',
        ];
        rows = rs.map((r: any) => ({
          askedAt: r.createdAt.toISOString(),
          status: r.status,
          toStoreId: r.toStoreId,
          fromStoreId: r.fromStoreId,
          lines: r.lines.length,
          issuedAt: r.issuedAt?.toISOString() ?? null,
          receivedAt: r.receivedAt?.toISOString() ?? null,
          minutesToIssue: r.issuedAt
            ? Math.round((r.issuedAt.getTime() - r.createdAt.getTime()) / 60000)
            : null,
          minutesToReceive:
            r.receivedAt && r.issuedAt
              ? Math.round((r.receivedAt.getTime() - r.issuedAt.getTime()) / 60000)
              : null,
          shortValue: money(sum(r.lines.map((l: any) => l.shortValue))),
        }));
        totals = { requests: rows.length };
        break;
      }
      case 'count-differences': {
        const cs = await this.prisma.stockCount.findMany({
          where: { ...b, closedAt: range },
          include: { lines: true },
        });
        columns = [
          'closedAt',
          'storeId',
          'inventoryItemId',
          'book',
          'counted',
          'difference',
          'value',
          'managerNote',
        ];
        rows = cs.flatMap((c: any) =>
          c.lines
            .filter((l: any) => l.difference)
            .map((l: any) => ({
              closedAt: c.closedAt.toISOString(),
              storeId: c.storeId,
              inventoryItemId: l.inventoryItemId,
              book: l.bookAtSave,
              counted: l.counted,
              difference: l.difference,
              value: money(l.value),
              managerNote: c.managerNote,
            })),
        );
        totals = { value: money(sum(rows.map((r) => r.value as string))) };
        break;
      }
      case 'used-against-sold': {
        const mv = await this.prisma.stockMovement.findMany({ where: { ...b, createdAt: range } });
        const items = new Map(
          (
            await this.prisma.inventoryItem.findMany({ where: b, select: { id: true, name: true } })
          ).map((i) => [i.id, i.name]),
        );
        const by = new Map<string, { sold: number; left: number }>();
        for (const m of mv) {
          const g = by.get(m.inventoryItemId) ?? { sold: 0, left: 0 };
          if (m.type === 'SALE' || m.type === 'SALE_REVERSAL') g.sold -= m.amount;
          if (m.amount < 0 && m.type !== 'ISSUE_OUT') g.left -= m.amount;
          // T13 (RT9 F18): a not-made void put it back; it never left (no false gap).
          if (m.type === 'SALE_REVERSAL') g.left -= m.amount;
          if (m.type === 'COUNT_ADJUST' && m.amount > 0) g.left -= m.amount;
          by.set(m.inventoryItemId, g);
        }
        columns = ['item', 'recipesSay', 'leftTheStore', 'gap'];
        rows = [...by.entries()].map(([id, g]) => ({
          item: items.get(id) ?? id,
          recipesSay: g.sold,
          leftTheStore: g.left,
          gap: g.left - g.sold,
        }));
        totals = { items: rows.length };
        notes.push(
          'Base units. "Left the store" is every outflow except moves between stores, net of count corrections.',
        );
        break;
      }
      case 'cost-and-margin': {
        const c = await this.cost.items(ctx);
        columns = ['item', 'serving', 'price', 'cost', 'margin', 'marginPercent', 'noCost'];
        rows = c.data.map((x) => ({
          item: x.name,
          serving: x.servingLabel,
          price: x.price,
          cost: x.cost,
          margin: x.margin,
          marginPercent: x.marginPercent,
          noCost: x.noCostItems.map((n) => n.name).join(', ') || null,
        }));
        totals = { items: rows.length, withoutCost: rows.filter((r) => r.cost === null).length };
        notes.push('Cost and margin are as of now (moving average); they have no date range.');
        break;
      }
      case 'purchases': {
        const ls = await this.prisma.deliveryLine.findMany({
          where: { delivery: { ...b, createdAt: range } },
          include: { delivery: { select: { createdAt: true, supplierName: true } } },
        });
        columns = [
          'at',
          'supplier',
          'inventoryItemId',
          'amount',
          'costPerBase',
          'value',
          'costChanged',
          'changePct',
        ];
        rows = ls.map((l: any) => ({
          at: l.delivery.createdAt.toISOString(),
          supplier: l.delivery.supplierName,
          inventoryItemId: l.inventoryItemId,
          amount: l.amount ?? l.received ?? null,
          costPerBase: l.costPerBase?.toString?.() ?? null,
          value: l.value !== undefined ? money(l.value) : null,
          costChanged: l.costChanged ? 'yes' : 'no',
          changePct: l.changePct?.toString?.() ?? null,
        }));
        totals = { lines: rows.length };
        break;
      }
      case 'bookings': {
        const rs = await this.prisma.reservation.findMany({
          where: { ...b, reservationAt: range },
          include: { deposits: true },
        });
        const by = new Map<string, number>();
        for (const r of rs) by.set(r.status, (by.get(r.status) ?? 0) + 1);
        columns = ['status', 'bookings'];
        rows = [...by.entries()].map(([status, n]) => ({ status, bookings: n }));
        totals = {
          bookings: rs.length,
          deposits: money(sum(rs.flatMap((r: any) => r.deposits.map((d: any) => d.amount)))),
        };
        break;
      }
      // ── K4 part 4: five reports ported from the old reports module, each a sum of its rows ──
      case 'event-summary': {
        // As the old EVENT_SUMMARY counted: the events created in the range (K4 D8).
        const evs = await this.prisma.event.findMany({
          where: { ...b, createdAt: range },
          orderBy: { createdAt: 'asc' },
        });
        columns = ['eventNumber', 'title', 'startsAt', 'status', 'capacity', 'sold', 'checkedIn'];
        rows = evs.map((e) => ({
          eventNumber: e.eventNumber,
          title: e.title,
          startsAt: e.startsAt.toISOString(),
          status: e.status,
          capacity: e.capacity,
          sold: e.soldCount,
          checkedIn: e.checkedInCount,
        }));
        const capacity = evs.reduce((s, e) => s + e.capacity, 0);
        const sold = evs.reduce((s, e) => s + e.soldCount, 0);
        totals = {
          events: rows.length,
          capacity,
          sold,
          checkedIn: evs.reduce((s, e) => s + e.checkedInCount, 0),
          utilizationPercent: percent(sold, capacity),
        };
        if (!rows.length) notes.push('No events were created in this range.');
        notes.push('Events created in the range, as the old event summary counted them.');
        break;
      }
      case 'event-bookings': {
        const bks = await this.prisma.eventBooking.findMany({
          where: { ...b, createdAt: range },
          include: {
            event: { select: { eventNumber: true, title: true } },
            ticketClass: { select: { name: true } },
          },
          orderBy: { createdAt: 'asc' },
        });
        columns = [
          'bookingNumber',
          'eventNumber',
          'event',
          'ticketClass',
          'status',
          'quantity',
          'value',
          'deposit',
          'bookedAt',
        ];
        rows = bks.map((x) => ({
          bookingNumber: x.bookingNumber,
          eventNumber: x.event.eventNumber,
          event: x.event.title,
          ticketClass: x.ticketClass.name,
          status: x.status,
          quantity: x.quantity,
          value: money(x.subtotal),
          deposit: x.depositAmount === null ? null : money(x.depositAmount),
          bookedAt: x.createdAt.toISOString(),
        }));
        totals = {
          bookings: rows.length,
          quantity: bks.reduce((s, x) => s + x.quantity, 0),
          value: money(sum(bks.map((x) => x.subtotal))),
          deposit: money(sum(bks.map((x) => x.depositAmount))),
        };
        if (!rows.length) notes.push('No event bookings were made in this range.');
        notes.push(
          'Value and deposit count every booking made in the range, cancelled ones too, as the old report did; the status column says which.',
        );
        break;
      }
      case 'event-check-ins': {
        const cis = await this.prisma.eventCheckIn.findMany({
          where: { ...b, createdAt: range },
          include: {
            event: { select: { eventNumber: true, title: true } },
            booking: { select: { bookingNumber: true } },
          },
          orderBy: { createdAt: 'asc' },
        });
        columns = ['at', 'eventNumber', 'event', 'bookingNumber', 'status', 'message'];
        rows = cis.map((c) => ({
          at: c.createdAt.toISOString(),
          eventNumber: c.event.eventNumber,
          event: c.event.title,
          bookingNumber: c.booking?.bookingNumber ?? null,
          status: c.status,
          message: c.message,
        }));
        totals = {
          checkIns: rows.length,
          SUCCESS: cis.filter((c) => c.status === 'SUCCESS').length,
          DENIED: cis.filter((c) => c.status === 'DENIED').length,
          DUPLICATE: cis.filter((c) => c.status === 'DUPLICATE').length,
        };
        if (!rows.length) notes.push('No check-ins in this range.');
        break;
      }
      case 'reservation-deposits': {
        const ds = await this.prisma.reservationDeposit.findMany({
          where: { ...b, recordedAt: range },
          include: { reservation: { select: { reservationNumber: true, reservationAt: true } } },
          orderBy: { recordedAt: 'asc' },
        });
        columns = [
          'recordedAt',
          'reservationNumber',
          'reservationAt',
          'status',
          'method',
          'amount',
        ];
        rows = ds.map((d) => ({
          recordedAt: d.recordedAt.toISOString(),
          reservationNumber: d.reservation.reservationNumber,
          reservationAt: d.reservation.reservationAt.toISOString(),
          status: d.status,
          method: d.method,
          amount: money(d.amount),
        }));
        const statuses = [...new Set(ds.map((d) => d.status))].sort();
        totals = {
          deposits: rows.length,
          amount: money(sum(ds.map((d) => d.amount))),
          ...Object.fromEntries(
            statuses.map((s) => [
              s,
              money(sum(ds.filter((d) => d.status === s).map((d) => d.amount))),
            ]),
          ),
        };
        if (!rows.length) notes.push('No deposits were recorded in this range.');
        break;
      }
      case 'no-shows': {
        const ns = await this.prisma.reservation.findMany({
          where: { ...b, status: 'NO_SHOW', noShowAt: range },
          include: { deposits: true },
          orderBy: { noShowAt: 'asc' },
        });
        columns = ['reservationNumber', 'reservationAt', 'noShowAt', 'partySize', 'deposit'];
        rows = ns.map((r) => ({
          reservationNumber: r.reservationNumber,
          reservationAt: r.reservationAt.toISOString(),
          noShowAt: r.noShowAt ? r.noShowAt.toISOString() : null,
          partySize: r.partySize,
          deposit: money(sum(r.deposits.map((d) => d.amount))),
        }));
        const [cancelled, made] = await Promise.all([
          this.prisma.reservation.count({
            where: { ...b, status: 'CANCELLED', cancelledAt: range },
          }),
          this.prisma.reservation.count({ where: { ...b, createdAt: range } }),
        ]);
        totals = {
          noShows: rows.length,
          guests: ns.reduce((s, r) => s + r.partySize, 0),
          deposit: money(sum(ns.flatMap((r) => r.deposits.map((d) => d.amount)))),
          cancelledInRange: cancelled,
          bookingsMadeInRange: made,
          noShowRatePercent: percent(rows.length, made),
        };
        if (!rows.length) notes.push('No no-shows in this range.');
        notes.push(
          'Deposit is every deposit row recorded against the reservation, whatever its status. cancelledInRange and bookingsMadeInRange are counts beside the rows, not sums of them; the rate is no-shows over bookings made, as the old report gave it.',
        );
        break;
      }
    }
    // T9 self-review: stock reports are read on pos:stock:read (chef, bartender, supervisor,
    // store keeper), who see no cost (T6, /stock/levels and /stock/movements). Their value
    // columns are dropped unless the reader holds pos:cost:read.
    if (permissions && !permissions.includes('pos:cost:read') && COST_MASKED.has(key)) {
      const hidden = new Set(['value', 'shortValue', 'costPerBase']);
      columns = columns.filter((c) => !hidden.has(c));
      rows = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !hidden.has(k))));
      totals = Object.fromEntries(Object.entries(totals).filter(([k]) => !hidden.has(k)));
      notes.push('Values are hidden: reading them needs pos:cost:read.');
    }
    const answer: ReportAnswer = {
      report: key,
      number: meta.number,
      title: meta.title,
      question: meta.question,
      branchId: ctx.branchId,
      from: w.from,
      to: w.to,
      window: { start: w.start.toISOString(), end: w.end.toISOString() },
      columns,
      rows,
      totals,
      notes,
    };
    return answer;
  }

  /** Report 1's figures for a window: payments, voids, discounts, refunds, waste, tills. */
  async dayFigures(
    ctx: Ctx,
    start: Date,
    end: Date,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const b = { branchId: ctx.branchId };
    const range = { gte: start, lt: end };
    const [pays, voids, refunds, waste, tills, discounts, alertsOpen, walkouts] = await Promise.all(
      [
        db.payment.findMany({ where: { ...b, createdAt: range } }),
        db.orderItem.findMany({ where: { voidedAt: range, order: b } }),
        db.refund.findMany({ where: { ...b, createdAt: range, status: 'COMPLETED' } }),
        db.stockMovement.findMany({
          where: { ...b, createdAt: range, OR: WASTE_WHERE },
        }),
        db.tillSession.findMany({ where: { ...b, openedAt: range } }),
        db.discount.findMany({ where: { ...b, createdAt: range, status: 'APPROVED' } }),
        db.staffAlert.count({ where: { ...b, state: 'OPEN' } }),
        db.auditLog.findMany({
          where: {
            action: 'ORDER_WALKED_OUT',
            createdAt: range,
            metadata: { path: ['branchId'], equals: ctx.branchId },
          },
        }),
      ],
    );
    // T13 (RT9 F18): a whole bill voided after sending counts its live sent lines as voided.
    const voidedOrderIds = (
      await db.auditLog.findMany({
        where: {
          action: 'ORDER_VOIDED',
          createdAt: range,
          metadata: { path: ['branchId'], equals: ctx.branchId },
        },
        select: { entityId: true },
      })
    )
      .map((a) => a.entityId)
      .filter((x): x is string => !!x);
    if (voidedOrderIds.length > 0) {
      voids.push(
        ...(await db.orderItem.findMany({
          where: { orderId: { in: voidedOrderIds }, voidedAt: null, sentAt: { not: null } },
        })),
      );
    }
    // T13 (RT9 F12, additive): tips taken in the window, apart from sales.
    const tips = await db.tip.findMany({
      where: { branchId: ctx.branchId, createdAt: range },
      select: { amount: true, method: true },
    });
    const done = pays.filter((p) => (TAKEN_STATUSES as string[]).includes(p.status));
    const by = (m: string) => money(sum(done.filter((p) => p.method === m).map((p) => p.amount)));
    return {
      paidTotal: money(sum(done.map((p) => p.amount))),
      tips: money(sum(tips.map((t) => t.amount))),
      tipsCash: money(sum(tips.filter((t) => t.method === 'CASH').map((t) => t.amount))),
      paidCash: by('CASH'),
      paidMobileMoney: by('MOMO'),
      paidCard: by('CARD'),
      paidBank: by('BANK_TRANSFER'),
      paymentsPending: pays.filter((p) => p.status === 'PENDING').length,
      voidLines: voids.length,
      voidValue: money(sum(voids.map((v) => v.subtotal))),
      voidValueMade: money(sum(voids.filter((v) => v.wasMade).map((v) => v.subtotal))),
      discountsApproved: discounts.length,
      refunded: money(sum(refunds.map((r) => r.amount))),
      wasteValue: money(sum(waste.map((m) => m.value)).neg()),
      walkOuts: walkouts.length,
      walkOutValue: money(sum(walkouts.map((a) => ((a.metadata ?? {}) as any).value ?? 0))),
      tills: tills.length,
      tillDifference: money(sum(tills.map((t) => t.variance ?? 0))),
      alertsLeftOpen: alertsOpen,
    };
  }

  /** CSV of a report: one header line of columns, one line per row; quotes doubled. */
  toCsv(a: ReportAnswer) {
    const esc = (v: unknown) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return (
      [a.columns.join(','), ...a.rows.map((r) => a.columns.map((c) => esc(r[c])).join(','))].join(
        '\n',
      ) + '\n'
    );
  }
}
