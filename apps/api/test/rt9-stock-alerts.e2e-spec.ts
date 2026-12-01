// RT9 probes (T13 phase 0): block mode and "We have it" racing with sends; an alert raised
// twice at once; an alert cleared while it climbs. Fictional cast only.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(300000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let waiters: Staff[];
let chef: Staff;
let kitchenId: string;
let kitchenLinkBefore: string | null = null;
let tableSeq = 0;
const http = () => w.http();

async function stockItem(name: string, unit: string, kind: string) {
  const c = await http()
    .post('/api/inventory/items')
    .set(w.as(manager.token))
    .send({ name: `${name} ${w.run}`, unit, theoreticalUnitCost: '1' });
  expect(c.status).toBe(201);
  await http()
    .patch(`/api/stock/items/${c.body.id}`)
    .set(w.as(manager.token))
    .send({ stockKind: kind });
  await http()
    .put(`/api/stock/items/${c.body.id}/cost`)
    .set(w.as(manager.token))
    .send({ unitCost: '10' });
  return c.body.id as string;
}
async function opening(id: string, amount: string, unit: string) {
  const o = await http()
    .post('/api/stock/opening')
    .set(w.as(manager.token))
    .send({ inventoryItemId: id, amount, unit, storeId: kitchenId });
  expect(o.status).toBe(201);
}
async function dish(name: string, ing: string, per: string, unit: string) {
  const d = (await makeItem(w, name, 20000, 'KITCHEN')).id;
  await http()
    .post(`/api/inventory/recipes/${d}`)
    .set(w.as(manager.token))
    .send({ ingredients: [{ inventoryItemId: ing, qtyPerUnit: per, unit }] });
  await http()
    .patch(`/api/menu/items/${d}/sold-as`)
    .set(w.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  return d;
}
async function orderOf(waiter: Staff, menuItemId: string) {
  const t = await makeTable(w, `RT9S${++tableSeq}`);
  const o = await http()
    .post('/api/pos/orders')
    .set(w.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: t.id });
  expect(o.status).toBe(201);
  const a = await http()
    .post(`/api/pos/orders/${o.body.id}/items`)
    .set(w.as(waiter.token))
    .send({ menuItemId, quantity: 1 });
  expect(a.status).toBe(201);
  return o.body.id as string;
}
const onHand = async (inv: string) =>
  (await w.prisma.storeLevel.findFirst({ where: { storeId: kitchenId, inventoryItemId: inv } }))
    ?.onHand ?? 0;

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Halima');
  chef = await makeEmployee(w, 'Chef', 'Ibra');
  waiters = [];
  for (const n of ['Jane', 'Kofi', 'Lulu']) {
    const s = await makeEmployee(w, 'Waiter', n);
    await ensureShift(w, s.token);
    waiters.push(s);
  }
  const before = await http().get('/api/stores').set(w.as(manager.token));
  kitchenLinkBefore =
    before.body.stations.find((x: any) => x.station === 'KITCHEN')?.storeId ??
    before.body.stores.find((x: any) => x.kind === 'MAIN')?.id ??
    null;
  const k = await http()
    .post('/api/stores')
    .set(w.as(manager.token))
    .send({ name: `RT9 kitchen ${w.run}`, kind: 'POINT' });
  kitchenId = k.body.id;
  await http()
    .put('/api/stores/stations/KITCHEN')
    .set(w.as(manager.token))
    .send({ storeId: kitchenId });
  await http()
    .patch('/api/settings')
    .set(w.as(manager.token))
    .send({ stockAvailabilityMode: 'BLOCK' });
});
afterAll(async () => {
  await http()
    .patch('/api/settings')
    .set(w.as(manager.token))
    .send({ stockAvailabilityMode: 'WARN' });
  if (kitchenLinkBefore)
    await http()
      .put('/api/stores/stations/KITCHEN')
      .set(w.as(manager.token))
      .send({ storeId: kitchenLinkBefore });
  await w?.app.close();
});

describe('RT9 block mode under racing sends', () => {
  it('six sends at once for two servings: two go, four refused, stock never below zero, one SOLD_OUT alert', async () => {
    const fish = await stockItem('RT9 tilapia', 'piece', 'COUNT');
    await opening(fish, '2', 'piece');
    const d = await dish('RT9 fried fish', fish, '1', 'piece');
    const orders = [];
    for (let i = 0; i < 6; i++) orders.push(await orderOf(waiters[i % 3], d));
    const res = await Promise.all(
      orders.map((o, i) =>
        http()
          .post(`/api/pos/orders/${o}/send`)
          .set(w.as(waiters[i % 3].token))
          .send({}),
      ),
    );
    expect(res.filter((r) => r.status >= 500).map((r) => r.body)).toEqual([]);
    const sent = await w.prisma.orderItem.count({
      where: { menuItemId: d, sentAt: { not: null } },
    });
    expect(sent).toBe(2);
    expect(Number(await onHand(fish))).toBe(0);
    const sales = await w.prisma.stockMovement.count({
      where: { inventoryItemId: fish, type: 'SALE' },
    });
    expect(sales).toBe(2);
    const open = await w.prisma.staffAlert.count({
      where: { kind: 'ITEM_SOLD_OUT', subjectId: d, state: 'OPEN' },
    });
    expect(open).toBe(1);
  });

  it('"We have it" twice at once: both answer, one override for the day, one open count task', async () => {
    const egg = await stockItem('RT9 egg', 'piece', 'COUNT');
    const d = await dish('RT9 omelette', egg, '2', 'piece');
    const res = await Promise.all([
      http().post(`/api/menu/items/${d}/we-have-it`).set(w.as(chef.token)),
      http().post(`/api/menu/items/${d}/we-have-it`).set(w.as(manager.token)),
    ]);
    expect(res.map((r) => r.status)).toEqual([200, 200]);
    expect(await w.prisma.stockAvailabilityOverride.count({ where: { menuItemId: d } })).toBe(1);
    expect(
      await w.prisma.countTask.count({ where: { inventoryItemId: egg, status: 'OPEN' } }),
    ).toBe(1);
  });

  it('"We have it" racing with four sends at zero: no 500; every line sent after the vouch has its sale rows', async () => {
    const lamb = await stockItem('RT9 lamb', 'g', 'WEIGHT');
    const d = await dish('RT9 lamb chop', lamb, '300', 'g');
    const orders = [];
    for (let i = 0; i < 4; i++) orders.push(await orderOf(waiters[i % 3], d));
    const res = await Promise.all([
      http().post(`/api/menu/items/${d}/we-have-it`).set(w.as(chef.token)),
      ...orders.map((o, i) =>
        http()
          .post(`/api/pos/orders/${o}/send`)
          .set(w.as(waiters[i % 3].token))
          .send({}),
      ),
    ]);
    expect(res.filter((r) => r.status >= 500).map((r) => r.body)).toEqual([]);
    // Whatever lost the race is sent again now the chef has vouched: every chop goes, each
    // takes exactly 300 g, once.
    for (let i = 0; i < orders.length; i++) {
      const again = await http()
        .post(`/api/pos/orders/${orders[i]}/send`)
        .set(w.as(waiters[i % 3].token))
        .send({});
      expect(again.status).toBeLessThan(500);
    }
    const sentLines = await w.prisma.orderItem.findMany({
      where: { menuItemId: d, sentAt: { not: null } },
      select: { id: true },
    });
    expect(sentLines).toHaveLength(4);
    const rows = await w.prisma.stockMovement.count({
      where: { orderItemId: { in: sentLines.map((l) => l.id) }, type: 'SALE' },
    });
    expect(rows).toBe(4);
    expect(Number(await onHand(lamb))).toBe(-1200);
  });
});

describe('RT9 alerts', () => {
  it('an alert raised by two engines at once is one open row, no 500', async () => {
    const rice = await stockItem('RT9 rice', 'g', 'WEIGHT');
    await opening(rice, '400', 'g');
    const d = await dish('RT9 pilau', rice, '200', 'g');
    const a = await orderOf(waiters[0], d);
    const b = await orderOf(waiters[1], d);
    const res = await Promise.all([
      http().post(`/api/pos/orders/${a}/send`).set(w.as(waiters[0].token)).send({}),
      http().post(`/api/pos/orders/${b}/send`).set(w.as(waiters[1].token)).send({}),
    ]);
    expect(res.map((r) => r.status).every((s) => s < 300)).toBe(true);
    expect(
      await w.prisma.staffAlert.count({
        where: { kind: 'ITEM_SOLD_OUT', subjectId: d, state: 'OPEN' },
      }),
    ).toBe(1);
  });

  it('an alert cleared while it climbs stays cleared [emulation: climb time moved into the past by SQL]', async () => {
    const oil = await stockItem('RT9 oil', 'ml', 'VOLUME');
    await opening(oil, '100', 'ml');
    const d = await dish('RT9 fry-up', oil, '100', 'ml');
    const o = await orderOf(waiters[2], d);
    expect(
      (await http().post(`/api/pos/orders/${o}/send`).set(w.as(waiters[2].token)).send({})).status,
    ).toBeLessThan(300);
    const alert = await w.prisma.staffAlert.findFirstOrThrow({
      where: { kind: 'ITEM_SOLD_OUT', subjectId: d, state: 'OPEN' },
    });
    await w.prisma.staffAlert.update({
      where: { id: alert.id },
      data: { climbsAt: new Date(Date.now() - 60_000) },
    });
    const [delivery] = await Promise.all([
      http()
        .post('/api/deliveries')
        .set(w.as(manager.token))
        .send({
          supplierName: 'Fictional Oils Ltd',
          storeId: kitchenId,
          lines: [{ inventoryItemId: oil, amount: '5', unit: 'l', unitCost: '8' }],
        }),
      ...Array.from({ length: 5 }, () => http().get('/api/alerts/mine').set(w.as(manager.token))),
    ]);
    expect(delivery.status).toBe(201);
    const after = await w.prisma.staffAlert.findUniqueOrThrow({ where: { id: alert.id } });
    expect(after.state).toBe('CLEARED');
    expect(
      await w.prisma.staffAlert.count({
        where: { kind: 'ITEM_SOLD_OUT', subjectId: d, state: 'OPEN' },
      }),
    ).toBe(0);
    const mine = await http().get('/api/alerts/mine').set(w.as(manager.token));
    expect(mine.body.data.some((x: any) => x.id === alert.id)).toBe(false);
  });
});
