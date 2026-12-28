// RF probes (the second reader, 26 Dec 2026): stock paths T9 and T13 left unproven — a line moved to
// another table by seating and then voided "not made", two counts of one item, one purchase order
// received twice, and one event booking cancelled twice at once. Each test states the CORRECT
// behaviour; a red is a finding in docs/reviews/final-review.md. Fictional cast only.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(300000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let supervisor: Staff;
let waiter: Staff;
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
const level = async (inv: string, storeId = kitchenId) =>
  Number(
    (await w.prisma.storeLevel.findFirst({ where: { storeId, inventoryItemId: inv } }))?.onHand ??
      0,
  );
const levelAll = async (inv: string) =>
  (await w.prisma.storeLevel.findMany({ where: { inventoryItemId: inv } })).reduce(
    (t, l) => t + Number(l.onHand),
    0,
  );
async function sentLine(dish: string, qty: number) {
  const t = await makeTable(w, `RFK${++tableSeq}`);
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
const settle = () => new Promise((r) => setTimeout(r, 600));

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Mosa');
  supervisor = await makeEmployee(w, 'Supervisor', 'Nala');
  waiter = await makeEmployee(w, 'Waiter', 'Opio');
  await ensureShift(w, waiter.token);
  const before = await http().get('/api/stores').set(w.as(manager.token));
  kitchenLinkBefore =
    before.body.stations.find((x: any) => x.station === 'KITCHEN')?.storeId ??
    before.body.stores.find((x: any) => x.kind === 'MAIN')?.id ??
    null;
  const k = await http()
    .post('/api/stores')
    .set(w.as(manager.token))
    .send({ name: `RF stock kitchen ${w.run}`, kind: 'POINT' });
  kitchenId = k.body.id;
  await http()
    .put('/api/stores/stations/KITCHEN')
    .set(w.as(manager.token))
    .send({ storeId: kitchenId });
});
afterAll(async () => {
  // hand the kitchen's store link back, so later specs sell where they expect (T13 D7)
  if (kitchenLinkBefore)
    await http()
      .put('/api/stores/stations/KITCHEN')
      .set(w.as(manager.token))
      .send({ storeId: kitchenLinkBefore });
  await w?.app.close();
});

describe('RF stock: a line moved by seating, then voided "not made"', () => {
  it('3 sent, 1 moved to another table, the other 2 voided not made: only those 2 come back', async () => {
    const { inv, dish } = await tracked('RF kofta', 1000, 150);
    const l = await sentLine(dish, 3);
    expect(await level(inv)).toBe(550); // control: the send took 3 × 150 g
    const to = await makeTable(w, `RFK${++tableSeq}`);
    const mv = await http()
      .post(`/api/pos/orders/${l.orderId}/lines/${l.lineId}/move`)
      .set(w.as(supervisor.token))
      .send({ toTableId: to.id, quantity: 1 });
    expect(mv.status).toBeLessThan(300);
    expect((await voidLine(l.orderId, l.lineId, 2, false)).status).toBeLessThan(300);
    await settle();
    // the moved portion is still on the other table's bill and was cooked: 150 g stays used
    expect(await level(inv)).toBe(850);
  });
});

describe('RF stock: counts', () => {
  it('two open counts of one item, each saved at 900 g and closed: the shelf reads 900, not 800', async () => {
    const { inv } = await tracked('RF rice', 1000, 100);
    const open = () =>
      http()
        .post('/api/stock-counts')
        .set(w.as(manager.token))
        .send({ storeId: kitchenId, kind: 'SPOT', inventoryItemIds: [inv] });
    const a = await open();
    const b = await open();
    expect(a.status).toBe(201);
    if (b.status !== 201) {
      // a second open count of the same item refused is a correct answer too
      expect(b.status).toBe(409);
      return;
    }
    for (const c of [a, b]) {
      const s = await http()
        .put(`/api/stock-counts/${c.body.id}/lines/${inv}`)
        .set(w.as(manager.token))
        .send({ amount: '900', unit: 'g' });
      expect(s.status).toBeLessThan(300);
    }
    const closes = [];
    for (const c of [a, b])
      closes.push(
        await http().post(`/api/stock-counts/${c.body.id}/close`).set(w.as(manager.token)).send({}),
      );
    // control: at least the first close went through
    expect(closes[0].status).toBeLessThan(300);
    expect(await level(inv)).toBe(900);
  });
});

describe('RF stock: one purchase order received twice', () => {
  it('a double tap on Receive for the same purchase order adds the delivery once', async () => {
    const { inv } = await tracked('RF flour', 0, 100);
    const po = await http()
      .post('/api/purchase-orders')
      .set(w.as(manager.token))
      .send({
        supplierName: 'Fictional Mill',
        lines: [{ inventoryItemId: inv, amount: '5000', unit: 'g', expectedUnitCost: '4' }],
      });
    expect(po.status).toBe(201);
    const receive = () =>
      http()
        .post('/api/deliveries')
        .set(w.as(manager.token))
        .send({
          purchaseOrderId: po.body.id,
          lines: [{ inventoryItemId: inv, amount: '5000', unit: 'g', unitCost: '4' }],
        });
    const first = await receive();
    expect(first.status).toBe(201); // control
    await receive();
    expect(await levelAll(inv)).toBe(5000);
  });
});

describe('RF events: one booking cancelled twice at once', () => {
  it('frees its seats once: the event never sells more than its capacity afterwards', async () => {
    const e = await http()
      .post('/api/events')
      .set(w.as(manager.token))
      .send({
        title: `Fictional Choir ${w.run}`,
        startsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        capacity: 2,
      });
    expect(e.status).toBe(201);
    const tc = await http()
      .post(`/api/events/${e.body.id}/ticket-classes`)
      .set(w.as(manager.token))
      .send({ name: 'General', type: 'GENERAL', price: 25000, capacity: 2 });
    await http().patch(`/api/events/${e.body.id}/publish`).set(w.as(manager.token)).send({});
    const book = (qty: number, who: string) =>
      http()
        .post(`/api/events/${e.body.id}/bookings`)
        .set(w.as(manager.token))
        .send({
          ticketClassId: tc.body.id,
          customerName: `Fictional ${who}`,
          customerPhone: '+256700000124',
          quantity: qty,
        });
    const b = await book(2, 'Akello');
    expect(b.status).toBe(201);
    const cancel = () =>
      http()
        .patch(`/api/events/bookings/${b.body.id}/cancel`)
        .set(w.as(manager.token))
        .send({ reason: 'RF: changed plans' });
    const res = await Promise.all([cancel(), cancel()]);
    expect(res.some((r) => r.status === 200)).toBe(true); // control
    const ev = await w.prisma.event.findUniqueOrThrow({ where: { id: e.body.id } });
    expect(ev.soldCount).toBe(0);
    // a booking for 4 must not fit into an event of 2
    expect((await book(4, 'Okello')).status).toBe(409);
  });
});
