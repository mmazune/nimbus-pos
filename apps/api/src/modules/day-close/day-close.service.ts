import { rightsHere } from '../../common/auth/rights-here';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { clock } from '../../common/clock';
import { ANSWER_KEY, ANSWER_MANAGER_KEY } from '../approval-requests/approval-requests.service';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { releaseTableIfIdleInTx } from '../orders/order-close';
import { dayAfter, dayStartsAt, endsHourHere, IS_CLOSED } from '../../common/day/day-here';
import { whatIsLeft, LeftLine } from '../../common/day/what-is-left';
import { DaysService, oldShape } from './days.service';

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
 * Closing the day (docs/direction/02-life-cycles.md section 11), the routes of before T21A. They
 * now read the one list of what is left (`whatIsLeft`) and close through `DaysService`, the
 * manager's close: `looseEnds` keeps the five kinds that carry money into the day, the rest of
 * the list rides along in `left` and becomes follow-ups when the manager closes (T21A-D17).
 */
@Injectable()
export class DayCloseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly days: DaysService,
  ) {}

  /** Answer rights from the roles that apply in this branch, not the token's. */
  private async permsHere(ctx: Ctx, me: { id: string }) {
    return (await rightsHere(this.prisma, me.id, ctx)).permissions;
  }

  private async dayOf(ctx: Ctx, day?: string) {
    const h = await endsHourHere(this.prisma, ctx.organizationId);
    const d = await this.days.whichDay(ctx, day);
    const start = dayStartsAt(d, h);
    return { day: d, start, end: dayStartsAt(dayAfter(d), h), h };
  }

  /** Every loose end of the day that carries money into it, with the way out of each. */
  async looseEnds(
    ctx: Ctx,
    day: string,
    _end: Date,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<LooseEnd[]> {
    const h = await endsHourHere(db, ctx.organizationId);
    const run = (tx: Prisma.TransactionClient) => whatIsLeft(tx, ctx, { day, endsHour: h });
    const lines: LeftLine[] =
      '$transaction' in db ? await (db as PrismaService).$transaction(run) : await run(db);
    return lines.filter((l) => l.blocks).map(oldShape) as LooseEnd[];
  }

  /** GET /api/day-close — where the day stands. */
  async status(ctx: Ctx, day?: string) {
    const w = await this.dayOf(ctx, day);
    const row = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day: w.day } },
    });
    const closed = !!row && (IS_CLOSED as string[]).includes(row.status);
    const left = closed
      ? []
      : await this.prisma.$transaction((tx) => whatIsLeft(tx, ctx, { day: w.day, endsHour: w.h }), {
          timeout: 20_000,
        });
    const ends = left.filter((l) => l.blocks).map(oldShape);
    // 04-alerts DAY_NOT_CLOSED: the business day ended with loose ends.
    if (!closed && clock.now().getTime() >= w.end.getTime()) {
      await this.alerts.raise(this.prisma, ctx, {
        kind: 'DAY_NOT_CLOSED',
        subjectType: 'BusinessDay',
        subjectId: w.day,
        summary: `${w.day} was not closed`,
        payload: { looseEnds: ends.length, left: left.length },
      });
    }
    return {
      day: w.day,
      number: row?.number ?? null,
      status: row?.status ?? 'OPEN',
      window: { start: w.start.toISOString(), end: w.end.toISOString() },
      closed,
      closedAt: row?.closedAt ?? null,
      looseEnds: ends,
      left,
      canClose: !closed && ends.length === 0,
    };
  }

  /** POST /api/day-close — the manager's close: refuses while a loose end is left. */
  async close(ctx: Ctx, me: Me, day?: string) {
    if (!(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)) {
      throw new ForbiddenException({ code: 'NEEDS_MANAGER', message: 'A manager closes the day' });
    }
    const r = await this.days.close(ctx, me, day, { how: 'BY_HAND' });
    return { day: r.day, closedAt: r.closedAt, report: r.report, resetBatch: r.resetBatch, number: r.number, followUps: r.followUps };
  }

  /** GET /api/day-close/report?day= — a closed day's report as it was made. */
  async report(ctx: Ctx, day: string) {
    const r = await this.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: ctx.branchId, day } },
    });
    if (!r || !(IS_CLOSED as string[]).includes(r.status)) throw new NotFoundException(`${day} is not closed`);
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
