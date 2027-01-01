/**
 * T16A part 12: the demo venue tells the truth. After the loader has written the venue's day, this
 * gives every column T16A added a real value, by the rules the API keeps:
 *
 * - the company behind the branch, registered for VAT, with its three sale groups (standard at the
 *   venue's VAT percent, zero, exempt) and the menu in the standard group;
 * - the venue's sections (floor, kitchen, bar), where each sent line was sold and who made it;
 * - guests at each table (the booking's party when the table came from a booking);
 * - each line's VAT, worked out by the one bill function (apps/api/src/common/money/bill.ts,
 *   imported, never copied), frozen on the paid bills;
 * - two bills a customer pays later, one order a delivery app pays for, one booking deposit, and a
 *   second person's yes when the deposit came in with the same last 4 digits as a bill's payment.
 *
 * Figures are samples and names are the fictional cast; nothing here is a real business.
 */
import { Prisma } from '@prisma/client';
import { workOutBill } from '../../../apps/api/src/common/money/bill';

type Tx = Prisma.TransactionClient;
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);

export interface TruthCtx {
  orgId: string;
  branchId: string;
  userByKey: Map<string, string>;
  tillCode: string;
  ago: (min: number) => Date;
  /** T16B 0j: minutes after a moment, never after the load's now. */
  later: (at: Date, min: number) => Date;
  bump: (k: string, n?: number) => void;
}

/** Sample: the company's first trading day, so every bill of the demo day is inside its VAT years. */
const FIRST_DAY = new Date('2026-01-01T00:00:00Z');
/** Sample digits: the end of the mobile-money message for the paid bill, and again for the deposit. */
const SAME_DIGITS = '3082';

export async function tellTheTruth(tx: Tx, c: TruthCtx) {
  const user = (k: string) => {
    const id = c.userByKey.get(k);
    if (!id) throw new Error(`demo person "${k}" is missing`);
    return id;
  };
  const scope = { orgId: c.orgId, branchId: c.branchId };
  const manager = user('manager1');
  const cashier = user('cashier1');

  // ── The company, its VAT registration and its sale groups ──
  const org = await tx.organization.findUniqueOrThrow({ where: { id: c.orgId } });
  const settings = await tx.orgSettings.findUnique({ where: { orgId: c.orgId } });
  const vat = settings ? D(settings.vatPercent.toString()) : D(18);
  const company = await tx.legalEntity.create({
    data: {
      orgId: c.orgId,
      legalName: `${org.name} Ltd`,
      tradingName: org.name,
      homeCurrency: 'UGX',
      booksStartOn: FIRST_DAY,
    },
  });
  await tx.taxRegistration.create({
    data: {
      orgId: c.orgId,
      legalEntityId: company.id,
      kind: 'VAT',
      startsOn: FIRST_DAY,
      makerId: user('owner1'),
      approvedById: user('owner2'),
    },
  });
  const groups: [string, string, 'STANDARD' | 'ZERO' | 'EXEMPT', Prisma.Decimal][] = [
    ['OUT-STD', 'VAT standard', 'STANDARD', vat],
    ['OUT-ZERO', 'VAT zero-rated', 'ZERO', D(0)],
    ['OUT-EXEMPT', 'VAT exempt', 'EXEMPT', D(0)],
  ];
  const codeIds: string[] = [];
  for (const [code, name, treatment, percent] of groups) {
    const tc = await tx.taxCode.create({
      data: {
        orgId: c.orgId,
        legalEntityId: company.id,
        code,
        name,
        use: 'SALE',
        treatment,
        activeFrom: FIRST_DAY,
        rates: { create: { percent, startsOn: FIRST_DAY, source: 'org_settings.vat_percent', makerId: user('owner1') } },
      },
    });
    codeIds.push(tc.id);
    c.bump('taxGroups');
  }
  const standard = codeIds[0];
  await tx.branch.update({ where: { id: c.branchId }, data: { legalEntityId: company.id } });
  const category = await tx.taxCategory.create({
    data: { ...scope, name: `VAT ${vat.toString()} %`, rate: vat, taxCodeId: standard },
  });
  await tx.menuItem.updateMany({ where: scope, data: { taxCategoryId: category.id } });

  // ── Sections: where a line was sold, who made it ──
  const section = {} as Record<'FLOOR' | 'KITCHEN' | 'BAR', string>;
  for (const [kind, name] of [
    ['FLOOR', 'Floor'],
    ['KITCHEN', 'Kitchen'],
    ['BAR', 'Bar'],
  ] as const) {
    const cc = await tx.costCenter.create({ data: { ...scope, code: kind, name, kind } });
    section[kind] = cc.id;
    c.bump('sections');
  }

  /**
   * One bill: its lines' VAT and shares from the one bill function, written back; who sent each
   * line, where it was sold and made, and when the kitchen had it ready. Refuses a total that moves.
   */
  const workOut = async (orderId: string, paidAt: Date | null) => {
    const o = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: {
          include: {
            menuItem: { select: { station: true } },
            kdsTicketItems: { include: { ticket: { select: { readyAt: true } } } },
          },
        },
      },
    });
    const bill = workOutBill({
      lines: o.items.map((l) => ({
        id: l.id,
        sortKey: `${l.createdAt.toISOString()}#${l.id}`,
        gross: D(l.subtotal.toString()),
        ratePct: vat,
        treatment: 'STANDARD' as const,
        voided: !!l.voidedAt,
      })),
      vatRegistered: true,
      places: 0,
    });
    if (!D(bill.total.toString()).eq(o.total)) {
      throw new Error(`bill ${o.orderNumber}: the bill function says ${bill.total}, the loader wrote ${o.total}`);
    }
    for (const out of bill.lines) {
      const l = o.items.find((x) => x.id === out.id)!;
      const ready = l.kdsTicketItems.map((k) => k.ticket.readyAt).find((d) => d) ?? null;
      const madeAt = l.menuItem?.station === 'BAR' ? section.BAR : section.KITCHEN;
      await tx.orderItem.update({
        where: { id: l.id },
        data: {
          discountShare: D(out.discountShare.toString()),
          serviceShare: D(out.serviceShare.toString()),
          payable: D(out.payable.toString()),
          taxCodeId: standard,
          taxRatePct: D(out.ratePct.toString()),
          taxTreatment: out.treatment,
          taxAmount: D(out.tax.toString()),
          taxOwed: out.taxOwed,
          netAmount: D(out.net.toString()),
          taxFrozenAt: paidAt,
          ...(l.sentAt
            ? {
                sentById: o.userId,
                soldSectionId: o.tableId ? section.FLOOR : section.BAR,
                madeSectionId: madeAt,
                costState: l.costUnit ? 'KNOWN' : 'NOT_KNOWN',
              }
            : {}),
          ...(ready
            ? {
                readyAt: ready,
                readyById: user(l.menuItem?.station === 'BAR' ? 'bartender1' : 'chef1'),
                ...(paidAt ? { collectedAt: c.later(ready, 2), collectedById: o.userId } : {}),
              }
            : {}),
        },
      });
    }
    await tx.order.update({
      where: { id: orderId },
      data: {
        tax: D(bill.tax.toString()),
        ...(paidAt ? { paidAt, paidById: cashier } : {}),
      },
    });
    c.bump('billsWorkedOut');
  };

  // ── Every bill the loader wrote: guests, and its VAT by line ──
  const orders = await tx.order.findMany({
    where: { branchId: c.branchId },
    orderBy: { createdAt: 'asc' },
    include: {
      table: { select: { capacity: true } },
      payments: { select: { postedAt: true } },
    },
  });
  const parties = await tx.reservation.findMany({
    where: { branchId: c.branchId, seatedOrderId: { not: null } },
    select: { seatedOrderId: true, partySize: true },
  });
  const partyOf = new Map(parties.map((p) => [p.seatedOrderId!, p.partySize]));
  for (const [i, o] of orders.entries()) {
    if (o.tableId) {
      const seats = o.table?.capacity ?? 2;
      const guests = partyOf.get(o.id) ?? Math.max(1, Math.min(seats, 2 + (i % 3)));
      await tx.order.update({ where: { id: o.id }, data: { guestCount: guests } });
      c.bump('guestCounts');
    }
    const paidAt =
      o.status === 'CLOSED'
        ? o.payments.reduce<Date | null>((m, p) => (m && m > p.postedAt ? m : p.postedAt), null)
        : null;
    await workOut(o.id, paidAt);
  }

  // ── New bills: two a customer pays later, one a delivery app pays for ──
  const menu = await tx.menuItem.findMany({
    where: { ...scope, isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, price: true },
  });
  const pick = (n: number) => menu[n % menu.length];
  let seq = await tx.order.count({ where: { branchId: c.branchId } });
  const newBill = async (p: {
    minutesAgo: number;
    serviceType: 'DINE_IN' | 'TAKEAWAY';
    lines: [number, number][];
    extra?: { takeawayNo?: number; takeawayName?: string };
  }) => {
    const at = c.ago(p.minutesAgo);
    const order = await tx.order.create({
      data: {
        ...scope,
        userId: user('waiter1'),
        orderNumber: `ORD-${String(++seq).padStart(6, '0')}`,
        status: 'CLOSED',
        serviceType: p.serviceType,
        tillCode: c.tillCode,
        createdAt: at,
        updatedAt: at,
        ...(p.extra ?? {}),
      },
    });
    let subtotal = D(0);
    for (const [k, [n, qty]] of p.lines.entries()) {
      const it = pick(n);
      const sub = D(it.price.toString()).mul(qty);
      subtotal = subtotal.add(sub);
      await tx.orderItem.create({
        data: {
          orderId: order.id,
          menuItemId: it.id,
          quantity: qty,
          price: D(it.price.toString()),
          subtotal: sub,
          sentAt: c.later(at, 3),
          createdAt: new Date(at.getTime() + (k + 1) * 1000),
        },
      });
    }
    await tx.order.update({ where: { id: order.id }, data: { subtotal, total: subtotal } });
    return { order, total: subtotal, at };
  };

  const account = await tx.customerAccount.create({
    data: {
      ...scope,
      name: 'Acacia Reading Circle',
      code: 'ACC-001',
      contactName: 'Grace Achieng',
      phone: '+256700000901',
      currencyCode: 'UGX',
      creditLimit: D(500000),
      createdById: manager,
    },
  });
  let owed = D(0);
  for (const [i, lines] of ([
    [[0, 2], [3, 1]],
    [[5, 1], [7, 2]],
  ] as [number, number][][]).entries()) {
    const b = await newBill({ minutesAgo: 280 - i * 40, serviceType: 'DINE_IN', lines });
    const paidAt = c.later(b.at, 50);
    await tx.payment.create({
      data: {
        ...scope,
        orderId: b.order.id,
        amount: b.total,
        method: 'ON_ACCOUNT',
        status: 'COMPLETED',
        captureMode: 'MANUAL_REFERENCE',
        customerAccountId: account.id,
        allowedById: manager,
        postedAt: paidAt,
        tillCode: c.tillCode,
        enteredById: cashier,
        createdAt: paidAt,
      },
    });
    owed = owed.add(b.total);
    await workOut(b.order.id, paidAt);
    c.bump('paysLaterBills');
  }
  await tx.customerAccount.update({ where: { id: account.id }, data: { openBalance: owed } });

  const app = await newBill({
    minutesAgo: 150,
    serviceType: 'TAKEAWAY',
    lines: [
      [2, 1],
      [9, 2],
    ],
    extra: { takeawayNo: 101, takeawayName: 'Boda Eats 4471' },
  });
  const handed = c.later(app.at, 25);
  await tx.order.update({
    where: { id: app.order.id },
    data: {
      readyBy: new Date(app.at.getTime() + 20 * 60_000),
      handedOverAt: handed,
      handedOverById: user('waiter1'),
    },
  });
  await tx.payment.create({
    data: {
      ...scope,
      orderId: app.order.id,
      amount: app.total,
      method: 'APP',
      status: 'COMPLETED',
      captureMode: 'MANUAL_REFERENCE',
      appName: 'Boda Eats',
      postedAt: handed,
      tillCode: c.tillCode,
      enteredById: cashier,
      createdAt: handed,
    },
  });
  await workOut(app.order.id, handed);
  c.bump('appOrders');

  // ── The same 4 digits twice today: the bill's mobile money, then a booking's deposit ──
  const momo = await tx.payment.findFirst({
    where: { branchId: c.branchId, method: 'MOMO', status: 'COMPLETED' },
    include: { order: { select: { orderNumber: true } } },
  });
  if (!momo) throw new Error('the demo day has no mobile-money payment to carry the same digits');
  await tx.payment.update({
    where: { id: momo.id },
    data: { momoLast4: SAME_DIGITS, seen: 'SEEN', seenById: cashier, seenAt: momo.postedAt },
  });
  const paid = await tx.payment.findUniqueOrThrow({ where: { id: momo.id }, select: { tradingDay: true } });
  const day = paid.tradingDay!;
  await tx.digitClaim.create({
    data: {
      ...scope,
      tradingDay: day,
      kind: 'MOBILE',
      last4: SAME_DIGITS,
      claimNo: 1,
      use: 'BILL',
      subjectId: momo.orderId,
      subjectLabel: `bill ${momo.order.orderNumber}`,
      paymentId: momo.id,
      amount: momo.amount,
      network: 'MTN',
      claimedById: cashier,
      createdAt: momo.postedAt,
    },
  });

  const booking = await tx.reservation.findFirst({
    where: { branchId: c.branchId, status: 'CONFIRMED' },
    orderBy: { reservationAt: 'asc' },
  });
  if (!booking) throw new Error('the demo day has no confirmed booking to take a deposit');
  await tx.reservation.update({
    where: { id: booking.id },
    data: { depositRequired: D(50000), agreedSpend: D(400000) },
  });
  const depositAt = c.ago(45);
  const deposit = await tx.reservationDeposit.create({
    data: {
      ...scope,
      reservationId: booking.id,
      amount: D(50000),
      status: 'RECEIVED',
      method: 'MOMO',
      reference: `…${SAME_DIGITS}`,
      recordedById: cashier,
      recordedAt: depositAt,
      metadata: { source: 'demo-venue', last4: SAME_DIGITS, network: 'MTN' },
    },
  });
  await tx.digitClaim.create({
    data: {
      ...scope,
      tradingDay: day,
      kind: 'MOBILE',
      last4: SAME_DIGITS,
      claimNo: 2,
      use: 'DEPOSIT',
      subjectId: deposit.id,
      subjectLabel: `deposit for booking ${booking.reservationNumber}`,
      amount: D(50000),
      network: 'MTN',
      claimedById: cashier,
      letThroughById: manager,
      createdAt: depositAt,
    },
  });
  c.bump('deposits');
  c.bump('secondPersonYes');
}
