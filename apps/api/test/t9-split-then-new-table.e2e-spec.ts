// T9 phase 1 — real case "Split, then a new table".
// Friday, 20:10. Table 7's bill is split by items: the two sodas go on their own bill. Ama then
// opens table 8. Then four waiters seat twenty tables at once as a coach party walks in. Before
// T9 the first new order after a split answered 500 every time (T5 decision 20), and two bills
// opened at the same instant could take the same number. Fictional cast only.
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
const waiters: Staff[] = [];
let supervisor: Staff;
let soda: string;
let stew: string;

beforeAll(async () => {
  w = await bootWorld();
  for (const name of ['Ama', 'Brian', 'Clare', 'Daudi']) {
    const s = await makeEmployee(w, 'Waiter', name);
    await ensureShift(w, s.token);
    waiters.push(s);
  }
  supervisor = await makeEmployee(w, 'Supervisor', 'Edna');
  soda = (await makeItem(w, 'Soda', 3000, 'BAR')).id;
  stew = (await makeItem(w, 'Beef stew', 22000, 'KITCHEN')).id;
});
afterAll(async () => w?.app.close());

describe('Split, then a new table (T9 phase 1)', () => {
  let parentNumber: string;

  it('table 7: two sodas split off onto their own bill', async () => {
    const [ama] = waiters;
    const t7 = await makeTable(w, 'T7');
    const o = await openOrder(w, ama.token, t7.id);
    // Another table opened after table 7, so table 7 is not the newest number.
    await openOrder(w, waiters[1].token, (await makeTable(w, 'T6')).id);
    const sodas = await w
      .http()
      .post(`/api/pos/orders/${o}/items`)
      .set(w.as(ama.token))
      .send({ menuItemId: soda, quantity: 2 });
    await w
      .http()
      .post(`/api/pos/orders/${o}/items`)
      .set(w.as(ama.token))
      .send({ menuItemId: stew, quantity: 1 });
    const split = await w
      .http()
      .post(`/api/pos/orders/${o}/split-items`)
      .set(w.as(supervisor.token))
      .send({ items: [{ orderItemId: sodas.body.id, quantity: 2 }], reason: 'sodas apart' });
    expect(split.status).toBeLessThan(300);
    const parent = await w.prisma.order.findUniqueOrThrow({ where: { id: o } });
    parentNumber = parent.orderNumber;
    const child = await w.prisma.order.findFirstOrThrow({ where: { splitFromOrderId: o } });
    expect(child.orderNumber).toBe(`${parentNumber}-S1`);
  });

  it('then Ama opens table 8: a new number, no 500', async () => {
    const r = await w
      .http()
      .post('/api/pos/orders')
      .set(w.as(waiters[0].token))
      .send({ serviceType: 'DINE_IN', tableId: (await makeTable(w, 'T8')).id });
    expect(r.status).toBe(201);
    expect(r.body.orderNumber).toMatch(/^ORD-\d{6,}$/);
    expect(Number(r.body.orderNumber.slice(4))).toBeGreaterThan(Number(parentNumber.slice(4)));
  });

  it('twenty tables opened by four waiters at once: twenty bills, twenty different numbers', async () => {
    const tables = [];
    for (let i = 0; i < 20; i++) tables.push(await makeTable(w, `C${i + 1}`));
    const res = await Promise.all(
      tables.map((t, i) =>
        w
          .http()
          .post('/api/pos/orders')
          .set(w.as(waiters[i % 4].token))
          .send({ serviceType: 'DINE_IN', tableId: t.id }),
      ),
    );
    expect(res.map((r) => r.status)).toEqual(Array(20).fill(201));
    const numbers = res.map((r) => r.body.orderNumber as string);
    expect(new Set(numbers).size).toBe(20);
    // Gapless and in sequence: the twenty numbers are twenty consecutive integers.
    const n = numbers.map((x) => Number(x.slice(4))).sort((a, b) => a - b);
    expect(n[19] - n[0]).toBe(19);
  });

  it('a second split of the same bill is numbered -S2, and the next table still opens', async () => {
    const t = await makeTable(w, 'T9');
    const o = await openOrder(w, waiters[2].token, t.id);
    const line = await w
      .http()
      .post(`/api/pos/orders/${o}/items`)
      .set(w.as(waiters[2].token))
      .send({ menuItemId: soda, quantity: 3 });
    for (let i = 0; i < 2; i++) {
      const s = await w
        .http()
        .post(`/api/pos/orders/${o}/split-items`)
        .set(w.as(supervisor.token))
        .send({ items: [{ orderItemId: line.body.id, quantity: 1 }] });
      expect(s.status).toBeLessThan(300);
    }
    const kids = await w.prisma.order.findMany({
      where: { splitFromOrderId: o },
      orderBy: { orderNumber: 'asc' },
    });
    expect(kids.map((k) => k.orderNumber.split('-S')[1])).toEqual(['1', '2']);
    const next = await w
      .http()
      .post('/api/pos/orders')
      .set(w.as(waiters[3].token))
      .send({ serviceType: 'TAKEAWAY' });
    expect(next.status).toBe(201);
  });
});
