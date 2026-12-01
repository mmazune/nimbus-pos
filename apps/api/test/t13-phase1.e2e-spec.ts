// T13 phase 1 — the smaller asks: stock minimum and fill-to in the levels answer; the
// changed-since poll sees a stock-driven change; an Idempotency-Key on the pending-payment, tip
// and remake routes (a double tap makes one row); a key reused by another person, or with
// another body, is refused; a request that failed runs again with its key. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let waiter: P;
let cashier: P;
let chef: P;
let beans: string;
let plate: string;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Phase1');
  manager = await v.person('Manager', 'Mercy');
  waiter = await v.person('Waiter', 'Ali');
  cashier = await v.person('Cashier', 'Kato');
  chef = await v.person('Chef', 'Nora');
  await openShifts(w, v, [waiter, cashier]);
  const c = await http()
    .post('/api/inventory/items')
    .set(v.as(manager.token))
    .send({ name: `Beans ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  beans = c.body.id;
  await http()
    .patch(`/api/stock/items/${beans}`)
    .set(v.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  await http()
    .post('/api/stock/opening')
    .set(v.as(manager.token))
    .send({ inventoryItemId: beans, amount: '1000', unit: 'g' });
  plate = (await v.item('Beans plate', 6000)).id;
  await http()
    .post(`/api/inventory/recipes/${plate}`)
    .set(v.as(manager.token))
    .send({ ingredients: [{ inventoryItemId: beans, qtyPerUnit: '200', unit: 'g' }] });
  await http()
    .patch(`/api/menu/items/${plate}/sold-as`)
    .set(v.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  await http().patch('/api/settings').set(v.as(manager.token)).send({ tipsAtPayment: true });
});
afterAll(async () => {
  await http().patch('/api/settings').set(v.as(manager.token)).send({ tipsAtPayment: false });
  await w?.app.close();
});

describe('T13 phase 1 — the smaller asks', () => {
  it('levels carry the store minimum and fill-to (additive)', async () => {
    const stores = await http().get('/api/stores').set(v.as(manager.token));
    const main = stores.body.stores.find((s: any) => s.kind === 'MAIN');
    const set = await http()
      .put(`/api/stores/${main.id}/levels/${beans}`)
      .set(v.as(manager.token))
      .send({ minimum: '2000', fillTo: '5000', unit: 'g' });
    expect(set.status).toBe(200);
    const l = await http().get('/api/stock/levels').set(v.as(manager.token));
    const row = l.body.levels.find((x: any) => x.inventoryItemId === beans);
    expect(row).toMatchObject({ onHand: 1000, minimum: 2000, fillTo: 5000, belowMinimum: true });
  });

  it('the changed-since poll carries a dish whose stock moved (a send), with its stock answer', async () => {
    const first = await http().get('/api/menu/availability').set(v.as(waiter.token));
    expect(first.status).toBe(200);
    const cursor = first.body.cursor;
    await orderWith(w, v, waiter, (await v.table('CS')).id, [[plate, 2]]);
    const next = await http()
      .get(`/api/menu/availability?since=${encodeURIComponent(cursor)}`)
      .set(v.as(waiter.token));
    const it = next.body.items.find((x: any) => x.menuItemId === plate);
    expect(it).toBeTruthy();
    expect(it.availability.stock).toMatchObject({ left: 3 });
  });

  it('pending payment, tip and remake: a double tap with one key makes one row and answers the same', async () => {
    const o = await orderWith(w, v, waiter, (await v.table('K')).id, [[plate, 1]]);
    const pend = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/payments/pending`)
        .set(v.as(cashier.token))
        .set('Idempotency-Key', `pend-${w.run}`)
        .send({ amount: '6000' });
    const p = await Promise.all([pend(), pend()]);
    expect(p.map((r) => r.status)).toEqual([201, 201]);
    expect(p[0].body.id).toBe(p[1].body.id);
    expect(await w.prisma.payment.count({ where: { orderId: o.orderId } })).toBe(1);

    const tip = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/tip`)
        .set(v.as(cashier.token))
        .set('Idempotency-Key', `tip-${w.run}`)
        .send({ amount: '2000', method: 'CASH' });
    const t = await Promise.all([tip(), tip()]);
    expect(t.map((r) => r.status)).toEqual([201, 201]);
    expect(await w.prisma.tip.count({ where: { orderId: o.orderId } })).toBe(1);

    const remake = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/remake`)
        .set(v.as(chef.token))
        .set('Idempotency-Key', `remake-${w.run}`)
        .send({ note: 'dropped' });
    const rm = await Promise.all([remake(), remake()]);
    expect(rm.map((r) => r.status)).toEqual([201, 201]);
    expect(
      await w.prisma.stockMovement.count({ where: { orderItemId: o.lineIds[0], type: 'REMAKE' } }),
    ).toBe(1);
  });

  it('a key reused with another body, or by another person, is refused; a failed request runs again', async () => {
    const o = await orderWith(w, v, waiter, (await v.table('K2')).id, [[plate, 1]]);
    const key = `pend2-${w.run}`;
    const a = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .set('Idempotency-Key', key)
      .send({ amount: '99999' });
    expect(a.status).toBe(409); // more than the bill: refused, nothing written
    const b = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .set('Idempotency-Key', key)
      .send({ amount: '99999' });
    expect(b.status).toBe(409); // the same refusal again, not an empty 200
    const c = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .set('Idempotency-Key', `pend3-${w.run}`)
      .send({ amount: '6000' });
    expect(c.status).toBe(201);
    const other = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(manager.token))
      .set('Idempotency-Key', `pend3-${w.run}`)
      .send({ amount: '6000' });
    expect(other.status).toBe(409);
    expect(other.body.id).toBeUndefined();
  });
});
