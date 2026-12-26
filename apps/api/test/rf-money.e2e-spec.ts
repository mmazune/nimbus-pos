// RF probes (the second reader, 26 Dec 2026): money paths T9 and T13 left unproven. Each test states the
// CORRECT behaviour, so a red here is a finding in docs/reviews/final-review.md. Fictional cast only;
// passwords and PINs are made at run time and never written down.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let waiter: P;
let cashier: P;
let cashier2: P;
let dish: string;
let tableN = 0;
const http = () => w.http();
const table = async () => (await v.table(`RFM${++tableN}`)).id;

async function openTill(p: P, code: string, float = 50000) {
  const t = await http()
    .post('/api/tills/open')
    .set(v.as(p.token))
    .send({ tillCode: `${code}-${w.run}`, openingFloat: float });
  if (t.status !== 201) throw new Error(`till ${t.status} ${JSON.stringify(t.body)}`);
  return t.body.id as string;
}

async function paid(method: 'CASH' | 'MOMO' | 'CARD', amount: number, by: P = cashier) {
  const o = await orderWith(w, v, waiter, await table(), [[dish, amount / 10000]]);
  // T15: a MOMO close needs a succeeded payment intent on the bill (an API rule older than this
  // probe), so the probe plants one [emulation: written by Prisma, as the provider would leave
  // it]. The probe's assertions are unchanged.
  if (method === 'MOMO')
    await w.prisma.paymentIntent.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        orderId: o.orderId,
        provider: 'MTN',
        amount: String(amount),
        requestedAmount: String(amount),
        confirmedAmount: String(amount),
        status: 'SUCCEEDED',
      },
    });
  const c = await http()
    .post(`/api/pos/orders/${o.orderId}/close`)
    .set(v.as(by.token))
    .send({
      payments: [
        {
          method,
          amount: String(amount),
          ...(method === 'CASH' ? {} : { transactionId: `RF-${method}-${w.run}-${++tableN}` }),
        },
      ],
    });
  if (c.status !== 200) throw new Error(`close ${c.status} ${JSON.stringify(c.body)}`);
  const p = await w.prisma.payment.findFirstOrThrow({
    where: { orderId: o.orderId, status: 'COMPLETED' },
  });
  return { orderId: o.orderId, paymentId: p.id };
}

const expected = async (tillId: string, as: P) => {
  const s = await http().get(`/api/tills/${tillId}/summary`).set(v.as(as.token));
  expect(s.status).toBe(200);
  return String(s.body.computedExpectedCash);
};

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'RF money');
  manager = await v.person('Manager', 'Mercy');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  cashier2 = await v.person('Cashier', 'Lydia');
  await openShifts(w, v, [waiter, cashier, cashier2]);
  dish = (await v.item('RF platter', 10000)).id;
  // a cash payment needs an open till in the branch
  await openTill(cashier2, 'RF-B');
});
afterAll(async () => w?.app.close());

const report = async (key: string) => {
  const r = await http().get(`/api/report-book/${key}`).set(v.as(manager.token));
  expect(r.status).toBe(200);
  return r.body;
};

describe('RF money: one figure, one meaning across the reports', () => {
  it('a full refund and a part refund: sales-by-waiter tells the same story as the day and payments-by-method', async () => {
    // this venue's first payments: every figure below is ours alone
    const x = await paid('CASH', 20000);
    const y = await paid('CASH', 20000);
    const part = await http()
      .post(`/api/pos/orders/${x.orderId}/refunds`)
      .set(v.as(manager.token))
      .send({ paymentId: x.paymentId, amount: 5000, reason: 'RF: one cold dish' });
    const full = await http()
      .post(`/api/pos/orders/${y.orderId}/refunds`)
      .set(v.as(manager.token))
      .send({ paymentId: y.paymentId, amount: 20000, reason: 'RF: wrong table' });
    expect([part.status, full.status]).toEqual([201, 201]);
    const day = await report('day');
    const byMethod = await report('payments-by-method');
    const byWaiter = await report('sales-by-waiter');
    // controls: both refunds completed and the day saw both payments and both refunds
    const pays = await w.prisma.payment.findMany({
      where: { id: { in: [x.paymentId, y.paymentId] } },
    });
    expect(pays.map((p) => p.status).sort()).toEqual(['COMPLETED', 'REFUNDED']);
    const taken = Number(byMethod.totals.taken);
    const refunded = Number(day.totals.refunded);
    expect(refunded).toBeGreaterThanOrEqual(25000);
    expect(Number(day.totals.paidTotal)).toBe(taken);
    // the waiter's figure is either what was taken (gross) or taken less refunds (net): never a
    // third number that counts a part-refunded bill in full and a fully refunded bill as nothing
    const waiterValue = Number(byWaiter.totals.value);
    expect([taken, taken - refunded]).toContain(waiterValue);
  });
});

describe('RF money: the till expected cash', () => {
  it('a refund of a mobile-money payment takes no cash out of the drawer (expected cash unchanged)', async () => {
    const till = await openTill(cashier, 'RF-A');
    await paid('CASH', 30000);
    const momo = await paid('MOMO', 20000);
    const before = await expected(till, cashier);
    // control: the cash sale reached the till
    expect(Number(before)).toBe(80000);
    const r = await http()
      .post(`/api/pos/orders/${momo.orderId}/refunds`)
      .set(v.as(manager.token))
      .send({ paymentId: momo.paymentId, amount: 20000, reason: 'RF: wrong number dialled' });
    expect(r.status).toBe(201);
    const refund = await w.prisma.refund.findFirstOrThrow({ where: { paymentId: momo.paymentId } });
    // control: the refund completed (an approval-pending refund would not reach expected cash at all)
    expect(refund.status).toBe('COMPLETED');
    // the guest's 20,000 went back to their phone, not out of the drawer
    expect(await expected(till, cashier)).toBe(before);
  });

  it('a cash sale refunded in full leaves the drawer at the float: the sale and its refund cancel once', async () => {
    const till = await openTill(cashier, 'RF-C');
    const s = await paid('CASH', 30000);
    expect(Number(await expected(till, cashier))).toBe(80000); // control
    const r = await http()
      .post(`/api/pos/orders/${s.orderId}/refunds`)
      .set(v.as(manager.token))
      .send({ paymentId: s.paymentId, amount: 30000, reason: 'RF: guest changed their mind' });
    expect(r.status).toBe(201);
    const p = await w.prisma.payment.findUniqueOrThrow({ where: { id: s.paymentId } });
    expect(p.status).toBe('REFUNDED'); // control: the full refund flipped the payment
    // 50,000 float + 30,000 sale − 30,000 handed back = 50,000 (never 20,000)
    expect(Number(await expected(till, cashier))).toBe(50000);
  });
});

describe('RF money: a pending mobile-money payment always has a way out', () => {
  it('a line cannot be voided below what a pending payment already asks of the bill', async () => {
    const supervisor = await v.person('Supervisor', 'Nakato');
    const o = await orderWith(w, v, waiter, await table(), [[dish, 2]]);
    const pend = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .send({ amount: '20000' });
    expect(pend.status).toBe(201); // control
    const vd = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void`)
      .set(v.as(supervisor.token))
      .send({ reason: 'WRONG_ITEM', wasMade: false, quantity: 1 });
    // either the void is refused while 20,000 is pending, or the pending payment can still be settled
    if (vd.status < 300) {
      const pid = pend.body.id ?? pend.body.payment?.id;
      const conf = await http()
        .post(`/api/payments/${pid}/confirm-pending`)
        .set(v.as(cashier.token))
        .send({ reference: `RF-MP-${w.run}` });
      expect(conf.status).toBeLessThan(300);
    } else {
      expect(vd.status).toBe(409);
    }
  });
});

describe('RF money: a post-close void shows in the day', () => {
  it('a bill voided after it was paid is handed back in the day figures', async () => {
    const before = (await report('day')).totals;
    const s = await paid('CASH', 10000);
    const pin = await v.pinFor(manager, manager);
    const pv = await http()
      .post(`/api/pos/orders/${s.orderId}/post-close-void`)
      .set(v.as(manager.token))
      .send({ reason: 'RF: rung on the wrong bill', managerPin: pin });
    expect(pv.status).toBeLessThan(300); // control
    const after = (await report('day')).totals;
    const taken = Number(after.paidTotal) - Number(before.paidTotal);
    const back = Number(after.refunded) - Number(before.refunded);
    const voided = Number(after.voidValue) - Number(before.voidValue);
    // what the day took less what it handed back or voided is 0 for this bill
    expect(taken - back - voided).toBe(0);
  });
});
