// T9 phase 5 — real case "Everything that bends, written down".
// One evening in a small fictional branch, every money rule bends once: a guest's own cake as an
// open item (under the waiter's cap), a goat roast above it (the supervisor's PIN), a cold stew
// re-priced (PIN), a soda on the house, the cook's staff meal, beer at the happy-hour price, the
// venue's 10% service charge, mobile money pending then confirmed by its reference, a tip, a cash
// payment switched to mobile money before the till count (PIN) and corrected after it (manager),
// a walk-out, the drawer opened with no sale, and a bill split by seat. Then the Exceptions report
// lists every one of them with who and why. Fictional cast; PINs made here, never written down.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';

jest.setTimeout(240000);

let w: T2World;
let B: string;
let catId: string;
const http = () => w.http();
const asB = (token: string) => ({ Authorization: `Bearer ${token}`, 'X-Branch-Id': B });
type P = { userId: string; token: string };
const ppl: Record<string, P> = {};
let seq = 0;
let supPin: string;
let tillId: string;
const items: Record<string, string> = {};

async function person(role: string, firstName: string): Promise<P> {
  const password = `T9-${randomBytes(12).toString('base64url')}#1a`;
  const email = `t9.bend.${role.replace(/\s/g, '').toLowerCase()}.${w.run}.${++seq}@example.test`;
  const r = await w.prisma.role.findUniqueOrThrow({ where: { name: role } });
  const u = await w.prisma.user.create({
    data: { email, passwordHash: await bcrypt.hash(password, 4), firstName, lastName: `T9 ${seq}` },
  });
  await w.prisma.userRole.create({ data: { userId: u.id, roleId: r.id } });
  await w.prisma.membership.create({
    data: {
      userId: u.id,
      organizationId: w.orgId,
      branchId: B,
      roleId: r.id,
      isDefaultBranch: true,
    },
  });
  const login = await http().post('/api/auth/login').send({ email, password });
  expect(login.status).toBe(201);
  return { userId: u.id, token: login.body.accessToken };
}
async function pinFor(p: P): Promise<string> {
  const s = await http()
    .post(`/api/auth/users/${p.userId}/issue-quick-pin`)
    .set(asB(ppl.manager.token))
    .send({ branchId: B });
  expect(s.status).toBe(201);
  const pin = String(Date.now() * 11 + 7).slice(-s.body.pinLength);
  const r = await http()
    .post('/api/auth/pin-setup')
    .send({ setupToken: s.body.pinSetup.setupToken, pin, pinConfirm: pin });
  expect(r.status).toBe(200);
  return pin;
}
async function menuItem(name: string, price: number) {
  return (
    await w.prisma.menuItem.create({
      data: {
        orgId: w.orgId,
        branchId: B,
        categoryId: catId,
        name: `${name} ${w.run}`,
        price,
        itemType: 'FOOD',
        station: 'KITCHEN',
      },
    })
  ).id;
}
async function openTable(label: string) {
  const t = await w.prisma.table.create({
    data: { orgId: w.orgId, branchId: B, label: `${label}-${w.run}`, capacity: 6 },
  });
  const o = await http()
    .post('/api/pos/orders')
    .set(asB(ppl.waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: t.id });
  expect(o.status).toBe(201);
  return o.body.id as string;
}
async function add(
  orderId: string,
  menuItemId: string,
  quantity = 1,
  extra: Record<string, unknown> = {},
) {
  const a = await http()
    .post(`/api/pos/orders/${orderId}/items`)
    .set(asB(ppl.waiter.token))
    .send({ menuItemId, quantity, ...extra });
  expect(a.status).toBe(201);
  return a.body.id as string;
}
const send = (orderId: string) =>
  http().post(`/api/pos/orders/${orderId}/send`).set(asB(ppl.waiter.token)).send({});
const order = (id: string) => w.prisma.order.findUniqueOrThrow({ where: { id } });

beforeAll(async () => {
  w = await bootWorld();
  B = (
    await w.prisma.branch.create({
      data: { organizationId: w.orgId, name: `T9 Fictional Terrace ${w.run}` } as any,
    })
  ).id;
  catId = (
    await w.prisma.category.create({
      data: { orgId: w.orgId, branchId: B, name: `Food ${w.run}` } as any,
    })
  ).id;
  ppl.manager = await person('Manager', 'Grace');
  ppl.supervisor = await person('Supervisor', 'Sam');
  ppl.waiter = await person('Waiter', 'Ali');
  ppl.cashier = await person('Cashier', 'Kato');
  supPin = await pinFor(ppl.supervisor);
  for (const p of [ppl.waiter, ppl.cashier]) {
    expect([200, 201]).toContain(
      (await http().post('/api/shifts/open').set(asB(p.token)).send({})).status,
    );
  }
  const t = await http()
    .post('/api/tills/open')
    .set(asB(ppl.cashier.token))
    .send({ tillCode: `T9-BEND-${w.run}`, openingFloat: 50000 });
  expect(t.status).toBe(201);
  tillId = t.body.id;
  items.stew = await menuItem('Beef stew', 22000);
  items.soda = await menuItem('Soda', 3000);
  items.beer = await menuItem('Nile beer', 6000);
  items.rolex = await menuItem('Rolex', 5000);
});
afterAll(async () => {
  // Venue money settings are organisation-wide: put them back for the specs after this one.
  await http()
    .patch('/api/settings')
    .set(asB(ppl.manager.token))
    .send({ serviceChargePct: '0', tipsAtPayment: false });
  await w?.app.close();
});

describe('Everything that bends, written down (T9 phase 5)', () => {
  let orderA: string;
  let stewLine: string;

  it('venue settings: a 10% service charge and tips at payment', async () => {
    const s = await http()
      .patch('/api/settings')
      .set(asB(ppl.manager.token))
      .send({ serviceChargePct: '10', tipsAtPayment: true, openItemCap: '20000' });
    expect(s.status).toBeLessThan(300);
  });

  it("open items: the cake under the cap by the waiter; the goat roast above it needs the supervisor's PIN", async () => {
    orderA = await openTable('1');
    const cake = await http()
      .post(`/api/pos/orders/${orderA}/open-item`)
      .set(asB(ppl.waiter.token))
      .send({ name: "Guest's own birthday cake, cutting", price: '15000' });
    expect([cake.status, cake.body.approvedById]).toEqual([201, null]);
    const goat = { name: 'Whole goat roast (pre-ordered)', price: '45000' };
    const refused = await http()
      .post(`/api/pos/orders/${orderA}/open-item`)
      .set(asB(ppl.waiter.token))
      .send(goat);
    expect([refused.status, refused.body.code]).toEqual([403, 'NEEDS_SUPERVISOR_PIN']);
    const ok = await http()
      .post(`/api/pos/orders/${orderA}/open-item`)
      .set(asB(ppl.waiter.token))
      .send({ ...goat, supervisorPin: supPin });
    expect([ok.status, ok.body.approvedById]).toEqual([201, ppl.supervisor.userId]);
  });

  it("a cold stew re-priced from 22,000 to 18,000 with the supervisor's PIN; old and new kept", async () => {
    stewLine = await add(orderA, items.stew);
    const noPin = await http()
      .post(`/api/pos/orders/${orderA}/lines/${stewLine}/price`)
      .set(asB(ppl.waiter.token))
      .send({ price: '18000', reason: 'Served cold', supervisorPin: '000000' });
    expect(noPin.status).toBe(401);
    const r = await http()
      .post(`/api/pos/orders/${orderA}/lines/${stewLine}/price`)
      .set(asB(ppl.waiter.token))
      .send({ price: '18000', reason: 'Served cold', supervisorPin: supPin });
    expect([r.status, r.body.from, r.body.to]).toEqual([200, '22000.00', '18000.00']);
  });

  it("a soda on the house and the cook's staff meal: their own actions, never a 100% discount", async () => {
    const soda = await add(orderA, items.soda);
    const meal = await add(orderA, items.rolex);
    expect(
      (
        await http()
          .post(`/api/pos/orders/${orderA}/lines/${soda}/give`)
          .set(asB(ppl.waiter.token))
          .send({ kind: 'ON_THE_HOUSE', reason: 'Birthday table' })
      ).status,
    ).toBe(403);
    const oth = await http()
      .post(`/api/pos/orders/${orderA}/lines/${soda}/give`)
      .set(asB(ppl.supervisor.token))
      .send({ kind: 'ON_THE_HOUSE', reason: 'Birthday table' });
    expect([oth.status, oth.body.value]).toEqual([200, '3000.00']);
    const noWho = await http()
      .post(`/api/pos/orders/${orderA}/lines/${meal}/give`)
      .set(asB(ppl.supervisor.token))
      .send({ kind: 'STAFF_MEAL', reason: 'Double shift' });
    expect(noWho.status).toBe(400);
    const sm = await http()
      .post(`/api/pos/orders/${orderA}/lines/${meal}/give`)
      .set(asB(ppl.supervisor.token))
      .send({ kind: 'STAFF_MEAL', reason: 'Double shift', forWhom: 'Nora (cook)' });
    expect(sm.status).toBe(200);
    expect(await w.prisma.discount.count({ where: { orderId: orderA } })).toBe(0);
  });

  it('happy hour: a Nile beer at 4,000 instead of 6,000, the normal price kept beside it', async () => {
    const h = await http()
      .post('/api/happy-hours')
      .set(asB(ppl.manager.token))
      .send({
        menuItemId: items.beer,
        price: '4000',
        days: [0, 1, 2, 3, 4, 5, 6],
        from: '00:00',
        to: '23:59',
      });
    expect(h.status).toBe(201);
    const beer = await add(orderA, items.beer, 2);
    const l = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: beer } });
    expect([l.price.toFixed(2), l.normalPrice?.toFixed(2)]).toEqual(['4000.00', '6000.00']);
  });

  it('the bill: lines 15,000 + 45,000 + 18,000 + 0 + 0 + 8,000 = 86,000, plus 10% service charge = 94,600', async () => {
    expect((await send(orderA)).status).toBeLessThan(300);
    const o = await order(orderA);
    expect([o.subtotal.toFixed(2), o.serviceCharge.toFixed(2), o.total.toFixed(2)]).toEqual([
      '86000.00',
      '8600.00',
      '94600.00',
    ]);
  });

  it('mobile money pending: the cashier sees it, the day lists it; the reference settles and closes the bill; a tip', async () => {
    const p = await http()
      .post(`/api/pos/orders/${orderA}/payments/pending`)
      .set(asB(ppl.cashier.token))
      .send({ amount: '94600', payerPhone: '+256 700 000 321' });
    expect([p.status, p.body.status]).toEqual([201, 'PENDING']);
    const mine = await http().get('/api/alerts/mine').set(asB(ppl.cashier.token));
    expect(mine.body.data.map((a: any) => a.kind)).toContain('PAYMENT_PENDING');
    const day = await http().get('/api/day-close').set(asB(ppl.manager.token));
    expect(day.body.looseEnds.map((l: any) => l.kind)).toContain('PAYMENT_PENDING');
    const c = await http()
      .post(`/api/payments/${p.body.id}/confirm-pending`)
      .set(asB(ppl.cashier.token))
      .send({ reference: 'MP261201.1234.A00001' });
    expect(c.status).toBe(200);
    expect((await order(orderA)).status).toBe('CLOSED');
    const tip = await http()
      .post(`/api/pos/orders/${orderA}/tip`)
      .set(asB(ppl.cashier.token))
      .send({ amount: '2000', method: 'CASH' });
    expect(tip.status).toBe(201);
  });

  it('a cash payment switched to mobile money before the count (PIN), and corrected after it (manager only)', async () => {
    const o = await openTable('2');
    await add(o, items.rolex);
    await send(o);
    const total = (await order(o)).total.toFixed(2);
    const pay = await http()
      .post(`/api/pos/orders/${o}/close`)
      .set(asB(ppl.cashier.token))
      .send({ payments: [{ method: 'CASH', amount: total }] });
    expect(pay.status).toBe(200);
    const pid = (
      await w.prisma.payment.findFirstOrThrow({ where: { orderId: o, status: 'COMPLETED' } })
    ).id;
    const noPin = await http()
      .post(`/api/payments/${pid}/change-method`)
      .set(asB(ppl.cashier.token))
      .send({ method: 'MOMO', reason: 'Guest paid by phone after all' });
    expect([noPin.status, noPin.body.code]).toEqual([403, 'NEEDS_SUPERVISOR_PIN']);
    const before = await http()
      .post(`/api/payments/${pid}/change-method`)
      .set(asB(ppl.cashier.token))
      .send({ method: 'MOMO', reason: 'Guest paid by phone after all', supervisorPin: supPin });
    expect([before.status, before.body.correction]).toEqual([200, false]);
    // The till is counted (at what it expects, so no difference).
    const sum = await http().get(`/api/tills/${tillId}/summary`).set(asB(ppl.cashier.token));
    expect(
      (
        await http()
          .post(`/api/tills/${tillId}/no-sale`)
          .set(asB(ppl.cashier.token))
          .send({ reason: 'Change for the bar float' })
      ).status,
    ).toBe(200);
    const rec = await http()
      .post(`/api/tills/${tillId}/reconcile`)
      .set(asB(ppl.cashier.token))
      .send({ countedCash: Number(sum.body.computedExpectedCash), varianceReason: 'counted' });
    expect(rec.status).toBe(200);
    const sup = await http()
      .post(`/api/payments/${pid}/change-method`)
      .set(asB(ppl.supervisor.token))
      .send({ method: 'CASH', reason: 'It was cash after all', supervisorPin: supPin });
    // A supervisor holds no payment-write right (T9 self-review): refused by the guard.
    expect(sup.status).toBe(403);
    const mgr = await http()
      .post(`/api/payments/${pid}/change-method`)
      .set(asB(ppl.manager.token))
      .send({ method: 'CASH', reason: 'It was cash after all' });
    expect([mgr.status, mgr.body.correction]).toEqual([200, true]);
    const p = await w.prisma.payment.findUniqueOrThrow({ where: { id: pid } });
    expect(p.method).toBe('MOMO'); // the row keeps its method after the count; the correction is beside it
  });

  it('a walk-out (manager, with a reason) and a bill split by seat', async () => {
    const wo = await openTable('3');
    await add(wo, items.stew);
    await send(wo);
    expect(
      (
        await http()
          .post(`/api/pos/orders/${wo}/walk-out`)
          .set(asB(ppl.manager.token))
          .send({ reason: 'Left during the power cut' })
      ).status,
    ).toBe(200);
    const s = await openTable('4');
    await add(s, items.stew, 1, { guest: 1 });
    await add(s, items.beer, 1, { guest: 2 });
    const split = await http()
      .post(`/api/pos/orders/${s}/split-by-guest`)
      .set(asB(ppl.supervisor.token))
      .send({});
    expect(split.status).toBeLessThan(300);
    expect(split.body.children).toHaveLength(1);
  });

  it('the Exceptions report lists every one of them, with who and why', async () => {
    const r = await http().get('/api/report-book/exceptions').set(asB(ppl.manager.token));
    expect(r.status).toBe(200);
    const what = r.body.rows.map((x: any) => x.what);
    for (const k of [
      'OPEN_ITEM_ADDED',
      'LINE_PRICE_CHANGED',
      'ON_THE_HOUSE',
      'STAFF_MEAL_GIVEN',
      'HAPPY_HOUR_PRICE',
      'PAYMENT_PENDING_SETTLED',
      'TIP_RECORDED',
      'PAYMENT_METHOD_CHANGED',
      'ORDER_WALKED_OUT',
      'DRAWER_OPENED_NO_SALE',
      'ORDER_SPLIT_BY_GUEST',
      'MONEY_SETTING_CHANGED',
    ]) {
      expect([k, what.includes(k)]).toEqual([k, true]);
    }
    expect(what.filter((x: string) => x === 'OPEN_ITEM_ADDED')).toHaveLength(2);
    expect(what.filter((x: string) => x === 'PAYMENT_METHOD_CHANGED')).toHaveLength(2);
    for (const row of r.body.rows)
      expect([row.what, row.who]).toEqual([row.what, expect.any(String)]);
    const why = (k: string) => r.body.rows.find((x: any) => x.what === k)?.why;
    expect(why('LINE_PRICE_CHANGED')).toBe('Served cold');
    expect(why('ON_THE_HOUSE')).toBe('Birthday table');
    expect(why('ORDER_WALKED_OUT')).toBe('Left during the power cut');
    expect(why('DRAWER_OPENED_NO_SALE')).toBe('Change for the bar float');
    const goat = r.body.rows.find(
      (x: any) => x.what === 'OPEN_ITEM_ADDED' && x.value === '45000.00',
    );
    expect(goat.approvedById).toBe(ppl.supervisor.userId);
    const till = await http().get('/api/report-book/till').set(asB(ppl.manager.token));
    expect(till.body.rows.find((x: any) => x.tillCode === `T9-BEND-${w.run}`).noSaleOpenings).toBe(
      1,
    );
  });
});
