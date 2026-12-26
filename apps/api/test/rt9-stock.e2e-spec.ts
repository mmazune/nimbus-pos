// RT9 probes (T13 phase 0): stock given back by "not made" voids after part-voids and splits
// (R14 and its fix), split-items with the same line twice, and "We have it" twenty times in a
// row for duplicate count tasks. Fictional cast only.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(300000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let supervisor: Staff;
let waiter: Staff;
let chef: Staff;
let kitchenId: string;
let kitchenLinkBefore: string | null = null;
let tableSeq = 0;
const http = () => w.http();

async function tracked(name: string, grams: number, perServing: number) {
  const c = await http()
    .post('/api/inventory/items')
    .set(w.as(manager.token))
    .send({ name: `${name} stock ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  await http()
    .patch(`/api/stock/items/${c.body.id}`)
    .set(w.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  await http()
    .put(`/api/stock/items/${c.body.id}/cost`)
    .set(w.as(manager.token))
    .send({ unitCost: '10' });
  if (grams > 0)
    await http()
      .post('/api/stock/opening')
      .set(w.as(manager.token))
      .send({ inventoryItemId: c.body.id, amount: String(grams), unit: 'g', storeId: kitchenId });
  const d = (await makeItem(w, name, 20000, 'KITCHEN')).id;
  await http()
    .post(`/api/inventory/recipes/${d}`)
    .set(w.as(manager.token))
    .send({
      ingredients: [{ inventoryItemId: c.body.id, qtyPerUnit: String(perServing), unit: 'g' }],
    });
  await http()
    .patch(`/api/menu/items/${d}/sold-as`)
    .set(w.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  return { inv: c.body.id as string, dish: d };
}
const level = async (inv: string) =>
  Number(
    (await w.prisma.storeLevel.findFirst({ where: { storeId: kitchenId, inventoryItemId: inv } }))
      ?.onHand ?? 0,
  );
async function sentLine(dish: string, qty: number) {
  const t = await makeTable(w, `RT9K${++tableSeq}`);
  const o = await http()
    .post('/api/pos/orders')
    .set(w.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: t.id });
  const a = await http()
    .post(`/api/pos/orders/${o.body.id}/items`)
    .set(w.as(waiter.token))
    .send({ menuItemId: dish, quantity: qty });
  const s = await http().post(`/api/pos/orders/${o.body.id}/send`).set(w.as(waiter.token)).send({});
  expect(s.status).toBeLessThan(300);
  return { orderId: o.body.id as string, lineId: a.body.id as string };
}
const voidLine = (orderId: string, lineId: string, quantity: number, wasMade: boolean) =>
  http()
    .post(`/api/pos/orders/${orderId}/items/${lineId}/void`)
    .set(w.as(supervisor.token))
    .send({ reason: 'WRONG_ITEM', wasMade, quantity });
// Give-backs are written by an after-commit listener: wait for them to settle.
const settle = () => new Promise((r) => setTimeout(r, 400));

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Mosa');
  supervisor = await makeEmployee(w, 'Supervisor', 'Nala');
  waiter = await makeEmployee(w, 'Waiter', 'Opio');
  chef = await makeEmployee(w, 'Chef', 'Pendo');
  await ensureShift(w, waiter.token);
  const before = await http().get('/api/stores').set(w.as(manager.token));
  kitchenLinkBefore =
    before.body.stations.find((x: any) => x.station === 'KITCHEN')?.storeId ??
    before.body.stores.find((x: any) => x.kind === 'MAIN')?.id ??
    null;
  const k = await http()
    .post('/api/stores')
    .set(w.as(manager.token))
    .send({ name: `RT9 stock kitchen ${w.run}`, kind: 'POINT' });
  kitchenId = k.body.id;
  await http()
    .put('/api/stores/stations/KITCHEN')
    .set(w.as(manager.token))
    .send({ storeId: kitchenId });
});
afterAll(async () => {
  if (kitchenLinkBefore)
    await http()
      .put('/api/stores/stations/KITCHEN')
      .set(w.as(manager.token))
      .send({ storeId: kitchenLinkBefore });
  await w?.app.close();
});

describe('RT9 stock given back by a "not made" void', () => {
  it('3 sent, 1 voided not made, then the other 2 voided not made: exactly what was taken comes back', async () => {
    const { inv, dish } = await tracked('RT9 kofta', 1000, 150);
    const l = await sentLine(dish, 3);
    expect(await level(inv)).toBe(550);
    expect((await voidLine(l.orderId, l.lineId, 1, false)).status).toBeLessThan(300);
    await settle();
    expect(await level(inv)).toBe(700);
    expect((await voidLine(l.orderId, l.lineId, 2, false)).status).toBeLessThan(300);
    await settle();
    expect(await level(inv)).toBe(1000);
  });

  it('4 sent, 2 split onto another bill, the split part voided not made: 2 servings come back', async () => {
    const { inv, dish } = await tracked('RT9 samaki', 1000, 100);
    const l = await sentLine(dish, 4);
    const sp = await http()
      .post(`/api/pos/orders/${l.orderId}/split-items`)
      .set(w.as(supervisor.token))
      .send({ items: [{ orderItemId: l.lineId, quantity: 2 }], reason: 'apart' });
    expect(sp.status).toBeLessThan(300);
    const child = await w.prisma.order.findFirstOrThrow({ where: { splitFromOrderId: l.orderId } });
    const childLine = await w.prisma.orderItem.findFirstOrThrow({ where: { orderId: child.id } });
    expect((await voidLine(child.id, childLine.id, 2, false)).status).toBeLessThan(300);
    await settle();
    expect(await level(inv)).toBe(800);
    // And the 2 left on the first bill, voided not made, bring back exactly the other 200.
    expect((await voidLine(l.orderId, l.lineId, 2, false)).status).toBeLessThan(300);
    await settle();
    expect(await level(inv)).toBe(1000);
  });
});

describe('RT9 split-items with the same line twice', () => {
  it('a line of 3 split as 2 + 2 is refused; nothing is made from nothing', async () => {
    const { dish } = await tracked('RT9 chapati', 0, 10);
    const l = await sentLine(dish, 3);
    const r = await http()
      .post(`/api/pos/orders/${l.orderId}/split-items`)
      .set(w.as(supervisor.token))
      .send({
        items: [
          { orderItemId: l.lineId, quantity: 2 },
          { orderItemId: l.lineId, quantity: 2 },
        ],
        reason: 'apart',
      });
    expect(r.status).toBe(400);
    const lines = await w.prisma.orderItem.findMany({
      where: {
        OR: [{ orderId: l.orderId }, { order: { splitFromOrderId: l.orderId } }],
        voidedAt: null,
      },
    });
    expect(lines.reduce((t, x) => t + x.quantity, 0)).toBe(3);
  });

  it('two move-items of 2 off a line of 3 at once: never more than 3 portions in all', async () => {
    const { dish } = await tracked('RT9 mandazi', 0, 10);
    const l = await sentLine(dish, 3);
    const t2 = await makeTable(w, `RT9K${++tableSeq}`);
    const target = await http()
      .post('/api/pos/orders')
      .set(w.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t2.id });
    const mv = () =>
      http()
        .post(`/api/pos/orders/${l.orderId}/move-items`)
        .set(w.as(supervisor.token))
        .send({
          targetOrderId: target.body.id,
          items: [{ orderItemId: l.lineId, quantity: 2 }],
          reason: 'moved',
        });
    await Promise.all([mv(), mv()]);
    const lines = await w.prisma.orderItem.findMany({
      where: { menuItemId: dish, voidedAt: null },
    });
    expect(lines.reduce((t, x) => t + x.quantity, 0)).toBe(3);
  });
});

describe('RT9 count tasks', () => {
  it('"We have it" by two people at once, twenty times: never two open count tasks for one item', async () => {
    let worst = 0;
    for (let i = 0; i < 20; i++) {
      const { inv, dish } = await tracked(`RT9 wh${i}`, 0, 50);
      const res = await Promise.all([
        http().post(`/api/menu/items/${dish}/we-have-it`).set(w.as(chef.token)),
        http().post(`/api/menu/items/${dish}/we-have-it`).set(w.as(manager.token)),
      ]);
      expect(res.filter((r) => r.status >= 500).map((r) => r.body)).toEqual([]);
      worst = Math.max(
        worst,
        await w.prisma.countTask.count({ where: { inventoryItemId: inv, status: 'OPEN' } }),
      );
    }
    expect(worst).toBe(1);
  });
});
