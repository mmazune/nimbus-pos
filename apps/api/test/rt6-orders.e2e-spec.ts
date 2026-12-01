// RT6 review probes (phase 0 of T9) — T2's engines and order numbering (review step 7).
// Each test states the CORRECT behaviour; it fails while the fault named in
// docs/reviews/t6-engines-2.md is there. Fictional cast only.
import {
  bootWorld,
  T2World,
  makeItem,
  makeTable,
  ensureShift,
  openOrder,
} from './support/t2-helpers';
import { makeEmployee } from './support/t6-helpers';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let waiter: Staff;
let waiter2: Staff;
let manager: Staff;
let itemId: string;

beforeAll(async () => {
  w = await bootWorld();
  waiter = await makeEmployee(w, 'Waiter', 'Faith');
  waiter2 = await makeEmployee(w, 'Waiter', 'Godfrey');
  manager = await makeEmployee(w, 'Manager', 'Harriet');
  await ensureShift(w, waiter.token);
  await ensureShift(w, waiter2.token);
  itemId = (await makeItem(w, 'RT6 Pilau', 15000, 'KITCHEN')).id;
});
afterAll(async () => w?.app.close());

async function addLine(orderId: string, token: string, qty: number, menuItemId = itemId) {
  const r = await w
    .http()
    .post(`/api/pos/orders/${orderId}/items`)
    .set(w.as(token))
    .send({ menuItemId, quantity: qty });
  if (r.status !== 201) throw new Error(`add gave ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.id as string;
}

describe('Split items (R3)', () => {
  it('R3: two splits of one 2-portion line at once never make a third portion (five tries)', async () => {
    const totals: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t = await makeTable(w, `RT6-S3-${i}`);
      // Made directly, so this probe does not depend on R2's numbering.
      const o = (
        await w.prisma.order.create({
          data: {
            orgId: w.orgId,
            branchId: w.branchId,
            userId: waiter.userId,
            tableId: t.id,
            orderNumber: `RT6-${w.run}-S3-${i}`,
            serviceType: 'DINE_IN',
          },
        })
      ).id;
      const line = await addLine(o, waiter.token, 2);
      const split = () =>
        w
          .http()
          .post(`/api/pos/orders/${o}/split-items`)
          .set(w.as(manager.token))
          .send({ items: [{ orderItemId: line, quantity: 1 }] });
      await Promise.all([split(), split(), split()]);
      const lines = await w.prisma.orderItem.findMany({
        where: { OR: [{ orderId: o }, { order: { splitFromOrderId: o } }], menuItemId: itemId },
      });
      totals.push(lines.reduce((sum, l) => sum + l.quantity, 0));
    }
    expect(totals).toEqual([2, 2, 2, 2, 2]);
  });
});

describe('Order numbers (R2)', () => {
  it('R2: after split-items, the next new order opens (no 500)', async () => {
    const t = await makeTable(w, 'RT6-SP');
    const o = await openOrder(w, waiter.token, t.id);
    const line = await addLine(o, waiter.token, 2);
    // Another table opens after this one, so this bill is no longer the newest number.
    await openOrder(w, waiter2.token, (await makeTable(w, 'RT6-SP2')).id);
    const s = await w
      .http()
      .post(`/api/pos/orders/${o}/split-items`)
      .set(w.as(manager.token))
      .send({ items: [{ orderItemId: line, quantity: 1 }] });
    expect(s.status).toBeLessThan(300);
    const t2 = await makeTable(w, 'RT6-NX');
    const next = await w
      .http()
      .post('/api/pos/orders')
      .set(w.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t2.id });
    expect(next.status).toBe(201);
  });

  it('ten orders opened at the same instant all open, with ten different numbers', async () => {
    const tables = await Promise.all(
      Array.from({ length: 10 }, (_, i) => makeTable(w, `RT6-C${i}`)),
    );
    const res = await Promise.all(
      tables.map((t, i) =>
        w
          .http()
          .post('/api/pos/orders')
          .set(w.as(i % 2 ? waiter.token : waiter2.token))
          .send({ serviceType: 'DINE_IN', tableId: t.id }),
      ),
    );
    expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
    expect(new Set(res.map((r) => r.body.orderNumber)).size).toBe(10);
  });
});

describe('The last serving (step 7)', () => {
  it('five sends racing for one serving: exactly one gets it', async () => {
    const dish = await makeItem(w, 'RT6 Last Tilapia', 30000, 'KITCHEN');
    const set = await w
      .http()
      .put(`/api/menu/items/${dish.id}/left`)
      .set(w.as(manager.token))
      .send({ left: 1 });
    expect(set.status).toBe(200);
    const orders: string[] = [];
    for (let i = 0; i < 5; i++) {
      const t = await makeTable(w, `RT6-L${i}`);
      const o = await openOrder(w, waiter.token, t.id);
      await addLine(o, waiter.token, 1, dish.id);
      orders.push(o);
    }
    const res = await Promise.all(
      orders.map((o) =>
        w.http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({}),
      ),
    );
    const sent = await w.prisma.orderItem.count({
      where: { menuItemId: dish.id, sentAt: { not: null } },
    });
    expect(sent).toBe(1);
    expect(res.filter((r) => r.status < 300)).toHaveLength(1);
    const row = await w.prisma.menuItemAvailability.findUniqueOrThrow({
      where: { menuItemId: dish.id },
    });
    expect([row.left, row.state]).toEqual([0, 'SOLD_OUT']);
  });
});

describe('Hold, fire and send at once (step 7)', () => {
  it('a held line fired while the order is sent reaches the kitchen once', async () => {
    const t = await makeTable(w, 'RT6-HF');
    const o = await openOrder(w, waiter.token, t.id);
    const held = await addLine(o, waiter.token, 1);
    await addLine(o, waiter.token, 1);
    const h = await w
      .http()
      .post(`/api/pos/orders/${o}/lines/${held}/hold`)
      .set(w.as(waiter.token))
      .send({ held: true });
    expect(h.status).toBe(200);
    await Promise.all([
      w.http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({}),
      w.http().post(`/api/pos/orders/${o}/fire`).set(w.as(waiter.token)).send({}),
      w.http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({}),
    ]);
    const onTickets = await w.prisma.kdsTicketItem.count({ where: { orderItemId: held } });
    expect(onTickets).toBeLessThanOrEqual(1);
  });
});

describe('Tables (R9, R12)', () => {
  it('R9: a bulk add racing a put-away of the same area leaves no active table in a put-away area', async () => {
    let bad = 0;
    for (let round = 0; round < 6; round++) {
      const a = await w
        .http()
        .post('/api/areas')
        .set(w.as(manager.token))
        .send({ name: `RT6 Terrace ${w.run}-${round}`, kind: 'TABLES' });
      expect(a.status).toBe(201);
      const first = 9000 + round * 20 + (parseInt(w.run.slice(-3), 36) % 400) * 200;
      await Promise.all([
        w
          .http()
          .post(`/api/areas/${a.body.id}/tables`)
          .set(w.as(manager.token))
          .send({ count: 10, firstNumber: first, seats: 4 }),
        w.http().post(`/api/areas/${a.body.id}/put-away`).set(w.as(manager.token)).send({}),
      ]);
      const area = await w.prisma.area.findUniqueOrThrow({ where: { id: a.body.id } });
      if (!area.isActive) {
        bad += await w.prisma.table.count({ where: { areaId: a.body.id, isActive: true } });
      }
    }
    expect(bad).toBe(0);
  });

  it('R12: the same table offered to two colleagues at once — one offer only', async () => {
    const t = await makeTable(w, 'RT6-HO');
    await openOrder(w, waiter.token, t.id);
    const other = await makeEmployee(w, 'Waiter', 'Irene');
    const offer = (to: string) =>
      w
        .http()
        .post('/api/handovers')
        .set(w.as(waiter.token))
        .send({ toUserId: to, tableIds: [t.id] });
    const res = await Promise.all([offer(waiter2.userId), offer(other.userId)]);
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
