// RF probes (the second reader, 26 Dec 2026): a mobile-money payment asked of the guest's phone
// (payment intent) and settled by the provider's callback (`POST /api/webhooks/mtn`). The callback
// route has no sign-in; these tests state what it must never do whatever body it is sent. A red here
// is a finding in docs/reviews/final-review.md. Fictional cast; phones from +256 700 000 xxx.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let waiter: P;
let cashier: P;
let dish: string;
let n = 0;
const http = () => w.http();

async function bill(amount = 20000) {
  const t = await v.table(`RFW${++n}`);
  return orderWith(w, v, waiter, t.id, [[dish, amount / 10000]]);
}

async function intent(orderId: string, amount: number) {
  const r = await http()
    .post('/api/payments/intents')
    .set(v.as(cashier.token))
    .send({ orderId, provider: 'MTN', amount, phoneNumber: '+256700000123' });
  return r;
}

const callback = (externalId: string, amount: number | string) =>
  http()
    .post('/api/webhooks/mtn')
    .send({ event_type: 'payment.completed', external_id: externalId, status: 'SUCCESSFUL', amount });

const momoRows = (orderId: string) =>
  w.prisma.payment.findMany({ where: { orderId, method: 'MOMO', status: 'COMPLETED' } });

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'RF momo');
  manager = await v.person('Manager', 'Mercy');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [waiter, cashier]);
  dish = (await v.item('RF tilapia', 10000)).id;
});
afterAll(async () => w?.app.close());

describe('RF mobile money: the provider callback', () => {
  it('the amount recorded is the amount asked, never the amount a callback body claims', async () => {
    const o = await bill(20000);
    const i = await intent(o.orderId, 20000);
    expect(i.status).toBe(201);
    const cb = await callback(i.body.externalId, 2000000);
    expect(cb.status).toBe(200);
    // control: the callback was matched to the intent and processed
    const after = await w.prisma.paymentIntent.findUniqueOrThrow({ where: { id: i.body.id } });
    expect(after.status).toBe('SUCCEEDED');
    const rows = await momoRows(o.orderId);
    const total = rows.reduce((s, p) => s + Number(p.amount), 0);
    expect(total).toBeLessThanOrEqual(20000);
  });

  it('the same callback delivered twice at once records one payment', async () => {
    const o = await bill(20000);
    const i = await intent(o.orderId, 20000);
    expect(i.status).toBe(201);
    const res = await Promise.all(Array.from({ length: 4 }, () => callback(i.body.externalId, 20000)));
    expect(res.every((r) => r.status === 200)).toBe(true);
    const rows = await momoRows(o.orderId);
    // control: at least one delivery was turned into a payment
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.length).toBe(1);
  });

  it('a callback for a bill voided meanwhile puts no money on the voided bill', async () => {
    const o = await bill(20000);
    const i = await intent(o.orderId, 20000);
    expect(i.status).toBe(201);
    const vd = await http()
      .post(`/api/pos/orders/${o.orderId}/void`)
      .set(v.as(manager.token))
      .send({ reason: 'RF: guest left before paying' });
    expect(vd.status).toBeLessThan(300);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } });
    expect(order.status).toBe('VOIDED'); // control
    await callback(i.body.externalId, 20000);
    expect(await momoRows(o.orderId)).toHaveLength(0);
  });

  it('a phone is never asked for more than is left on the bill', async () => {
    const o = await bill(20000);
    const i = await intent(o.orderId, 50000);
    expect(i.status).toBe(409);
  });
});
