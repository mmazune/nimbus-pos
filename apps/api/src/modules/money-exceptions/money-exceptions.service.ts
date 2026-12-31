import { rightsHere } from '../../common/auth/rights-here';
import { assertNoPendingPayment, assertReferenceFree } from '../../common/pay/payment-guards';
import { assertDayOpen } from '../../common/day/day-open';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PaymentMethod, Prisma, PrepStation } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { QuickPinService } from '../auth/quick-pin.service';
import { claimDigits } from '../../common/money/digits';
import { OrdersService } from '../orders/orders.service';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { JobsService } from '../jobs/jobs.service';

/** T17 part 2: a mobile-money payment waits this long before the clock raises its alert. */
const WAITING_LIMIT_MIN = 10;
import { ANSWER_KEY, ANSWER_MANAGER_KEY } from '../approval-requests/approval-requests.service';
import { PinRefusal, rolesHere, underPinTries } from '../../common/pin/pin-on-device';
import {
  ActorLike,
  assertWaiterOrderOwnership,
  isWaiterOnly,
} from '../../common/auth/waiter-scope';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string; permissions: string[]; roles?: ActorLike['roles'] };
type Tx = Prisma.TransactionClient;
const OPEN = ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'] as const;
const money = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/**
 * Money exceptions (docs/direction/07-scenarios-and-rules.md, tables "Money" and
 * "Sensitive actions"). Flexible, but never silent: every action here writes an audit row with
 * who, why and the value, and lands on the Exceptions report (report 10).
 */
@Injectable()
export class MoneyExceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly quickPin: QuickPinService,
    private readonly orders: OrdersService,
    private readonly alerts: StaffAlertsService,
    private readonly jobs: JobsService,
  ) {}

  /**
   * T17 part 2: the clock's job `payments.waiting` (every 5 minutes, each branch). A mobile-money
   * payment still PENDING after `WAITING_LIMIT_MIN` raises PAYMENT_PENDING if nothing raised it
   * (a payment started on another path, or an alert cleared by mistake). The alert says it is
   * not confirmed; it never confirms anything (data-money: never move money on a guess).
   */
  onModuleInit() {
    this.jobs.register('payments.waiting', async (c) => {
      if (!c.run.orgId || !c.run.branchId) return { skipped: 'no venue' };
      return this.raiseWaiting({ organizationId: c.run.orgId, branchId: c.run.branchId }, c.now, c.tx);
    });
  }

  async raiseWaiting(ctx: { organizationId: string; branchId: string }, now: Date, db: unknown = this.prisma) {
    const before = new Date(now.getTime() - WAITING_LIMIT_MIN * 60_000);
    const waiting = await this.prisma.payment.findMany({
      where: { branchId: ctx.branchId, method: 'MOMO', status: 'PENDING', createdAt: { lte: before } },
      select: { id: true, orderId: true, amount: true },
      take: 500,
    });
    let raised = 0;
    for (const p of waiting) {
      const made = await this.alerts.raise(db as any, ctx as any, {
        kind: 'PAYMENT_PENDING',
        subjectType: 'Payment',
        subjectId: p.id,
        summary: `Mobile money of ${money(p.amount).toFixed(0)} is not confirmed yet`,
        payload: { orderId: p.orderId, amount: money(p.amount).toFixed(2), by: 'payments.waiting' },
      } as any);
      if (made) raised++;
    }
    return { waiting: waiting.length, raised };
  }

  /** Answer rights from the roles that apply in this branch, not the token's. */
  private async permsHere(ctx: Ctx, me: { id: string }) {
    return (await rightsHere(this.prisma, me.id, ctx)).permissions;
  }

  private async settings(ctx: Ctx) {
    return this.prisma.orgSettings.findUnique({ where: { orgId: ctx.organizationId } });
  }

  /**
   * A supervisor-level PIN typed on this device (limited per device, lockouts kept). T13 (RT9
   * F14, F15): checked one at a time per device, and every refusal counts as a try.
   */
  private async supervisorFromPin(ctx: Ctx, pin: string, callerId: string, what: string) {
    return underPinTries(this.prisma, callerId, ctx.branchId, what, async (tx) => {
      const u = await tx.user.findUnique({
        where: { pinLookupHash: this.quickPin.derivePinLookupHash(ctx.branchId, String(pin)) },
        include: {
          userRoles: {
            include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
          },
          memberships: {
            where: { branchId: ctx.branchId, status: 'ACTIVE' },
            select: { id: true },
          },
        },
      });
      const ok =
        !!u &&
        u.isActive &&
        u.quickPinEnabled &&
        !!u.quickPinHash &&
        u.memberships.length > 0 &&
        !(u.pinLockedUntil && u.pinLockedUntil > new Date()) &&
        (await bcrypt.compare(String(pin), u.quickPinHash));
      if (!ok) {
        return new PinRefusal(
          new UnauthorizedException({ code: 'PIN_NOT_RECOGNISED', message: 'PIN not recognised' }),
        );
      }
      const perms = rolesHere(u!.userRoles, ctx).flatMap((ur) =>
        ur.role.rolePermissions.map((rp) => rp.permission.action),
      );
      if (!perms.includes(ANSWER_KEY) && !perms.includes(ANSWER_MANAGER_KEY)) {
        return new PinRefusal(
          new ForbiddenException({
            code: 'NEEDS_SUPERVISOR',
            message: 'A supervisor confirms this one',
          }),
        );
      }
      return u!.id;
    });
  }

  private async lockOpen(tx: Tx, ctx: Ctx, orderId: string, me?: Me) {
    await assertDayOpen(tx, ctx, { orderId }); // A closed day takes no more sales
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const o = await tx.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Order not found');
    // T9 self-review: the same waiter rules as adding a line — their own order, an open shift.
    if (me) {
      assertWaiterOrderOwnership({ id: me.id, roles: me.roles }, o);
      if (isWaiterOnly({ id: me.id, roles: me.roles })) {
        const shifts = await tx.shift.count({
          where: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            openedById: me.id,
            status: 'OPEN',
          },
        });
        if (shifts === 0) {
          throw new ConflictException({
            code: 'SHIFT_NOT_OPEN',
            message: 'Waiter must open a shift before performing this action',
          });
        }
      }
    }
    if (!(OPEN as readonly string[]).includes(o.status))
      throw new ConflictException(`A ${o.status} order cannot change`);
    const paid = await tx.payment.count({ where: { orderId, status: 'COMPLETED' } });
    if (paid > 0) {
      throw new ConflictException({
        code: 'ORDER_HAS_PAYMENT',
        message: 'This bill already has a payment',
      });
    }
    // A pending payment asks the bill's present total; no change to the bill under it.
    await assertNoPendingPayment(tx, orderId);
    return o;
  }

  /** Money is taken only on a bill that still stands (never a voided one). */
  private async lockPayableOrder(tx: Tx, ctx: Ctx, orderId: string) {
    await assertDayOpen(tx, ctx, { orderId });
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const o = await tx.order.findFirst({ where: { id: orderId, branchId: ctx.branchId } });
    if (!o || o.status === 'VOIDED') {
      throw new ConflictException({
        code: 'ORDER_VOIDED',
        message: 'This bill was voided; no money is taken on it',
      });
    }
    return o;
  }

  /** A waiting payment never takes more than the bill has left. */
  private async assertBillNotPaid(tx: Tx, orderId: string, amount: Prisma.Decimal) {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { total: true } });
    const paid = await tx.payment.aggregate({
      where: { orderId, status: 'COMPLETED' },
      _sum: { amount: true },
    });
    if (new Decimal(paid._sum.amount ?? 0).add(amount).gt(o.total)) {
      throw new ConflictException({
        code: 'BILL_ALREADY_PAID',
        message: 'The bill is already paid; this waiting payment would take it twice',
      });
    }
  }

  private async line(tx: Tx, orderId: string, itemId: string) {
    const l = await tx.orderItem.findFirst({ where: { id: itemId, orderId } });
    if (!l) throw new NotFoundException('Line not found');
    if (l.voidedAt) throw new ConflictException('A voided line cannot change');
    return l;
  }

  private async log(
    me: Me,
    action: string,
    ctx: Ctx,
    entityType: string,
    entityId: string,
    m: Record<string, unknown>,
  ) {
    await this.audit.log({
      actorUserId: me.id,
      action,
      entityType,
      entityId,
      metadata: { branchId: ctx.branchId, orgId: ctx.organizationId, ...m },
    });
  }

  /** The hidden menu item an open item's line hangs on: one per station, never on the menu. */
  private async openItemCarrier(tx: Tx, ctx: Ctx, station: PrepStation) {
    const name = `Open item (${station.toLowerCase()})`;
    const found = await tx.menuItem.findFirst({
      where: { branchId: ctx.branchId, name, isActive: false },
    });
    if (found) return found;
    const cat = await tx.category.findFirst({
      where: { branchId: ctx.branchId },
      orderBy: { createdAt: 'asc' },
    });
    if (!cat) throw new ConflictException('The branch has no menu category yet');
    return tx.menuItem.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        categoryId: cat.id,
        name,
        price: 0,
        itemType: station === 'BAR' ? 'DRINK' : 'FOOD',
        station,
        isActive: false,
      },
    });
  }

  /** Open item: a name and a price; the waiter up to the venue's cap, above it a supervisor's PIN. */
  async openItem(
    ctx: Ctx,
    me: Me,
    orderId: string,
    dto: {
      name: string;
      price: string;
      quantity?: number;
      station?: PrepStation;
      supervisorPin?: string;
      /** The seat (guest at the table), as on any line, for a split by seat. */
      guest?: number;
    },
  ) {
    const price = new Decimal(dto.price);
    if (price.lte(0)) throw new BadRequestException('An open item has a price above zero');
    const qty = dto.quantity ?? 1;
    const cap = new Decimal((await this.settings(ctx))?.openItemCap ?? 20000);
    let approvedById: string | null = null;
    const answers =
      (await this.permsHere(ctx, me)).includes(ANSWER_KEY) ||
      (await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY);
    // The cap is on what the line adds to the bill, price × quantity.
    if (price.mul(qty).gt(cap) && !answers) {
      if (!dto.supervisorPin) {
        throw new ForbiddenException({
          code: 'NEEDS_SUPERVISOR_PIN',
          message: `Above UGX ${cap.toFixed(0)} a supervisor confirms with their PIN`,
          cap: cap.toFixed(2),
        });
      }
      approvedById = await this.supervisorFromPin(ctx, dto.supervisorPin, me.id, 'open-item');
    }
    const line = await this.prisma.$transaction(async (tx) => {
      await this.lockOpen(tx, ctx, orderId, me);
      const carrier = await this.openItemCarrier(tx, ctx, dto.station ?? 'KITCHEN');
      const l = await tx.orderItem.create({
        data: {
          orderId,
          menuItemId: carrier.id,
          quantity: qty,
          price: money(price),
          subtotal: money(price.mul(qty)),
          notes: dto.name.trim(),
          guest: dto.guest ?? null,
          metadata: { openItem: { name: dto.name.trim(), approvedById } } as Prisma.InputJsonValue,
        },
      });
      await this.orders.recalcOrderTotals(orderId, tx);
      return l;
    });
    await this.log(me, 'OPEN_ITEM_ADDED', ctx, 'OrderItem', line.id, {
      orderId,
      reason: dto.name.trim(),
      value: money(price.mul(qty)).toFixed(2),
      approvedById,
      detail: {
        name: dto.name.trim(),
        price: money(price).toFixed(2),
        quantity: qty,
        cap: cap.toFixed(2),
      },
    });
    return {
      orderItemId: line.id,
      name: dto.name.trim(),
      price: money(price).toFixed(2),
      quantity: qty,
      approvedById,
      guest: line.guest,
    };
  }

  /** Change the price on a line: always a supervisor's PIN; old and new price and a reason kept. */
  async changePrice(
    ctx: Ctx,
    me: Me,
    orderId: string,
    itemId: string,
    dto: { price: string; reason: string; supervisorPin: string },
  ) {
    const to = new Decimal(dto.price);
    if (to.lt(0)) throw new BadRequestException('A price is not negative');
    if (!dto.reason?.trim()) throw new BadRequestException('A price change needs a reason');
    const approvedById = await this.supervisorFromPin(
      ctx,
      dto.supervisorPin,
      me.id,
      'price-change',
    );
    const res = await this.prisma.$transaction(async (tx) => {
      await this.lockOpen(tx, ctx, orderId, me);
      const l = await this.line(tx, orderId, itemId);
      const from = new Decimal(l.price);
      await tx.orderItem.update({
        where: { id: l.id },
        data: {
          price: money(to),
          subtotal: money(to.mul(l.quantity)),
          normalPrice: l.normalPrice ?? from,
          metadata: {
            ...((l.metadata as Prisma.JsonObject | null) ?? {}),
            priceChange: {
              from: from.toFixed(2),
              to: money(to).toFixed(2),
              reason: dto.reason.trim(),
              approvedById,
            },
          } as Prisma.InputJsonValue,
        },
      });
      await this.orders.recalcOrderTotals(orderId, tx);
      return { from, quantity: l.quantity };
    });
    await this.log(me, 'LINE_PRICE_CHANGED', ctx, 'OrderItem', itemId, {
      orderId,
      reason: dto.reason.trim(),
      value: money(res.from.sub(to).mul(res.quantity)).toFixed(2),
      approvedById,
      detail: { from: res.from.toFixed(2), to: money(to).toFixed(2) },
    });
    return {
      orderItemId: itemId,
      from: res.from.toFixed(2),
      to: money(to).toFixed(2),
      approvedById,
    };
  }

  /** On the house, or a staff meal: their own actions (never a 100% discount), reason and for whom. */
  async giveAway(
    ctx: Ctx,
    me: Me,
    orderId: string,
    itemId: string,
    dto: { kind: 'ON_THE_HOUSE' | 'STAFF_MEAL'; reason: string; forWhom?: string },
  ) {
    if (
      !(await this.permsHere(ctx, me)).includes(ANSWER_KEY) &&
      !(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)
    ) {
      throw new ForbiddenException({
        code: 'NEEDS_SUPERVISOR',
        message: 'A supervisor or manager gives this',
      });
    }
    if (!dto.reason?.trim()) throw new BadRequestException('Give a reason');
    if (dto.kind === 'STAFF_MEAL' && !dto.forWhom?.trim())
      throw new BadRequestException('A staff meal names who it is for');
    const res = await this.prisma.$transaction(async (tx) => {
      await this.lockOpen(tx, ctx, orderId, me);
      const l = await this.line(tx, orderId, itemId);
      // Given once; a second give would overwrite the first (value 0.00).
      if ((l.metadata as { given?: unknown } | null)?.given) {
        throw new ConflictException({
          code: 'ALREADY_GIVEN',
          message: 'This line is already given',
        });
      }
      const value = new Decimal(l.subtotal);
      await tx.orderItem.update({
        where: { id: l.id },
        data: {
          price: 0,
          subtotal: 0,
          normalPrice: l.normalPrice ?? l.price,
          metadata: {
            ...((l.metadata as Prisma.JsonObject | null) ?? {}),
            given: {
              kind: dto.kind,
              reason: dto.reason.trim(),
              forWhom: dto.forWhom?.trim() ?? null,
              value: value.toFixed(2),
              byUserId: me.id,
            },
          } as Prisma.InputJsonValue,
        },
      });
      await this.orders.recalcOrderTotals(orderId, tx);
      return value;
    });
    await this.log(
      me,
      dto.kind === 'ON_THE_HOUSE' ? 'ON_THE_HOUSE' : 'STAFF_MEAL_GIVEN',
      ctx,
      'OrderItem',
      itemId,
      {
        orderId,
        reason: dto.reason.trim(),
        value: res.toFixed(2),
        detail: { forWhom: dto.forWhom?.trim() ?? null },
      },
    );
    return { orderItemId: itemId, kind: dto.kind, value: res.toFixed(2) };
  }

  /** A tip at payment (a venue setting): kept apart from sales, tied to the bill and method. */
  async tip(ctx: Ctx, me: Me, orderId: string, dto: { amount: string; method: PaymentMethod }) {
    const s = await this.settings(ctx);
    if (!s?.tipsAtPayment)
      throw new ConflictException({
        code: 'TIPS_OFF',
        message: 'This venue takes no tips at payment',
      });
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('A tip is above zero');
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Order not found');
    // A tip belongs to a bill that was served: never a voided or unsent one.
    const sent = await this.prisma.orderItem.count({
      where: { orderId, sentAt: { not: null }, voidedAt: null },
    });
    if (o.status === 'VOIDED' || sent === 0) {
      throw new ConflictException({
        code: 'NO_TIP_ON_THIS_BILL',
        message: 'A tip is taken on a served bill',
      });
    }
    const t = await this.prisma.tip.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId,
        amount: money(amount),
        method: dto.method,
        byUserId: me.id,
      },
    });
    await this.log(me, 'TIP_RECORDED', ctx, 'Tip', t.id, {
      orderId,
      value: money(amount).toFixed(2),
      detail: { method: dto.method },
    });
    return t;
  }

  /** Mobile money sent, no confirmation yet: a PENDING payment; the tile says "Paying". */
  async pendingPayment(
    ctx: Ctx,
    me: Me,
    orderId: string,
    dto: { amount: string; payerPhone?: string },
  ) {
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('An amount above zero');
    const p = await this.prisma.$transaction(async (tx) => {
      await assertDayOpen(tx, ctx, { orderId });
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const o = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!o) throw new NotFoundException('Order not found');
      if (!(OPEN as readonly string[]).includes(o.status))
        throw new ConflictException(`A ${o.status} order takes no payment`);
      // Never more than the bill has left after what is paid and what is waiting.
      const taken = await tx.payment.aggregate({
        where: { orderId, status: { in: ['COMPLETED', 'PENDING'] } },
        _sum: { amount: true },
      });
      const left = new Decimal(o.total).sub(taken._sum.amount ?? 0);
      if (money(amount).gt(left)) {
        throw new ConflictException({
          code: 'OVER_BALANCE',
          message: `The bill has ${money(left.lt(0) ? new Decimal(0) : left).toFixed(0)} left to pay`,
          left: money(left.lt(0) ? new Decimal(0) : left).toFixed(2),
        });
      }
      const p = await tx.payment.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderId,
          amount: money(amount),
          method: 'MOMO',
          status: 'PENDING',
          captureMode: 'MANUAL_REFERENCE',
          verificationStatus: 'UNVERIFIED',
          payerPhone: dto.payerPhone ?? null,
          enteredById: me.id,
          metadata: { pendingMobileMoney: true } as Prisma.InputJsonValue,
        },
      });
      await this.alerts.raise(tx, ctx, {
        kind: 'PAYMENT_PENDING',
        subjectType: 'Payment',
        subjectId: p.id,
        summary: `Mobile money of ${money(amount).toFixed(0)} is not confirmed yet`,
        payload: { orderId, amount: money(amount).toFixed(2) },
      });
      return p;
    });
    await this.log(me, 'PAYMENT_PENDING_STARTED', ctx, 'Payment', p.id, {
      orderId,
      value: p.amount.toString(),
    });
    return p;
  }

  private async payment(ctx: Ctx, id: string) {
    const p = await this.prisma.payment.findFirst({
      where: { id, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!p) throw new NotFoundException('Payment not found');
    return p;
  }

  /** The cashier enters the reference: the pending payment is taken, the bill closes if paid. */
  async confirmPending(ctx: Ctx, me: Me, paymentId: string, reference: string) {
    if (!reference?.trim()) throw new BadRequestException('Enter the mobile-money reference');
    const p = await this.payment(ctx, paymentId);
    const done = await this.prisma.$transaction(async (tx) => {
      await this.lockPayableOrder(tx, ctx, p.orderId);
      await assertReferenceFree(tx, ctx.branchId, reference.trim(), p.id);
      await this.assertBillNotPaid(tx, p.orderId, p.amount);
      const c = await tx.payment.updateMany({
        where: { id: p.id, status: 'PENDING' },
        data: {
          status: 'COMPLETED',
          externalTransactionId: reference.trim(),
          verificationStatus: 'VERIFIED',
          postedAt: new Date(),
        },
      });
      if (c.count !== 1) throw new ConflictException('This payment is not pending');
      // T16A part 6 (S-3): a mobile-money reference's last 4 digits pay for one thing a day in
      // the venue; a second use is refused here and named (who, for what). A named second person
      // lets it through on the pay route, where the PIN is asked.
      const digits = reference.trim().replace(/\D/g, '');
      if (p.method === 'MOMO' && digits.length >= 4) {
        const last4 = digits.slice(-4);
        const order = await tx.order.findUniqueOrThrow({ where: { id: p.orderId }, select: { orderNumber: true } });
        await tx.payment.update({ where: { id: p.id }, data: { momoLast4: last4 } });
        await claimDigits(tx, ctx, {
          kind: 'MOBILE',
          last4,
          use: 'BILL',
          subjectId: p.orderId,
          subjectLabel: `bill ${order.orderNumber}`,
          amount: new Decimal(p.amount),
          paymentId: p.id,
          claimedById: me.id,
        });
      }
      await this.alerts.clear(tx, ctx, 'PAYMENT_PENDING', 'Payment', p.id, 'reference entered');
      return c;
    });
    await this.log(me, 'PAYMENT_PENDING_SETTLED', ctx, 'Payment', p.id, {
      orderId: p.orderId,
      value: p.amount.toString(),
      reason: 'reference entered',
      detail: { method: p.method },
    });
    await this.orders.settleIfPaid(me.id, ctx, p.orderId, {});
    return { paymentId: p.id, status: 'COMPLETED', settled: done.count === 1 };
  }

  /**
   * A pending payment the guest never made is cancelled (FAILED, with the reason), under
   * the order lock; nothing is deleted. The bill can then be changed, paid another way or voided.
   */
  async cancelPending(ctx: Ctx, me: Me, paymentId: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Give a reason');
    const p = await this.payment(ctx, paymentId);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${p.orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const c = await tx.payment.updateMany({
        where: { id: p.id, status: 'PENDING' },
        data: {
          status: 'FAILED',
          metadata: {
            ...((p.metadata as Prisma.JsonObject | null) ?? {}),
            cancelledPending: {
              reason: reason.trim(),
              byUserId: me.id,
              at: new Date().toISOString(),
            },
          } as Prisma.InputJsonValue,
        },
      });
      // The refusal carries a code, so the screen can say it in plain words.
      if (c.count !== 1)
        throw new ConflictException({
          code: 'PAYMENT_NOT_PENDING',
          message: 'This payment is not pending',
        });
      await this.alerts.clear(tx, ctx, 'PAYMENT_PENDING', 'Payment', p.id, 'cancelled');
    });
    await this.log(me, 'PAYMENT_PENDING_CANCELLED', ctx, 'Payment', p.id, {
      orderId: p.orderId,
      value: p.amount.toString(),
      reason: reason.trim(),
      detail: { method: p.method },
    });
    return { paymentId: p.id, status: 'FAILED' };
  }

  /**
   * Change the payment method (07): a pending one is the cashier's; a taken one before the till is
   * counted needs a supervisor's PIN; after the count only a manager writes a correction (the
   * payment row keeps its method; the correction is recorded beside it).
   */
  async changeMethod(
    ctx: Ctx,
    me: Me,
    paymentId: string,
    dto: { method: PaymentMethod; reason: string; supervisorPin?: string; reference?: string },
  ) {
    if (!dto.reason?.trim()) throw new BadRequestException('Give a reason');
    const p = await this.payment(ctx, paymentId);
    if (p.method === dto.method) throw new BadRequestException('That is already the method');
    if (p.status === 'PENDING') {
      // A card, bank or mobile-money payment is taken with its reference.
      if (dto.method !== 'CASH' && !dto.reference?.trim()) {
        throw new BadRequestException({
          code: 'REFERENCE_NEEDED',
          message: 'Enter the reference of the card, bank or mobile-money payment',
        });
      }
      const done = await this.prisma.$transaction(async (tx) => {
        await this.lockPayableOrder(tx, ctx, p.orderId);
        if (dto.reference?.trim())
          await assertReferenceFree(tx, ctx.branchId, dto.reference.trim(), p.id);
        await this.assertBillNotPaid(tx, p.orderId, p.amount);
        const c = await tx.payment.updateMany({
          where: { id: p.id, status: 'PENDING' },
          data: {
            method: dto.method,
            status: 'COMPLETED',
            verificationStatus: dto.method === 'CASH' ? 'NOT_REQUIRED' : 'VERIFIED',
            externalTransactionId: dto.reference?.trim() || null,
            postedAt: new Date(),
            metadata: {
              ...((p.metadata as Prisma.JsonObject | null) ?? {}),
              methodChange: {
                from: p.method,
                to: dto.method,
                reason: dto.reason.trim(),
                byUserId: me.id,
              },
            } as Prisma.InputJsonValue,
          },
        });
        if (c.count !== 1) throw new ConflictException('This payment is not pending');
        await this.alerts.clear(tx, ctx, 'PAYMENT_PENDING', 'Payment', p.id, 'method changed');
        return c;
      });
      await this.log(me, 'PAYMENT_METHOD_CHANGED', ctx, 'Payment', p.id, {
        orderId: p.orderId,
        reason: dto.reason.trim(),
        value: p.amount.toString(),
        detail: { from: p.method, to: dto.method, when: 'pending' },
      });
      await this.orders.settleIfPaid(me.id, ctx, p.orderId, {});
      return {
        paymentId: p.id,
        status: 'COMPLETED',
        from: p.method,
        to: dto.method,
        done: done.count === 1,
      };
    }
    if (p.status !== 'COMPLETED')
      throw new ConflictException(`A ${p.status} payment cannot change`);
    const till = p.tillCode
      ? await this.prisma.tillSession.findFirst({
          where: { branchId: ctx.branchId, tillCode: p.tillCode, openedAt: { lte: p.createdAt } },
          orderBy: { openedAt: 'desc' },
        })
      : await this.prisma.tillSession.findFirst({
          where: { branchId: ctx.branchId, openedAt: { lte: p.createdAt } },
          orderBy: { openedAt: 'desc' },
        });
    const counted = !!till && till.status !== 'OPEN';
    if (!counted) {
      if (!dto.supervisorPin) {
        throw new ForbiddenException({
          code: 'NEEDS_SUPERVISOR_PIN',
          message: 'Before the count a supervisor confirms with their PIN',
        });
      }
      const approvedById = await this.supervisorFromPin(
        ctx,
        dto.supervisorPin,
        me.id,
        'change-method',
      );
      // The till is locked and read again with the write, so a count that
      // lands after the check above cannot let a change through without a manager.
      await this.prisma.$transaction(async (tx) => {
        if (till) {
          await tx.$queryRaw`SELECT "id" FROM "till_sessions" WHERE "id" = ${till.id} FOR UPDATE`;
          const now = await tx.tillSession.findUniqueOrThrow({
            where: { id: till.id },
            select: { status: true },
          });
          if (now.status !== 'OPEN') {
            throw new ConflictException({
              code: 'TILL_COUNTED',
              message: 'The till was counted meanwhile; a manager writes a correction now',
            });
          }
        }
        await tx.payment.update({
          where: { id: p.id },
          data: {
            method: dto.method,
            metadata: {
              ...((p.metadata as Prisma.JsonObject | null) ?? {}),
              methodChange: {
                from: p.method,
                to: dto.method,
                reason: dto.reason.trim(),
                approvedById,
                byUserId: me.id,
              },
            } as Prisma.InputJsonValue,
          },
        });
      });
      await this.log(me, 'PAYMENT_METHOD_CHANGED', ctx, 'Payment', p.id, {
        orderId: p.orderId,
        reason: dto.reason.trim(),
        value: p.amount.toString(),
        approvedById,
        detail: { from: p.method, to: dto.method, when: 'before the count' },
      });
      return { paymentId: p.id, from: p.method, to: dto.method, approvedById, correction: false };
    }
    if (!(await this.permsHere(ctx, me)).includes(ANSWER_MANAGER_KEY)) {
      throw new ForbiddenException({
        code: 'NEEDS_MANAGER',
        message: 'After the count only a manager writes a correction',
      });
    }
    await this.prisma.payment.update({
      where: { id: p.id },
      data: {
        metadata: {
          ...((p.metadata as Prisma.JsonObject | null) ?? {}),
          methodCorrection: {
            from: p.method,
            to: dto.method,
            reason: dto.reason.trim(),
            byUserId: me.id,
            at: new Date().toISOString(),
          },
        } as Prisma.InputJsonValue,
      },
    });
    await this.log(me, 'PAYMENT_METHOD_CHANGED', ctx, 'Payment', p.id, {
      orderId: p.orderId,
      reason: dto.reason.trim(),
      value: p.amount.toString(),
      detail: {
        from: p.method,
        to: dto.method,
        when: 'after the count: a correction entry',
        tillId: till?.id,
      },
    });
    return { paymentId: p.id, from: p.method, to: dto.method, correction: true };
  }

  /** The drawer opened with no sale: the cashier alone, with a reason; counted on the till report. */
  async noSale(ctx: Ctx, me: Me, tillId: string, reason: string) {
    if (!reason?.trim())
      throw new BadRequestException('Opening the drawer with no sale needs a reason');
    const t = await this.prisma.tillSession.findFirst({
      where: { id: tillId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!t) throw new NotFoundException('Till not found');
    if (t.status !== 'OPEN') throw new ConflictException('The till is not open');
    await this.log(me, 'DRAWER_OPENED_NO_SALE', ctx, 'TillSession', t.id, {
      reason: reason.trim(),
      detail: { tillCode: t.tillCode },
    });
    return { tillId: t.id, tillCode: t.tillCode, reason: reason.trim() };
  }

  /** Happy hour: a price for one item between set hours on set days. */
  async setHappyHour(
    ctx: Ctx,
    me: Me,
    dto: {
      menuItemId: string;
      price: string;
      days: number[];
      from: string;
      to: string;
      /** This serving only, at its own happy price. */
      menuItemServingId?: string;
    },
  ) {
    const item = await this.prisma.menuItem.findFirst({
      where: { id: dto.menuItemId, branchId: ctx.branchId },
    });
    if (!item) throw new NotFoundException('Menu item not found');
    if (dto.menuItemServingId) {
      const serving = await this.prisma.menuItemServing.findFirst({
        where: { id: dto.menuItemServingId, menuItemId: item.id, isActive: true },
        select: { id: true },
      });
      if (!serving) throw new NotFoundException('Serving not found for this menu item');
    }
    const mins = (hhmm: string) => {
      const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59)
        throw new BadRequestException('Times are HH:MM');
      return Number(m[1]) * 60 + Number(m[2]);
    };
    if (!dto.days.length || dto.days.some((d) => d < 0 || d > 6))
      throw new BadRequestException('Days are 0 (Sunday) to 6');
    const h = await this.prisma.happyHour.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        menuItemId: item.id,
        menuItemServingId: dto.menuItemServingId ?? null,
        price: money(new Decimal(dto.price)),
        days: [...new Set(dto.days)].sort(),
        startMinute: mins(dto.from),
        endMinute: mins(dto.to),
        createdById: me.id,
      },
    });
    await this.log(me, 'HAPPY_HOUR_SET', ctx, 'HappyHour', h.id, {
      detail: {
        menuItemId: item.id,
        menuItemServingId: h.menuItemServingId,
        price: h.price.toString(),
        days: h.days,
        from: dto.from,
        to: dto.to,
      },
    });
    return h;
  }

  async listHappyHours(ctx: Ctx) {
    const rows = await this.prisma.happyHour.findMany({
      where: { branchId: ctx.branchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows, total: rows.length };
  }
}
