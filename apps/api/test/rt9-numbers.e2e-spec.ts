// RT9 probe (T13 phase 0): the order-number allocator under 50 opens at once, and 50 splits at
// once mixed with new opens, on one fresh branch. No duplicate, no 500, no gap in the plain
// ORD- numbers. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let waiters: P[];
let supervisor: P;
let soup: string;
let tea: string;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Numbers');
  waiters = [];
  for (const n of ['Ama', 'Bwire', 'Cissy', 'Dan', 'Esi'])
    waiters.push(await v.person('Waiter', n));
  supervisor = await v.person('Supervisor', 'Grace');
  await openShifts(w, v, waiters);
  soup = (await v.item('RT9 soup', 8000)).id;
  tea = (await v.item('RT9 tea', 3000)).id;
});
afterAll(async () => w?.app.close());

describe('RT9 order numbers', () => {
  it('50 tables opened at once: 50 × 201, 50 distinct consecutive numbers', async () => {
    const tables = await Promise.all(Array.from({ length: 50 }, (_, i) => v.table(`N${i}`)));
    const res = await Promise.all(
      tables.map((t, i) =>
        w
          .http()
          .post('/api/pos/orders')
          .set(v.as(waiters[i % waiters.length].token))
          .send({ serviceType: 'DINE_IN', tableId: t.id }),
      ),
    );
    expect(res.map((r) => r.status)).toEqual(Array(50).fill(201));
    const nums = res.map((r) => Number(String(r.body.orderNumber).replace('ORD-', '')));
    expect(new Set(nums).size).toBe(50);
    const sorted = [...nums].sort((a, b) => a - b);
    expect(sorted[49] - sorted[0]).toBe(49);
  });

  it('50 splits at once while 20 more tables open: no clash, every split -S1, every open 201', async () => {
    const orders = [];
    for (let i = 0; i < 50; i++) {
      const t = await v.table(`S${i}`);
      orders.push(
        await orderWith(w, v, waiters[i % waiters.length], t.id, [
          [soup, 1],
          [tea, 2],
        ]),
      );
    }
    const newTables = await Promise.all(Array.from({ length: 20 }, (_, i) => v.table(`M${i}`)));
    const [splits, opens] = await Promise.all([
      Promise.all(
        orders.map((o) =>
          w
            .http()
            .post(`/api/pos/orders/${o.orderId}/split-items`)
            .set(v.as(supervisor.token))
            .send({ items: [{ orderItemId: o.lineIds[1], quantity: 2 }], reason: 'apart' }),
        ),
      ),
      Promise.all(
        newTables.map((t, i) =>
          w
            .http()
            .post('/api/pos/orders')
            .set(v.as(waiters[i % waiters.length].token))
            .send({ serviceType: 'DINE_IN', tableId: t.id }),
        ),
      ),
    ]);
    expect(splits.filter((r) => r.status >= 300).map((r) => [r.status, r.body])).toEqual([]);
    expect(opens.map((r) => r.status)).toEqual(Array(20).fill(201));
    const all = await w.prisma.order.findMany({
      where: { branchId: v.B },
      select: { orderNumber: true, splitFromOrderId: true },
    });
    expect(new Set(all.map((o) => o.orderNumber)).size).toBe(all.length);
    const children = all.filter((o) => o.splitFromOrderId);
    expect(children).toHaveLength(50);
    expect(children.every((c) => /-S1$/.test(c.orderNumber))).toBe(true);
  });

  it('two splits of the same bill at once: -S1 and -S2, never the same', async () => {
    const t = await v.table('SS');
    const o = await orderWith(w, v, waiters[0], t.id, [
      [soup, 1],
      [tea, 1],
      [tea, 1],
    ]);
    const res = await Promise.all(
      [o.lineIds[1], o.lineIds[2]].map((id) =>
        w
          .http()
          .post(`/api/pos/orders/${o.orderId}/split-items`)
          .set(v.as(supervisor.token))
          .send({ items: [{ orderItemId: id, quantity: 1 }], reason: 'apart' }),
      ),
    );
    expect(res.map((r) => r.status).every((s) => s < 300)).toBe(true);
    const kids = await w.prisma.order.findMany({
      where: { splitFromOrderId: o.orderId },
      select: { orderNumber: true },
    });
    expect(kids.map((k) => k.orderNumber.replace(/.*-/, '')).sort()).toEqual(['S1', 'S2']);
  });
});
