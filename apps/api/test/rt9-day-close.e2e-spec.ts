// RT9 probes (T13 phase 0): the day close racing with a payment, a send and a new order; a
// closed day taking more sales; closing a past day touching today's sold-out marks. Each fresh
// branch is its own little venue. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
const http = () => w.http();
type V = { v: Venue; manager: P; waiter: P; cashier: P; chef: P; dish: string };
let n = 0;

async function venue(): Promise<V> {
  const v = await freshVenue(w, `Day${++n}`);
  const manager = await v.person('Manager', 'Mercy');
  const waiter = await v.person('Waiter', 'Ali');
  const cashier = await v.person('Cashier', 'Kato');
  const chef = await v.person('Chef', 'Nora');
  await openShifts(w, v, [waiter, cashier]);
  const dish = (await v.item('RT9 beans', 6000)).id;
  return { v, manager, waiter, cashier, chef, dish };
}
const pay = (x: V, orderId: string, amount: string) =>
  http()
    .post(`/api/pos/orders/${orderId}/close`)
    .set(x.v.as(x.cashier.token))
    .send({ payments: [{ method: 'CASH', amount }] });

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

describe('RT9 day close', () => {
  it('a closed day takes no more sales: a new table and a payment after the close are refused', async () => {
    const x = await venue();
    const closed = await http().post('/api/day-close').set(x.v.as(x.manager.token)).send({});
    expect(closed.status).toBe(200);
    const o = await http()
      .post('/api/pos/orders')
      .set(x.v.as(x.waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: (await x.v.table('late')).id });
    expect(o.status).toBe(409);
    expect(o.body.code).toBe('DAY_CLOSED');
  });

  it('the close racing a new table, ten venues: never a closed day with a sale it did not count', async () => {
    const bad: string[] = [];
    for (let i = 0; i < 10; i++) {
      const x = await venue();
      const t = await x.v.table('race');
      const [c, o] = await Promise.all([
        http().post('/api/day-close').set(x.v.as(x.manager.token)).send({}),
        http()
          .post('/api/pos/orders')
          .set(x.v.as(x.waiter.token))
          .send({ serviceType: 'DINE_IN', tableId: t.id }),
      ]);
      if (c.status === 200 && o.status === 201) bad.push(`venue ${i}: closed with an open table`);
    }
    expect(bad).toEqual([]);
  });

  it('the close racing a payment, ten venues: the kept report holds every payment made before the close', async () => {
    const bad: string[] = [];
    for (let i = 0; i < 10; i++) {
      const x = await venue();
      const a = await orderWith(w, x.v, x.waiter, (await x.v.table('a')).id, [[x.dish, 1]]);
      // A carried-over bill is not a loose end; it is paid while the manager closes.
      await http()
        .post(`/api/pos/orders/${a.orderId}/carry-over`)
        .set(x.v.as(x.manager.token))
        .send({ reason: 'regulars, pay tomorrow' });
      const [c, p] = await Promise.all([
        http().post('/api/day-close').set(x.v.as(x.manager.token)).send({}),
        pay(x, a.orderId, '6000'),
      ]);
      if (c.status === 200 && p.status === 200) {
        // Decision D1: a carried bill may still be paid after the close; that payment belongs
        // to the next day's work and is not in the kept report. Every payment made before the
        // close must be in it, to the shilling.
        const paid = await w.prisma.payment.findMany({
          where: {
            branchId: x.v.B,
            status: 'COMPLETED',
            createdAt: { lt: new Date(c.body.closedAt) },
          },
          select: { amount: true },
        });
        const total = paid.reduce((t, r) => t + Number(r.amount), 0);
        if (Number(c.body.report.paidTotal) !== total)
          bad.push(`venue ${i}: kept ${c.body.report.paidTotal}, paid ${total}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("closing yesterday leaves today's sold-out marks alone", async () => {
    const x = await venue();
    const fish = (await x.v.item('RT9 fish', 30000)).id;
    expect(
      (await http().post(`/api/menu/items/${fish}/sold-out`).set(x.v.as(x.chef.token))).status,
    ).toBeLessThan(300);
    const today = (await http().get('/api/day-close').set(x.v.as(x.manager.token))).body
      .day as string;
    const y = new Date(`${today}T12:00:00Z`);
    y.setUTCDate(y.getUTCDate() - 1);
    const yesterday = y.toISOString().slice(0, 10);
    const c = await http()
      .post('/api/day-close')
      .set(x.v.as(x.manager.token))
      .send({ day: yesterday });
    expect(c.status).toBe(200);
    const a = await w.prisma.menuItemAvailability.findUnique({ where: { menuItemId: fish } });
    expect(a?.state).toBe('SOLD_OUT');
  });
});
