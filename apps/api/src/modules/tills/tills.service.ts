import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Decimal } from '@prisma/client/runtime/library';
import { TILL_COUNTED } from '../../common/day/day-events';
import {
  ShiftStatus,
  TillSessionStatus,
  CashMovementType,
  VarianceStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { dayForWrite } from '../../common/day/day-here';
import { clock } from '../../common/clock';
import { OpenTillDto, SafeDropDto, ReconcileTillDto } from './dto';
import { normalizeTillCode } from '../quick-sale/till-code';
import { ApprovalRequestsService, ANSWER_KEY, ANSWER_MANAGER_KEY } from '../approval-requests';

interface BranchContext {
  branchId: string;
  organizationId: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class TillsService implements OnModuleInit {
  private readonly logger = new Logger(TillsService.name);

  /** What a supervisor's answer to a till over or short does. */
  onModuleInit() {
    this.approvals.registerEffect('TILL_VARIANCE', {
      approve: async (tx, req, approverId) => {
        // The person whose drawer it is never signs off its own over or short.
        const till = await tx.tillSession.findUnique({
          where: { id: req.subjectId },
          select: { operatorUserId: true, openedById: true },
        });
        if (till && (till.operatorUserId === approverId || till.openedById === approverId)) {
          throw new ForbiddenException({
            code: 'OWN_TILL',
            message: 'Someone other than the till’s own cashier signs its difference',
          });
        }
        const done = await tx.tillSession.updateMany({
          where: { id: req.subjectId, varianceSignOffRequired: true, varianceSignedOffAt: null },
          data: {
            varianceSignedOffById: approverId,
            varianceSignedOffAt: new Date(),
            closedAt: new Date(),
          },
        });
        if (done.count !== 1) throw new ConflictException('Till is not waiting for a sign-off');
      },
      // Declined: the count is not accepted; the till is open again to be counted once more.
      // What was counted stays in the audit trail and on the request.
      decline: async (tx, req, approverId) => {
        // Nor declines it (a decline wipes the count and reopens the till).
        const own = await tx.tillSession.findUnique({
          where: { id: req.subjectId },
          select: { operatorUserId: true, openedById: true },
        });
        if (own && (own.operatorUserId === approverId || own.openedById === approverId)) {
          throw new ForbiddenException({
            code: 'OWN_TILL',
            message: 'Someone other than the till’s own cashier answers its difference',
          });
        }
        await tx.tillSession.updateMany({
          where: {
            id: req.subjectId,
            varianceSignedOffAt: null,
            status: TillSessionStatus.RECONCILED,
          },
          data: {
            status: TillSessionStatus.OPEN,
            countedCash: null,
            variance: null,
            varianceStatus: null,
            reconciledAt: null,
            closedById: null,
            varianceSignOffRequired: false,
          },
        });
      },
    });
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly approvals: ApprovalRequestsService,
    // T21A part 4: a drawer counted tells the day (it may close by itself).
    @Optional() private readonly events?: EventEmitter2,
  ) {}

  async openTill(userId: string, ctx: BranchContext, dto: OpenTillDto, meta: RequestMeta) {
    // Operator must have an active shift in this branch
    const activeShift = await this.prisma.shift.findFirst({
      where: {
        branchId: ctx.branchId,
        openedById: userId,
        status: ShiftStatus.OPEN,
      },
    });

    if (!activeShift) {
      throw new BadRequestException('No active shift found. Open a shift before opening a till.');
    }

    // Check for an existing OPEN till session with the same till code in the same branch.
    // Codes are compared trimmed and upper-cased (H1F2, S-1): `drk-03` cannot be opened while
    // `DRK-03` is open, or both drawers would expect the same cash. The stored code is unchanged.
    const wanted = normalizeTillCode(dto.tillCode);
    const openTills = await this.prisma.tillSession.findMany({
      where: {
        branchId: ctx.branchId,
        status: TillSessionStatus.OPEN,
      },
      select: { id: true, tillCode: true },
    });
    const existingTill = openTills.find((t) => normalizeTillCode(t.tillCode) === wanted);

    if (existingTill) {
      throw new ConflictException(
        `Till "${dto.tillCode}" already has an active session in this branch`,
      );
    }

    const openingFloat = new Decimal(dto.openingFloat);
    // T21A part 2: the till stands on the day it opened in; it is opened on the one clock.
    const businessDay = await dayForWrite(this.prisma, ctx, userId);

    const till = await this.prisma.tillSession.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        businessDay,
        openedAt: clock.now(),
        shiftId: activeShift.id,
        tillCode: dto.tillCode,
        operatorUserId: userId,
        openedById: userId,
        openingFloat,
        expectedCash: openingFloat,
        status: TillSessionStatus.OPEN,
        notes: dto.notes || null,
      },
    });

    // Record OPENING_FLOAT cash movement
    await this.prisma.cashMovement.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        tillSessionId: till.id,
        shiftId: activeShift.id,
        type: CashMovementType.OPENING_FLOAT,
        amount: openingFloat,
        reason: 'Opening float',
        createdById: userId,
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'TILL_OPENED',
      entityType: 'TillSession',
      entityId: till.id,
      metadata: {
        tillCode: dto.tillCode,
        openingFloat: openingFloat.toString(),
        shiftId: activeShift.id,
        branchId: ctx.branchId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return till;
  }

  async safeDrop(
    tillId: string,
    userId: string,
    ctx: BranchContext,
    dto: SafeDropDto,
    meta: RequestMeta,
  ) {
    const till = await this.prisma.tillSession.findFirst({
      where: {
        id: tillId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
      },
    });

    if (!till) {
      throw new NotFoundException('Till session not found');
    }

    if (till.status !== TillSessionStatus.OPEN) {
      throw new ConflictException('Safe drop only allowed on an OPEN till session');
    }

    const amount = new Decimal(dto.amount);

    const movement = await this.prisma.cashMovement.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        tillSessionId: till.id,
        shiftId: till.shiftId,
        type: CashMovementType.SAFE_DROP,
        amount,
        reason: dto.reason,
        createdById: userId,
      },
    });

    // Update expected cash on till
    await this.prisma.tillSession.update({
      where: { id: till.id },
      data: {
        expectedCash: { decrement: amount },
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'TILL_SAFE_DROP',
      entityType: 'CashMovement',
      entityId: movement.id,
      metadata: {
        tillSessionId: till.id,
        amount: amount.toString(),
        reason: dto.reason,
        branchId: ctx.branchId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return movement;
  }

  async reconcileTill(
    tillId: string,
    userId: string,
    ctx: BranchContext,
    dto: ReconcileTillDto,
    meta: RequestMeta,
    permissions: string[] = [],
  ) {
    const till = await this.prisma.tillSession.findFirst({
      where: {
        id: tillId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
      },
    });

    if (!till) {
      throw new NotFoundException('Till session not found');
    }

    if (till.status !== TillSessionStatus.OPEN) {
      throw new ConflictException('Reconciliation only allowed on an OPEN till session');
    }

    const countedCash = new Decimal(dto.countedCash);

    // Compute expected cash from source data
    const expectedCash = await this.computeExpectedCash(till.id, till.openingFloat, ctx);

    const variance = countedCash.sub(expectedCash);
    const absVariance = variance.abs();

    let varianceStatus: VarianceStatus;
    // Tolerance: 0.01 to account for rounding
    if (absVariance.lte(new Decimal('0.01'))) {
      varianceStatus = VarianceStatus.MATCHED;
    } else if (variance.lt(0)) {
      varianceStatus = VarianceStatus.SHORT;
    } else {
      varianceStatus = VarianceStatus.OVER;
    }

    // Mismatch requires a reason
    if (varianceStatus !== VarianceStatus.MATCHED && !dto.varianceReason) {
      throw new BadRequestException(
        'Variance reason is required when counted cash does not match expected cash',
      );
    }

    // T6 (07-scenarios-and-rules.md, Closing): a small difference passes; above the venue's
    // limit a supervisor signs. Someone other than the till's own operator who may answer at
    // supervisor level signs as they count; otherwise the count waits for a sign-off, by a
    // supervisor's PIN on this device or from Approvals, and climbs to managers after the wait.
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { tillVarianceLimit: true },
    });
    const limit = new Decimal(settings?.tillVarianceLimit ?? 10000);
    const overLimit = absVariance.gt(limit);
    const signsNow =
      overLimit &&
      userId !== till.operatorUserId &&
      (permissions.includes(ANSWER_KEY) || permissions.includes(ANSWER_MANAGER_KEY));
    const waits = overLimit && !signsNow;
    const now = clock.now();

    const { reconciledTill, request } = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.tillSession.updateMany({
        where: { id: till.id, status: TillSessionStatus.OPEN },
        data: {
          countedCash,
          expectedCash,
          variance,
          varianceStatus,
          status: TillSessionStatus.RECONCILED,
          reconciledAt: now,
          closedById: userId,
          // A count that waits for a sign-off is not closed until it is signed.
          closedAt: waits ? null : now,
          varianceSignOffRequired: overLimit,
          varianceSignedOffById: signsNow ? userId : null,
          varianceSignedOffAt: signsNow ? now : null,
          notes: dto.varianceReason
            ? `${till.notes || ''}\nVariance reason: ${dto.varianceReason}`.trim()
            : dto.notes || till.notes,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('Reconciliation only allowed on an OPEN till session');
      }
      const request = waits
        ? await this.approvals.open(tx, ctx, {
            kind: 'TILL_VARIANCE',
            level: 'SUPERVISOR',
            subjectType: 'TillSession',
            subjectId: till.id,
            summary: `Till ${till.tillCode} ${varianceStatus === VarianceStatus.SHORT ? 'short' : 'over'} by ${absVariance.toFixed(0)}`,
            amount: variance,
            payload: {
              tillCode: till.tillCode,
              expectedCash: expectedCash.toString(),
              countedCash: countedCash.toString(),
              limit: limit.toString(),
              reason: dto.varianceReason ?? null,
            },
            requestedById: userId,
          })
        : null;
      const reconciledTill = await tx.tillSession.findUniqueOrThrow({ where: { id: till.id } });
      return { reconciledTill, request };
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'TILL_RECONCILED',
      entityType: 'TillSession',
      entityId: till.id,
      metadata: {
        tillCode: till.tillCode,
        expectedCash: expectedCash.toString(),
        countedCash: countedCash.toString(),
        variance: variance.toString(),
        varianceStatus,
        branchId: ctx.branchId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (varianceStatus !== VarianceStatus.MATCHED) {
      await this.audit.log({
        actorUserId: userId,
        action: 'TILL_RECONCILE_VARIANCE',
        entityType: 'TillSession',
        entityId: till.id,
        metadata: {
          tillCode: till.tillCode,
          varianceStatus,
          variance: variance.toString(),
          reason: dto.varianceReason,
          branchId: ctx.branchId,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    // T21A part 5 and 4: the drawer count is handed in (the house fills its figures), then the
    // day hears that a drawer is in. Both after the commit; a listener's failure never undoes it.
    if (this.events) {
      await this.events.emitAsync(TILL_COUNTED, {
        ctx: { organizationId: ctx.organizationId, branchId: ctx.branchId },
        tillId: till.id,
        byUserId: userId,
        reason: dto.varianceReason ?? null,
        otherDays: await this.otherDaysOf(till.id, ctx),
      });
    }

    return {
      ...reconciledTill,
      signOff: overLimit
        ? {
            required: true,
            limit: limit.toString(),
            signedOffById: reconciledTill.varianceSignedOffById,
            approvalRequestId: request?.id ?? null,
          }
        : { required: false },
    };
  }

  async getActiveTill(userId: string, ctx: BranchContext) {
    const till = await this.prisma.tillSession.findFirst({
      where: {
        branchId: ctx.branchId,
        operatorUserId: userId,
        status: TillSessionStatus.OPEN,
      },
      include: {
        shift: { select: { id: true, shiftNumber: true, status: true } },
      },
    });

    return till;
  }

  async getTillById(tillId: string, ctx: BranchContext) {
    const till = await this.prisma.tillSession.findFirst({
      where: {
        id: tillId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
      },
      include: {
        operatorUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        openedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        closedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        cashMovements: { orderBy: { createdAt: 'asc' } },
        shift: { select: { id: true, shiftNumber: true, status: true } },
      },
    });

    if (!till) {
      throw new NotFoundException('Till session not found');
    }

    return till;
  }

  async getTillSummary(tillId: string, ctx: BranchContext) {
    const till = await this.getTillById(tillId, ctx);

    const expectedCash = await this.computeExpectedCash(till.id, till.openingFloat, ctx);
    // T16B parts 0a and 0b: new fields beside the old ones.
    const other = await this.otherDaysOf(till.id, ctx);

    return {
      ...till,
      computedExpectedCash: expectedCash.toString(),
      lateCash: other.lateCash,
      fromOtherDays: other.fromOtherDays,
    };
  }

  /**
   * Check if there is an active till session for a given branch.
   * Used as a policy hook for cash payment acceptance.
   */
  async hasActiveTillInBranch(ctx: BranchContext): Promise<boolean> {
    const till = await this.prisma.tillSession.findFirst({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: TillSessionStatus.OPEN,
      },
      select: { id: true },
    });
    return !!till;
  }

  /**
   * Compute expected cash for a till session.
   *
   * expectedCash = openingFloat + cashSales + paidIn - safeDrops - cashPickups - refundCashOut - paidOut
   *
   * Data sources:
   * - openingFloat: from TillSession record (immutable after open)
   * - cashSales: completed CASH payments in the branch during the till session's open period
   * - paidIn: CashMovement rows of type PAID_IN for this till session
   * - safeDrops: CashMovement rows of type SAFE_DROP for this till session
   * - cashPickups: CashMovement rows of type CASH_PICKUP for this till session
   * - refundCashOut: completed refunds in the branch during the till session's open period
   *   (assumes cash refunds — all refunds counted for simplicity since provider tracking is pending)
   * - paidOut: CashMovement rows of type PAID_OUT for this till session
   */
  async computeExpectedCash(
    tillSessionId: string,
    openingFloat: Decimal | number | string,
    ctx: BranchContext,
    /** T21A 0g: read inside the caller's transaction (a take-over, under the drawer's lock). */
    db: Prisma.TransactionClient | PrismaService = this.prisma,
    /** T21A 0g: the end of the window when the till is being closed now. */
    until?: Date,
  ): Promise<Decimal> {
    const till = await db.tillSession.findUnique({
      where: { id: tillSessionId },
    });

    if (!till) {
      return new Decimal(openingFloat);
    }

    const timeStart = till.openedAt;
    const timeEnd = till.closedAt || until || clock.now();

    // EV-20: with several tills in one branch, each till counts its own cash. A payment
    // with no till code (the restaurant flow) is still counted, exactly as before.
    // Quick sales store the till code trimmed and upper-cased, so the session's code
    // is matched in that form too (the code as opened still matches, as before).
    const onThisTill: Prisma.PaymentWhereInput = {
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
      method: PaymentMethod.CASH,
      OR: [
        {
          tillCode: {
            in: Array.from(new Set([till.tillCode, normalizeTillCode(till.tillCode)])),
          },
        },
        { tillCode: null },
      ],
    };

    // Cash taken on this till during its window. RF B4: a cash payment refunded since (now
    // REFUNDED) was still taken into the drawer; its refund is subtracted below, once.
    const inWindow = await db.payment.findMany({
      where: {
        ...onThisTill,
        status: { in: ['COMPLETED', 'REFUNDED'] },
        createdAt: { gte: timeStart, lte: timeEnd },
      },
    });
    // T16B part 0b (V3-110): cash rung for another night belongs to that night's drawer, never to
    // the drawer open now. A payment of another day stays here only when that day has no drawer of
    // this code (the cash came into this one: 0a, a night that let go); T21A counted by the clock.
    const elsewhere = await this.daysWithOwnDrawer(db, ctx, till, inWindow);
    const cashPayments = inWindow.filter((p) => !elsewhere.has(p.tradingDay ?? ''));

    let cashSales = new Decimal(0);
    for (const p of cashPayments) {
      cashSales = cashSales.add(p.amount);
    }

    // Cash movements for this till
    const movements = await db.cashMovement.findMany({
      where: { tillSessionId },
    });

    let paidIn = new Decimal(0);
    let safeDrops = new Decimal(0);
    let cashPickups = new Decimal(0);
    let paidOut = new Decimal(0);
    let refundPayout = new Decimal(0);

    for (const m of movements) {
      switch (m.type) {
        case CashMovementType.PAID_IN:
          paidIn = paidIn.add(m.amount);
          break;
        case CashMovementType.SAFE_DROP:
          safeDrops = safeDrops.add(m.amount);
          break;
        case CashMovementType.CASH_PICKUP:
          cashPickups = cashPickups.add(m.amount);
          break;
        case CashMovementType.PAID_OUT:
          paidOut = paidOut.add(m.amount);
          break;
        case CashMovementType.REFUND_PAYOUT:
          refundPayout = refundPayout.add(m.amount);
          break;
      }
    }

    // Completed refunds during the till period that took cash out of THIS drawer: refunds of
    // cash payments taken on this till. A mobile-money or card refund never leaves
    // the drawer, and another till's cash refund is that till's.
    const refunds = await db.refund.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: 'COMPLETED',
        createdAt: { gte: timeStart, lte: timeEnd },
        payment: onThisTill,
      },
    });

    let refundCashOut = new Decimal(0);
    for (const r of refunds) {
      refundCashOut = refundCashOut.add(r.amount);
    }

    // expectedCash = openingFloat + cashSales + paidIn - safeDrops - cashPickups - refundCashOut - refundPayout - paidOut
    return new Decimal(openingFloat)
      .add(cashSales)
      .add(paidIn)
      .sub(safeDrops)
      .sub(cashPickups)
      .sub(refundCashOut)
      .sub(refundPayout)
      .sub(paidOut);
  }

  /** The days, other than this drawer's own, that had a drawer of the same code. */
  private async daysWithOwnDrawer(
    db: Prisma.TransactionClient | PrismaService,
    ctx: BranchContext,
    till: { id: string; tillCode: string; businessDay: string | null },
    payments: { tradingDay: string | null }[],
  ) {
    const other = [
      ...new Set(
        payments
          .map((p) => p.tradingDay)
          .filter((d): d is string => !!d && !!till.businessDay && d !== till.businessDay),
      ),
    ];
    if (!other.length) return new Set<string>();
    const codes = Array.from(new Set([till.tillCode, normalizeTillCode(till.tillCode)]));
    const rows = await db.tillSession.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        tillCode: { in: codes },
        businessDay: { in: other },
        id: { not: till.id },
      },
      select: { businessDay: true },
    });
    return new Set(rows.map((r) => r.businessDay ?? ''));
  }

  /**
   * T16B parts 0a and 0b: what the drawer's paper says beside its figure. `lateCash`: cash rung
   * for this drawer's night after the drawer was counted (a late entry), which belongs to this
   * night and never to the drawer open now. `fromOtherDays`: cash of another day that came into
   * this drawer because that day had no drawer of its own (a night that let go), by day.
   */
  async otherDaysOf(tillId: string, ctx: BranchContext) {
    const till = await this.prisma.tillSession.findFirst({
      where: { id: tillId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!till) return { lateCash: '0.00', fromOtherDays: [] as { day: string; cash: string }[] };
    const codes = Array.from(new Set([till.tillCode, normalizeTillCode(till.tillCode)]));
    const code: Prisma.PaymentWhereInput = {
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
      method: PaymentMethod.CASH,
      status: { in: ['COMPLETED', 'REFUNDED'] },
      OR: [{ tillCode: { in: codes } }, { tillCode: null }],
    };
    const late =
      till.businessDay && till.closedAt
        ? await this.prisma.payment.findMany({
            where: { ...code, tradingDay: till.businessDay, createdAt: { gt: till.closedAt } },
            select: { amount: true },
          })
        : [];
    const lateCash = late.reduce((a, p) => a.add(p.amount), new Decimal(0));
    const inWindow = await this.prisma.payment.findMany({
      where: {
        ...code,
        createdAt: { gte: till.openedAt, lte: till.closedAt ?? clock.now() },
      },
      select: { amount: true, tradingDay: true },
    });
    const elsewhere = await this.daysWithOwnDrawer(this.prisma, ctx, till, inWindow);
    const byDay = new Map<string, Decimal>();
    for (const p of inWindow) {
      if (!p.tradingDay || !till.businessDay || p.tradingDay === till.businessDay) continue;
      if (elsewhere.has(p.tradingDay)) continue;
      byDay.set(p.tradingDay, (byDay.get(p.tradingDay) ?? new Decimal(0)).add(p.amount));
    }
    return {
      lateCash: lateCash.toFixed(2),
      fromOtherDays: [...byDay.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, cash]) => ({ day, cash: cash.toFixed(2) })),
    };
  }
}
