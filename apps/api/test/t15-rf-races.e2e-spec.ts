// T15: the RF findings on the send's locks (S9) and the "not made" give-back (S15), which came
// with no probe. Written after the fix (no red-first run: the review asked for none here).
// Fictional cast only.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(300000);

type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let w: T2World;
let manager: Staff;
let supervisor: Staff;
let waiter: Staff;
let kitchenId: string;
let kitchenLinkBefore: string | null = null;
let seq = 0;
const http = () => w.http();

async function stockItem(name: string, grams: number) {
  const c = await http()
    .post('/api/inventory/items')
    .set(w.as(manager.token))
    .send({ name: `${name} ${w.run}`, unit: 'g', theoreticalUnitCost: '1' });
  await http()
    .patch(`/api/stock/items/${c.body.id}`)
    .set(w.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  await http()
    .post('/api/stock/opening')
    .set(w.as(manager.token))
    .send({ inventoryItemId: c.body.id, amount: String(grams), unit: 'g', storeId: kitchenId });
  return c.body.id as string;
}

async function dishOf(name: string, ingredients: string[], grams: number) {
  const d = (await makeItem(w, name, 20000, 'KITCHEN')).id;
  const r = await http()
    .post(`/api/inventory/recipes/${d}`)
    .set(w.as(manager.token))
    .send({
      ingredients: ingredients.map((id) => ({
        inventoryItemId: id,
        qtyPerUnit: String(grams),
        unit: 'g',
      })),
    });
  expect(r.status).toBeLessThan(300);
  await http()
    .patch(`/api/menu/items/${d}/sold-as`)
    .set(w.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  return d;
}

const level = async (inv: string) =>
  Number(
    (await w.prisma.storeLevel.findFirst({ where: { storeId: kitchenId, inventoryItemId: inv } }))
      ?.onHand ?? 0,
  );

async function openOrder(lines: [string, number][]) {
  const t = await makeTable(w, `T15R${++seq}`);
  const o = await http()
    .post('/api/pos/orders')
    .set(w.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: t.id });
  const ids: string[] = [];
  for (const [menuItemId, quantity] of lines) {
    const a = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(w.as(waiter.token))
      .send({ menuItemId, quantity });
    ids.push(a.body.id);
  }
  return { orderId: o.body.id as string, lineIds: ids };
}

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
    .send({ name: `T15 race kitchen ${w.run}`, kind: 'POINT' });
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

describe('RF S9: sends at once never take the shelves in opposite orders', () => {
  it('10 sends at once of two dishes that share two items in opposite recipe order: all sent, every gram written in the send [race]', async () => {
    const rice = await stockItem('T15 rice', 5000);
    const beans = await stockItem('T15 beans', 5000);
    const a = await dishOf('T15 rice and beans', [rice, beans], 100);
    const b = await dishOf('T15 beans and rice', [beans, rice], 100);
    const orders = [];
    for (let i = 0; i < 10; i++)
      orders.push(
        await openOrder(
          i % 2
            ? [
                [a, 1],
                [b, 1],
              ]
            : [
                [b, 1],
                [a, 1],
              ],
        ),
      );
    const sends = await Promise.all(
      orders.map((o) =>
        http().post(`/api/pos/orders/${o.orderId}/send`).set(w.as(waiter.token)).send({}),
      ),
    );
    expect(sends.map((s) => s.status).filter((s) => s >= 300)).toEqual([]);
    // read at once, no waiting for the after-commit listener: the send wrote its own stock
    expect([await level(rice), await level(beans)]).toEqual([3000, 3000]);
    const sales = await w.prisma.stockMovement.count({
      where: { type: 'SALE', inventoryItemId: { in: [rice, beans] } },
    });
    expect(sales).toBe(40);
  });
});

describe('RF S15: the "not made" give-back is part of the void', () => {
  it('the SALE_REVERSAL row is written by the same transaction as the void [code: one transaction id]', async () => {
    const maize = await stockItem('T15 maize flour', 2000);
    const dish = await dishOf('T15 posho', [maize], 250);
    const o = await openOrder([[dish, 2]]);
    const s = await http()
      .post(`/api/pos/orders/${o.orderId}/send`)
      .set(w.as(waiter.token))
      .send({});
    expect(s.status).toBeLessThan(300);
    expect(await level(maize)).toBe(1500); // control: the send took 2 × 250 g
    const v = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void`)
      .set(w.as(supervisor.token))
      .send({ reason: 'WRONG_ITEM', wasMade: false, quantity: 2 });
    expect(v.status).toBeLessThan(300);
    // at once, no waiting: the stock is back
    expect(await level(maize)).toBe(2000);
    const rows = await w.prisma.$queryRaw<{ line_tx: string; rev_tx: string }[]>`
      SELECT oi.xmin::text AS line_tx, sm.xmin::text AS rev_tx
        FROM order_items oi
        JOIN stock_movements sm ON sm.order_item_id = oi.id AND sm.type = 'SALE_REVERSAL'
       WHERE oi.order_id = ${o.orderId} AND oi.voided_at IS NOT NULL`;
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.rev_tx).toBe(r.line_tx);
  });
});
