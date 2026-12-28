// RT6 review probes (phase 0 of T9) — stock and stores (review step 6).
// Each test states the CORRECT behaviour; it fails while the fault named in
// docs/reviews/t6-engines-2.md is there. One stock item (beef mince) keeps the sums plain.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee, givePin } from './support/t6-helpers';
import { StockService } from '../src/modules/stock/stock.service';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let waiter: Staff;
let chef: Staff;
let supervisor: Staff;
let supPin: string;
let mince: string;
let burger: string;
let tableId: string;

const http = () => w.http();
async function ledger(lineId: string) {
  const rows = await w.prisma.stockMovement.findMany({ where: { orderItemId: lineId } });
  return rows.reduce((s, r) => s + r.amount, 0);
}
async function newStockItem(name: string, cost: string, opening: string) {
  const c = await http()
    .post('/api/inventory/items')
    .set(w.as(manager.token))
    .send({ name: `${name} ${w.run}`, unit: 'g', theoreticalUnitCost: '18' });
  expect(c.status).toBe(201);
  await http()
    .patch(`/api/stock/items/${c.body.id}`)
    .set(w.as(manager.token))
    .send({ stockKind: 'WEIGHT' });
  await http()
    .put(`/api/stock/items/${c.body.id}/cost`)
    .set(w.as(manager.token))
    .send({ unitCost: cost });
  const o = await http()
    .post('/api/stock/opening')
    .set(w.as(manager.token))
    .send({ inventoryItemId: c.body.id, amount: opening, unit: 'kg' });
  expect(o.status).toBe(201);
  return c.body.id as string;
}
async function sentLine() {
  const o = await http()
    .post('/api/pos/orders')
    .set(w.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId, secondBill: true }); // J1 D12: one table, many bills, said
  const a = await http()
    .post(`/api/pos/orders/${o.body.id}/items`)
    .set(w.as(waiter.token))
    .send({ menuItemId: burger, quantity: 1 });
  expect(a.status).toBe(201);
  const s = await http().post(`/api/pos/orders/${o.body.id}/send`).set(w.as(waiter.token)).send({});
  expect(s.status).toBeLessThan(300);
  const line = await w.prisma.orderItem.findFirstOrThrow({
    where: { orderId: o.body.id, menuItemId: burger },
  });
  return { orderId: o.body.id as string, lineId: line.id };
}

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Joyce');
  waiter = await makeEmployee(w, 'Waiter', 'Kenneth');
  chef = await makeEmployee(w, 'Chef', 'Lillian');
  supervisor = await makeEmployee(w, 'Supervisor', 'Martin');
  supPin = await givePin(w, supervisor.userId);
  await ensureShift(w, waiter.token);
  tableId = (await makeTable(w, 'RT6S')).id;
  mince = await newStockItem('RT6 mince', '18000', '10');
  burger = (await makeItem(w, 'RT6 Burger', 28000, 'KITCHEN')).id;
  const r = await http()
    .post(`/api/inventory/recipes/${burger}`)
    .set(w.as(manager.token))
    .send({ ingredients: [{ inventoryItemId: mince, qtyPerUnit: '150', unit: 'g' }] });
  expect(r.status).toBeLessThan(300);
  const s = await http()
    .patch(`/api/menu/items/${burger}/sold-as`)
    .set(w.as(manager.token))
    .send({ soldAs: 'RECIPE' });
  expect(s.status).toBe(200);
});
afterAll(async () => w?.app.close());

describe('Sends and voids (R13, R14)', () => {
  it('two sends of the same order at once write one sale row per ingredient', async () => {
    const o = await http()
      .post('/api/pos/orders')
      .set(w.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId, secondBill: true }); // J1 D12: one table, many bills, said
    await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(w.as(waiter.token))
      .send({ menuItemId: burger, quantity: 1 });
    await Promise.all([
      http().post(`/api/pos/orders/${o.body.id}/send`).set(w.as(waiter.token)).send({}),
      http().post(`/api/pos/orders/${o.body.id}/send`).set(w.as(waiter.token)).send({}),
    ]);
    const line = await w.prisma.orderItem.findFirstOrThrow({ where: { orderId: o.body.id } });
    await new Promise((r) => setTimeout(r, 1500));
    const rows = await w.prisma.stockMovement.findMany({
      where: { orderItemId: line.id, type: 'SALE' },
    });
    expect(rows.map((r) => r.amount)).toEqual([-150]);
  });

  it('[emulation] R13: a "not made" void that lands before the sale is written never adds stock', async () => {
    // The real order of events the race produces: line sent, voided "not made", then the
    // after-commit sale listener runs. Written by SQL, then the real listeners are called.
    const order = await w.prisma.order.create({
      data: {
        orgId: w.orgId,
        branchId: w.branchId,
        userId: waiter.userId,
        orderNumber: `RT6-${w.run}-R13`,
        serviceType: 'DINE_IN',
        status: 'SENT',
        // In the past, so this hand-made number is never read as the newest (that is R2).
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
    });
    const now = new Date();
    const line = await w.prisma.orderItem.create({
      data: {
        orderId: order.id,
        menuItemId: burger,
        quantity: 1,
        price: 28000,
        subtotal: 28000,
        sentAt: now,
        voidedAt: now,
        wasMade: false,
        voidedById: waiter.userId,
      },
    });
    const svc = w.app.get(StockService);
    const ctx = { organizationId: w.orgId, branchId: w.branchId };
    await svc.reverseIfNotMade(ctx, line.id);
    await svc.recordSale(ctx, [line.id]);
    expect(await ledger(line.id)).toBe(0);
  });

  it('R14: a recipe changed between send and a "not made" void gives back what was taken', async () => {
    const { orderId, lineId } = await sentLine();
    await new Promise((r) => setTimeout(r, 1500));
    expect(await ledger(lineId)).toBe(-150);
    const r = await http()
      .post(`/api/inventory/recipes/${burger}`)
      .set(w.as(manager.token))
      .send({ ingredients: [{ inventoryItemId: mince, qtyPerUnit: '200', unit: 'g' }] });
    expect(r.status).toBeLessThan(300);
    try {
      const v = await http()
        .post(`/api/pos/orders/${orderId}/items/${lineId}/void`)
        .set(w.as(manager.token))
        .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
      expect(v.status).toBeLessThan(300);
      await new Promise((res) => setTimeout(res, 1500));
      expect(await ledger(lineId)).toBe(0);
    } finally {
      await http()
        .post(`/api/inventory/recipes/${burger}`)
        .set(w.as(manager.token))
        .send({ ingredients: [{ inventoryItemId: mince, qtyPerUnit: '150', unit: 'g' }] });
    }
  });

  it('a void "not made" after a remake gives back the first serving once (the remake stays used)', async () => {
    const { orderId, lineId } = await sentLine();
    await new Promise((r) => setTimeout(r, 1500));
    const rm = await http()
      .post(`/api/pos/orders/${orderId}/lines/${lineId}/remake`)
      .set(w.as(chef.token))
      .send({ note: 'dropped' });
    expect(rm.status).toBeLessThan(300);
    const v = await http()
      .post(`/api/pos/orders/${orderId}/items/${lineId}/void`)
      .set(w.as(manager.token))
      .send({ reason: 'TOOK_TOO_LONG', wasMade: false });
    expect(v.status).toBeLessThan(300);
    await new Promise((res) => setTimeout(res, 1500));
    const rows = await w.prisma.stockMovement.findMany({ where: { orderItemId: lineId } });
    expect(rows.map((r) => `${r.type}:${r.amount}`).sort()).toEqual(
      ['REMAKE:-150', 'SALE:-150', 'SALE_REVERSAL:150'].sort(),
    );
  });

  it('a "not made" void of one of two burgers on a line gives back one portion (150 g)', async () => {
    const o = await http()
      .post('/api/pos/orders')
      .set(w.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId, secondBill: true }); // J1 D12: one table, many bills, said
    const a = await http()
      .post(`/api/pos/orders/${o.body.id}/items`)
      .set(w.as(waiter.token))
      .send({ menuItemId: burger, quantity: 2 });
    expect(a.status).toBe(201);
    await http().post(`/api/pos/orders/${o.body.id}/send`).set(w.as(waiter.token)).send({});
    const line = await w.prisma.orderItem.findFirstOrThrow({ where: { orderId: o.body.id } });
    await new Promise((r) => setTimeout(r, 500));
    const v = await http()
      .post(`/api/pos/orders/${o.body.id}/items/${line.id}/void`)
      .set(w.as(manager.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false, quantity: 1 });
    expect(v.status).toBeLessThan(300);
    await new Promise((r) => setTimeout(r, 1500));
    const lines = await w.prisma.orderItem.findMany({ where: { orderId: o.body.id } });
    const rows = await w.prisma.stockMovement.findMany({
      where: { orderItemId: { in: lines.map((l) => l.id) } },
    });
    expect(rows.reduce((t, r) => t + r.amount, 0)).toBe(-150);
  });
});

describe('Take-out and PINs (R17)', () => {
  it('R17: wrong supervisor PINs on take-out count against the PIN; after the lockout the right PIN is refused', async () => {
    const wrong = () =>
      http().post('/api/stock/take-out').set(w.as(chef.token)).send({
        inventoryItemId: mince,
        amount: '3',
        unit: 'kg',
        reason: 'SPOILED_OR_EXPIRED',
        supervisorPin: '80716',
      });
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) codes.push((await wrong()).status);
    // The wrong PINs reach the PIN check (401), then the device waits (429).
    expect(codes.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(codes.slice(5)).toEqual([429, 429, 429]);
    const right = await http().post('/api/stock/take-out').set(w.as(chef.token)).send({
      inventoryItemId: mince,
      amount: '3',
      unit: 'kg',
      reason: 'SPOILED_OR_EXPIRED',
      supervisorPin: supPin,
    });
    expect(right.status).not.toBe(201);
  });
});

describe('Deliveries and the average (R15)', () => {
  it('R15: two deliveries at once give the same moving average as one after the other (three rounds)', async () => {
    for (let round = 0; round < 3; round++) {
      const item = await newStockItem(`RT6 beef fillet ${round}`, '20000', '10'); // 10 kg at 20,000/kg
      const deliver = (cost: string) =>
        http()
          .post('/api/deliveries')
          .set(w.as(manager.token))
          .send({
            supplierName: 'RT6 Fictional Meats',
            lines: [{ inventoryItemId: item, amount: '10', unit: 'kg', unitCost: cost }],
          });
      const res = await Promise.all([deliver('26000'), deliver('32000')]);
      expect(res.map((r) => r.status)).toEqual([201, 201]);
      const inv = await w.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item } });
      // (10 kg × 20,000 + 10 × 26,000 + 10 × 32,000) / 30 kg = 26,000 a kg = 26 a gram.
      expect(Number((inv as any).costPerBase)).toBeCloseTo(26, 6);
    }
  });
});

describe('Stores (R16)', () => {
  it('R16: two first uses of a new branch at once make one main store', async () => {
    const b = await w.prisma.branch.create({
      data: { organizationId: w.orgId, name: `RT6 Fictional Branch ${w.run}` } as any,
    });
    const svc = w.app.get(StockService);
    const ctx = { organizationId: w.orgId, branchId: b.id };
    await Promise.allSettled([
      svc.mainStore(w.prisma as any, ctx),
      svc.mainStore(w.prisma as any, ctx),
      svc.mainStore(w.prisma as any, ctx),
    ]);
    expect(await w.prisma.store.count({ where: { branchId: b.id, kind: 'MAIN' } })).toBe(1);
  });
});

describe('The ledger cannot be changed (step 6)', () => {
  it('UPDATE, DELETE and TRUNCATE of stock_movements are refused (R20)', async () => {
    await expect(
      w.prisma.$executeRawUnsafe(`UPDATE "stock_movements" SET "amount" = 0`),
    ).rejects.toThrow();
    await expect(w.prisma.$executeRawUnsafe(`DELETE FROM "stock_movements"`)).rejects.toThrow();
    const before = await w.prisma.stockMovement.count();
    let truncated = false;
    try {
      await w.prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`TRUNCATE "stock_movements" CASCADE`);
        truncated = true;
        throw new Error('roll back');
      });
    } catch {
      /* rolled back either way */
    }
    expect(await w.prisma.stockMovement.count()).toBe(before);
    expect(truncated).toBe(false);
  });
});

describe('Servings left (R22)', () => {
  it("R22: another item's serving id is refused", async () => {
    const other = await makeItem(w, 'RT6 Other', 10000, 'KITCHEN');
    const sv = await w.prisma.menuItemServing.create({
      data: { menuItemId: other.id, format: 'DOUBLE', label: 'Double', price: 15000 },
    });
    const r = await http()
      .get(`/api/stock/servings-left?menuItemId=${burger}&servingId=${sv.id}`)
      .set(w.as(manager.token));
    expect([400, 404]).toContain(r.status);
  });
});
