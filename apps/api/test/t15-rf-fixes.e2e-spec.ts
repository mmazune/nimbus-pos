// T15: the RF should-fix findings that came with no probe of their own (S7's lease, S8, S15, S16),
// each written as the behaviour the review asked for. Fictional cast only; PINs and passwords are
// made at run time and never written down. The race on the send's locks (S9) and the count close
// (S6) are in t15-rf-races.e2e-spec.ts and stores.count-close.spec.ts.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let supervisor: P;
let waiter: P;
let cashier: P;
let dish: string;
let n = 0;
const http = () => w.http();
const table = async () => (await v.table(`T15F${++n}`)).id;

async function paid(method: 'CASH' | 'MOMO', amount: number) {
  const o = await orderWith(w, v, waiter, await table(), [[dish, amount / 10000]]);
  // a MOMO close needs a succeeded intent on the bill [emulation: written as the provider leaves it]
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
    .set(v.as(cashier.token))
    .send({
      payments: [
        {
          method,
          amount: String(amount),
          ...(method === 'CASH' ? {} : { transactionId: `T15-${method}-${w.run}-${++n}` }),
        },
      ],
    });
  if (c.status !== 200) throw new Error(`close ${c.status} ${JSON.stringify(c.body)}`);
  const p = await w.prisma.payment.findFirstOrThrow({
    where: { orderId: o.orderId, status: 'COMPLETED' },
  });
  return { orderId: o.orderId, paymentId: p.id };
}

const refund = (orderId: string, paymentId: string, amount: number, extra = {}) =>
  http()
    .post(`/api/pos/orders/${orderId}/refunds`)
    .set(v.as(manager.token))
    .send({ paymentId, amount, reason: 'T15 probe', ...extra });

const receipt = async (orderId: string) => {
  const r = await http().get(`/api/print/receipts/${orderId}`).set(v.as(cashier.token));
  expect(r.status).toBe(200);
  return r.text;
};

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T15 fixes');
  manager = await v.person('Manager', 'Mercy');
  supervisor = await v.person('Supervisor', 'Nakato');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [waiter, cashier, supervisor]);
  dish = (await v.item('T15 matooke', 10000)).id;
  const t = await http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `T15F-${w.run}`, openingFloat: 50000 });
  if (t.status !== 201) throw new Error(`till ${t.status} ${JSON.stringify(t.body)}`);
});
afterAll(async () => w?.app.close());

describe('RF S8: the receipt prints each refund', () => {
  it('a part refund: the payment, its refund and what was kept; nothing "still to pay"', async () => {
    const p = await paid('CASH', 20000);
    expect((await refund(p.orderId, p.paymentId, 5000)).status).toBe(201);
    const t = await receipt(p.orderId);
    expect(t).toContain('Paid CASH');
    expect(t).toContain('Refunded CASH');
    expect(t).toContain('5,000');
    expect(t).toContain('Kept after refunds');
    expect(t).toContain('15,000');
    expect(t).not.toContain('Still to pay');
  });

  it('a full refund: shown as refunded, never as paid, and never "still to pay" the total', async () => {
    const p = await paid('CASH', 10000);
    expect((await refund(p.orderId, p.paymentId, 10000)).status).toBe(201);
    const t = await receipt(p.orderId);
    expect(t).toContain('Refunded CASH');
    expect(t).not.toContain('Paid CASH');
    expect(t).not.toContain('Still to pay');
  });
});

describe('RF S16 (answered by decision): a mobile-money refund keeps its reference', () => {
  it('with a reference it is kept; without one the refund says it waits for one', async () => {
    const a = await paid('MOMO', 10000);
    const r1 = await refund(a.orderId, a.paymentId, 4000, { reference: 'MM-T15-0001' });
    expect(r1.status).toBe(201);
    const r2 = await refund(a.orderId, a.paymentId, 3000);
    expect(r2.status).toBe(201);
    const rows = await w.prisma.refund.findMany({
      where: { paymentId: a.paymentId },
      orderBy: { createdAt: 'asc' },
    });
    expect(rows.map((r) => r.metadata)).toEqual([
      { reference: 'MM-T15-0001' },
      { awaitingReference: true },
    ]);
    // a cash refund carries neither
    const c = await paid('CASH', 10000);
    expect((await refund(c.orderId, c.paymentId, 1000)).status).toBe(201);
    const cr = await w.prisma.refund.findFirstOrThrow({ where: { paymentId: c.paymentId } });
    expect(cr.metadata).toBeNull();
  });
});

describe('RF S7: a job whose taker went quiet is a waiting job again', () => {
  it('another station takes it after 2 minutes [emulation: the clock moved by SQL], and only it says printed', async () => {
    const station = `T15-LEASE-${w.run}`;
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const pr = await http()
      .post(`/api/pos/orders/${o.orderId}/bill/print`)
      .set(v.as(waiter.token))
      .send({ station });
    expect(pr.status).toBe(201);
    const first = await http()
      .post(`/api/print-jobs/next?station=${station}`)
      .set(v.as(cashier.token));
    expect(first.body.job?.id).toBe(pr.body.job.id);
    // control: while the lease is live nobody else gets it
    const early = await http()
      .post(`/api/print-jobs/next?station=${station}`)
      .set(v.as(supervisor.token));
    expect(early.body.job).toBeNull();
    await w.prisma
      .$executeRaw`UPDATE "print_jobs" SET "updated_at" = (now() AT TIME ZONE 'UTC') - interval '3 minutes' WHERE "id" = ${pr.body.job.id}`;
    const late = await http()
      .post(`/api/print-jobs/next?station=${station}`)
      .set(v.as(supervisor.token));
    expect(late.body.job?.id).toBe(pr.body.job.id);
    const byOld = await http()
      .post(`/api/print-jobs/${pr.body.job.id}/printed`)
      .set(v.as(cashier.token));
    expect(byOld.status).toBe(409);
    const byNew = await http()
      .post(`/api/print-jobs/${pr.body.job.id}/printed`)
      .set(v.as(supervisor.token));
    expect(byNew.body.job?.status).toBe('PRINTED');
  });

  it('the device that asked for a job may say it printed while nobody has taken it', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const pr = await http()
      .post(`/api/pos/orders/${o.orderId}/bill/print`)
      .set(v.as(waiter.token))
      .send({ station: `T15-OWN-${w.run}` });
    const r = await http()
      .post(`/api/print-jobs/${pr.body.job.id}/printed`)
      .set(v.as(waiter.token));
    expect(r.body.job?.status).toBe('PRINTED');
  });
});
