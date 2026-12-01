// RT9 probes (T13 phase 0b): the fixes that had no probe of their own — rights judged on the
// roles of the request's branch (F25), the carried bill after the close (D1), a cash close
// with a payment waiting (F8), a carry covering yesterday (F20), the store the availability
// reads (F24), two seats at once (F26), a table in a put-away area (F28). Fictional cast only.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
const http = () => w.http();
let n = 0;

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

async function venue() {
  const v = await freshVenue(w, `Fix${++n}`);
  const manager = await v.person('Manager', 'Mercy');
  const waiter = await v.person('Waiter', 'Ali');
  const cashier = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [waiter, cashier]);
  const dish = (await v.item('RT9 rolex', 5000)).id;
  return { v, manager, waiter, cashier, dish };
}

describe('RT9 fixes, probed', () => {
  it('F25: a supervisor of branch A, waiter in branch B, cannot answer a request in branch B', async () => {
    const a = await venue();
    const b = await venue();
    // One person: Supervisor scoped to A, Waiter scoped to B (as frontline onboarding writes).
    const password = `T13-${randomBytes(10).toString('hex')}#1a`;
    const u = await w.prisma.user.create({
      data: {
        email: `t13.twobranch.${w.run}@example.test`,
        passwordHash: await bcrypt.hash(password, 4),
        firstName: 'Zawadi',
        lastName: 'T13',
      },
    });
    for (const [role, B] of [
      ['Supervisor', a.v.B],
      ['Waiter', b.v.B],
    ] as const) {
      const r = await w.prisma.role.findUniqueOrThrow({ where: { name: role } });
      await w.prisma.userRole.create({
        data: { userId: u.id, roleId: r.id, orgId: w.orgId, branchId: B },
      });
      await w.prisma.membership.create({
        data: { userId: u.id, organizationId: w.orgId, branchId: B, roleId: r.id },
      });
    }
    const login = await http().post('/api/auth/login').send({ email: u.email, password });
    const token = login.body.accessToken as string;
    // A till short in branch B makes a supervisor-level request there.
    const t = await http()
      .post('/api/tills/open')
      .set(b.v.as(b.cashier.token))
      .send({ tillCode: `F25-${w.run}`, openingFloat: 50000 });
    const r = await http()
      .post(`/api/tills/${t.body.id}/reconcile`)
      .set(b.v.as(b.cashier.token))
      .send({ countedCash: 20000, varianceReason: 'short' });
    const reqId = r.body.signOff.approvalRequestId;
    const d = await http()
      .post(`/api/approval-requests/${reqId}/decide`)
      .set(b.v.as(token))
      .send({ decision: 'APPROVE' });
    expect(d.status).toBe(403);
  });

  it('D1: after the close a new table is refused (409 DAY_CLOSED, with when the next day starts); a carried bill is still finished and paid', async () => {
    const x = await venue();
    const o = await orderWith(w, x.v, x.waiter, (await x.v.table('late')).id, [[x.dish, 1]]);
    expect(
      (
        await http()
          .post(`/api/pos/orders/${o.orderId}/carry-over`)
          .set(x.v.as(x.manager.token))
          .send({ reason: 'guests past midnight' })
      ).status,
    ).toBeLessThan(300);
    expect((await http().post('/api/day-close').set(x.v.as(x.manager.token)).send({})).status).toBe(
      200,
    );
    const fresh = await http()
      .post('/api/pos/orders')
      .set(x.v.as(x.waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: (await x.v.table('new')).id });
    expect(fresh.status).toBe(409);
    expect(fresh.body.code).toBe('DAY_CLOSED');
    expect(typeof fresh.body.nextDayStartsAt).toBe('string');
    const more = await http()
      .post(`/api/pos/orders/${o.orderId}/items`)
      .set(x.v.as(x.waiter.token))
      .send({ menuItemId: x.dish, quantity: 1 });
    expect(more.status).toBe(201);
    expect(
      (await http().post(`/api/pos/orders/${o.orderId}/send`).set(x.v.as(x.waiter.token)).send({}))
        .status,
    ).toBeLessThan(300);
    const pay = await http()
      .post(`/api/pos/orders/${o.orderId}/close`)
      .set(x.v.as(x.cashier.token))
      .send({ payments: [{ method: 'CASH', amount: '10000' }] });
    expect(pay.status).toBe(200);
  });

  it('F8: a cash close while a mobile-money payment waits is refused, so the bill is never paid twice', async () => {
    const x = await venue();
    const o = await orderWith(w, x.v, x.waiter, (await x.v.table('p')).id, [[x.dish, 2]]);
    const p = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(x.v.as(x.cashier.token))
      .send({ amount: '10000' });
    expect(p.status).toBe(201);
    const cash = await http()
      .post(`/api/pos/orders/${o.orderId}/close`)
      .set(x.v.as(x.cashier.token))
      .send({ payments: [{ method: 'CASH', amount: '10000' }] });
    expect(cash.status).toBe(409);
    expect(cash.body.code).toBe('PAYMENT_PENDING');
    const c = await http()
      .post(`/api/payments/${p.body.id}/confirm-pending`)
      .set(x.v.as(x.cashier.token))
      .send({ reference: `MP-F8-${w.run}` });
    expect(c.status).toBe(200);
    const paid = await w.prisma.payment.aggregate({
      where: { orderId: o.orderId, status: 'COMPLETED' },
      _sum: { amount: true },
    });
    expect(Number(paid._sum.amount)).toBe(10000);
  });

  it('F20: a bill carried this morning (after the hour turned) lets yesterday close [emulation: the order made yesterday by SQL]', async () => {
    const x = await venue();
    const o = await orderWith(w, x.v, x.waiter, (await x.v.table('y')).id, [[x.dish, 1]]);
    const yesterday = new Date(Date.now() - 24 * 3600_000);
    await w.prisma.order.update({ where: { id: o.orderId }, data: { createdAt: yesterday } });
    await http()
      .post(`/api/pos/orders/${o.orderId}/carry-over`)
      .set(x.v.as(x.manager.token))
      .send({ reason: 'still here' });
    const today = (await http().get('/api/day-close').set(x.v.as(x.manager.token))).body
      .day as string;
    const y = new Date(`${today}T12:00:00Z`);
    y.setUTCDate(y.getUTCDate() - 1);
    const c = await http()
      .post('/api/day-close')
      .set(x.v.as(x.manager.token))
      .send({ day: y.toISOString().slice(0, 10) });
    expect(c.status).toBe(200);
  });

  it('F26: two seats of one reservation at once leave one order', async () => {
    const x = await venue();
    const t = await x.v.table('res');
    const at = new Date(Date.now() + 3600_000).toISOString();
    const r = await http()
      .post('/api/reservations')
      .set(x.v.as(x.manager.token))
      .send({ customerName: 'Fictional Guest', partySize: 2, reservationAt: at, source: 'PHONE' });
    expect(r.status).toBe(201);
    await http()
      .patch(`/api/reservations/${r.body.id}/confirm`)
      .set(x.v.as(x.manager.token))
      .send({});
    const seat = () =>
      http()
        .patch(`/api/reservations/${r.body.id}/seat`)
        .set(x.v.as(x.manager.token))
        .send({ tableId: t.id, createOrder: true });
    const res = await Promise.all([seat(), seat()]);
    expect(res.map((q) => q.status).sort()).toEqual([200, 409]);
    expect(await w.prisma.order.count({ where: { tableId: t.id } })).toBe(1);
  });

  it('F28: a table is not added to a put-away area', async () => {
    const x = await venue();
    const area = await http()
      .post('/api/areas')
      .set(x.v.as(x.manager.token))
      .send({ name: `Garden ${w.run}` });
    expect(area.status).toBeLessThan(300);
    expect(
      (
        await http()
          .post(`/api/areas/${area.body.id}/put-away`)
          .set(x.v.as(x.manager.token))
          .send({})
      ).status,
    ).toBeLessThan(300);
    const t = await http()
      .post('/api/tables')
      .set(x.v.as(x.manager.token))
      .send({ label: `G1-${w.run}`, areaId: area.body.id });
    expect(t.status).toBe(409);
  });

  it('F24: with the kitchen linked to a put-away store, availability reads the main store the sale takes from [emulation: store put away by SQL]', async () => {
    const x = await venue();
    const inv = await http()
      .post('/api/inventory/items')
      .set(x.v.as(x.manager.token))
      .send({ name: `F24 beans ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
    await http()
      .patch(`/api/stock/items/${inv.body.id}`)
      .set(x.v.as(x.manager.token))
      .send({ stockKind: 'WEIGHT' });
    const dish = (await x.v.item('F24 beans plate', 6000)).id;
    await http()
      .post(`/api/inventory/recipes/${dish}`)
      .set(x.v.as(x.manager.token))
      .send({ ingredients: [{ inventoryItemId: inv.body.id, qtyPerUnit: '100', unit: 'g' }] });
    await http()
      .patch(`/api/menu/items/${dish}/sold-as`)
      .set(x.v.as(x.manager.token))
      .send({ soldAs: 'RECIPE' });
    const point = await http()
      .post('/api/stores')
      .set(x.v.as(x.manager.token))
      .send({ name: `F24 point ${w.run}`, kind: 'POINT' });
    await http()
      .put('/api/stores/stations/KITCHEN')
      .set(x.v.as(x.manager.token))
      .send({ storeId: point.body.id });
    const stores = await http().get('/api/stores').set(x.v.as(x.manager.token));
    const main = stores.body.stores.find((s: any) => s.kind === 'MAIN');
    await http()
      .post('/api/stock/opening')
      .set(x.v.as(x.manager.token))
      .send({ inventoryItemId: inv.body.id, amount: '500', unit: 'g', storeId: main.id });
    await w.prisma.store.update({ where: { id: point.body.id }, data: { isActive: false } });
    const left = await http()
      .get(`/api/stock/servings-left?menuItemId=${dish}`)
      .set(x.v.as(x.manager.token));
    expect(left.body.left).toBe(5);
  });
});
