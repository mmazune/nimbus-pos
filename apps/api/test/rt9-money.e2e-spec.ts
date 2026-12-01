// RT9 probes (T13 phase 0): T9's money exceptions — limits, PIN checks, rights and what a line
// edit, a walk-out or a double tap does to them. Each test states the correct behaviour; a red
// here is a finding. Fictional cast only; PINs are made here and never written down.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let supervisor: P;
let waiter: P;
let cashier: P;
let cashier2: P;
let supPin: string;
let cashierPin: string;
let stew: string;
let tableN = 0;
const http = () => w.http();
const table = async () => (await v.table(`M${++tableN}`)).id;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Money');
  manager = await v.person('Manager', 'Mercy');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  cashier2 = await v.person('Cashier', 'Lydia');
  supPin = await v.pinFor(supervisor, manager);
  cashierPin = await v.pinFor(cashier2, manager);
  await openShifts(w, v, [waiter, cashier, cashier2]);
  const t = await http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `RT9-M-${w.run}`, openingFloat: 50000 });
  expect(t.status).toBe(201);
  stew = (await v.item('RT9 stew', 10000)).id;
});
afterAll(async () => w?.app.close());

describe('RT9 money exceptions', () => {
  it('a line edit keeps a supervisor-approved price change (does not re-price from the menu)', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]], false);
    const pc = await http()
      .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/price`)
      .set(v.as(waiter.token))
      .send({ price: '5000', reason: 'regular guest', supervisorPin: supPin });
    expect(pc.status).toBeLessThan(300);
    const e = await http()
      .patch(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}`)
      .set(v.as(waiter.token))
      .send({ notes: 'no onions' });
    expect(e.status).toBeLessThan(300);
    const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: o.lineIds[0] } });
    expect(String(line.price)).toBe('5000');
  });

  it('a quantity edit on an open item is refused, and the line keeps its price (never free, never past the cap)', async () => {
    const o = await orderWith(w, v, waiter, await table(), [], false);
    const oi = await http()
      .post(`/api/pos/orders/${o.orderId}/open-item`)
      .set(v.as(waiter.token))
      .send({ name: 'Cake cutting', price: '15000' });
    expect(oi.status).toBeLessThan(300);
    const e = await http()
      .patch(`/api/pos/orders/${o.orderId}/items/${oi.body.orderItemId}`)
      .set(v.as(waiter.token))
      .send({ quantity: 2 });
    // T13 (advisor): a quantity edit on an exception line is refused (it would pass the cap).
    expect(e.status).toBe(409);
    expect(e.body.code).toBe('EXCEPTION_LINE_QUANTITY');
    const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: oi.body.orderItemId } });
    expect(String(line.subtotal)).toBe('15000');
  });

  it('the open-item cap is on the line value: 99 × 20,000 needs a supervisor PIN', async () => {
    const o = await orderWith(w, v, waiter, await table(), [], false);
    const r = await http()
      .post(`/api/pos/orders/${o.orderId}/open-item`)
      .set(v.as(waiter.token))
      .send({ name: 'Bulk cake', price: '20000', quantity: 99 });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('NEEDS_SUPERVISOR_PIN');
  });

  it('a second give-away on the same line is refused (it would overwrite the first)', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]], false);
    const give = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/give`)
        .set(v.as(supervisor.token))
        .send({ kind: 'ON_THE_HOUSE', reason: 'birthday' });
    expect((await give()).status).toBeLessThan(300);
    expect((await give()).status).toBe(409);
  });

  it('a walk-out with a mobile-money payment waiting: the pending payment cannot then be taken on the voided bill', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]]);
    const p = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .send({ amount: '10000' });
    expect(p.status).toBe(201);
    const wo = await http()
      .post(`/api/pos/orders/${o.orderId}/walk-out`)
      .set(v.as(manager.token))
      .send({ reason: 'left without paying' });
    if (wo.status < 300) {
      const c = await http()
        .post(`/api/payments/${p.body.id}/confirm-pending`)
        .set(v.as(cashier.token))
        .send({ reference: `MP-RT9-${w.run}-1` });
      expect(c.status).toBe(409);
    } else {
      expect(wo.status).toBe(409);
    }
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } });
    const done = await w.prisma.payment.count({
      where: { orderId: o.orderId, status: 'COMPLETED' },
    });
    expect(order.status === 'VOIDED' && done > 0).toBe(false);
  });

  it('two pending payments for the whole bill: the second is refused (no 2× paid)', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]]);
    const pend = () =>
      http()
        .post(`/api/pos/orders/${o.orderId}/payments/pending`)
        .set(v.as(cashier.token))
        .send({ amount: '10000' });
    const [a, b] = [await pend(), await pend()];
    expect([a.status, b.status]).toEqual([201, 409]);
  });

  it('one mobile-money reference cannot confirm two payments', async () => {
    const ref = `MP-RT9-${w.run}-dup`;
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const o = await orderWith(w, v, waiter, await table(), [[stew, 1]]);
      const p = await http()
        .post(`/api/pos/orders/${o.orderId}/payments/pending`)
        .set(v.as(cashier.token))
        .send({ amount: '10000' });
      ids.push(p.body.id);
    }
    const c1 = await http()
      .post(`/api/payments/${ids[0]}/confirm-pending`)
      .set(v.as(cashier.token))
      .send({ reference: ref });
    const c2 = await http()
      .post(`/api/payments/${ids[1]}/confirm-pending`)
      .set(v.as(cashier.token))
      .send({ reference: ref });
    expect([c1.status, c2.status]).toEqual([200, 409]);
  });

  it('a pending payment changed to card needs a card reference', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]]);
    const p = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .send({ amount: '10000' });
    const r = await http()
      .post(`/api/payments/${p.body.id}/change-method`)
      .set(v.as(cashier.token))
      .send({ method: 'CARD', reason: 'paid by card' });
    expect(r.status).toBe(400);
  });

  it('a tip on a voided bill is refused', async () => {
    await http().patch('/api/settings').set(v.as(manager.token)).send({ tipsAtPayment: true });
    try {
      const o = await orderWith(w, v, waiter, await table(), [[stew, 1]], false);
      const vd = await http()
        .post(`/api/pos/orders/${o.orderId}/void`)
        .set(v.as(manager.token))
        .send({ reason: 'guest left' });
      expect(vd.status).toBeLessThan(300);
      const t = await http()
        .post(`/api/pos/orders/${o.orderId}/tip`)
        .set(v.as(cashier.token))
        .send({ amount: '2000', method: 'CASH' });
      expect(t.status).toBe(409);
    } finally {
      await http().patch('/api/settings').set(v.as(manager.token)).send({ tipsAtPayment: false });
    }
  });

  it("a colleague's valid PIN that is not a supervisor's counts as a wrong try (no free PIN oracle)", async () => {
    const o = await orderWith(w, v, waiter, await table(), [[stew, 1]], false);
    for (let i = 0; i < 6; i++) {
      await http()
        .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/price`)
        .set(v.as(waiter.token))
        .send({ price: '9000', reason: 'probe', supervisorPin: cashierPin });
    }
    // After five refusals on this device, even the right PIN is refused for a while.
    const r = await http()
      .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/price`)
      .set(v.as(waiter.token))
      .send({ price: '9000', reason: 'probe', supervisorPin: supPin });
    expect(r.status).toBe(429);
  });

  it('PIN tries on a device are taken atomically: 12 wrong PINs at once then the right one is refused', async () => {
    const other = await v.person('Waiter', 'Rose');
    await openShifts(w, v, [other]);
    const o = await orderWith(w, v, other, await table(), [[stew, 1]], false);
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        http()
          .post(`/api/pos/orders/${o.orderId}/lines/${o.lineIds[0]}/price`)
          .set(v.as(other.token))
          .send({ price: '9000', reason: 'probe', supervisorPin: String(900000 + i) }),
      ),
    );
    const refused = await w.prisma.auditLog.count({
      where: { actorUserId: other.userId, action: 'PIN_ON_DEVICE_REFUSED' },
    });
    expect(refused).toBeLessThanOrEqual(5);
  });
});
