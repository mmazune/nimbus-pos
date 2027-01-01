// Real case "A day that will not close".
// A small fictional branch, its own day. Two tables pay (one with a line voided as made), a kilo of
// spoiled beef goes in the bin, the chef marks the fish sold out by hand. At closing three loose
// ends stand in the way: table 3 is still open (the guests walked out), Kato's till is not counted,
// and a store request is on its way. The day refuses to close and names all three; each is cleared
// its own way; then the day closes, the day report is made, and its totals match that day's
// payments, voids and waste to the shilling. The manual sold-out mark resets and is listed for the
// morning. Fictional cast only; PINs are made here and never written down.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';

jest.setTimeout(240000);

let w: T2World;
let B: string; // the branch
let catId: string;
const http = () => w.http();
const asB = (token: string) => ({ Authorization: `Bearer ${token}`, 'X-Branch-Id': B });
type P = { userId: string; token: string };
const ppl: Record<string, P> = {};
let seq = 0;

async function person(role: string, firstName: string): Promise<P> {
  const password = `T9-${randomBytes(12).toString('base64url')}#1a`;
  const email = `t9.day.${role.replace(/\s/g, '').toLowerCase()}.${w.run}.${++seq}@example.test`;
  const r = await w.prisma.role.findFirstOrThrow({ where: { name: role, orgId: null } });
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
  const len: number = s.body.pinLength;
  const pin = String(Date.now() * 7 + 13).slice(-len);
  const r = await http()
    .post('/api/auth/pin-setup')
    .send({ setupToken: s.body.pinSetup.setupToken, pin, pinConfirm: pin });
  expect(r.status).toBe(200);
  return pin;
}
async function item(name: string, price: number, extra: Record<string, unknown> = {}) {
  return w.prisma.menuItem.create({
    data: {
      orgId: w.orgId,
      branchId: B,
      categoryId: catId,
      name: `${name} ${w.run}`,
      price,
      itemType: 'FOOD',
      station: 'KITCHEN',
      ...extra,
    },
  });
}
async function table(label: string) {
  return w.prisma.table.create({
    data: { orgId: w.orgId, branchId: B, label: `${label}-${w.run}`, capacity: 4 },
  });
}
async function sentOrder(tableId: string, lines: [string, number][]) {
  const o = await http()
    .post('/api/pos/orders')
    .set(asB(ppl.waiter.token))
    .send({ serviceType: 'DINE_IN', tableId });
  expect(o.status).toBe(201);
  const ids: string[] = [];
  for (const [menuItemId, quantity] of lines) {
    const a = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(asB(ppl.waiter.token))
      .send({ menuItemId, quantity });
    expect(a.status).toBe(201);
    ids.push(a.body.id);
  }
  expect(
    (await http().post(`/api/pos/orders/${o.body.id}/send`).set(asB(ppl.waiter.token)).send({}))
      .status,
  ).toBeLessThan(300);
  return { orderId: o.body.id as string, lineIds: ids };
}
async function pay(orderId: string) {
  const o = await http().get(`/api/pos/orders/${orderId}`).set(asB(ppl.cashier.token));
  const r = await http()
    .post(`/api/pos/orders/${orderId}/close`)
    .set(asB(ppl.cashier.token))
    .send({ payments: [{ method: 'CASH', amount: String(o.body.total) }] });
  expect(r.status).toBe(200);
}

let tillId: string;
let walkOrder: string;
let requestId: string;
let fish: string;
let chefPin: string;
let stockItem: string;

beforeAll(async () => {
  w = await bootWorld();
  B = (
    await w.prisma.branch.create({
      data: { organizationId: w.orgId, name: `T9 Fictional Garden ${w.run}` } as any,
    })
  ).id;
  catId = (
    await w.prisma.category.create({
      data: { orgId: w.orgId, branchId: B, name: `Mains ${w.run}` } as any,
    })
  ).id;
  ppl.manager = await person('Manager', 'Mercy');
  ppl.waiter = await person('Waiter', 'Ali');
  ppl.cashier = await person('Cashier', 'Kato');
  ppl.chef = await person('Chef', 'Nora');
  ppl.keeper = await person('Stock Manager', 'Owen');
  chefPin = await pinFor(ppl.chef);
  for (const p of [ppl.waiter, ppl.cashier]) {
    const s = await http().post('/api/shifts/open').set(asB(p.token)).send({});
    expect([200, 201]).toContain(s.status);
  }
  const t = await http()
    .post('/api/tills/open')
    .set(asB(ppl.cashier.token))
    .send({ tillCode: `T9-DAY-${w.run}`, openingFloat: 50000 });
  expect(t.status).toBe(201);
  tillId = t.body.id;
});
afterAll(async () => w?.app.close());

describe('A day that will not close', () => {
  it('the day: two bills paid (one with a line voided as made), 1 kg of beef spoiled, fish sold out by hand', async () => {
    const stew = (await item('Beef stew', 22000)).id;
    const soda = (await item('Soda', 3000)).id;
    fish = (await item('Whole tilapia', 35000)).id;
    const t1 = await sentOrder((await table('1')).id, [[stew, 2]]);
    await pay(t1.orderId);
    const t2 = await sentOrder((await table('2')).id, [
      [stew, 1],
      [soda, 2],
    ]);
    const v = await http()
      .post(`/api/pos/orders/${t2.orderId}/items/${t2.lineIds[1]}/void`)
      .set(asB(ppl.manager.token))
      .send({ reason: 'WRONG_ITEM', wasMade: true, quantity: 1 });
    expect(v.status).toBeLessThan(300);
    await pay(t2.orderId);

    const c = await http()
      .post('/api/inventory/items')
      .set(asB(ppl.manager.token))
      .send({ name: `Beef ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
    stockItem = c.body.id;
    await http()
      .patch(`/api/stock/items/${stockItem}`)
      .set(asB(ppl.manager.token))
      .send({ stockKind: 'WEIGHT' });
    await http()
      .put(`/api/stock/items/${stockItem}/cost`)
      .set(asB(ppl.manager.token))
      .send({ unitCost: '18000' });
    expect(
      (
        await http()
          .post('/api/stock/opening')
          .set(asB(ppl.manager.token))
          .send({ inventoryItemId: stockItem, amount: '10', unit: 'kg' })
      ).status,
    ).toBe(201);
    const waste = await http()
      .post('/api/stock/take-out')
      .set(asB(ppl.manager.token))
      .send({ inventoryItemId: stockItem, amount: '1', unit: 'kg', reason: 'SPOILED_OR_EXPIRED' });
    expect(waste.status).toBe(201);
    expect(
      (await http().post(`/api/menu/items/${fish}/sold-out`).set(asB(ppl.chef.token))).status,
    ).toBe(200);
  });

  it('three loose ends: an open table, an uncounted till, a request on its way', async () => {
    walkOrder = (await sentOrder((await table('3')).id, [[(await item('Pork ribs', 30000)).id, 1]]))
      .orderId;
    const k = await http()
      .post('/api/stores')
      .set(asB(ppl.manager.token))
      .send({ name: `Kitchen ${w.run}`, kind: 'POINT' });
    expect(k.status).toBe(201);
    const rq = await http()
      .post('/api/store-requests')
      .set(asB(ppl.chef.token))
      .send({
        toStoreId: k.body.id,
        lines: [{ inventoryItemId: stockItem, amount: '2', unit: 'kg' }],
      });
    expect(rq.status).toBe(201);
    requestId = rq.body.id;
    expect(
      (
        await http()
          .post(`/api/store-requests/${requestId}/issue`)
          .set(asB(ppl.keeper.token))
          .send({})
      ).status,
    ).toBeLessThan(300);

    const st = await http().get('/api/day-close').set(asB(ppl.manager.token));
    expect(st.status).toBe(200);
    expect(st.body.canClose).toBe(false);
    expect(st.body.looseEnds.map((l: any) => l.kind).sort()).toEqual([
      'OPEN_TABLE',
      'REQUEST_ON_ITS_WAY',
      'TILL_NOT_COUNTED',
    ]);
    for (const l of st.body.looseEnds) expect(l.waysOut.length).toBeGreaterThan(0);

    const refused = await http().post('/api/day-close').set(asB(ppl.manager.token)).send({});
    expect([refused.status, refused.body.code]).toEqual([409, 'LOOSE_ENDS']);
    expect(refused.body.looseEnds).toHaveLength(3);
    // T21A: the day has its row from its first act; a refused close leaves it not closed.
    expect(await w.prisma.businessDay.count({ where: { branchId: B, status: { in: ['CLOSED', 'SIGNED'] } } })).toBe(0);
  });

  it('each is cleared its own way: a walk-out with a reason, the till counted, the request received', async () => {
    const waiterTry = await http()
      .post(`/api/pos/orders/${walkOrder}/walk-out`)
      .set(asB(ppl.waiter.token))
      .send({ reason: 'left without paying' });
    expect(waiterTry.status).toBe(403);
    const wo = await http()
      .post(`/api/pos/orders/${walkOrder}/walk-out`)
      .set(asB(ppl.manager.token))
      .send({ reason: 'Party of two left during the rain, no contact' });
    expect(wo.status).toBe(200);
    expect(wo.body.walkOut.value).toBe('30000.00');

    const sum = await http().get(`/api/tills/${tillId}/summary`).set(asB(ppl.cashier.token));
    expect(sum.status).toBe(200);
    const rec = await http()
      .post(`/api/tills/${tillId}/reconcile`)
      .set(asB(ppl.cashier.token))
      .send({ countedCash: Number(sum.body.computedExpectedCash), varianceReason: 'counted' });
    expect(rec.status).toBe(200);
    expect(rec.body.signOff.required).toBe(false);

    const rv = await http()
      .post(`/api/store-requests/${requestId}/receive`)
      .set(asB(ppl.chef.token))
      .send({ pin: chefPin });
    expect(rv.status).toBeLessThan(300);

    const st = await http().get('/api/day-close').set(asB(ppl.manager.token));
    expect([st.body.canClose, st.body.looseEnds]).toEqual([true, []]);
  });

  it("the day closes; its report matches the day's payments, voids and waste to the shilling", async () => {
    const st = await http().get('/api/day-close').set(asB(ppl.manager.token));
    const start = new Date(st.body.window.start);
    const end = new Date(st.body.window.end);
    const r = await http().post('/api/day-close').set(asB(ppl.manager.token)).send({});
    expect(r.status).toBe(200);
    const rep = r.body.report;

    // Independent sums straight from the rows of that business day in this branch.
    const pays = await w.prisma.payment.findMany({
      where: { branchId: B, createdAt: { gte: start, lt: end }, status: 'COMPLETED' },
    });
    const paid = pays.reduce((s, p) => s + Number(p.amount), 0);
    const voids = await w.prisma.orderItem.findMany({
      where: { voidedAt: { gte: start, lt: end }, order: { branchId: B } },
    });
    const waste = await w.prisma.stockMovement.findMany({
      where: { branchId: B, createdAt: { gte: start, lt: end }, type: { in: ['WASTE', 'REMAKE'] } },
    });
    expect(rep.paidTotal).toBe(paid.toFixed(2));
    expect(rep.voidValue).toBe(voids.reduce((s, v) => s + Number(v.subtotal), 0).toFixed(2));
    expect(rep.wasteValue).toBe((-waste.reduce((s, m) => s + Number(m.value), 0)).toFixed(2));
    // And the figures we know: 44,000 + (22,000 + 3,000) paid in cash; one soda voided as made;
    // 1 kg of beef at 18,000; one walk-out of 30,000; the till counted with no difference.
    expect([rep.paidTotal, rep.paidCash]).toEqual(['69000.00', '69000.00']);
    expect([rep.voidLines, rep.voidValue, rep.voidValueMade]).toEqual([1, '3000.00', '3000.00']);
    expect(rep.wasteValue).toBe('18000.00');
    expect([rep.walkOuts, rep.walkOutValue]).toEqual([1, '30000.00']);
    expect([rep.tills, rep.tillDifference]).toEqual([1, '0.00']);
  });

  it('closed: kept with its report, cannot close twice, the sold-out mark reset and listed for the morning', async () => {
    const st = await http().get('/api/day-close').set(asB(ppl.manager.token));
    expect(st.body.closed).toBe(true);
    const again = await http().post('/api/day-close').set(asB(ppl.manager.token)).send({});
    expect([again.status, again.body.code]).toEqual([409, 'DAY_CLOSED']);
    const kept = await http()
      .get(`/api/day-close/report?day=${st.body.day}`)
      .set(asB(ppl.manager.token));
    expect(kept.body.report.paidTotal).toBe('69000.00');
    const avail = await w.prisma.menuItemAvailability.findUnique({ where: { menuItemId: fish } });
    expect(avail?.state).toBe('AVAILABLE');
    const y = await http().get('/api/menu/availability/yesterday').set(asB(ppl.chef.token));
    expect(JSON.stringify(y.body)).toContain(fish);
    const exc = await http().get('/api/report-book/exceptions').set(asB(ppl.manager.token));
    expect(exc.body.rows.map((x: any) => x.what)).toContain('ORDER_WALKED_OUT');
    const csv = await http().get('/api/report-book/day?format=csv').set(asB(ppl.manager.token));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.split('\n')[0]).toBe('figure,value');
  });

  it('the report book: all 24 reports answer for the day, in JSON and CSV; a waiter reads none of the money ones', async () => {
    const list = await http().get('/api/report-book').set(asB(ppl.manager.token));
    expect(list.body.reports).toHaveLength(24);
    for (const r of list.body.reports) {
      const q = r.key === 'stock-movements' ? `?inventoryItemId=${stockItem}` : '';
      const j = await http().get(`/api/report-book/${r.key}${q}`).set(asB(ppl.manager.token));
      expect([r.key, j.status]).toEqual([r.key, 200]);
      expect(j.body).toMatchObject({
        number: r.number,
        branchId: B,
        columns: expect.any(Array),
        rows: expect.any(Array),
      });
      const c = await http()
        .get(`/api/report-book/${r.key}${q}${q ? '&' : '?'}format=csv`)
        .set(asB(ppl.manager.token));
      expect([r.key, c.status]).toEqual([r.key, 200]);
      expect(c.text.split('\n')[0]).toBe(j.body.columns.join(','));
    }
    for (const k of ['day', 'payments-by-method', 'refunds', 'cost-and-margin', 'exceptions']) {
      expect((await http().get(`/api/report-book/${k}`).set(asB(ppl.waiter.token))).status).toBe(
        403,
      );
    }
    const waste = await http().get('/api/report-book/waste').set(asB(ppl.manager.token));
    // 1 kg of beef at 18,000; the soda voided as made carries no cost (not tracked), so it adds nothing.
    expect(waste.body.totals.value).toBe('-18000.00');
  });
});
