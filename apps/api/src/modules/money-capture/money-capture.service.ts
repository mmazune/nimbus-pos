import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { assertDayOpen } from '../../common/day/day-open';
import { dayHere } from '../../common/day/day-here';
import { endsHourOf, recalcBill } from '../../common/money/bill-store';
import { shareByValue } from '../../common/money/bill';
import { SOLD_BILL } from '../../measures/sources';
import {
  SLOW_WINDOW_MINUTES,
  digitsUsedToday,
  lastFour,
} from '../../common/money/digits';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
type Ctx = { organizationId: string; branchId: string };
type Me = { id: string; permissions?: string[] };

const OPEN = ['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED'];

/**
 * T16A parts 4, 6, 7 and 8: what money capture adds to today's routes. The bill's arithmetic is
 * never here: every change asks the one bill function (common/money/bill-store.ts).
 */
@Injectable()
export class MoneyCaptureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private log(me: Me, action: string, ctx: Ctx, entityType: string, entityId: string, metadata: Record<string, unknown>) {
    return this.audit.log({
      actorUserId: me.id,
      action,
      entityType,
      entityId,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, ...metadata },
    });
  }

  // ── Part 6: "messages are slow" (V3-63) ──

  async openSlow(ctx: Ctx, me: Me, reason?: string) {
    const now = new Date();
    const w = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`slow:${ctx.branchId}`}))`;
      const open = await tx.slowMessageWindow.findFirst({
        where: { branchId: ctx.branchId, endsAt: { gt: now } },
      });
      if (open) return open;
      return tx.slowMessageWindow.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          openedById: me.id,
          openedAt: now,
          endsAt: new Date(now.getTime() + SLOW_WINDOW_MINUTES * 60_000),
          reason: reason?.trim() || null,
        },
      });
    });
    await this.log(me, 'MESSAGES_SLOW_OPENED', ctx, 'SlowMessageWindow', w.id, {
      endsAt: w.endsAt.toISOString(),
    });
    return w;
  }

  /** Today's windows, each with every bill taken "not seen" in it. */
  async listSlow(ctx: Ctx) {
    const day = (await dayHere(this.prisma as unknown as Prisma.TransactionClient, ctx, { open: false })).day;
    const since = new Date(Date.now() - 36 * 3600_000);
    const windows = await this.prisma.slowMessageWindow.findMany({
      where: { branchId: ctx.branchId, openedAt: { gte: since } },
      orderBy: { openedAt: 'desc' },
    });
    const payments = await this.prisma.payment.findMany({
      where: { branchId: ctx.branchId, slowWindowId: { in: windows.map((w) => w.id) } },
      select: {
        id: true,
        slowWindowId: true,
        amount: true,
        momoNetwork: true,
        momoLast4: true,
        createdAt: true,
        order: { select: { id: true, orderNumber: true } },
      },
    });
    return {
      tradingDay: day,
      windows: windows.map((w) => ({
        ...w,
        open: w.endsAt > new Date(),
        bills: payments
          .filter((p) => p.slowWindowId === w.id)
          .map((p) => ({
            paymentId: p.id,
            orderId: p.order.id,
            orderNumber: p.order.orderNumber,
            amount: new Decimal(p.amount).toFixed(2),
            network: p.momoNetwork,
            last4: p.momoLast4,
            at: p.createdAt.toISOString(),
          })),
      })),
    };
  }

  // ── Part 6: who used these digits today (S-3) ──

  async digits(ctx: Ctx, last4: string, kind: 'MOBILE' | 'CARD') {
    const d = lastFour(last4);
    const claims = await digitsUsedToday(
      this.prisma as unknown as Prisma.TransactionClient,
      ctx,
      kind,
      d,
    );
    const people = await this.prisma.user.findMany({
      where: { id: { in: claims.flatMap((c) => [c.claimedById, c.letThroughById ?? '']) } },
      select: { id: true, firstName: true, lastName: true },
    });
    const name = (id: string | null) => {
      const u = people.find((p) => p.id === id);
      return u ? `${u.firstName} ${u.lastName}`.trim() : null;
    };
    return {
      last4: d,
      kind,
      used: claims.length > 0,
      uses: claims.map((c) => ({
        claimNo: c.claimNo,
        for: c.subjectLabel,
        use: c.use,
        amount: new Decimal(c.amount).toFixed(2),
        network: c.network,
        by: name(c.claimedById),
        letThroughBy: name(c.letThroughById),
        at: c.createdAt.toISOString(),
      })),
    };
  }

  // ── Part 4: the number of guests ──

  async setGuests(ctx: Ctx, me: Me, orderId: string, count: number) {
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      throw new BadRequestException({ code: 'GUESTS', message: 'Guests is a number from 1' });
    }
    const o = await this.prisma.order.updateMany({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId, status: { in: OPEN as any } },
      data: { guestCount: count },
    });
    if (o.count !== 1) throw new NotFoundException('No open bill with that id here');
    await this.log(me, 'ORDER_GUESTS_SET', ctx, 'Order', orderId, { guests: count });
    return { orderId, guestCount: count };
  }

  // ── Part 8: a dish goes back once (S-11), with its tax from its line ──

  async giveBack(
    ctx: Ctx,
    me: Me,
    orderId: string,
    itemId: string,
    dto: { quantity: number; reason: string; paymentId?: string },
  ) {
    const q = Number(dto.quantity ?? 1);
    if (!Number.isInteger(q) || q < 1) throw new BadRequestException('Give back one or more');
    if (!dto.reason?.trim()) throw new BadRequestException('Give a reason');
    const out = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.status !== 'CLOSED') {
        throw new ConflictException({ code: 'NOT_PAID', message: 'A dish goes back from a paid bill' });
      }
      const line = await tx.orderItem.findFirst({ where: { id: itemId, orderId } });
      if (!line || line.voidedAt) throw new NotFoundException('No such line on this bill');
      // The once rule, under the row: never more back than the line had (CHECK in the table too).
      const took = await tx.orderItem.updateMany({
        where: { id: itemId, returnedQty: { lte: line.quantity - q } },
        data: { returnedQty: { increment: q } },
      });
      if (took.count !== 1) {
        throw new ConflictException({
          code: 'ALREADY_GIVEN_BACK',
          message: 'This dish has already gone back',
        });
      }
      // What it gave back is what is stored on its line: its share of the payable and the tax.
      // The last units of a line take what is left (by value, the last takes the remainder).
      const payable = new Decimal(line.payable ?? line.subtotal);
      const tax = new Decimal(line.taxAmount ?? 0);
      const before = line.returnedQty;
      const after = before + q;
      const sharesP = shareByValue(payable, Array(line.quantity).fill(new Decimal(1)), 0);
      const sharesT = shareByValue(tax, Array(line.quantity).fill(new Decimal(1)), 0);
      const sum = (xs: Decimal[]) => xs.reduce((s, x) => s.add(x), new Decimal(0));
      const amount = sum(sharesP.slice(before, after));
      const lineTax = sum(sharesT.slice(before, after));
      const payment = dto.paymentId
        ? await tx.payment.findFirst({ where: { id: dto.paymentId, orderId, status: 'COMPLETED' } })
        : await tx.payment.findFirst({ where: { orderId, status: 'COMPLETED' }, orderBy: { createdAt: 'asc' } });
      if (!payment) throw new ConflictException('The bill has no payment to give back from');
      const refund = await tx.refund.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          orderId,
          paymentId: payment.id,
          provider: payment.method,
          amount,
          reason: `Dish given back: ${dto.reason.trim()}`,
          status: payment.method === 'MOMO' ? 'PENDING' : 'COMPLETED',
          createdById: me.id,
          approvedById: me.id,
          metadata: { givenBack: { itemId, quantity: q } },
          lines: {
            create: [
              {
                orderItemId: itemId,
                quantity: q,
                amount,
                tax: lineTax,
                taxRatePct: line.taxRatePct,
                taxTreatment: line.taxTreatment,
              },
            ],
          },
        },
        include: { lines: true },
      });
      return refund;
    });
    await this.log(me, 'DISH_GIVEN_BACK', ctx, 'Refund', out.id, {
      orderId,
      itemId,
      quantity: q,
      value: new Decimal(out.amount).toFixed(2),
      reason: dto.reason.trim(),
    });
    return out;
  }

  // ── Part 8: a bill opened again keeps its payments (S-10) ──

  async reopen(ctx: Ctx, me: Me, orderId: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Give a reason');
    const o = await this.prisma.$transaction(async (tx) => {
      await assertDayOpen(tx, ctx, { orderId });
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const c = await tx.order.updateMany({
        // Reads a paid bill and writes it back to SERVED; only the close door writes CLOSED (R-E1).
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId, status: { equals: 'CLOSED' }, reopenedAt: null },
        data: { status: 'SERVED', reopenedAt: new Date(), reopenedById: me.id, reopenReason: reason.trim() },
      });
      if (c.count !== 1) {
        throw new ConflictException({
          code: 'NOT_REOPENABLE',
          message: 'Only a paid bill is opened again, and only once',
        });
      }
      return tx.order.findUniqueOrThrow({ where: { id: orderId } });
    });
    await this.log(me, 'ORDER_REOPENED', ctx, 'Order', orderId, { reason: reason.trim() });
    const paid = await this.prisma.payment.aggregate({
      where: { orderId, status: 'COMPLETED' },
      _sum: { amount: true },
    });
    return { order: o, paid: new Decimal(paid._sum.amount ?? 0).toFixed(2) };
  }

  // ── Part 2: the tax of a trading day, by rate, from its lines ──

  async dayTax(ctx: Ctx, day?: string) {
    const d = day && /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? day
      : (await dayHere(this.prisma as unknown as Prisma.TransactionClient, ctx, { open: false })).day;
    const sold = await this.prisma.$queryRaw<
      { treatment: string | null; rate: string | null; gross: string; tax: string; owed: string; lines: bigint }[]
    >`
      SELECT i.tax_treatment::text AS treatment, i.tax_rate_pct::text AS rate,
             COALESCE(sum(i.payable), 0)::text AS gross,
             COALESCE(sum(i.tax_amount), 0)::text AS tax,
             COALESCE(sum(CASE WHEN i.tax_owed THEN i.tax_amount ELSE 0 END), 0)::text AS owed,
             count(*) AS lines
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE o.branch_id = ${ctx.branchId} AND o.trading_day = ${d} AND ${SOLD_BILL}
        AND o.tax_state = 'KEPT' AND i.voided_at IS NULL
      GROUP BY 1, 2 ORDER BY 1, 2`;
    // L1 part 0: tax goes back on the trading day the refund was done (completed_at, with the
    // venue's cut-off hour), never on the bill's day, which may be closed and signed. A refund
    // still waiting (a mobile-money one before its reference) gives nothing back yet. A bill kept
    // from before tax was kept (BEFORE_TAX_KEPT) had no tax counted, so none goes back for it.
    const endsHour = await endsHourOf(
      this.prisma as unknown as Prisma.TransactionClient,
      ctx.organizationId,
    );
    const from = new Date(Date.parse(`${d}T00:00:00Z`) + (endsHour - 3) * 3600_000);
    const to = new Date(from.getTime() + 24 * 3600_000);
    const back = await this.prisma.$queryRaw<
      { treatment: string | null; rate: string | null; amount: string; tax: string }[]
    >`
      SELECT l.tax_treatment::text AS treatment, l.tax_rate_pct::text AS rate,
             COALESCE(sum(l.amount), 0)::text AS amount, COALESCE(sum(l.tax), 0)::text AS tax
      FROM refund_lines l JOIN refunds r ON r.id = l.refund_id JOIN orders o ON o.id = r.order_id
      WHERE r.branch_id = ${ctx.branchId} AND r.status = 'COMPLETED'
        AND r.completed_at >= ${from} AND r.completed_at < ${to}
        AND o.tax_state = 'KEPT'
      GROUP BY 1, 2`;
    const key = (t: string | null, r: string | null) => `${t ?? 'NONE'}|${new Decimal(r ?? 0).toFixed(4)}`;
    const rows = new Map<string, { treatment: string; ratePct: string; gross: Decimal; tax: Decimal; owed: Decimal; givenBack: Decimal; taxGivenBack: Decimal; lines: number }>();
    for (const s of sold) {
      rows.set(key(s.treatment, s.rate), {
        treatment: s.treatment ?? 'NONE',
        ratePct: new Decimal(s.rate ?? 0).toFixed(2),
        gross: new Decimal(s.gross),
        tax: new Decimal(s.tax),
        owed: new Decimal(s.owed),
        givenBack: new Decimal(0),
        taxGivenBack: new Decimal(0),
        lines: Number(s.lines),
      });
    }
    for (const b of back) {
      const k = key(b.treatment, b.rate);
      const r = rows.get(k) ?? {
        treatment: b.treatment ?? 'NONE',
        ratePct: new Decimal(b.rate ?? 0).toFixed(2),
        gross: new Decimal(0),
        tax: new Decimal(0),
        owed: new Decimal(0),
        givenBack: new Decimal(0),
        taxGivenBack: new Decimal(0),
        lines: 0,
      };
      r.givenBack = new Decimal(b.amount);
      r.taxGivenBack = new Decimal(b.tax);
      rows.set(k, r);
    }
    const byRate = [...rows.values()].map((r) => ({
      treatment: r.treatment,
      ratePct: r.ratePct,
      lines: r.lines,
      sold: r.gross.toFixed(2),
      tax: r.tax.toFixed(2),
      taxOwed: r.owed.toFixed(2),
      givenBack: r.givenBack.toFixed(2),
      taxGivenBack: r.taxGivenBack.toFixed(2),
      taxOwedNet: r.owed.sub(r.taxGivenBack).toFixed(2),
    }));
    const total = (f: 'taxOwedNet' | 'tax' | 'sold') =>
      byRate.reduce((s, r) => s.add(r[f]), new Decimal(0)).toFixed(2);
    return { tradingDay: d, byRate, sold: total('sold'), tax: total('tax'), taxOwedNet: total('taxOwedNet') };
  }

  // ── Part 7: a takeaway is handed over only when paid or owed ──

  async handOver(ctx: Ctx, me: Me, orderId: string) {
    const o = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
        include: { payments: { where: { status: 'COMPLETED' } } },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.takeawayNo === null) throw new BadRequestException('Not a takeaway');
      if (order.handedOverAt) throw new ConflictException('Already handed over');
      const owed = order.payments.some((p) => p.method === 'ON_ACCOUNT');
      if (order.status !== 'CLOSED' && !owed) {
        throw new ConflictException({
          code: 'PAY_FIRST',
          message: 'A takeaway is handed over when it is paid or put on an account',
        });
      }
      return tx.order.update({
        where: { id: orderId },
        data: { handedOverAt: new Date(), handedOverById: me.id },
      });
    });
    await this.log(me, 'TAKEAWAY_HANDED_OVER', ctx, 'Order', orderId, { takeawayNo: o.takeawayNo });
    return o;
  }

  // ── Part 7: a deposit keeps how it went back ──

  async returnDeposit(
    ctx: Ctx,
    me: Me,
    depositId: string,
    dto: { method: string; reference?: string },
  ) {
    if (!dto.method?.trim()) throw new BadRequestException('Say how it went back');
    const c = await this.prisma.reservationDeposit.updateMany({
      where: { id: depositId, branchId: ctx.branchId, orgId: ctx.organizationId, status: 'RECEIVED' },
      data: {
        status: 'REFUNDED',
        returnedMethod: dto.method.trim(),
        returnedReference: dto.reference?.trim() || null,
        returnedAt: new Date(),
        returnedById: me.id,
      },
    });
    if (c.count !== 1) {
      throw new ConflictException({ code: 'NOT_HELD', message: 'This deposit is not held' });
    }
    await this.log(me, 'DEPOSIT_RETURNED', ctx, 'ReservationDeposit', depositId, { method: dto.method.trim() });
    return this.prisma.reservationDeposit.findUniqueOrThrow({ where: { id: depositId } });
  }

  // ── Part 7: what the apps owe us, and who pays later ──

  async apps(ctx: Ctx) {
    const rows = await this.prisma.payment.groupBy({
      by: ['appName'],
      where: { branchId: ctx.branchId, method: 'APP', status: 'COMPLETED' },
      _sum: { amount: true },
      _count: { _all: true },
    });
    return rows.map((r) => ({
      app: r.appName,
      bills: r._count._all,
      owed: new Decimal(r._sum.amount ?? 0).toFixed(2),
    }));
  }

  async paysLater(ctx: Ctx) {
    const accounts = await this.prisma.customerAccount.findMany({
      where: { orgId: ctx.organizationId, openBalance: { gt: 0 } },
      select: { id: true, name: true, phone: true, creditLimit: true, openBalance: true },
      orderBy: { name: 'asc' },
    });
    return accounts.map((a) => ({
      ...a,
      phone: a.phone ? `…${a.phone.slice(-3)}` : null,
      creditLimit: a.creditLimit ? new Decimal(a.creditLimit).toFixed(2) : null,
      openBalance: new Decimal(a.openBalance).toFixed(2),
    }));
  }

  // ── Part 7 (S-56, S-60): a bill under the agreed spend closes when a manager lets it go ──

  async letAgreedGo(ctx: Ctx, me: Me, orderId: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Give a reason');
    const c = await this.prisma.order.updateMany({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId, agreedSpend: { not: null } },
      data: { agreedLetGoById: me.id, agreedLetGoReason: reason.trim() },
    });
    if (c.count !== 1) throw new NotFoundException('No bill with an agreed spend here');
    await this.log(me, 'AGREED_SPEND_LET_GO', ctx, 'Order', orderId, { reason: reason.trim() });
    return { orderId, letGo: true };
  }

  /** Works the bill out again (used after a change made outside the bill's own routes). */
  recalc(orderId: string) {
    return this.prisma.$transaction((tx) => recalcBill(tx, orderId));
  }

  assertManager(me: Me) {
    if (!me.permissions?.includes('pos:approvals:answer-manager')) {
      throw new ForbiddenException('A manager does this');
    }
  }
}
