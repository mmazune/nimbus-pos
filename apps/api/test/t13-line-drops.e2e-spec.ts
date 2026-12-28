// T13 phase 3 — real case "The line drops at Send".
// Saturday, 13:10, table 9. Brian (waiter) adds two plates of pilau and taps Send; the kitchen
// gets it, but the answer never reaches his phone. His phone sends it again with the same key.
// One ticket, one set of stock movements, one alert, and Brian sees the same answer he would
// have. The same for the cash payment at the end: the cashier's tablet times out, sends again,
// and the guest has paid once. Lines Brian took while the line was down keep the time he took
// them. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let brian: P;
let kato: P;
let grace: P;
let rice: string;
let pilau: string;
let orderId: string;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'LineDrops');
  manager = await v.person('Manager', 'Mercy');
  brian = await v.person('Waiter', 'Brian');
  kato = await v.person('Cashier', 'Kato');
  grace = await v.person('Supervisor', 'Grace');
  await openShifts(w, v, [brian, kato]);
  const c = await http()
    .post('/api/inventory/items')
    .set(v.as(manager.token))
    .send({ name: `Rice ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  rice = c.body.id;
  await http()
    .patch(`/api/stock/items/${rice}`)
    .set(v.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  await http()
    .post('/api/stock/opening')
    .set(v.as(manager.token))
    .send({ inventoryItemId: rice, amount: '1000', unit: 'g' });
  pilau = (await v.item('Beef pilau', 15000)).id;
  await http()
    .post(`/api/inventory/recipes/${pilau}`)
    .set(v.as(manager.token))
    .send({ ingredients: [{ inventoryItemId: rice, qtyPerUnit: '250', unit: 'g' }] });
  await http()
    .patch(`/api/menu/items/${pilau}/sold-as`)
    .set(v.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  // Low mark of 3 plates: two plates leave 2, which raises ITEM_LOW once.
  await http()
    .put(`/api/menu/items/${pilau}/stock-mode`)
    .set(v.as(manager.token))
    .send({ lowServings: 3 });
});
afterAll(async () => w?.app.close());

describe('The line drops at Send (T13 phase 3)', () => {
  it('the table is opened and two plates added — each add sent twice with its key is one line', async () => {
    const tableId = (await v.table('9')).id;
    const o1 = await http()
      .post('/api/pos/orders')
      .set(v.as(brian.token))
      .set('Idempotency-Key', `open-9-${w.run}`)
      .send({ serviceType: 'DINE_IN', tableId });
    const o2 = await http()
      .post('/api/pos/orders')
      .set(v.as(brian.token))
      .set('Idempotency-Key', `open-9-${w.run}`)
      .send({ serviceType: 'DINE_IN', tableId });
    expect([o1.status, o2.status]).toEqual([201, 201]);
    expect(o2.body.id).toBe(o1.body.id);
    orderId = o1.body.id;
    // Taken at 13:02 while the line was down; the phone sends it at 13:10 with its own time.
    const takenAt = new Date(Date.now() - 8 * 60_000).toISOString();
    const add = () =>
      http()
        .post(`/api/pos/orders/${orderId}/items`)
        .set(v.as(brian.token))
        .set('Idempotency-Key', `add-pilau-${w.run}`)
        .send({ menuItemId: pilau, quantity: 2, takenAt });
    const [a1, a2] = await Promise.all([add(), add()]);
    expect([a1.status, a2.status]).toEqual([201, 201]);
    expect(a2.body.id).toBe(a1.body.id);
    const lines = await w.prisma.orderItem.findMany({ where: { orderId } });
    expect(lines).toHaveLength(1);
    expect(Math.abs(lines[0].createdAt.getTime() - new Date(takenAt).getTime())).toBeLessThan(1000);
  });

  it('Send: the answer is lost and the phone sends again with the same key — one ticket, one set of stock movements, one alert, the same answer', async () => {
    const send = () =>
      http()
        .post(`/api/pos/orders/${orderId}/send`)
        .set(v.as(brian.token))
        .set('Idempotency-Key', `send-9-${w.run}`)
        .send({});
    const lost = await send(); // the kitchen has it; the phone never hears back
    expect(lost.status).toBeLessThan(300);
    const again = await send();
    expect(again.status).toBe(lost.status);
    expect(again.body).toEqual(lost.body);
    expect(await w.prisma.kdsTicket.count({ where: { orderId } })).toBe(1);
    const line = await w.prisma.orderItem.findFirstOrThrow({ where: { orderId } });
    expect(
      await w.prisma.stockMovement.count({ where: { orderItemId: line.id, type: 'SALE' } }),
    ).toBe(1);
    expect(
      (await w.prisma.storeLevel.findFirstOrThrow({ where: { inventoryItemId: rice } })).onHand,
    ).toBe(500);
    expect(
      await w.prisma.staffAlert.count({
        where: { kind: 'ITEM_LOW', subjectId: pilau, state: 'OPEN' },
      }),
    ).toBe(1);
  });

  it('two sends at the same instant with one key (a resend while the first is still running): one ticket, both answers the same', async () => {
    const add = await http()
      .post(`/api/pos/orders/${orderId}/items`)
      .set(v.as(brian.token))
      .send({ menuItemId: pilau, quantity: 1 });
    expect(add.status).toBe(201);
    const send = () =>
      http()
        .post(`/api/pos/orders/${orderId}/send`)
        .set(v.as(brian.token))
        .set('Idempotency-Key', `send-9b-${w.run}`)
        .send({});
    const [s1, s2] = await Promise.all([send(), send()]);
    expect([s1.status, s2.status]).toEqual([s1.status, s1.status]);
    expect(s2.body).toEqual(s1.body);
    expect(await w.prisma.kdsTicket.count({ where: { orderId } })).toBe(2);
    expect(
      await w.prisma.stockMovement.count({ where: { inventoryItemId: rice, type: 'SALE' } }),
    ).toBe(2);
  });

  it('a void sent twice with its key is one void', async () => {
    const line = await w.prisma.orderItem.findFirstOrThrow({
      where: { orderId, quantity: 1, voidedAt: null },
    });
    const vd = () =>
      http()
        .post(`/api/pos/orders/${orderId}/items/${line.id}/void`)
        .set(v.as(grace.token))
        .set('Idempotency-Key', `void-9-${w.run}`)
        .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
    const [x, y] = [await vd(), await vd()];
    expect([x.status, y.status]).toEqual([x.status, x.status]);
    expect(y.body).toEqual(x.body);
    expect(await w.prisma.orderItem.count({ where: { orderId, voidedAt: { not: null } } })).toBe(1);
  });

  it('the cash payment times out and is sent again: the guest pays once', async () => {
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(String(o.total)).toBe('30000');
    const pay = () =>
      http()
        .post(`/api/pos/orders/${orderId}/close`)
        .set(v.as(kato.token))
        .set('Idempotency-Key', `pay-9-${w.run}`)
        .send({ payments: [{ method: 'CASH', amount: '30000' }] });
    const [p1, p2] = await Promise.all([pay(), pay()]);
    expect([p1.status, p2.status]).toEqual([200, 200]);
    expect(p2.body).toEqual(p1.body);
    const p3 = await pay(); // and once more after the answer came back
    expect(p3.status).toBe(200);
    expect(p3.body).toEqual(p1.body);
    expect(await w.prisma.payment.count({ where: { orderId } })).toBe(1);
    const paid = await w.prisma.payment.aggregate({ where: { orderId }, _sum: { amount: true } });
    expect(Number(paid._sum.amount)).toBe(30000);
  });

  it('without a key, a resend of a payment on a closed bill is refused, never taken twice', async () => {
    const again = await http()
      .post(`/api/pos/orders/${orderId}/close`)
      .set(v.as(kato.token))
      .send({ payments: [{ method: 'CASH', amount: '30000' }] });
    expect(again.status).toBeGreaterThanOrEqual(400);
    expect(await w.prisma.payment.count({ where: { orderId } })).toBe(1);
  });
});
