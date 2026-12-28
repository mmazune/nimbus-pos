// RT9 probes (T13 phase 0): report-book figures against the events they claim to sum, to the
// shilling, and cost kept from those without pos:cost:read. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let waiter: P;
let cashier: P;
let keeper: P;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Reports');
  manager = await v.person('Manager', 'Mercy');
  waiter = await v.person('Waiter', 'Ali');
  cashier = await v.person('Cashier', 'Kato');
  keeper = await v.person('Stock Manager', 'Owen');
  await openShifts(w, v, [waiter, cashier]);
});
afterAll(async () => w?.app.close());

// The venue's business day (Kampala, ending at the venue's hour: 05:00 by default), never the
// calendar date — just after midnight the business day is still yesterday's.
const day = (d: Date, endsHour = 5) =>
  new Date(d.getTime() + 3 * 3600_000 - endsHour * 3600_000).toISOString().slice(0, 10);

describe('RT9 report book sums', () => {
  it('a 20,000 bill paid half yesterday, half today: sales-by-waiter over both days is 20,000, not 40,000 [emulation: first payment moved back a day by SQL]', async () => {
    const dish = (await v.item('RT9 goat', 20000)).id;
    const o = await orderWith(w, v, waiter, (await v.table('W1')).id, [[dish, 1]]);
    const p1 = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .send({ amount: '10000' });
    expect(p1.status).toBe(201);
    await http()
      .post(`/api/payments/${p1.body.id}/confirm-pending`)
      .set(v.as(cashier.token))
      .send({ reference: `MP-RT9R-${w.run}` });
    const yesterday = new Date(Date.now() - 24 * 3600_000);
    await w.prisma.payment.update({ where: { id: p1.body.id }, data: { createdAt: yesterday } });
    const c = await http()
      .post(`/api/pos/orders/${o.orderId}/close`)
      .set(v.as(cashier.token))
      .send({ payments: [{ method: 'CASH', amount: '10000' }] });
    expect(c.status).toBe(200);
    const get = async (d: string) =>
      (
        await http()
          .get(`/api/report-book/sales-by-waiter?from=${d}&to=${d}`)
          .set(v.as(manager.token))
      ).body.totals.value;
    const both = Number(await get(day(yesterday))) + Number(await get(day(new Date())));
    expect(both).toBe(20000);
  });

  it('purchases: the stock manager (no pos:cost:read) sees no cost columns', async () => {
    const r = await http().get('/api/report-book/purchases').set(v.as(keeper.token));
    expect(r.status).toBe(200);
    expect(r.body.columns).not.toContain('value');
    expect(r.body.columns).not.toContain('costPerBase');
  });

  it('a whole bill voided after sending: its lines appear in the voids report', async () => {
    const dish = (await v.item('RT9 tea', 3000)).id;
    const o = await orderWith(w, v, waiter, (await v.table('W2')).id, [[dish, 2]]);
    const vd = await http()
      .post(`/api/pos/orders/${o.orderId}/void`)
      .set(v.as(manager.token))
      .send({ reason: 'guest left' });
    expect(vd.status).toBeLessThan(300);
    const r = await http()
      .get(`/api/report-book/voids?from=${day(new Date())}&to=${day(new Date())}`)
      .set(v.as(manager.token));
    expect(
      r.body.rows.filter((x: any) => x.orderId === o.orderId).map((x: any) => x.quantity),
    ).toEqual([2]);
  });
});
