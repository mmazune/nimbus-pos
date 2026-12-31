import { rightsHere } from '../../common/auth/rights-here';
import { lockDayExclusive } from '../../common/day/day-open';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { businessDayOf } from '../approval-requests/business-day';
import { ANSWER_KEY, ANSWER_MANAGER_KEY } from '../approval-requests/approval-requests.service';
import { ReportBookService } from '../stock/report-book.service';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { releaseTableIfIdleInTx } from '../orders/order-close';
import { logChange, DEFAULT_LOW_AT } from '../menu/availability-engine';
import { wipeWaitingPhones } from '../money-capture/waiting-list';
import { DayTotalsService } from '../../measures/day-totals.service';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string; permissions: string[] };
const OPEN = ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'] as const;

export interface LooseEnd {
  kind:
    | 'OPEN_TABLE'
    | 'UNSENT_LINE'
    | 'TILL_NOT_COUNTED'
    | 'PAYMENT_PENDING'
    | 'REQUEST_ON_ITS_WAY';
  subjectType: string;
  subjectId: string;
  summary: string;
  waysOut: string[];
}

/**
 * Closing the day (docs/direction/02-life-cycles.md section 11). The business day
 * ends at the venue's hour; closing lists every loose end with its way out and refuses until
 * none is left; then the day report is made, manual sold-out marks and counted-down numbers reset
 * (the list is kept for the morning: GET /api/menu/availability/yesterday), and the day is kept.
 */
@Injectable()
export class DayCloseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly reports: ReportBookService,
    private readonly alerts: StaffAlertsService,
    private readonly totals: DayTotalsService,
  ) {}

  /** Answer rights from the roles that apply in this branch, not the token's. */
  private async permsHere(ctx: Ctx, me: { id: string }) {
    return (await rightsHere(this.prisma, me.id, ctx)).permissions;
  }

  private async dayOf(ctx: Ctx, day?: string) {
    const s = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { businessDayEndsHour: true },
    });
    const h = s?.businessDayEndsHour ?? 5;
    const d = day || businessDayOf(new Date(), h);
    const start = ReportBookService.dayStart(d, h);
    const end = new Date(start.getTime() + 24 * 3600_000);
    return { day: d, start, end };
  }

  /** Every loose end of the day, with the way out of each. */
  async looseEnds(
    ctx: Ctx,
    day: string,
    end: Date,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<LooseEnd[]> {
    const b = { branchId: ctx.branchId, orgId: ctx.organizationId };
    const out: LooseEnd[] = [];
    const orders = await db.order.findMany({
      where: { ...b, status: { in: [...OPEN] }, createdAt: { lt: end } },
      include: {
        table: { select: { label: true } },
        items: { where: { sentAt: null, voidedAt: null } },
      },
      orderBy: { createdAt: 'asc' },
    });
    for (const o of orders) {
      const carried = (o.metadata as { carriedOver?: { fromDay?: string } } | null)?.carriedOver;
      // A carry made on or after this day covers it (a bill carried this
      // morning, after the hour turned, still lets yesterday close).
      if (carried?.fromDay && carried.fromDay >= day) continue;
      out.push({
        kind: 'OPEN_TABLE',
        subjectType: 'Order',
        subjectId: o.id,
        summary: `${o.table ? `Table ${o.table.label}` : 'Takeaway'} ${o.orderNumber} is still open`,
        waysOut: [
          'Take payment',
          'POST /api/pos/orders/:id/carry-over',
          'POST /api/pos/orders/:id/walk-out (manager)',
        ],
      });
      for (const l of o.items) {
        out.push({
          kind: 'UNSENT_LINE',
          subjectType: 'OrderItem',
          subjectId: l.id,
          summary: `A line on ${o.orderNumber} was entered but never sent`,
          waysOut: ['POST /api/pos/orders/:id/send', 'DELETE /api/pos/orders/:id/items/:itemId'],
        });
      }
    }
    const tills = await db.tillSession.findMany({
      where: {
        branchId: ctx.branchId,
        openedAt: { lt: end },
        OR: [
          { status: 'OPEN' },
          { status: 'RECONCILED', varianceSignOffRequired: true, varianceSignedOffAt: null },
        ],
      },
    });
    for (const t of tills) {
      out.push({
        kind: 'TILL_NOT_COUNTED',
        subjectType: 'TillSession',
        subjectId: t.id,
        summary:
          t.status === 'OPEN'
            ? `Till ${t.tillCode} has not been counted`
            : `Till ${t.tillCode} waits for its difference to be signed`,
        waysOut: ['POST /api/tills/:id/reconcile', 'Answer its request for approval'],
      });
    }
    const pending = await db.payment.findMany({
      where: { branchId: ctx.branchId, status: 'PENDING', createdAt: { lt: end } },
    });
    for (const p of pending) {
      out.push({
        kind: 'PAYMENT_PENDING',
        subjectType: 'Payment',
        subjectId: p.id,
        summary: `A ${p.method} payment of ${new Decimal(p.amount).toFixed(0)} is still pending`,
        waysOut: [
          'POST /api/payments/:id/confirm-pending (reference)',
          'POST /api/payments/:id/change-method',
        ],
      });
    }
    const intents = await db.paymentIntent.findMany({
      where: {
        branchId: ctx.branchId,
        status: { in: ['PENDING', 'REQUIRES_ACTION'] },
        createdAt: { lt: end },
      },
    });
    for (const i of intents) {
      out.push({
        kind: 'PAYMENT_PENDING',
        subjectType: 'PaymentIntent',
        subjectId: i.id,
        summary: 'A mobile-money request to a guest is still waiting',
        waysOut: ['Cancel it, or take the payment another way'],
      });
    }
    const requests = await db.storeRequest.findMany({
      where: { branchId: ctx.branchId, status: 'ISSUED', createdAt: { lt: end } },
    });
    for (const r of requests) {
      out.push({
        kind: 'REQUEST_ON_ITS_WAY',
        subjectType: 'StoreRequest',
        subjectId: r.id,
        summary: 'A store request was issued and is not received yet',
        waysOut: [
          'POST /api/store-requests/:id/receive',
          'POST /api/store-requests/:id/not-arrived',
        ],
      });
    }
    return out;
  }

  /** GET /api/day-close — where the day stands. */
  async status(ctx: Ctx, day?: string) {
    const w = await this.dayOf(ctx, day);
    const closed = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day: w.day } },
    });
    const ends = closed ? [] : await this.looseEnds(ctx, w.day, w.end);
    // 04-alerts DAY_NOT_CLOSED: the business day ended with loose ends.
    if (!closed && Date.now() >= w.end.getTime()) {
      await this.alerts.raise(this.prisma, ctx, {
        kind: 'DAY_NOT_CLOSED',
        subjectType: 'BusinessDay',
        subjectId: w.day,
        summary: `${w.day} was not closed`,
        payload: { looseEnds: ends.length },
      });
    }
    return {
      day: w.day,
      window: { start: w.start.toISOString(), end: w.end.toISOString() },
      closed: !!closed,
      closedAt: closed?.closedAt ?? null,
      looseEnds: ends,
      canClose: !closed && ends.length === 0,
    };
  }

  /** POST /api/day-close — refuses while a loose end is left; then the day report is made. */
  async close(ctx: Ctx, me: Me, day?: string) {
    if (!(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)) {
      throw new ForbiddenException({ code: 'NEEDS_MANAGER', message: 'A manager closes the day' });
    }
    const w = await this.dayOf(ctx, day);
    const already = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day: w.day } },
    });
    if (already)
      throw new ConflictException({ code: 'DAY_CLOSED', message: `${w.day} is already closed` });
    // A fast answer outside the lock; the same checks run again under it.
    const ends = await this.looseEnds(ctx, w.day, w.end);
    if (ends.length > 0) {
      throw new ConflictException({
        code: 'LOOSE_ENDS',
        message: `${ends.length} loose end${ends.length === 1 ? '' : 's'} before the day can close`,
        looseEnds: ends,
      });
    }
    const batchId = randomUUID();
    // Two closes of the same day at once: the unique (branch, day) row lets one through; the
    // other answers 409, never 500.
    let closed: Awaited<ReturnType<typeof this.closeInTx>>;
    try {
      closed = await this.closeInTx(ctx, me, w, batchId);
    } catch (e) {
      if ((e as { code?: string })?.code === 'P2002') {
        throw new ConflictException({ code: 'DAY_CLOSED', message: `${w.day} is already closed` });
      }
      throw e;
    }
    const report = closed.report;
    await this.audit.log({
      actorUserId: me.id,
      action: 'BUSINESS_DAY_CLOSED',
      entityType: 'BusinessDay',
      entityId: closed.id,
      metadata: { branchId: ctx.branchId, day: w.day, report },
    });
    return { day: w.day, closedAt: closed.closedAt, report, resetBatch: batchId };
  }

  private async closeInTx(
    ctx: Ctx,
    me: Me,
    w: { day: string; start: Date; end: Date },
    batchId: string,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        // T13 (RT9 F5, decision D1): the day lock, exclusive. Every order, line, send and payment
        // takes it shared, so this waits for those already in flight and holds new ones back;
        // the loose ends and the figures are then read here, and nothing lands between the read
        // and the closed day.
        await lockDayExclusive(tx, ctx.branchId);
        const ends = await this.looseEnds(ctx, w.day, w.end, tx);
        if (ends.length > 0) {
          throw new ConflictException({
            code: 'LOOSE_ENDS',
            message: `${ends.length} loose end${ends.length === 1 ? '' : 's'} before the day can close`,
            looseEnds: ends,
          });
        }
        const report = await this.reports.dayFigures(
          ctx,
          { from: w.day, to: w.day, start: w.start, end: w.end },
          tx,
        );
        const row = await tx.businessDay.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            day: w.day,
            closedById: me.id,
            report: report as unknown as Prisma.InputJsonValue,
            resetBatch: batchId,
          },
        });
        // T17 part 5: the day's kept totals are built again as it closes, in the same transaction.
        await this.totals.build(tx, ctx.organizationId, ctx.branchId, w.day, 'CLOSE');
        // Manual sold-out marks and counted-down numbers reset; the RESET rows are the list the
        // chef sees at opening ("still sold out?").
        const rows = await tx.$queryRaw<{ menu_item_id: string }[]>`
        SELECT "menu_item_id" FROM "menu_item_availability"
         WHERE "branch_id" = ${ctx.branchId} AND ("state" = 'SOLD_OUT' OR "left" IS NOT NULL)
           -- T13 (RT9 F19): only marks set in the day being closed (or before it); closing a
           -- past day leaves today's marks alone.
           AND "since" < (${w.end.toISOString()}::timestamptz AT TIME ZONE 'UTC')
         ORDER BY "menu_item_id" FOR UPDATE`;
        const now = new Date();
        for (const { menu_item_id: menuItemId } of rows) {
          const before = await tx.menuItemAvailability.findUniqueOrThrow({ where: { menuItemId } });
          await tx.menuItemAvailability.update({
            where: { menuItemId },
            data: {
              state: 'AVAILABLE',
              source: 'MANUAL',
              left: null,
              lowAt: DEFAULT_LOW_AT,
              since: now,
              byUserId: me.id,
            },
          });
          await logChange(tx, ctx, menuItemId, {
            change: 'RESET',
            fromState: before.state,
            toState: 'AVAILABLE',
            source: before.source,
            leftBefore: before.left,
            leftAfter: null,
            byUserId: me.id,
            batchId,
            createdAt: now,
          });
        }
        // "We have it" lasts until day close.
        await tx.stockAvailabilityOverride.updateMany({
          where: { branchId: ctx.branchId, businessDay: w.day, clearedAt: null },
          data: { clearedAt: now },
        });
        // T16A part 10: the waiting list's phones are wiped when the day closes.
        await wipeWaitingPhones(tx, ctx.branchId, w.day, now);
        await this.alerts.clear(tx, ctx, 'DAY_NOT_CLOSED', 'BusinessDay', w.day, 'closed');
        return { ...row, report };
      },
      { timeout: 30_000, maxWait: 30_000 },
    );
  }

  /** GET /api/day-close/report?day= — a closed day's report as it was made. */
  async report(ctx: Ctx, day: string) {
    const r = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day } },
    });
    if (!r) throw new NotFoundException(`${day} is not closed`);
    return { day, closedAt: r.closedAt, closedById: r.closedById, report: r.report };
  }

  private async lockOpenOrder(tx: Prisma.TransactionClient, ctx: Ctx, orderId: string) {
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const o = await tx.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Order not found');
    if (!(OPEN as readonly string[]).includes(o.status)) {
      throw new ConflictException(`A ${o.status} order is not open`);
    }
    return o;
  }

  /** Guests past midnight: the open bill goes to the next business day (supervisor or manager). */
  async carryOver(ctx: Ctx, me: Me, orderId: string, reason?: string) {
    if (
      !(await this.permsHere(ctx, me)).includes(ANSWER_KEY) &&
      !(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)
    ) {
      throw new ForbiddenException({
        code: 'NEEDS_SUPERVISOR',
        message: 'A supervisor or manager carries a bill over',
      });
    }
    const w = await this.dayOf(ctx);
    const o = await this.prisma.$transaction(async (tx) => {
      const o = await this.lockOpenOrder(tx, ctx, orderId);
      return tx.order.update({
        where: { id: o.id },
        data: {
          metadata: {
            ...((o.metadata as Prisma.JsonObject | null) ?? {}),
            carriedOver: {
              fromDay: w.day,
              byUserId: me.id,
              at: new Date().toISOString(),
              reason: reason ?? null,
            },
          } as Prisma.InputJsonValue,
        },
      });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'ORDER_CARRIED_OVER',
      entityType: 'Order',
      entityId: o.id,
      metadata: {
        branchId: ctx.branchId,
        orderId: o.id,
        fromDay: w.day,
        reason: reason ?? null,
        value: new Decimal(o.total).toFixed(2),
      },
    });
    return { orderId: o.id, carriedOver: { fromDay: w.day } };
  }

  /**
   * A walk-out (07, Money): a manager closes the bill as walked out, with a reason. Its own
   * total — what was left unpaid — is kept on the order and reaches the day report and the
   * Exceptions report. The order is voided, never deleted; the table is freed.
   */
  async walkOut(ctx: Ctx, me: Me, orderId: string, reason: string) {
    if (!(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)) {
      throw new ForbiddenException({
        code: 'NEEDS_MANAGER',
        message: 'A manager records a walk-out',
      });
    }
    if (!reason || !reason.trim()) throw new BadRequestException('A walk-out needs a reason');
    const res = await this.prisma.$transaction(async (tx) => {
      const o = await this.lockOpenOrder(tx, ctx, orderId);
      // A mobile-money payment still waiting would be taken on a voided bill.
      const waiting = await tx.payment.count({ where: { orderId: o.id, status: 'PENDING' } });
      if (waiting > 0) {
        throw new ConflictException({
          code: 'PAYMENT_PENDING',
          message: 'A payment is waiting on this bill. Confirm it or change its method first.',
        });
      }
      // register-exempt: one bill's own payments, to write its walk-out value: a write, not a page figure (T17-D31)
      const paid = await tx.payment.aggregate({
        where: { orderId: o.id, status: 'COMPLETED' },
        _sum: { amount: true },
      });
      const unpaid = new Decimal(o.total).sub(new Decimal(paid._sum.amount ?? 0));
      const value = Decimal.max(unpaid, new Decimal(0)).toDecimalPlaces(2);
      const now = new Date();
      await tx.order.update({
        where: { id: o.id },
        data: {
          status: 'VOIDED',
          metadata: {
            ...((o.metadata as Prisma.JsonObject | null) ?? {}),
            walkOut: {
              reason: reason.trim(),
              value: value.toFixed(2),
              byUserId: me.id,
              at: now.toISOString(),
            },
          } as Prisma.InputJsonValue,
        },
      });
      if (o.tableId) await releaseTableIfIdleInTx(tx, o.tableId, o.id);
      return { orderId: o.id, orderNumber: o.orderNumber, value: value.toFixed(2) };
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'ORDER_WALKED_OUT',
      entityType: 'Order',
      entityId: res.orderId,
      metadata: {
        branchId: ctx.branchId,
        orderId: res.orderId,
        reason: reason.trim(),
        value: res.value,
      },
    });
    return { ...res, status: 'VOIDED', walkOut: { reason: reason.trim(), value: res.value } };
  }
}
