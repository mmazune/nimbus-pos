import { assertNoPendingPayment, assertReferenceFree } from '../../common/pay/payment-guards';
import { assertDayOpen } from '../../common/day/day-open';
import {
  Injectable,
  Optional,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma, PaymentStatus, PaymentIntentStatus } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { MtnAdapter } from './adapters/mtn.adapter';
import { QuickPinService } from '../auth/quick-pin.service';
import {
  SUPERVISOR_RIGHTS,
  claimDigits,
  judgeSeen,
  lastFour,
  personFromPin,
} from '../../common/money/digits';
import {
  CloseOrderDto,
  CreatePaymentIntentDto,
  CancelPaymentIntentDto,
  CreateManualReferencePaymentDto,
} from './dto';
import { randomUUID } from 'crypto';
import { closeOrderInTx } from '../orders/order-close';
import { clock } from '../../common/clock';
import { drawerLockShared } from '../tills/drawer-lock';
import { ORDER_CLOSED } from '../orders/order-events';

interface BranchContext {
  branchId: string;
  organizationId: string;
  roleId?: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

// States in which a payment is accepted: once the order has been sent, up to served.
const PAYABLE_ORDER_STATES: string[] = ['SENT', 'IN_KITCHEN', 'READY', 'SERVED'];

// States from which a payment intent can be created
const PAYABLE_STATES: string[] = ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'];

export type PaymentEventType =
  | 'PAYMENT_INTENT_CREATED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_SUCCEEDED'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_CANCELLED'
  | 'PAYMENT_MANUAL_REFERENCE_RECORDED'
  | 'ORDER_BALANCE_UPDATED'
  | 'ORDER_AUTO_SETTLED';

export interface PaymentEvent {
  eventType: PaymentEventType;
  orderId: string;
  paymentIntentId?: string;
  paymentId?: string;
  provider?: string;
  status: string;
  amount?: string;
  remainingBalance?: string;
  verificationStatus?: string;
  at: string;
  branchId: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mtnAdapter: MtnAdapter,
    private readonly eventEmitter: EventEmitter2,
    // Needed only when a second person, a supervisor or a pays-later yes is named by PIN.
    @Optional() private readonly quickPin?: QuickPinService,
  ) {}

  /** T16A part 6 and 7: a named person by the PIN they type on this device. */
  private pinPerson(ctx: BranchContext, pin: string, callerId: string, what: string, rights: string[] | null) {
    return personFromPin(
      this.prisma,
      (b, x) => {
        if (!this.quickPin) throw new Error('QuickPinService is not available');
        return this.quickPin.derivePinLookupHash(b, x);
      },
      ctx,
      pin,
      callerId,
      what,
      rights,
    );
  }

  // ── Helpers ──

  async getOutstandingBalance(
    orderId: string,
    branchId: string,
    client?: Prisma.TransactionClient,
  ): Promise<Decimal> {
    const db = client ?? this.prisma;
    const order = await db.order.findFirst({
      where: { id: orderId, branchId },
    });
    if (!order) return new Decimal(0);

    const payments = await db.payment.findMany({
      where: { orderId, branchId, status: PaymentStatus.COMPLETED },
    });

    const totalPaid = payments.reduce((sum, p) => sum.add(new Decimal(p.amount)), new Decimal(0));
    const outstanding = new Decimal(order.total).sub(totalPaid);
    return outstanding.lt(0) ? new Decimal(0) : outstanding;
  }

  private async autoSettleIfFullyPaid(
    orderId: string,
    branchId: string,
    userId?: string,
    meta?: RequestMeta,
  ): Promise<boolean> {
    // The balance check and the close happen in one transaction, through the one close door.
    const settled = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${branchId} FOR UPDATE`;
      const order = await tx.order.findFirst({ where: { id: orderId, branchId } });
      if (!order || order.status === 'CLOSED' || order.status === 'VOIDED') return null;

      const outstanding = await this.getOutstandingBalance(orderId, branchId, tx);
      if (outstanding.gt(0)) return { order, outstanding, closed: null };

      // E1F (S9, ruling R-d default): money that covers the bill does not close an order that
      // was never sent or still has unsent lines. The money stays recorded and the order stays
      // open; it closes when the last line is sent or removed (OrdersService.closeIfSettled).
      if (!PAYABLE_ORDER_STATES.includes(order.status)) return { order, outstanding, closed: null };
      const live = await tx.orderItem.findMany({
        where: { orderId, voidedAt: null },
        select: { sentAt: true },
      });
      if (live.length === 0 || live.some((l) => l.sentAt === null)) {
        return { order, outstanding, closed: null };
      }

      const closed = await closeOrderInTx(tx, {
        orderId,
        orgId: order.orgId,
        branchId,
        userId: userId ?? null,
        source: 'auto-settle',
        auditAction: 'ORDER_AUTO_SETTLED',
        auditMetadata: {
          orderTotal: order.total.toString(),
          trigger: 'auto_settle_balance_zero',
        },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });
      return { order, outstanding, closed };
    });
    if (!settled) return false;

    if (settled.closed) {
      if (settled.closed.event) this.eventEmitter.emit(ORDER_CLOSED, settled.closed.event);
      this.emitEvent({
        eventType: 'ORDER_AUTO_SETTLED',
        orderId,
        status: 'CLOSED',
        remainingBalance: '0.00',
        at: new Date().toISOString(),
        branchId,
      });
      return true;
    }

    this.emitEvent({
      eventType: 'ORDER_BALANCE_UPDATED',
      orderId,
      status: settled.order.status,
      remainingBalance: settled.outstanding.toFixed(2),
      at: new Date().toISOString(),
      branchId,
    });
    return false;
  }

  /**
   * A payment is accepted only when the order has been sent, has at least one line that
   * is not voided, and has no line still waiting to be sent. Called inside the transaction,
   * under the order row lock, so a line cannot be added or voided between check and write.
   */
  private async assertOrderPayable(
    db: Prisma.TransactionClient,
    order: { id: string; status: string },
  ): Promise<void> {
    if (!PAYABLE_ORDER_STATES.includes(order.status)) {
      throw new ConflictException(
        `Cannot take payment on an order in ${order.status} state. The order must be sent first.`,
      );
    }
    const lines = await db.orderItem.findMany({
      where: { orderId: order.id, voidedAt: null },
      select: { sentAt: true },
    });
    if (lines.length === 0) {
      throw new ConflictException({
        code: 'ORDER_HAS_NO_ITEMS',
        message: 'There is nothing on this order to pay for.',
      });
    }
    if (lines.some((l) => l.sentAt === null)) {
      throw new ConflictException({
        code: 'UNSENT_ITEMS',
        message: 'Send or remove the unsent items first',
      });
    }
  }

  private emitEvent(event: PaymentEvent) {
    this.eventEmitter.emit('payment.update', event);
  }

  // ── Close Order with Payment ──

  async closeOrderWithPayment(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: CloseOrderDto,
    meta: RequestMeta,
  ) {
    const found = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Order not found');

    // T16A parts 6 and 7: who said yes, by PIN on this device, before anything is written.
    const people: { second: string | null; supervisor: string | null; allowedBy: string | null }[] = [];
    for (const p of dto.payments) {
      if (new Decimal(p.amount).lte(0)) {
        throw new BadRequestException('Payment amounts must be positive');
      }
      const who = { second: null as string | null, supervisor: null as string | null, allowedBy: null as string | null };
      if (p.last4 !== undefined) lastFour(p.last4);
      if (p.method === 'MOMO' && p.last4 && !p.seen) {
        throw new BadRequestException({
          code: 'SAY_SEEN_OR_NOT',
          message: 'Say whether the message was seen on the venue phone',
        });
      }
      if (p.secondPersonPin) {
        who.second = await this.pinPerson(ctx, p.secondPersonPin, userId, 'DIGITS_LET_THROUGH', null);
        if (who.second === userId) {
          throw new BadRequestException({
            code: 'SECOND_PERSON_IS_ANOTHER',
            message: 'The second person is someone other than the one taking the money',
          });
        }
      }
      if (p.supervisorPin) {
        who.supervisor = await this.pinPerson(ctx, p.supervisorPin, userId, 'NOT_SEEN_YES', SUPERVISOR_RIGHTS);
      }
      if (p.method === 'ON_ACCOUNT') {
        if (!p.customerAccountId || !p.allowedByPin) {
          throw new BadRequestException({
            code: 'PAYS_LATER_NEEDS_ACCOUNT',
            message: 'Pays later needs the customer account and the PIN of the manager who allows it',
          });
        }
        who.allowedBy = await this.pinPerson(ctx, p.allowedByPin, userId, 'PAYS_LATER_ALLOWED', [
          'pos:approvals:answer-manager',
        ]);
      }
      if (p.method === 'APP' && !p.appName?.trim()) {
        throw new BadRequestException({ code: 'APP_NAME', message: 'Name the app that pays us' });
      }
      people.push(who);
      if (p.method === 'MOMO' && !p.last4) {
        const succeededIntent = await this.prisma.paymentIntent.findFirst({
          where: { orderId, branchId: ctx.branchId, status: PaymentIntentStatus.SUCCEEDED },
        });
        if (!succeededIntent) {
          throw new BadRequestException(
            'MOMO payment requires a succeeded payment intent. Create an intent first.',
          );
        }
      }
    }

    // Block close if pending MOMO intents exist
    const pendingIntents = await this.prisma.paymentIntent.findMany({
      where: {
        orderId,
        branchId: ctx.branchId,
        status: { in: [PaymentIntentStatus.PENDING, PaymentIntentStatus.REQUIRES_ACTION] },
      },
    });
    if (pendingIntents.length > 0) {
      throw new ConflictException(
        'Cannot close order while MOMO payment intents are still pending. Cancel or wait for resolution.',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // T16B 0c (V3-109): paying a bill a close left behind carries it to today by itself.
      await assertDayOpen(tx, ctx, { orderId, userId, pay: true });
      // T21A 0g: cash into the drawers never crosses a take-over's count (no till code: every drawer).
      if (dto.payments.some((p) => p.method === 'CASH'))
        await drawerLockShared(tx, ctx.branchId, null);
      // Lock the order, then judge everything against the locked state.
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
        include: { payments: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      await this.assertOrderPayable(tx, order);
      await assertNoPendingPayment(tx, orderId); // Never paid twice
      // T16A part 7 (S-56, S-60): a bill under what its party agreed to spend closes only when
      // the rest is charged or a manager lets it go with a reason.
      if (
        order.agreedSpend != null &&
        new Decimal(order.total).lt(order.agreedSpend) &&
        !order.agreedLetGoById
      ) {
        throw new ConflictException({
          code: 'UNDER_AGREED_SPEND',
          message: `The party agreed to spend UGX ${new Decimal(order.agreedSpend).toFixed(0)}: charge the rest or a manager lets it go`,
          rest: new Decimal(order.agreedSpend).sub(order.total).toFixed(2),
        });
      }

      const orderTotal = new Decimal(order.total);
      const alreadyPaid = order.payments
        .filter((p) => p.status === 'COMPLETED')
        .reduce((sum, p) => sum.add(new Decimal(p.amount)), new Decimal(0));
      const due = Decimal.max(orderTotal.sub(alreadyPaid), new Decimal(0));

      // Cash may be more than is owed; every other method must fit what is left.
      const nonCash = dto.payments
        .filter((p) => p.method !== 'CASH')
        .reduce((sum, p) => sum.add(new Decimal(p.amount)), new Decimal(0));
      const cashHanded = dto.payments
        .filter((p) => p.method === 'CASH')
        .reduce((sum, p) => sum.add(new Decimal(p.amount)), new Decimal(0));

      if (nonCash.gt(due)) {
        throw new BadRequestException(
          'Overpayment is only allowed when CASH is included (change due is returned for cash)',
        );
      }
      const totalHanded = nonCash.add(cashHanded);
      if (totalHanded.lt(due)) {
        throw new BadRequestException(
          `Insufficient payment: ${due.toFixed(2)} is still owed but only ${totalHanded.toFixed(2)} was offered`,
        );
      }
      const change = totalHanded.sub(due);
      // T21A part 5 (three blind drawers): cash taken by somebody holding exactly one open till
      // here goes into that till; with none, or more than one, it stays every drawer's (EV-20).
      const heldTills = cashHanded.gt(0)
        ? await tx.tillSession.findMany({
            where: { branchId: ctx.branchId, operatorUserId: userId, status: 'OPEN' },
            select: { tillCode: true },
            take: 2,
          })
        : [];
      const cashTill = heldTills.length === 1 ? heldTills[0].tillCode : null;

      // E1F (N2): the change comes out of the cash rows from the last one backwards, so cash
      // 75,000 + 5,000 on 74,000 gives 6,000 change. Each row's stored amount is what it paid
      // towards the bill; `tendered` keeps what was handed over and `changeGiven` what came back.
      const changeByIndex = new Map<number, Decimal>();
      let changeLeft = change;
      for (let i = dto.payments.length - 1; i >= 0 && changeLeft.gt(0); i--) {
        if (dto.payments[i].method !== 'CASH') continue;
        const take = Decimal.min(changeLeft, new Decimal(dto.payments[i].amount));
        changeByIndex.set(i, take);
        changeLeft = changeLeft.sub(take);
      }

      const paymentRecords = [];
      for (let i = 0; i < dto.payments.length; i++) {
        const p = dto.payments[i];
        const handed = new Decimal(p.amount);
        const changeHere = changeByIndex.get(i) ?? new Decimal(0);
        const applied = handed.sub(changeHere);
        const who = people[i];
        // T16A part 6 (V3-63): "not seen" above the limit needs the supervisor or an open
        // "messages are slow".
        const seenPath = (p.method === 'MOMO' || p.method === 'CARD') && !!p.last4;
        const judged =
          p.method === 'MOMO' && p.last4 && p.seen
            ? await judgeSeen(tx, ctx, p.seen, applied, who.supervisor)
            : { slowWindowId: null, supervisorId: null };
        // T16A part 7: pays later goes on the account, never above its limit.
        if (p.method === 'ON_ACCOUNT') {
          const took = await tx.$executeRaw`
            UPDATE "customer_accounts" SET "open_balance" = "open_balance" + ${applied}, "updated_at" = now()
            WHERE "id" = ${p.customerAccountId} AND "org_id" = ${ctx.organizationId} AND "status" = 'ACTIVE'
              AND ("credit_limit" IS NULL OR "open_balance" + ${applied} <= "credit_limit")`;
          if (took !== 1) {
            throw new ConflictException({
              code: 'PAYS_LATER_REFUSED',
              message: 'This account is not open here or the bill is above what it may owe',
            });
          }
        }
        const payment = await tx.payment
          .create({
            data: {
              orgId: ctx.organizationId,
              branchId: ctx.branchId,
              orderId,
              amount: applied,
              tendered: p.method === 'CASH' ? handed : null,
              changeGiven: p.method === 'CASH' ? changeHere : null,
              method: p.method,
              status: PaymentStatus.COMPLETED,
              captureMode: seenPath || p.method === 'ON_ACCOUNT' || p.method === 'APP' ? 'MANUAL_REFERENCE' : 'ONLINE_PROVIDER',
              verificationStatus: seenPath
                ? p.seen === 'SEEN'
                  ? 'VERIFIED'
                  : 'UNVERIFIED'
                : 'NOT_REQUIRED',
              transactionId: p.transactionId ?? null,
              postedAt: new Date(),
              momoNetwork: p.method === 'MOMO' ? (p.network ?? null) : null,
              momoLast4: p.method === 'MOMO' ? (p.last4 ?? null) : null,
              cardLast4: p.method === 'CARD' ? (p.last4 ?? null) : undefined,
              seen: p.method === 'MOMO' ? (p.seen ?? null) : null,
              seenById: p.method === 'MOMO' && p.seen ? userId : null,
              seenAt: p.method === 'MOMO' && p.seen ? new Date() : null,
              secondPersonId: who.second,
              supervisorId: judged.supervisorId,
              slowWindowId: judged.slowWindowId,
              customerAccountId: p.method === 'ON_ACCOUNT' ? p.customerAccountId : null,
              allowedById: who.allowedBy,
              appName: p.method === 'APP' ? p.appName!.trim() : null,
              enteredById: userId,
              tillCode: p.method === 'CASH' ? cashTill : null,
              createdAt: clock.now(),
              metadata: p.metadata ? (p.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
            },
          })
          .catch((e: unknown) => {
            // T15 (RF B1 index): one MOMO payment per bill and provider reference
            if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
              throw new ConflictException({
                code: 'MOMO_REFERENCE_USED',
                message: 'This mobile-money reference is already recorded on this bill',
              });
            }
            throw e;
          });
        // T16A part 6 (S-3): the digits pay for this one thing today, in the whole venue.
        if (seenPath) {
          await claimDigits(tx, ctx, {
            kind: p.method === 'CARD' ? 'CARD' : 'MOBILE',
            last4: p.last4!,
            use: 'BILL',
            subjectId: orderId,
            subjectLabel: `bill ${order.orderNumber}`,
            amount: applied,
            network: p.network ?? null,
            paymentId: payment.id,
            claimedById: userId,
            letThroughById: who.second,
          });
        }
        paymentRecords.push(payment);
      }

      const totalCovered = alreadyPaid.add(due);
      const closed = await closeOrderInTx(tx, {
        orderId,
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        userId,
        source: 'payment',
        auditAction: 'ORDER_PAID_AND_CLOSED',
        auditMetadata: {
          orderTotal: orderTotal.toFixed(2),
          totalPaid: totalCovered.toFixed(2),
          cashHandedOver: cashHanded.toFixed(2),
          changeDue: change.toFixed(2),
          paymentCount: dto.payments.length,
          methods: dto.payments.map((p) => p.method),
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return { closed, payments: paymentRecords, orderTotal, totalCovered, change, cashHanded };
    });

    const closedOrder = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId } });

    for (const payment of result.payments) {
      await this.audit.log({
        actorUserId: userId,
        action: 'PAYMENT_RECORDED',
        entityType: 'payment',
        entityId: payment.id,
        metadata: {
          orderId,
          // This used to omit branchId entirely, making the event structurally
          // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
          // ANDs `metadata.branchId = X-Branch-Id`).
          branchId: ctx.branchId,
          method: payment.method,
          amount: payment.amount.toString(),
          tendered: payment.tendered?.toString() ?? null,
          changeGiven: payment.changeGiven?.toString() ?? null,
          status: payment.status,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    if (result.closed.event) this.eventEmitter.emit(ORDER_CLOSED, result.closed.event);
    this.emitEvent({
      eventType: 'ORDER_AUTO_SETTLED',
      orderId,
      status: 'CLOSED',
      remainingBalance: '0.00',
      at: new Date().toISOString(),
      branchId: ctx.branchId,
    });

    return {
      order: closedOrder,
      payments: result.payments,
      orderTotal: result.orderTotal.toFixed(2),
      totalPaid: result.totalCovered.toFixed(2),
      cashHandedOver: result.cashHanded.toFixed(2),
      changeDue: result.change.toFixed(2),
      change: result.change.toFixed(2),
      tableFreed: result.closed.tableFreed,
    };
  }

  // ── Create Payment Intent (MOMO) ──

  async createPaymentIntent(
    userId: string,
    ctx: BranchContext,
    dto: CreatePaymentIntentDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: dto.orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (['VOIDED', 'CLOSED'].includes(order.status)) {
      throw new ConflictException(`Cannot create payment intent for ${order.status} order`);
    }

    if (!PAYABLE_STATES.includes(order.status)) {
      throw new ConflictException(
        `Cannot create payment intent for order in ${order.status} state`,
      );
    }

    // Idempotency check
    if (dto.idempotencyKey) {
      const existing = await this.prisma.paymentIntent.findFirst({
        where: { idempotencyKey: dto.idempotencyKey, branchId: ctx.branchId },
      });
      if (existing) return existing;
    }

    // RF B1: a phone is never asked for more than is left on the bill.
    const left = await this.getOutstandingBalance(order.id, ctx.branchId);
    if (new Decimal(dto.amount).gt(left)) {
      throw new ConflictException({
        code: 'INTENT_ABOVE_BALANCE',
        message: `Only ${left.toFixed(2)} is left on this bill`,
        remainingBalance: left.toFixed(2),
      });
    }

    const msisdn = dto.phoneNumber.replace(/^\+/, '');
    const externalId = randomUUID();

    const intent = await this.prisma.paymentIntent.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: dto.orderId,
        provider: dto.provider,
        amount: dto.amount,
        currency: dto.currency ?? this.mtnAdapter.getDefaultCurrency(),
        status: PaymentIntentStatus.REQUIRES_ACTION,
        customerPhone: dto.phoneNumber,
        externalId,
        requestedAmount: dto.amount,
        requestedMsisdn: msisdn,
        idempotencyKey: dto.idempotencyKey ?? null,
        metadata: dto.metadata
          ? (dto.metadata as Prisma.InputJsonValue)
          : ({ phoneNumber: dto.phoneNumber } as Prisma.InputJsonValue),
      },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'PAYMENT_INTENT_CREATED',
      entityType: 'paymentIntent',
      entityId: intent.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: dto.orderId,
        provider: dto.provider,
        amount: dto.amount.toString(),
        currency: dto.currency ?? 'UGX',
        externalId,
        phoneNumber: dto.phoneNumber,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    this.emitEvent({
      eventType: 'PAYMENT_INTENT_CREATED',
      orderId: dto.orderId,
      paymentIntentId: intent.id,
      provider: dto.provider,
      status: 'REQUIRES_ACTION',
      amount: dto.amount.toString(),
      at: new Date().toISOString(),
      branchId: ctx.branchId,
    });

    // MTN real call
    if (dto.provider === 'MTN' && this.mtnAdapter.isEnabled()) {
      try {
        const result = await this.mtnAdapter.requestToPay({
          externalId,
          amount: String(dto.amount),
          currency: dto.currency ?? this.mtnAdapter.getDefaultCurrency(),
          payerMsisdn: msisdn,
        });

        await this.audit.log({
          actorUserId: userId,
          action: 'PAYMENT_INTENT_OUTBOUND_SENT',
          entityType: 'paymentIntent',
          entityId: intent.id,
          metadata: {
            // This used to omit branchId entirely, making the event structurally
            // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
            // ANDs `metadata.branchId = X-Branch-Id`).
            branchId: ctx.branchId,
            provider: 'MTN',
            externalId,
            success: result.success,
            httpStatus: result.httpStatus,
            error: result.error,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });

        if (!result.success) {
          await this.prisma.paymentIntent.update({
            where: { id: intent.id },
            data: {
              status: PaymentIntentStatus.FAILED,
              failureReason: result.error ?? 'MTN RequestToPay failed',
            },
          });
          this.emitEvent({
            eventType: 'PAYMENT_FAILED',
            orderId: dto.orderId,
            paymentIntentId: intent.id,
            provider: dto.provider,
            status: 'FAILED',
            amount: dto.amount.toString(),
            at: new Date().toISOString(),
            branchId: ctx.branchId,
          });
          return await this.prisma.paymentIntent.findUnique({ where: { id: intent.id } });
        }

        this.emitEvent({
          eventType: 'PAYMENT_PENDING',
          orderId: dto.orderId,
          paymentIntentId: intent.id,
          provider: dto.provider,
          status: 'REQUIRES_ACTION',
          amount: dto.amount.toString(),
          at: new Date().toISOString(),
          branchId: ctx.branchId,
        });
      } catch (err) {
        this.logger.error(`MTN RequestToPay failed for intent ${intent.id}`, err);
        await this.prisma.paymentIntent.update({
          where: { id: intent.id },
          data: {
            status: PaymentIntentStatus.FAILED,
            failureReason: err instanceof Error ? err.message : 'Unknown error',
          },
        });
      }
    }

    return intent;
  }

  // ── Get Payment Intent ──

  async getPaymentIntent(ctx: BranchContext, intentId: string) {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { id: intentId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!intent) throw new NotFoundException('Payment intent not found');
    return intent;
  }

  // ── Get Payment Intent Status ──

  async getPaymentIntentStatus(ctx: BranchContext, intentId: string) {
    const intent = await this.getPaymentIntent(ctx, intentId);
    const outstanding = await this.getOutstandingBalance(intent.orderId, ctx.branchId);
    return {
      id: intent.id,
      status: intent.status,
      provider: intent.provider,
      externalId: intent.externalId,
      requestedAmount: intent.requestedAmount?.toString(),
      confirmedAmount: intent.confirmedAmount?.toString() ?? null,
      failureReason: intent.failureReason,
      remainingBalance: outstanding.toFixed(2),
    };
  }

  // ── Cancel Payment Intent ──

  async cancelPaymentIntent(
    userId: string,
    ctx: BranchContext,
    intentId: string,
    dto: CancelPaymentIntentDto,
    meta: RequestMeta,
  ) {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { id: intentId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!intent) throw new NotFoundException('Payment intent not found');

    const cancellableStates: PaymentIntentStatus[] = [
      PaymentIntentStatus.PENDING,
      PaymentIntentStatus.REQUIRES_ACTION,
    ];
    if (!cancellableStates.includes(intent.status)) {
      throw new ConflictException(`Cannot cancel intent in ${intent.status} status`);
    }

    const updated = await this.prisma.paymentIntent.update({
      where: { id: intentId },
      data: { status: PaymentIntentStatus.CANCELLED },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'PAYMENT_INTENT_CANCELLED',
      entityType: 'paymentIntent',
      entityId: intentId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: intent.orderId,
        reason: dto.reason ?? null,
        previousStatus: intent.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    this.emitEvent({
      eventType: 'PAYMENT_CANCELLED',
      orderId: intent.orderId,
      paymentIntentId: intentId,
      provider: intent.provider,
      status: 'CANCELLED',
      at: new Date().toISOString(),
      branchId: ctx.branchId,
    });

    return updated;
  }

  // ── Process Webhook ──

  async processWebhook(
    provider: string,
    payload: Record<string, unknown>,
    headers?: Record<string, string>,
  ) {
    // 1. Persist raw payload FIRST
    const webhookEvent = await this.prisma.webhookEvent.create({
      data: {
        provider,
        eventType: (payload.event_type as string) ?? (payload.eventType as string) ?? 'UNKNOWN',
        raw: payload as Prisma.InputJsonValue,
        verified: false,
        signature: headers?.['x-signature'] ?? headers?.['authorization'] ?? null,
        headers: headers ? (headers as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });

    // C-28-EXEMPT: PAYMENT_WEBHOOK_RECEIVED — raw webhook receipt before any order/intent resolution; method has no ctx/branch param at all. Deferred: needs a new lookup.
    await this.audit.log({
      action: 'PAYMENT_WEBHOOK_RECEIVED',
      entityType: 'webhookEvent',
      entityId: webhookEvent.id,
      metadata: { provider, eventType: webhookEvent.eventType },
    });

    // 2. Resolve references
    const externalId =
      (payload.externalId as string) ??
      (payload.external_id as string) ??
      (payload.referenceId as string) ??
      null;

    const providerTransactionId =
      (payload.financialTransactionId as string) ??
      (payload.transaction_id as string) ??
      (payload.transactionId as string) ??
      null;

    const status = (payload.status as string) ?? (payload.transaction_status as string) ?? null;

    let intentUpdated = false;
    let paymentCreated = false;
    let autoSettled = false;
    let verifiedWithProvider = false;
    let processingError: string | null = null;

    try {
      if (externalId) {
        let intent = await this.prisma.paymentIntent.findUnique({ where: { externalId } });
        if (!intent) {
          intent = await this.prisma.paymentIntent.findFirst({
            where: { providerRef: externalId, provider },
          });
        }
        if (!intent && providerTransactionId) {
          intent = await this.prisma.paymentIntent.findFirst({
            where: { providerTransactionId, provider },
          });
        }

        if (intent) {
          // RF B1: the callback has no sign-in, so its body only says WHICH intent to look at.
          // The money is never read from it: the amount is the intent's own, capped at what is
          // left on the bill. With the adapter on, the status itself is fetched from the provider,
          // server to server (data-money rule 5); with it off (a venue confirming on the till)
          // the body's status is taken, never its amount.
          let claimedStatus = status;
          let txnId = providerTransactionId;
          let msisdn: string | null = (payload.payer as Record<string, string>)?.partyId ?? null;
          if (provider === 'MTN' && this.mtnAdapter.isEnabled() && intent.externalId) {
            const live = await this.mtnAdapter.getPaymentStatus(intent.externalId);
            claimedStatus = live.providerStatus;
            txnId = live.financialTransactionId ?? txnId;
            msisdn = live.payerMsisdn ?? null;
            verifiedWithProvider = true;
          }
          const normalizedStatus = this.mtnAdapter.normalizeStatus(claimedStatus);
          const intentId = intent.id;

          if (normalizedStatus) {
            // Under the order lock, then the intent's: one delivery at a time per bill. An intent
            // changes only from PENDING / REQUIRES_ACTION; a second delivery finds it settled.
            const outcome = await this.prisma.$transaction(
              async (tx) => {
                await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${intent!.orderId} FOR UPDATE`;
                await tx.$queryRaw`SELECT "id" FROM "payment_intents" WHERE "id" = ${intentId} FOR UPDATE`;
                const cur = await tx.paymentIntent.findUniqueOrThrow({ where: { id: intentId } });
                const open: PaymentIntentStatus[] = [
                  PaymentIntentStatus.PENDING,
                  PaymentIntentStatus.REQUIRES_ACTION,
                ];
                if (!open.includes(cur.status)) {
                  return { changed: false as const, intent: cur, settledAs: cur.status };
                }
                const updated = await tx.paymentIntent.update({
                  where: { id: cur.id },
                  data: {
                    status: normalizedStatus as PaymentIntentStatus,
                    providerRef: externalId ?? cur.providerRef,
                    providerTransactionId: txnId ?? cur.providerTransactionId,
                    // what the guest's phone was asked for, never a figure from the body
                    confirmedAmount: normalizedStatus === 'SUCCEEDED' ? cur.amount : null,
                    confirmedMsisdn: msisdn,
                    webhookEventIdLast: webhookEvent.id,
                    failureReason:
                      normalizedStatus === 'FAILED'
                        ? ((payload.reason as Record<string, string>)?.message ??
                          (payload.reason as string) ??
                          null)
                        : null,
                  },
                });
                if (normalizedStatus !== 'SUCCEEDED') {
                  return { changed: true as const, intent: updated, payment: null };
                }
                const order = await tx.order.findUnique({ where: { id: cur.orderId } });
                if (!order || order.status === 'VOIDED' || order.status === 'CLOSED') {
                  // The phone paid, but the bill is gone: no money goes on it. The intent keeps
                  // SUCCEEDED and the audit row below asks a manager to hand the money back.
                  return {
                    changed: true as const,
                    intent: updated,
                    payment: null,
                    unapplied: order?.status ?? 'MISSING',
                  };
                }
                const left = await this.getOutstandingBalance(cur.orderId, cur.branchId, tx);
                const amount = Decimal.min(new Decimal(cur.amount), left);
                if (amount.lte(0)) {
                  return {
                    changed: true as const,
                    intent: updated,
                    payment: null,
                    unapplied: 'NOTHING_LEFT',
                  };
                }
                const payment = await tx.payment.create({
                  data: {
                    orgId: cur.orgId,
                    branchId: cur.branchId,
                    orderId: cur.orderId,
                    amount,
                    method: 'MOMO',
                    status: PaymentStatus.COMPLETED,
                    captureMode: 'ONLINE_PROVIDER',
                    verificationStatus: verifiedWithProvider ? 'VERIFIED' : 'NOT_REQUIRED',
                    transactionId: cur.externalId ?? externalId,
                    externalTransactionId: txnId,
                    payerPhone: cur.customerPhone,
                    postedAt: new Date(),
                    metadata: { paymentIntentId: cur.id, provider, verifiedWithProvider },
                  },
                });
                return {
                  changed: true as const,
                  intent: updated,
                  payment,
                  overAsked: new Decimal(cur.amount).sub(amount),
                };
              },
              { timeout: 20_000, maxWait: 20_000 },
            );
            intentUpdated = outcome.changed;

            if (outcome.changed) {
              await this.audit.log({
                action: 'PAYMENT_WEBHOOK_VERIFIED',
                entityType: 'paymentIntent',
                entityId: intentId,
                metadata: {
                  // This used to omit branchId entirely, making the event structurally
                  // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
                  // ANDs `metadata.branchId = X-Branch-Id`).
                  branchId: intent.branchId,
                  provider,
                  normalizedStatus,
                  externalId,
                  providerTransactionId: txnId,
                  verifiedWithProvider,
                },
              });
            }

            if (outcome.changed && 'unapplied' in outcome && outcome.unapplied) {
              await this.audit.log({
                action: 'PAYMENT_UNAPPLIED',
                entityType: 'paymentIntent',
                entityId: intentId,
                metadata: {
                  branchId: intent.branchId,
                  orderId: intent.orderId,
                  provider,
                  amount: new Decimal(intent.amount).toString(),
                  why: outcome.unapplied,
                  action: 'The phone paid but the bill was gone: hand the money back to the guest',
                },
              });
            }

            if (outcome.changed && outcome.payment) {
              const payment = outcome.payment;
              paymentCreated = true;
              await this.audit.log({
                action: 'PAYMENT_RECORDED',
                entityType: 'payment',
                entityId: payment.id,
                metadata: {
                  orderId: intent.orderId,
                  // This used to omit branchId entirely, making the event structurally
                  // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
                  // ANDs `metadata.branchId = X-Branch-Id`).
                  branchId: intent.branchId,
                  method: 'MOMO',
                  amount: payment.amount.toString(),
                  trigger: 'webhook',
                },
              });

              this.emitEvent({
                eventType: 'PAYMENT_SUCCEEDED',
                orderId: intent.orderId,
                paymentIntentId: intent.id,
                paymentId: payment.id,
                provider,
                status: 'COMPLETED',
                amount: payment.amount.toString(),
                at: new Date().toISOString(),
                branchId: intent.branchId,
              });

              autoSettled = await this.autoSettleIfFullyPaid(intent.orderId, intent.branchId);
            } else if (
              outcome.changed &&
              (normalizedStatus === 'FAILED' || normalizedStatus === 'CANCELLED')
            ) {
              this.emitEvent({
                eventType: normalizedStatus === 'FAILED' ? 'PAYMENT_FAILED' : 'PAYMENT_CANCELLED',
                orderId: intent.orderId,
                paymentIntentId: intent.id,
                provider,
                status: normalizedStatus,
                at: new Date().toISOString(),
                branchId: intent.branchId,
              });
            }
          }
        }
      }
    } catch (err) {
      processingError = err instanceof Error ? err.message : String(err);
      this.logger.error(`Webhook processing error: ${processingError}`);
    }

    await this.prisma.webhookEvent.update({
      where: { id: webhookEvent.id },
      data: {
        verified: intentUpdated,
        processedAt: new Date(),
        processingError,
        metadata: { intentUpdated, paymentCreated, autoSettled, externalId, verifiedWithProvider },
      },
    });

    return { webhookEventId: webhookEvent.id, intentUpdated, paymentCreated, autoSettled };
  }

  // ── Get Order Payments (with balance) ──

  async getOrderPayments(ctx: BranchContext, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    const payments = await this.prisma.payment.findMany({
      where: { orderId, branchId: ctx.branchId },
      orderBy: { createdAt: 'asc' },
    });

    const intents = await this.prisma.paymentIntent.findMany({
      where: { orderId, branchId: ctx.branchId },
      orderBy: { createdAt: 'asc' },
    });

    const outstanding = await this.getOutstandingBalance(orderId, ctx.branchId);

    return {
      payments,
      intents,
      orderTotal: order.total.toString(),
      totalPaid: payments
        .filter((p) => p.status === 'COMPLETED')
        .reduce((sum, p) => sum.add(new Decimal(p.amount)), new Decimal(0))
        .toFixed(2),
      remainingBalance: outstanding.toFixed(2),
      isSettled: order.status === 'CLOSED',
    };
  }

  // ── Manual Reference Payment ──

  async createManualReferencePayment(
    userId: string,
    ctx: BranchContext,
    dto: CreateManualReferencePaymentDto,
    meta: RequestMeta,
  ) {
    // E1F (B3, S4): the gate, the balance check and the payment row are one transaction under
    // the order's row lock, so a reference cannot be posted on an order a close is finishing.
    const payment = await this.prisma.$transaction(async (tx) => {
      await assertDayOpen(tx, ctx, { orderId: dto.orderId, userId, pay: true });
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${dto.orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: dto.orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!order) throw new NotFoundException('Order not found');

      // Same gate as the cash close: sent, at least one live line, nothing left unsent.
      await this.assertOrderPayable(tx, order);

      // A waiting payment is resolved first; a reference pays once in the branch.
      await assertNoPendingPayment(tx, dto.orderId);
      await assertReferenceFree(tx, ctx.branchId, dto.externalTransactionId);

      // Dedupe by externalTransactionId
      const existing = await tx.payment.findFirst({
        where: {
          orderId: dto.orderId,
          branchId: ctx.branchId,
          externalTransactionId: dto.externalTransactionId,
        },
      });
      if (existing) {
        throw new ConflictException(
          `A payment with transaction ID "${dto.externalTransactionId}" already exists for this order`,
        );
      }

      // Ruling R-b (default taken): a manual reference (never cash) must fit what is left.
      const amount = new Decimal(String(dto.amount));
      const due = await this.getOutstandingBalance(dto.orderId, ctx.branchId, tx);
      if (amount.gt(due)) {
        throw new BadRequestException(
          `This amount (${amount.toFixed(2)}) is more than is left to pay (${due.toFixed(2)}).`,
        );
      }

      // T16A part 9: mobile money said seen or not seen keeps its last 4 digits and claims them
      // for the day (the same digits a second time are refused, as at the close).
      const said = dto.method === 'MOMO' && dto.seen ? dto.seen : null;
      const digits = said ? (dto.externalTransactionId.match(/([0-9]{4})$/)?.[1] ?? null) : null;
      const judged = said
        ? await judgeSeen(tx, ctx, said, amount, null)
        : { slowWindowId: null, supervisorId: null };
      const made = await tx.payment.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderId: dto.orderId,
          amount,
          method: dto.method,
          status: PaymentStatus.COMPLETED,
          captureMode: 'MANUAL_REFERENCE',
          verificationStatus: said === 'SEEN' ? 'VERIFIED' : 'UNVERIFIED',
          externalTransactionId: dto.externalTransactionId,
          payerPhone: dto.payerPhone ?? null,
          postedAt: dto.postedAt ? new Date(dto.postedAt) : new Date(),
          enteredById: userId,
          verificationNote: dto.note ?? null,
          metadata: { provider: dto.provider ?? null, captureMode: 'MANUAL_REFERENCE' },
          ...(said
            ? {
                seen: said,
                seenById: userId,
                seenAt: new Date(),
                slowWindowId: judged.slowWindowId,
                momoLast4: digits,
              }
            : {}),
        },
      });
      if (digits) {
        await claimDigits(tx, ctx, {
          kind: 'MOBILE',
          last4: digits,
          use: 'BILL',
          subjectId: order.id,
          subjectLabel: `bill ${order.orderNumber}`,
          amount,
          paymentId: made.id,
          claimedById: userId,
        });
      }
      return made;
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'PAYMENT_MANUAL_REFERENCE_RECORDED',
      entityType: 'payment',
      entityId: payment.id,
      metadata: {
        orderId: dto.orderId,
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        method: dto.method,
        amount: dto.amount.toString(),
        externalTransactionId: dto.externalTransactionId,
        provider: dto.provider,
        verificationStatus: 'UNVERIFIED',
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const outstanding = await this.getOutstandingBalance(dto.orderId, ctx.branchId);

    this.emitEvent({
      eventType: 'PAYMENT_MANUAL_REFERENCE_RECORDED',
      orderId: dto.orderId,
      paymentId: payment.id,
      provider: dto.provider,
      status: 'COMPLETED',
      amount: dto.amount.toString(),
      remainingBalance: outstanding.toFixed(2),
      verificationStatus: 'UNVERIFIED',
      at: new Date().toISOString(),
      branchId: ctx.branchId,
    });

    const autoSettled = await this.autoSettleIfFullyPaid(dto.orderId, ctx.branchId, userId, meta);

    return {
      payment,
      remainingBalance: (await this.getOutstandingBalance(dto.orderId, ctx.branchId)).toFixed(2),
      autoSettled,
    };
  }

  // ── Get Manual Reference Payment ──

  async getManualReferencePayment(ctx: BranchContext, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        captureMode: 'MANUAL_REFERENCE',
      },
    });
    if (!payment) throw new NotFoundException('Manual reference payment not found');
    return payment;
  }

  // ── List Manual Reference Payments ──

  async listManualReferencePayments(ctx: BranchContext, verificationStatus?: string) {
    const where: Prisma.PaymentWhereInput = {
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
      captureMode: 'MANUAL_REFERENCE',
    };
    if (verificationStatus) {
      where.verificationStatus = verificationStatus as Prisma.EnumPaymentVerificationStatusFilter;
    }
    return this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' } });
  }
}
