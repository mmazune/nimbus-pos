// T9 phase 2 — real case "Mince runs out".
// Saturday lunch. The kitchen store holds 600 g of beef mince (and plenty of buns); a burger
// takes 150 g, so four burgers can be made. The venue runs sold-out-from-stock in BLOCK mode,
// the burger's low mark is 2 servings, and mince's minimum in the kitchen store is 400 g.
// Four burgers go out: servings left falls, ITEM_LOW at the low mark (once), STORE_LOW below the
// minimum, ITEM_SOLD_OUT at zero. A fifth burger with chips: only the burger is refused. Queen
// the chef says "We have it": the burger is back for the day and a count task opens for the
// mince. A delivery of 2 kg arrives and the alerts clear themselves. Fictional cast only.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let waiter: Staff;
let chef: Staff;
let keeper: Staff;
let mince: string;
let bun: string;
let burger: string;
let chips: string;
let kitchenId: string;
let tableId: string;
let kitchenLinkBefore: string | null = null;
const http = () => w.http();

async function alerts(token: string) {
  const r = await http().get('/api/alerts/mine').set(w.as(token));
  expect(r.status).toBe(200);
  return r.body.data as { kind: string; subjectId: string; summary: string; seen: boolean }[];
}
const kinds = (rows: { kind: string; subjectId: string }[], ids: string[]) =>
  rows
    .filter((a) => ids.some((id) => a.subjectId.includes(id)))
    .map((a) => a.kind)
    .sort();
async function servingsLeft() {
  const r = await http()
    .get(`/api/stock/servings-left?menuItemId=${burger}`)
    .set(w.as(waiter.token));
  expect(r.status).toBe(200);
  return r.body as { left: number; mode: string; overriddenToday: boolean };
}
async function order(lines: [string, number][]) {
  const o = await http()
    .post('/api/pos/orders')
    .set(w.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId, secondBill: true }); // J1 D12: one table, many bills, said
  expect(o.status).toBe(201);
  for (const [menuItemId, quantity] of lines) {
    const a = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(w.as(waiter.token))
      .send({ menuItemId, quantity });
    expect(a.status).toBe(201);
  }
  return o.body.id as string;
}
const send = (id: string) =>
  http().post(`/api/pos/orders/${id}/send`).set(w.as(waiter.token)).send({});

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Olivia');
  waiter = await makeEmployee(w, 'Waiter', 'Peter');
  chef = await makeEmployee(w, 'Chef', 'Queen');
  keeper = await makeEmployee(w, 'Stock Manager', 'Rashid');
  await ensureShift(w, waiter.token);
  tableId = (await makeTable(w, 'T9M')).id;

  const stockItem = async (name: string, unit: string, kind: string, cost: string) => {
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
      .send({ unitCost: cost });
    return c.body.id as string;
  };
  mince = await stockItem('Beef mince', 'g', 'WEIGHT', '18000');
  bun = await stockItem('Burger bun', 'piece', 'COUNT', '800');

  const before = await http().get('/api/stores').set(w.as(manager.token));
  kitchenLinkBefore =
    before.body.stations.find((x: any) => x.station === 'KITCHEN')?.storeId ??
    before.body.stores.find((x: any) => x.kind === 'MAIN')?.id ??
    null;
  const k = await http()
    .post('/api/stores')
    .set(w.as(manager.token))
    .send({ name: `Kitchen store ${w.run}`, kind: 'POINT' });
  expect(k.status).toBe(201);
  kitchenId = k.body.id;
  expect(
    (
      await http()
        .put('/api/stores/stations/KITCHEN')
        .set(w.as(manager.token))
        .send({ storeId: kitchenId })
    ).status,
  ).toBe(200);
  for (const [item, amount, unit] of [
    [mince, '0.6', 'kg'],
    [bun, '20', 'piece'],
  ]) {
    const o = await http()
      .post('/api/stock/opening')
      .set(w.as(manager.token))
      .send({ inventoryItemId: item, amount, unit, storeId: kitchenId });
    expect(o.status).toBe(201);
  }
  expect(
    (
      await http()
        .put(`/api/stores/${kitchenId}/levels/${mince}`)
        .set(w.as(keeper.token))
        .send({ minimum: '400', fillTo: '2000', unit: 'g' })
    ).status,
  ).toBe(200);

  burger = (await makeItem(w, 'Beef burger', 28000, 'KITCHEN')).id;
  chips = (await makeItem(w, 'Chips', 7000, 'KITCHEN')).id;
  const r = await http()
    .post(`/api/inventory/recipes/${burger}`)
    .set(w.as(manager.token))
    .send({
      ingredients: [
        { inventoryItemId: mince, qtyPerUnit: '150', unit: 'g' },
        { inventoryItemId: bun, qtyPerUnit: '1', unit: 'piece' },
      ],
    });
  expect(r.status).toBeLessThan(300);
  expect(
    (
      await http()
        .patch(`/api/menu/items/${burger}/sold-as`)
        .set(w.as(manager.token))
        .send({ soldAs: 'RECIPE' })
    ).status,
  ).toBe(200);
  const m = await http()
    .put(`/api/menu/items/${burger}/stock-mode`)
    .set(w.as(manager.token))
    .send({ lowServings: 2 });
  expect(m.status).toBe(200);
  const s = await http()
    .patch('/api/settings')
    .set(w.as(manager.token))
    .send({ stockAvailabilityMode: 'BLOCK' });
  expect(s.status).toBeLessThan(300);
});
afterAll(async () => {
  // The venue mode is organisation-wide: hand it back to the default for the specs after this one.
  await http()
    .patch('/api/settings')
    .set(w.as(manager.token))
    .send({ stockAvailabilityMode: 'WARN' });
  if (kitchenLinkBefore) {
    await http()
      .put('/api/stores/stations/KITCHEN')
      .set(w.as(manager.token))
      .send({ storeId: kitchenLinkBefore });
  }
  await w?.app.close();
});

describe('Mince runs out (T9 phase 2)', () => {
  it('600 g of mince, 150 g a burger: four servings left, BLOCK mode, limited by the mince', async () => {
    const s = await servingsLeft();
    expect([s.left, s.mode, s.overriddenToday]).toEqual([4, 'BLOCK', false]);
    const a = await http().get('/api/menu/availability/stock').set(w.as(waiter.token));
    const mine = a.body.items.find((i: any) => i.menuItemId === burger);
    expect(mine.availability).toMatchObject({
      state: 'AVAILABLE',
      stock: { left: 4, mode: 'BLOCK' },
    });
  });

  it('two burgers: two left — ITEM_LOW at the low mark, STORE_LOW below the 400 g minimum', async () => {
    for (let i = 0; i < 2; i++)
      expect((await send(await order([[burger, 1]]))).status).toBeLessThan(300);
    expect((await servingsLeft()).left).toBe(2);
    expect(kinds(await alerts(chef.token), [burger, mince])).toEqual(['ITEM_LOW', 'STORE_LOW']);
    expect(kinds(await alerts(waiter.token), [burger])).toEqual(['ITEM_LOW']);
    const a = await http().get('/api/menu/availability/stock').set(w.as(waiter.token));
    expect(a.body.items.find((i: any) => i.menuItemId === burger).availability).toMatchObject({
      state: 'LOW',
      left: 2,
      source: 'STOCK',
    });
  });

  it('a third burger: one left, and still one ITEM_LOW (raised once per crossing)', async () => {
    expect((await send(await order([[burger, 1]]))).status).toBeLessThan(300);
    expect((await servingsLeft()).left).toBe(1);
    const rows = await w.prisma.staffAlert.findMany({
      where: { kind: 'ITEM_LOW', subjectId: burger },
    });
    expect(rows).toHaveLength(1);
  });

  it('the fourth: zero — ITEM_SOLD_OUT (source STOCK) for the waiters and the manager; ITEM_LOW gives way', async () => {
    expect((await send(await order([[burger, 1]]))).status).toBeLessThan(300);
    expect((await servingsLeft()).left).toBe(0);
    expect(kinds(await alerts(waiter.token), [burger])).toEqual(['ITEM_SOLD_OUT']);
    const needs = await http().get('/api/alerts/needs-you').set(w.as(manager.token));
    expect(needs.body.data.map((a: any) => a.kind)).toContain('ITEM_SOLD_OUT');
    const counts = await http().get('/api/alerts/counts').set(w.as(waiter.token));
    expect(counts.body.bySection.Floor.unseen).toBeGreaterThanOrEqual(1);
    const a = await http().get('/api/menu/availability/stock').set(w.as(waiter.token));
    expect(a.body.items.find((i: any) => i.menuItemId === burger).availability).toMatchObject({
      state: 'SOLD_OUT',
      source: 'STOCK',
    });
  });

  it('a fifth burger with chips: the burger is refused, the chips go to the kitchen', async () => {
    const o = await order([
      [burger, 1],
      [chips, 1],
    ]);
    const r = await send(o);
    expect(r.status).toBeLessThan(300);
    const lines = await w.prisma.orderItem.findMany({ where: { orderId: o } });
    expect(lines.find((l) => l.menuItemId === chips)!.sentAt).not.toBeNull();
    expect(lines.find((l) => l.menuItemId === burger)!.sentAt).toBeNull();
    expect(JSON.stringify(r.body)).toContain('NO_STOCK');
    // Nothing was taken for the refused burger.
    expect((await servingsLeft()).left).toBe(0);
  });

  it('Queen says "We have it": back on for the day, a count task for the mince, the sold-out alert clears', async () => {
    const wrong = await http().post(`/api/menu/items/${burger}/we-have-it`).set(w.as(waiter.token));
    expect(wrong.status).toBe(403);
    const r = await http().post(`/api/menu/items/${burger}/we-have-it`).set(w.as(chef.token));
    expect(r.status).toBe(200);
    expect(r.body.countTasks.map((t: any) => t.inventoryItemId)).toEqual([mince]);
    expect((await servingsLeft()).overriddenToday).toBe(true);
    expect(kinds(await alerts(waiter.token), [burger])).not.toContain('ITEM_SOLD_OUT');
    const tasks = await http().get('/api/stock/count-tasks?status=OPEN').set(w.as(keeper.token));
    expect(
      tasks.body.data.some((t: any) => t.inventoryItemId === mince && t.reason === 'WE_HAVE_IT'),
    ).toBe(true);
    // The burger the chef vouched for now goes out (stock may read below zero: R18).
    const o = await order([[burger, 1]]);
    expect((await send(o)).status).toBeLessThan(300);
  });

  it('2 kg of mince delivered to the kitchen store: the alerts clear themselves', async () => {
    const d = await http()
      .post('/api/deliveries')
      .set(w.as(manager.token))
      .send({
        supplierName: 'Fictional Meats Ltd',
        storeId: kitchenId,
        lines: [{ inventoryItemId: mince, amount: '2', unit: 'kg', unitCost: '18000' }],
      });
    expect(d.status).toBe(201);
    expect((await servingsLeft()).left).toBeGreaterThan(2);
    expect(kinds(await alerts(chef.token), [burger, mince])).toEqual([]);
    const open = await w.prisma.staffAlert.findMany({
      where: {
        state: 'OPEN',
        OR: [{ subjectId: burger }, { subjectId: { contains: mince } }],
      },
    });
    expect(open).toEqual([]);
    const cleared = await w.prisma.staffAlert.findMany({
      where: { subjectId: { contains: mince }, kind: 'STORE_LOW' },
    });
    expect(cleared.every((c) => c.state === 'CLEARED' && c.clearedAt)).toBe(true);
  });

  it('race: two sends at once for the last serving from stock — one goes, one is refused', async () => {
    const c = await http()
      .post('/api/inventory/items')
      .set(w.as(manager.token))
      .send({ name: `Lamb ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
    const lamb = c.body.id as string;
    await http()
      .patch(`/api/stock/items/${lamb}`)
      .set(w.as(manager.token))
      .send({ stockKind: 'WEIGHT' });
    await http()
      .post('/api/stock/opening')
      .set(w.as(manager.token))
      .send({ inventoryItemId: lamb, amount: '300', unit: 'g', storeId: kitchenId });
    const chop = (await makeItem(w, 'Lamb chop', 45000, 'KITCHEN')).id;
    await http()
      .post(`/api/inventory/recipes/${chop}`)
      .set(w.as(manager.token))
      .send({ ingredients: [{ inventoryItemId: lamb, qtyPerUnit: '300', unit: 'g' }] });
    await http()
      .patch(`/api/menu/items/${chop}/sold-as`)
      .set(w.as(manager.token))
      .send({ soldAs: 'RECIPE' });
    const a = await order([[chop, 1]]);
    const b = await order([[chop, 1]]);
    const res = await Promise.all([send(a), send(b)]);
    const sent = await w.prisma.orderItem.count({
      where: { menuItemId: chop, sentAt: { not: null } },
    });
    expect(sent).toBe(1);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409].sort());
  });
});
