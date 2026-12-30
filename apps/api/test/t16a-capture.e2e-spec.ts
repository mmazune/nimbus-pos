import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';

/**
 * T16A Done-when 3, 4 and 5.
 * 3. Two people pay two different bills with the same four digits at the same moment: exactly one
 *    goes through. The same for one bill paid twice at once, and one dish given back twice at once.
 * 4. The tax of a day equals the sum of its lines, by rate, at 18 %, zero and exempt, with a
 *    discount, a service charge and a refund in it.
 * 5. A bill crossing midnight belongs to the day it opened on, on the order, the payment and the
 *    cash movement.
 */
jest.setTimeout(300000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);
const body = (r: { body: any }) => (r.body?.message && typeof r.body.message === 'object' ? r.body.message : r.body);

let w: T2World;
let v: Venue;
let waiter: P;
let waiter2: P;
let cashier: P;
let cashier2: P;
let manager: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16A');
  waiter = await v.person('Waiter', 'Brenda');
  waiter2 = await v.person('Waiter', 'Kato');
  cashier = await v.person('Cashier', 'Okello');
  cashier2 = await v.person('Cashier', 'Namata');
  manager = await v.person('Manager', 'Achieng');
  await openShifts(w, v, [waiter, waiter2, cashier, cashier2]);
});

afterAll(async () => {
  await w?.app.close();
});

async function sentBill(by: P, items: [string, number][]) {
  const t = await v.table(`R${Math.random().toString(36).slice(2, 7)}`);
  const o = await w.http().post('/api/pos/orders').set(v.as(by.token)).send({ serviceType: 'DINE_IN', tableId: t.id });
  expect(o.status).toBe(201);
  const ids: string[] = [];
  for (const [menuItemId, quantity] of items) {
    const a = await w.http().post(`/api/pos/orders/${o.body.id}/items`).set(v.as(by.token)).send({ menuItemId, quantity });
    expect(a.status).toBe(201);
    ids.push(a.body.id);
  }
  expect((await w.http().post(`/api/pos/orders/${o.body.id}/send`).set(v.as(by.token)).send({})).status).toBe(200);
  return { orderId: o.body.id as string, lineIds: ids };
}

describe('Done-when 3: exactly one goes through', () => {
  it('two bills, the same four digits, at the same moment', async () => {
    const dish = await v.item('Race rolex', 9000);
    const a = await sentBill(waiter, [[dish.id, 1]]);
    const b = await sentBill(waiter2, [[dish.id, 1]]);
    const pay = (orderId: string, who: P) =>
      w
        .http()
        .post(`/api/pos/orders/${orderId}/close`)
        .set(v.as(who.token))
        .send({ payments: [{ method: 'MOMO', amount: '9000.00', last4: '7781', network: 'MTN', seen: 'SEEN' }] });
    const [ra, rb] = await Promise.all([pay(a.orderId, cashier), pay(b.orderId, cashier2)]);
    const statuses = [ra.status, rb.status].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = ra.status === 409 ? ra : rb;
    expect(body(loser).code).toBe('DIGITS_USED_TODAY');
    const claims = await w.prisma.digitClaim.findMany({ where: { branchId: v.B, last4: '7781' } });
    expect(claims).toHaveLength(1);
    // The loser wrote nothing: its bill is open, with no payment.
    const loserId = ra.status === 409 ? a.orderId : b.orderId;
    expect(await w.prisma.payment.count({ where: { orderId: loserId } })).toBe(0);
  });

  it('one bill paid twice at once', async () => {
    const dish = await v.item('Race chapati', 3000);
    const a = await sentBill(waiter, [[dish.id, 2]]);
    const pay = (who: P) =>
      w
        .http()
        .post(`/api/pos/orders/${a.orderId}/close`)
        .set(v.as(who.token))
        .send({ payments: [{ method: 'CASH', amount: '6000.00' }] });
    const [r1, r2] = await Promise.all([pay(cashier), pay(cashier2)]);
    expect([r1.status, r2.status].filter((s) => s === 200)).toHaveLength(1);
    const paid = await w.prisma.payment.aggregate({ where: { orderId: a.orderId, status: 'COMPLETED' }, _sum: { amount: true } });
    expect(D(paid._sum.amount).toFixed(0)).toBe('6000');
  });

  it('one dish given back twice at once', async () => {
    const dish = await v.item('Race pilau', 15000);
    const a = await sentBill(waiter, [[dish.id, 1]]);
    expect(
      (
        await w
          .http()
          .post(`/api/pos/orders/${a.orderId}/close`)
          .set(v.as(cashier.token))
          .send({ payments: [{ method: 'CASH', amount: '15000.00' }] })
      ).status,
    ).toBe(200);
    const back = (who: P) =>
      w
        .http()
        .post(`/api/pos/orders/${a.orderId}/lines/${a.lineIds[0]}/give-back`)
        .set(v.as(who.token))
        .send({ quantity: 1, reason: 'Cold when it came' });
    const [r1, r2] = await Promise.all([back(manager), back(manager)]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
    const loser = r1.status === 409 ? r1 : r2;
    expect(body(loser).code).toBe('ALREADY_GIVEN_BACK');
    const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: a.lineIds[0] } });
    expect(line.returnedQty).toBe(1);
    expect(await w.prisma.refundLine.count({ where: { orderItemId: a.lineIds[0] } })).toBe(1);
  });
});

describe('Part 9: seen or not seen when mobile money is taken by its code', () => {
  it('keeps the last 4 digits and who saw it, and refuses the same digits on a second bill today', async () => {
    const dish = await v.item('Code rolex', 6000);
    const a = await sentBill(waiter, [[dish.id, 1]]);
    const first = await w
      .http()
      .post('/api/payments/manual-reference')
      .set(v.as(cashier.token))
      .send({ orderId: a.orderId, method: 'MOMO', amount: '6000.00', externalTransactionId: 'MP26122952', seen: 'SEEN' });
    expect(first.status).toBe(201);
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: a.orderId } });
    expect([p.seen, p.seenById, p.momoLast4, p.verificationStatus]).toEqual(['SEEN', cashier.userId, '2952', 'VERIFIED']);
    // The same 4 digits on another bill today: refused, and nothing written.
    const b = await sentBill(waiter2, [[dish.id, 1]]);
    const again = await w
      .http()
      .post('/api/payments/manual-reference')
      .set(v.as(cashier2.token))
      .send({ orderId: b.orderId, method: 'MOMO', amount: '6000.00', externalTransactionId: 'MP99992952', seen: 'SEEN' });
    expect(again.status).toBe(409);
    expect(body(again).code).toBe('DIGITS_USED_TODAY');
    expect(await w.prisma.payment.count({ where: { orderId: b.orderId } })).toBe(0);
    // Without "seen" the old way is unchanged: no digits kept, still waiting to be checked.
    const c = await sentBill(waiter, [[dish.id, 1]]);
    const plain = await w
      .http()
      .post('/api/payments/manual-reference')
      .set(v.as(cashier.token))
      .send({ orderId: c.orderId, method: 'MOMO', amount: '6000.00', externalTransactionId: 'MP55550001' });
    expect(plain.status).toBe(201);
    expect(plain.body.payment.verificationStatus).toBe('UNVERIFIED');
    expect(plain.body.payment.momoLast4).toBeNull();
  });
});

describe('Done-when 4: the tax of a day is the sum of its lines, by rate', () => {
  it('18 %, zero and exempt, with a discount, a service charge and a refund', async () => {
    // A branch of its own, so the day holds this bill alone.
    v = await freshVenue(w, 'T16A-DAY');
    waiter = await v.person('Waiter', 'Brenda');
    cashier = await v.person('Cashier', 'Okello');
    manager = await v.person('Manager', 'Achieng');
    await openShifts(w, v, [waiter, cashier]);
    // The company's three sale groups, and a tax group for each.
    const company = await ensureCompany(w.prisma as any, w.orgId, v.B);
    const codes = await w.prisma.taxCode.findMany({ where: { legalEntityId: company } });
    const code = (c: string) => codes.find((x) => x.code === c)!.id;
    const cat = async (name: string, rate: number, c: string) =>
      (
        await w.prisma.taxCategory.create({
          data: { orgId: w.orgId, branchId: v.B, name: `${name} ${w.run}`, rate, taxCodeId: code(c) } as any,
        })
      ).id;
    const std = await cat('Standard', 18, 'OUT-STD');
    const zero = await cat('Zero-rated', 0, 'OUT-ZERO');
    const exempt = await cat('Exempt', 0, 'OUT-EXEMPT');
    const grill = await v.item('Day grill', 118000, { taxCategoryId: std });
    const milk = await v.item('Day milk', 50000, { taxCategoryId: zero, itemType: 'DRINK', station: 'BAR' });
    const water = await v.item('Day water', 20000, { taxCategoryId: exempt, itemType: 'DRINK', station: 'BAR' });

    const settings = await w.prisma.orgSettings.findUniqueOrThrow({ where: { orgId: w.orgId } });
    await w.prisma.orgSettings.update({ where: { orgId: w.orgId }, data: { serviceChargePct: 10 } });
    try {
      const a = await sentBill(waiter, [
        [grill.id, 1],
        [milk.id, 1],
        [water.id, 1],
      ]);
      const ask = await w
        .http()
        .post(`/api/pos/orders/${a.orderId}/discounts`)
        .set(v.as(waiter.token))
        .send({ type: 'PERCENTAGE', value: 10, reason: 'A regular' });
      expect(ask.status).toBe(201);
      if (ask.body.status === 'PENDING') {
        expect(
          [200, 201],
        ).toContain((await w.http().post(`/api/pos/discounts/${ask.body.id}/approve`).set(v.as(manager.token)).send({})).status);
      }
      const bill = await w.prisma.order.findUniqueOrThrow({ where: { id: a.orderId } });
      // 188,000 less 10 % = 169,200, and 10 % service on that = 16,920: 186,120.
      expect(D(bill.discount).toFixed(0)).toBe('18800');
      expect(D(bill.serviceCharge).toFixed(0)).toBe('16920');
      expect(D(bill.total).toFixed(0)).toBe('186120');
      expect(
        (
          await w
            .http()
            .post(`/api/pos/orders/${a.orderId}/close`)
            .set(v.as(cashier.token))
            .send({ payments: [{ method: 'CASH', amount: D(bill.total).toFixed(2) }] })
        ).status,
      ).toBe(200);
      // The grill goes back: its refund carries the tax stored on its line.
      const back = await w
        .http()
        .post(`/api/pos/orders/${a.orderId}/lines/${a.lineIds[0]}/give-back`)
        .set(v.as(manager.token))
        .send({ quantity: 1, reason: 'Burnt' });
      expect(back.status).toBe(201);

      const lines = await w.prisma.orderItem.findMany({ where: { orderId: a.orderId } });
      const byT = (t: string) => lines.find((l) => l.taxTreatment === t)!;
      expect(D(byT('ZERO').taxAmount).toFixed(0)).toBe('0');
      expect(D(byT('EXEMPT').taxAmount).toFixed(0)).toBe('0');
      const g = byT('STANDARD');
      expect(D(g.taxAmount).toFixed(0)).toBe(D(g.payable).mul(18).div(118).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0));
      expect(D(back.body.lines[0].tax).toFixed(0)).toBe(D(g.taxAmount).toFixed(0));

      const day = await w.http().get(`/api/money/day-tax?day=${bill.tradingDay}`).set(v.as(manager.token));
      expect(day.status).toBe(200);
      const row = (t: string) => day.body.byRate.find((r: any) => r.treatment === t);
      // The day's tax by rate is the sum of its lines, less what went back.
      expect(D(row('STANDARD').tax).toFixed(0)).toBe(D(g.taxAmount).toFixed(0));
      expect(D(row('STANDARD').taxGivenBack).toFixed(0)).toBe(D(g.taxAmount).toFixed(0));
      expect(D(row('STANDARD').taxOwedNet).toFixed(0)).toBe('0');
      expect(D(row('ZERO').tax).toFixed(0)).toBe('0');
      expect(D(row('EXEMPT').tax).toFixed(0)).toBe('0');
      const sumLines = lines.reduce((s, l) => s.add(D(l.taxAmount)), D(0));
      expect(D(day.body.tax).toFixed(0)).toBe(sumLines.toFixed(0));
      expect(D(day.body.sold).toFixed(0)).toBe(D(bill.total).toFixed(0));
    } finally {
      await w.prisma.orgSettings.update({
        where: { orgId: w.orgId },
        data: { serviceChargePct: settings.serviceChargePct },
      });
    }
  });
});

describe('Done-when 5: a bill crossing midnight belongs to the day it opened on', () => {
  it('on the order, the payment and the cash movement', async () => {
    // Opened at 23:40 in Kampala (20:40 UTC) on 27 December, paid at 00:20 on the 28th.
    const opened = new Date('2026-12-27T20:40:00Z');
    const paidAt = new Date('2026-12-27T21:20:00Z');
    const order = await w.prisma.order.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        userId: waiter.userId,
        orderNumber: `MID-${w.run}`,
        serviceType: 'DINE_IN',
        createdAt: opened,
      },
    });
    const payment = await w.prisma.payment.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        orderId: order.id,
        amount: '15000',
        method: 'CASH',
        status: 'COMPLETED',
        createdAt: paidAt,
      },
    });
    const shift = await w.prisma.shift.findFirstOrThrow({
      where: { branchId: v.B, openedById: cashier.userId },
    });
    const till = await w.prisma.tillSession.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        shiftId: shift.id,
        operatorUserId: cashier.userId,
        tillCode: `MID-${w.run}`,
        openedById: cashier.userId,
        openedAt: new Date('2026-12-27T16:00:00Z'),
        openingFloat: '50000',
      } as any,
    });
    const move = await w.prisma.cashMovement.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        tillSessionId: till.id,
        type: 'PAID_OUT',
        amount: '2000',
        reason: 'Ice after midnight',
        createdById: cashier.userId,
        createdAt: paidAt,
      } as any,
    });
    const settings = await w.prisma.orgSettings.findUniqueOrThrow({ where: { orgId: w.orgId } });
    // With the cut-off at 05:00 (or any hour after midnight) the day is the 27th.
    expect(settings.businessDayEndsHour).toBeGreaterThanOrEqual(1);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    const p = await w.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    const m = await w.prisma.cashMovement.findUniqueOrThrow({ where: { id: move.id } });
    expect([o.tradingDay, p.tradingDay, m.tradingDay]).toEqual(['2026-12-27', '2026-12-27', '2026-12-27']);
  });
});
