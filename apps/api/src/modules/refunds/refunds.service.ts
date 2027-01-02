import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma, RefundStatus, PaymentStatus, OrderStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { refundShares } from '../../common/money/refund-shares';
import { clock } from '../../common/clock';
import { dayHere, dayStartsAt } from '../../common/day/day-here';
import { CreateRefundDto, ApproveRefundDto, PostCloseVoidDto } from './dto';
import { ApprovalRequestsService, ANSWER_MANAGER_KEY, sameBusinessDay } from '../approval-requests';

interface BranchContext {
  branchId: string;
  organizationId: string;
  roleId?: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

// Post-close void window in minutes
const POST_CLOSE_VOID_WINDOW_MINUTES = 15;

/** J1 (RF S16 strict): a mobile-money refund agreed with no send reference yet. */
function isAwaitingReference(metadata: Prisma.JsonValue | null | undefined): boolean {
  return (
    !!metadata &&
    typeof metadata === 'object' &&
    !Array.isArray(metadata) &&
    (metadata as Record<string, unknown>).awaitingReference === true
  );
}

@Injectable()
export class RefundsService implements OnModuleInit {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly approvals: ApprovalRequestsService,
  ) {}

  /** What a manager's answer to a later-day refund does. */
  onModuleInit() {
    this.approvals.registerEffect('REFUND', {
      approve: async (tx, req, approverId) => {
        // J1 (RF S16 strict, D8): a mobile-money refund with no reference yet is agreed by the
        // manager but stays PENDING, waiting for its reference; nothing has gone back.
        const before = await tx.refund.findUniqueOrThrow({ where: { id: req.subjectId } });
        const awaiting = isAwaitingReference(before.metadata);
        const done = await tx.refund.updateMany({
          where: { id: req.subjectId, status: RefundStatus.PENDING },
          data: awaiting
            ? { approvedById: approverId }
            : { status: RefundStatus.COMPLETED, approvedById: approverId },
        });
        if (done.count !== 1) throw new ConflictException('Refund is no longer pending');
        if (awaiting) return;
        await this.markPaymentRefundedIfFull(tx, before.paymentId);
      },
      decline: async (tx, req) => {
        await tx.refund.updateMany({
          where: { id: req.subjectId, status: RefundStatus.PENDING },
          data: { status: RefundStatus.DECLINED },
        });
      },
    });
  }

  private async markPaymentRefundedIfFull(tx: Prisma.TransactionClient, paymentId: string) {
    // Under the payment's row lock, so two refunds completing at once both count.
    await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId} FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) return;
    const done = await tx.refund.findMany({ where: { paymentId, status: RefundStatus.COMPLETED } });
    const total = done.reduce((sum, r) => sum.add(new Decimal(r.amount)), new Decimal(0));
    if (total.gte(new Decimal(payment.amount))) {
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: PaymentStatus.REFUNDED },
      });
    }
  }

  // ── Create Refund ──

  async createRefund(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: CreateRefundDto,
    meta: RequestMeta,
    permissions: string[] = [],
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (order.status !== 'CLOSED') {
      throw new ConflictException('Refunds can only be issued on CLOSED orders');
    }

    const payment = await this.prisma.payment.findFirst({
      where: {
        id: dto.paymentId,
        orderId,
        branchId: ctx.branchId,
        status: PaymentStatus.COMPLETED,
      },
    });
    if (!payment) throw new NotFoundException('Completed payment not found on this order');

    const refundAmount = new Decimal(dto.amount);

    // Check that refund amount does not exceed payment amount minus existing refunds
    const existingRefunds = await this.prisma.refund.findMany({
      where: {
        paymentId: dto.paymentId,
        status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED, RefundStatus.COMPLETED] },
      },
    });
    const totalRefunded = existingRefunds.reduce(
      (sum, r) => sum.add(new Decimal(r.amount)),
      new Decimal(0),
    );
    const available = new Decimal(payment.amount).sub(totalRefunded);
    if (refundAmount.gt(available)) {
      throw new BadRequestException(
        `Refund amount exceeds available balance. Max refundable: ${available.toFixed(2)}`,
      );
    }

    // Auto-approve vs pending: use org threshold
    // T6 (07-scenarios-and-rules.md, Money): a refund after close is a supervisor's on the
    // same business day, a manager's after it. A manager (or owner) refunds at once on any day;
    // a supervisor at once on the day the bill was paid; on a later day a supervisor's refund
    // waits for a manager, by PIN on this device or from Approvals.
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
    });
    const endsHour = settings?.businessDayEndsHour ?? 5;
    // The bill's day is the day this payment was taken (orders carry no close time).
    const closedAt = payment.createdAt;
    const isManager = permissions.includes(ANSWER_MANAGER_KEY);
    // T21A-D31: who may refund at once keeps T6's line, the cut-off hour of the clock (RT6 proves
    // the minute either side of it); the refund itself is stamped on the house's day (dayHere).
    // T16B part 0h (V3-108): the same day is the house's day. A bill of a night that is still the
    // day here now (a supervisor still on it at 06:00) is refunded at once; a bill without a day
    // (made before T21A), or whose payment's moment lies before its own day began (a moment
    // moved back by hand, as the browser suites of T8 do), keeps the clock's line.
    const billDay = payment.tradingDay ?? order.tradingDay ?? null;
    // The bill's day begins at its cut-off, or earlier when it was opened early (by hand, or for a
    // bill carried over): a payment taken in that early hour is still of its own day.
    const billDayRow = billDay
      ? await this.prisma.businessDay.findUnique({
          where: { branchId_day: { branchId: ctx.branchId, day: billDay } },
          select: { openedAt: true },
        })
      : null;
    const cutOff = billDay ? dayStartsAt(billDay, endsHour) : null;
    const dayBegan =
      cutOff && billDayRow?.openedAt && billDayRow.openedAt < cutOff ? billDayRow.openedAt : cutOff;
    const dayFitsMoment = dayBegan !== null && closedAt >= dayBegan;
    const sameDay = dayFitsMoment
      ? (
          await this.prisma.$transaction((tx) =>
            dayHere(tx, ctx, { userId, open: false, early: true }),
          )
        ).day === billDay
      : sameBusinessDay(closedAt, clock.now(), endsHour);
    const autoApprove = isManager || sameDay;
    // J1 (RF S16 strict, D8): a mobile-money refund is given back only when the network's
    // reference for the send is typed. Agreed without one, it waits (PENDING, approvedById set).
    const awaitingReference = payment.method === 'MOMO' && !dto.reference?.trim();
    const status =
      autoApprove && !awaitingReference ? RefundStatus.COMPLETED : RefundStatus.PENDING;

    const { refund, request } = await this.prisma.$transaction(async (tx) => {
      // The check above is a fast answer only. Under the payment's row lock the
      // refunds already made are summed again, so two refunds at once cannot both pass.
      // The order first (a post-close void takes the same lock), then the
      // payment; both re-read here, so a refund never lands on a payment already handed back.
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${dto.paymentId} FOR UPDATE`;
      const [nowOrder, nowPayment] = await Promise.all([
        tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } }),
        tx.payment.findUniqueOrThrow({ where: { id: dto.paymentId }, select: { status: true } }),
      ]);
      if (nowOrder.status === OrderStatus.VOIDED || nowPayment.status !== PaymentStatus.COMPLETED) {
        throw new ConflictException({
          code: 'PAYMENT_NOT_REFUNDABLE',
          message: 'This payment has already been handed back or voided.',
        });
      }
      const locked = await tx.refund.findMany({
        where: {
          paymentId: dto.paymentId,
          status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED, RefundStatus.COMPLETED] },
        },
        select: { amount: true },
      });
      const stillAvailable = new Decimal(payment.amount).sub(
        locked.reduce((sum, r) => sum.add(new Decimal(r.amount)), new Decimal(0)),
      );
      if (refundAmount.gt(stillAvailable)) {
        throw new BadRequestException(
          `Refund amount exceeds available balance. Max refundable: ${stillAvailable.toFixed(2)}`,
        );
      }
      // T19 0b: the amount is shared over the bill's lines by value, each share with its tax.
      const shares = await refundShares(tx, orderId, refundAmount);
      // T21A part 6: a refund is the money of the day it is given (today), pointing at its bill's day.
      const refundDay = (await dayHere(tx, ctx, { userId, early: true })).day;
      const refund = await tx.refund.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderId,
          paymentId: dto.paymentId,
          businessDay: refundDay,
          provider: dto.provider ?? payment.method,
          amount: dto.amount,
          reason: dto.reason,
          lines: { create: shares },
          status,
          createdById: userId,
          approvedById: autoApprove ? userId : null,
          // RF S16 (answered by decision): a mobile-money refund keeps its send reference, or
          // says it is waiting for one, so nobody reads COMPLETED as "the phone got it back".
          metadata: (() => {
            const mobile = payment.method === 'MOMO';
            const extra = mobile
              ? dto.reference?.trim()
                ? { reference: dto.reference.trim() }
                : { awaitingReference: true }
              : {};
            const m = { ...((dto.metadata as Record<string, unknown>) ?? {}), ...extra };
            return Object.keys(m).length ? (m as Prisma.InputJsonValue) : Prisma.JsonNull;
          })(),
        },
      });
      if (autoApprove) {
        if (!awaitingReference) await this.markPaymentRefundedIfFull(tx, dto.paymentId);
        return { refund, request: null };
      }
      const request = await this.approvals.open(tx, ctx, {
        kind: 'REFUND',
        level: 'MANAGER',
        subjectType: 'Refund',
        subjectId: refund.id,
        summary: `Refund ${refundAmount.toFixed(0)} on order ${order.orderNumber ?? order.id}, paid on an earlier day`,
        amount: refundAmount,
        payload: { orderId, paymentId: dto.paymentId, closedAt: closedAt.toISOString() },
        requestedById: userId,
      });
      return { refund, request };
    });

    if (!autoApprove) {
      await this.flagRefundAnomaly(orderId, refundAmount);
    }

    await this.audit.log({
      actorUserId: userId,
      action: !autoApprove
        ? 'REFUND_REQUESTED'
        : awaitingReference
          ? 'REFUND_AWAITING_REFERENCE'
          : 'REFUND_AUTO_COMPLETED',
      entityType: 'refund',
      entityId: refund.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId,
        paymentId: dto.paymentId,
        amount: dto.amount.toString(),
        reason: dto.reason,
        status,
        sameBusinessDay: sameDay,
        approvalRequestId: request?.id ?? null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ...refund,
      approvalRequestId: request?.id ?? null,
      needs: request ? 'MANAGER' : awaitingReference ? 'REFERENCE' : null,
    };
  }

  // ── (RF S16 strict): the reference of a mobile-money send ──

  /** Refunds agreed but not yet sent back: mobile money waiting for the network's reference. */
  async listAwaitingReference(ctx: BranchContext) {
    const rows = await this.prisma.refund.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: RefundStatus.PENDING,
        metadata: { path: ['awaitingReference'], equals: true },
      },
      include: { order: { select: { id: true, orderNumber: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      amount: r.amount.toString(),
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
      orderId: r.orderId,
      orderNumber: r.order?.orderNumber ?? null,
      approved: r.approvedById !== null,
    }));
  }

  /**
   * Typing the reference: an agreed refund becomes COMPLETED (and the payment REFUNDED when
   * nothing is left on it), under the order's and the payment's locks, as a refund is made. One
   * still waiting for a manager keeps the reference and completes when the manager agrees.
   */
  async recordReference(
    userId: string,
    ctx: BranchContext,
    refundId: string,
    reference: string,
    meta: RequestMeta,
  ) {
    const ref = reference.trim();
    if (!ref || ref.length > 64) {
      throw new BadRequestException('Type the network reference, up to 64 characters');
    }
    const refund = await this.prisma.refund.findFirst({
      where: { id: refundId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    const notWaiting = () =>
      new ConflictException({
        code: 'REFUND_NOT_AWAITING_REFERENCE',
        message: 'This refund is not waiting for a reference',
      });
    if (refund.status !== RefundStatus.PENDING || !isAwaitingReference(refund.metadata)) {
      throw notWaiting();
    }
    const agreed = refund.approvedById !== null;
    const metadata = {
      ...((refund.metadata as Record<string, unknown>) ?? {}),
      reference: ref,
      awaitingReference: false,
    } as Prisma.InputJsonValue;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${refund.orderId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${refund.paymentId} FOR UPDATE`;
      const done = await tx.refund.updateMany({
        where: {
          id: refund.id,
          status: RefundStatus.PENDING,
          metadata: { path: ['awaitingReference'], equals: true },
        },
        data: agreed ? { status: RefundStatus.COMPLETED, metadata } : { metadata },
      });
      if (done.count !== 1) throw notWaiting();
      if (agreed) await this.markPaymentRefundedIfFull(tx, refund.paymentId);
      return tx.refund.findUniqueOrThrow({ where: { id: refund.id } });
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'REFUND_REFERENCE_RECORDED',
      entityType: 'refund',
      entityId: refund.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: refund.orderId,
        paymentId: refund.paymentId,
        amount: refund.amount.toString(),
        reference: ref,
        status: updated.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return updated;
  }

  /**
   * J1 (S16 strict, D19): money agreed but never sent (the guest left, the number was wrong) comes
   * off "Money to send back" with a reason. The refund is DECLINED, nothing went back, and the
   * bill's refundable balance is free again. A refund still waiting for a manager is answered in
   * Approvals instead (its decline does the same).
   */
  async markNotSent(
    userId: string,
    ctx: BranchContext,
    refundId: string,
    reason: string,
    meta: RequestMeta,
  ) {
    const why = reason.trim();
    if (why.length < 3) throw new BadRequestException('Say why it was not sent');
    const refund = await this.prisma.refund.findFirst({
      where: { id: refundId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    const notWaiting = () =>
      new ConflictException({
        code: 'REFUND_NOT_AWAITING_REFERENCE',
        message: 'This refund is not waiting for a reference',
      });
    if (
      refund.status !== RefundStatus.PENDING ||
      !isAwaitingReference(refund.metadata) ||
      refund.approvedById === null
    ) {
      throw notWaiting();
    }
    const metadata = {
      ...((refund.metadata as Record<string, unknown>) ?? {}),
      awaitingReference: false,
      notSent: { reason: why, by: userId },
    } as Prisma.InputJsonValue;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${refund.orderId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${refund.paymentId} FOR UPDATE`;
      const done = await tx.refund.updateMany({
        where: {
          id: refund.id,
          status: RefundStatus.PENDING,
          metadata: { path: ['awaitingReference'], equals: true },
        },
        data: { status: RefundStatus.DECLINED, metadata },
      });
      if (done.count !== 1) throw notWaiting();
      return tx.refund.findUniqueOrThrow({ where: { id: refund.id } });
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'REFUND_NOT_SENT',
      entityType: 'refund',
      entityId: refund.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: refund.orderId,
        paymentId: refund.paymentId,
        amount: refund.amount.toString(),
        reason: why,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return updated;
  }

  // ── Approve Refund ──

  /**
   * Approving a pending refund answers its request for approval, so the same rule holds
   * whichever door is used: a refund on an earlier business day needs a manager.
   */
  async approveRefund(
    userId: string,
    ctx: BranchContext,
    refundId: string,
    _dto: ApproveRefundDto,
    _meta: RequestMeta,
    permissions: string[] = [],
  ) {
    const refund = await this.prisma.refund.findFirst({
      where: { id: refundId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'PENDING') {
      throw new ConflictException(`Cannot approve a refund in ${refund.status} status`);
    }
    const request = await this.prisma.approvalRequest.findFirst({
      where: { subjectType: 'Refund', subjectId: refund.id, status: 'PENDING' },
    });
    if (!request) {
      throw new ConflictException('This refund has no open request for approval');
    }
    await this.approvals.decide(ctx, { id: userId, permissions }, request.id, 'APPROVE');
    return this.prisma.refund.findUniqueOrThrow({ where: { id: refund.id } });
  }

  async getRefund(ctx: BranchContext, refundId: string) {
    const refund = await this.prisma.refund.findFirst({
      where: { id: refundId, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    return refund;
  }

  // ── List Order Refunds ──

  async listOrderRefunds(ctx: BranchContext, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    return this.prisma.refund.findMany({
      where: { orderId, branchId: ctx.branchId },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Post-Close Void ──

  async postCloseVoid(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: PostCloseVoidDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (order.status !== 'CLOSED') {
      throw new ConflictException('Post-close void is only allowed on CLOSED orders');
    }

    // Enforce 15-minute window from when the order was last updated (closed)
    const closedAt = order.updatedAt;
    const elapsedMs = Date.now() - closedAt.getTime();
    const windowMs = POST_CLOSE_VOID_WINDOW_MINUTES * 60 * 1000;
    if (elapsedMs > windowMs) {
      throw new ForbiddenException(
        `Post-close void window of ${POST_CLOSE_VOID_WINDOW_MINUTES} minutes has expired`,
      );
    }

    // Require manager PIN
    const manager = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!manager || !manager.quickPinHash) {
      throw new UnauthorizedException('Manager PIN required for post-close void');
    }
    const pinValid = await bcrypt.compare(dto.managerPin, manager.quickPinHash);
    if (!pinValid) {
      throw new UnauthorizedException('Invalid manager PIN');
    }

    // Void the order and mark all completed payments as REFUNDED
    const updated = await this.prisma.$transaction(async (tx) => {
      // Under the order lock (refunds take it too), the order must still be
      // closed and carry no refund: a void hands back the whole payment, so it cannot follow
      // a refund that already handed back part of it.
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
      const now = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        select: { status: true },
      });
      if (now.status !== 'CLOSED') {
        throw new ConflictException('Post-close void is only allowed on CLOSED orders');
      }
      const refunds = await tx.refund.count({
        where: {
          orderId,
          status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED, RefundStatus.COMPLETED] },
        },
      });
      if (refunds > 0) {
        throw new ConflictException({
          code: 'REFUNDS_EXIST',
          message: 'This bill already has a refund; refund the rest instead of voiding it.',
        });
      }
      const voidedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.VOIDED },
      });

      // The money handed back is a refund in every figure (the day's `refunded`, the
      // till's expected cash): one COMPLETED Refund row per payment, in this transaction.
      const handedBack = await tx.payment.findMany({
        where: { orderId, branchId: ctx.branchId, status: PaymentStatus.COMPLETED },
      });
      for (const p of handedBack) {
        // T19 0b: each payment handed back is shared over the lines still holding money.
        const shares = await refundShares(tx, orderId, new Decimal(p.amount));
        await tx.refund.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            orderId,
            paymentId: p.id,
            businessDay: (await dayHere(tx, ctx, { userId, early: true })).day,
            provider: p.method,
            amount: p.amount,
            lines: { create: shares },
            reason: `Post-close void: ${dto.reason}`,
            status: RefundStatus.COMPLETED,
            createdById: userId,
            approvedById: userId,
            metadata: { postCloseVoid: true },
          },
        });
      }
      await tx.payment.updateMany({
        where: { orderId, branchId: ctx.branchId, status: PaymentStatus.COMPLETED },
        data: { status: PaymentStatus.REFUNDED },
      });

      return voidedOrder;
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_POST_CLOSE_VOIDED',
      entityType: 'order',
      entityId: orderId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        reason: dto.reason,
        closedAt: closedAt.toISOString(),
        voidedAt: new Date().toISOString(),
        elapsedMinutes: Math.round(elapsedMs / 60000),
        pinVerified: true,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  // ── Helpers ──

  private async flagRefundAnomaly(orderId: string, amount: Decimal): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return;

    const existing = (order.anomalyFlags as Record<string, unknown>) ?? {};
    const flags = {
      ...existing,
      highValueRefund: {
        amount: amount.toFixed(2),
        flaggedAt: new Date().toISOString(),
      },
    };

    await this.prisma.order.update({
      where: { id: orderId },
      data: { anomalyFlags: flags as Prisma.InputJsonValue },
    });
  }
}
