// RF probes (the second reader, 26 Dec 2026): rights and requests on T13's new routes — who may say
// a print job was printed, whether a discount asked on the device can be approved around its stale
// check, a void request whose line moved, and a reprint of an old bill version. Each test states the
// CORRECT behaviour; a red is a finding in docs/reviews/final-review.md. Fictional cast only.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let supervisor: P;
let waiter: P;
let cashier: P;
let chef: P;
let dish: string;
let n = 0;
const http = () => w.http();
const table = async () => (await v.table(`RFR${++n}`)).id;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'RF rights');
  manager = await v.person('Manager', 'Mercy');
  supervisor = await v.person('Supervisor', 'Nakato');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  chef = await v.person('Chef', 'Pendo');
  await openShifts(w, v, [waiter, cashier]);
  dish = (await v.item('RF goat stew', 10000)).id;
});
afterAll(async () => w?.app.close());

describe('RF print jobs: only the station that took a job says it printed', () => {
  it('a chef cannot mark the cashier’s queued bill job PRINTED', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const pr = await http()
      .post(`/api/pos/orders/${o.orderId}/bill/print`)
      .set(v.as(waiter.token))
      .send({});
    expect(pr.status).toBe(201);
    expect(pr.body.job.status).toBe('QUEUED'); // control
    const r = await http().post(`/api/print-jobs/${pr.body.job.id}/printed`).set(v.as(chef.token));
    expect([403, 409]).toContain(r.status);
    const job = await w.prisma.printJob.findUniqueOrThrow({ where: { id: pr.body.job.id } });
    expect(job.status).toBe('QUEUED');
  });

  it('"print again" of an old bill version never hands the guest a lower total', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const v1 = await http()
      .post(`/api/pos/orders/${o.orderId}/bill/print`)
      .set(v.as(waiter.token))
      .send({});
    expect(v1.status).toBe(201);
    expect(v1.body.bill.total).toBe('10000.00'); // control
    const add = await http()
      .post(`/api/pos/orders/${o.orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: dish, quantity: 1 });
    expect(add.status).toBe(201);
    const again = await http()
      .post(`/api/print-jobs/${v1.body.job.id}/again`)
      .set(v.as(waiter.token));
    if (again.status >= 400) return; // refused: correct
    // printed again: the document must be the bill as it stands now (20,000), not version 1
    const doc = await http().get(again.body.job.html).set(v.as(cashier.token));
    expect(doc.text).toContain('UGX 20,000');
  });
});

describe('RF numbers under load', () => {
  it('30 bills opened at once and 10 bills printed at once: every number once, none refused', async () => {
    const tables = [];
    for (let i = 0; i < 30; i++) tables.push(await table());
    const opened = await Promise.all(
      tables.map((t) =>
        http()
          .post('/api/pos/orders')
          .set(v.as(waiter.token))
          .send({ serviceType: 'DINE_IN', tableId: t }),
      ),
    );
    expect(opened.map((r) => r.status).filter((s) => s !== 201)).toEqual([]);
    const numbers = opened.map((r) => r.body.orderNumber);
    expect(new Set(numbers).size).toBe(30);
    const ten = opened.slice(0, 10).map((r) => r.body.id as string);
    for (const id of ten)
      await http()
        .post(`/api/pos/orders/${id}/items`)
        .set(v.as(waiter.token))
        .send({ menuItemId: dish, quantity: 1 });
    const prints = await Promise.all(
      ten.map((id) => http().post(`/api/pos/orders/${id}/bill/print`).set(v.as(waiter.token)).send({})),
    );
    expect(prints.map((r) => r.status).filter((s) => s !== 201)).toEqual([]);
    expect(new Set(prints.map((r) => r.body.bill.billNumber)).size).toBe(10);
  });
});

describe('RF replay: a key whose outcome is unknown tells the device what to do', () => {
  it('a key left in flight past its expiry [emulation: set by SQL after a real add] answers with a code, and adds nothing', async () => {
    const o = await orderWith(w, v, waiter, await table(), [], false);
    const key = `rf-inflight-${w.run}`;
    const add = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/items`)
        .set(v.as(waiter.token))
        .set('Idempotency-Key', key)
        .send({ menuItemId: dish, quantity: 1 });
    expect((await add()).status).toBe(201); // control
    const marked = await w.prisma.idempotencyKey.updateMany({
      where: { key },
      data: { status: 'IN_FLIGHT', completedAt: null, expiresAt: new Date(Date.now() - 60_000) },
    });
    expect(marked.count).toBe(1); // control: the key was recorded
    const again = await add();
    expect(again.status).toBe(409);
    // the device must be told what happened (a code it can act on), not a bare refusal
    expect(typeof again.body.code).toBe('string');
    expect(await w.prisma.orderItem.count({ where: { orderId: o.orderId } })).toBe(1);
  });

  it('a key whose first request ended in an unknown error [emulation: FAILED 500 by SQL] answers with a code', async () => {
    const o = await orderWith(w, v, waiter, await table(), [], false);
    const key = `rf-unknown-${w.run}`;
    const add = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/items`)
        .set(v.as(waiter.token))
        .set('Idempotency-Key', key)
        .send({ menuItemId: dish, quantity: 1 });
    expect((await add()).status).toBe(201);
    await w.prisma.idempotencyKey.updateMany({
      where: { key },
      data: { status: 'FAILED', statusCode: 500 },
    });
    const again = await add();
    expect(again.status).toBe(409);
    expect(typeof again.body.code).toBe('string');
  });
});

describe('RF requests: an answer always goes through the request', () => {
  it('a discount asked on the device, on a bill that then grew, cannot be approved by the old discount route', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/discount-request`)
      .set(v.as(waiter.token))
      .send({ type: 'PERCENTAGE', value: 50, reason: 'RF probe' });
    expect(ask.status).toBe(201);
    await http()
      .post(`/api/pos/orders/${o.orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: dish, quantity: 5 });
    const old = await http()
      .post(`/api/pos/discounts/${ask.body.payload.discountId}/approve`)
      .set(v.as(supervisor.token))
      .send({});
    // control: the route exists and the supervisor holds its right (a 404 or 403 proves nothing)
    expect([404, 403]).not.toContain(old.status);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } });
    expect(String(order.discount)).toBe('0');
  });

  it('a void asked on a line that was then moved to another table is closed as stale, never left waiting', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 2]]);
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void-request`)
      .set(v.as(waiter.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false, quantity: 1 });
    expect(ask.status).toBe(201);
    const to = await table();
    const mv = await http()
      .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/move`)
      .set(v.as(supervisor.token))
      .send({ toTableId: to });
    expect(mv.status).toBeLessThan(300); // control: the whole line left this bill
    const ans = await http()
      .post(`/api/approval-requests/${ask.body.id}/decide`)
      .set(v.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    expect(ans.status).toBe(409);
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: ask.body.id } });
    expect(req.status).not.toBe('PENDING');
  });
});
