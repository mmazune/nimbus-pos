// J1: what the join made strict (RF S16), and what T14 asked of the API (phase 3), each written
// red first. Fictional cast only; phones never; no secret is printed.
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
const table = async () => (await v.table(`J1J${++n}`)).id;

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
          ...(method === 'CASH' ? {} : { transactionId: `J1-${method}-${w.run}-${++n}` }),
        },
      ],
    });
  if (c.status !== 200) throw new Error(`close ${c.status} ${JSON.stringify(c.body)}`);
  const p = await w.prisma.payment.findFirstOrThrow({
    where: { orderId: o.orderId, status: 'COMPLETED' },
  });
  return { orderId: o.orderId, paymentId: p.id };
}

const refund = (
  orderId: string,
  paymentId: string,
  amount: number | string,
  extra = {},
  by = supervisor,
) =>
  http()
    .post(`/api/pos/orders/${orderId}/refunds`)
    .set(v.as(by.token))
    .send({ paymentId, amount, reason: 'J1 probe', ...extra });

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'J1 join');
  manager = await v.person('Manager', 'Mercy');
  supervisor = await v.person('Supervisor', 'Nakato');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [waiter, cashier, supervisor]);
  dish = (await v.item('J1 matooke', 10000)).id;
  const t = await http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `J1J-${w.run}`, openingFloat: 50000 });
  if (t.status !== 201) throw new Error(`till ${t.status} ${JSON.stringify(t.body)}`);
});
afterAll(async () => w?.app.close());

describe('RF S16 strict (J1): a mobile-money refund is done only when its reference is typed', () => {
  it('without a reference it stays PENDING, is listed in Money to send back, and completes when the reference is typed', async () => {
    const a = await paid('MOMO', 10000);
    const r = await refund(a.orderId, a.paymentId, 10000);
    expect(r.status).toBe(201);
    expect([r.body.status, r.body.needs]).toEqual(['PENDING', 'REFERENCE']);
    // nothing has gone back yet: the payment is still COMPLETED, not REFUNDED
    expect((await w.prisma.payment.findUniqueOrThrow({ where: { id: a.paymentId } })).status).toBe(
      'COMPLETED',
    );
    const list = await http()
      .get('/api/pos/refunds/awaiting-reference')
      .set(v.as(supervisor.token));
    expect(list.status).toBe(200);
    expect(list.body.map((x: { id: string }) => x.id)).toContain(r.body.id);
    // a waiter may not read it (no refund right)
    expect(
      (await http().get('/api/pos/refunds/awaiting-reference').set(v.as(waiter.token))).status,
    ).toBe(403);

    const done = await http()
      .post(`/api/pos/refunds/${r.body.id}/reference`)
      .set(v.as(supervisor.token))
      .send({ reference: 'MM-J1-0001' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('COMPLETED');
    const row = await w.prisma.refund.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(row.metadata).toEqual(
      expect.objectContaining({ reference: 'MM-J1-0001', awaitingReference: false }),
    );
    expect((await w.prisma.payment.findUniqueOrThrow({ where: { id: a.paymentId } })).status).toBe(
      'REFUNDED',
    );
    const after = await http()
      .get('/api/pos/refunds/awaiting-reference')
      .set(v.as(supervisor.token));
    expect(after.body.map((x: { id: string }) => x.id)).not.toContain(r.body.id);
    // typed again: refused in plain words, nothing changes
    const again = await http()
      .post(`/api/pos/refunds/${r.body.id}/reference`)
      .set(v.as(supervisor.token))
      .send({ reference: 'MM-J1-0002' });
    expect([again.status, again.body.code]).toEqual([409, 'REFUND_NOT_AWAITING_REFERENCE']);
    // a reference over 64 characters is refused
    const b = await paid('MOMO', 10000);
    expect((await refund(b.orderId, b.paymentId, 1000, { reference: 'x'.repeat(65) })).status).toBe(
      400,
    );
  });

  it('with its reference a mobile-money refund is COMPLETED at once; a cash refund is unchanged', async () => {
    const a = await paid('MOMO', 10000);
    const r = await refund(a.orderId, a.paymentId, 4000, { reference: 'MM-J1-0003' });
    expect([r.status, r.body.status]).toEqual([201, 'COMPLETED']);
    const c = await paid('CASH', 10000);
    const rc = await refund(c.orderId, c.paymentId, 1000);
    expect([rc.status, rc.body.status]).toEqual([201, 'COMPLETED']);
  });

  it('money that was never sent comes off the list with a reason, and the bill can be refunded again', async () => {
    const a = await paid('MOMO', 10000);
    const r = await refund(a.orderId, a.paymentId, 10000);
    expect([r.status, r.body.status, r.body.needs]).toEqual([201, 'PENDING', 'REFERENCE']);
    // the whole bill is held by the waiting refund: a second one is refused
    expect((await refund(a.orderId, a.paymentId, 1000)).status).toBeGreaterThanOrEqual(400);
    // a waiter may not take it off
    expect(
      (
        await http()
          .post(`/api/pos/refunds/${r.body.id}/not-sent`)
          .set(v.as(waiter.token))
          .send({ reason: 'The guest left before it was sent' })
      ).status,
    ).toBe(403);
    // a reason is needed
    expect(
      (
        await http()
          .post(`/api/pos/refunds/${r.body.id}/not-sent`)
          .set(v.as(supervisor.token))
          .send({ reason: '' })
      ).status,
    ).toBe(400);
    const off = await http()
      .post(`/api/pos/refunds/${r.body.id}/not-sent`)
      .set(v.as(supervisor.token))
      .send({ reason: 'The guest left before it was sent' });
    expect([off.status, off.body.status]).toEqual([200, 'DECLINED']);
    const list = await http()
      .get('/api/pos/refunds/awaiting-reference')
      .set(v.as(supervisor.token));
    expect(list.body.map((x: { id: string }) => x.id)).not.toContain(r.body.id);
    expect((await w.prisma.payment.findUniqueOrThrow({ where: { id: a.paymentId } })).status).toBe(
      'COMPLETED',
    );
    const audit = await w.prisma.auditLog.findFirst({
      where: { entityId: r.body.id, action: 'REFUND_NOT_SENT' },
    });
    expect(audit).not.toBeNull();
    // taken off twice: refused in words, nothing changes
    const again = await http()
      .post(`/api/pos/refunds/${r.body.id}/not-sent`)
      .set(v.as(supervisor.token))
      .send({ reason: 'Again' });
    expect([again.status, again.body.code]).toEqual([409, 'REFUND_NOT_AWAITING_REFERENCE']);
    // the bill is free to refund again
    expect((await refund(a.orderId, a.paymentId, 2000, { reference: 'MM-J1-0004' })).status).toBe(
      201,
    );
  });
});

describe('S1 way out (J1): stopping a pending payment says why it cannot when it is not pending', () => {
  it('a second stop is refused with PAYMENT_NOT_PENDING', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 1]]);
    const p = await http()
      .post(`/api/pos/orders/${o.orderId}/payments/pending`)
      .set(v.as(cashier.token))
      .send({ amount: '10000' });
    expect(p.status).toBeLessThan(300);
    const first = await http()
      .post(`/api/payments/${p.body.id}/cancel-pending`)
      .set(v.as(manager.token))
      .send({ reason: 'The guest phone never paid' });
    expect(first.status).toBeLessThan(300);
    const second = await http()
      .post(`/api/payments/${p.body.id}/cancel-pending`)
      .set(v.as(manager.token))
      .send({ reason: 'The guest phone never paid' });
    expect([second.status, second.body.code]).toEqual([409, 'PAYMENT_NOT_PENDING']);
  });
});

describe('Letting a person in (J1 phase 4): a new person without their job part is refused, not a crash', () => {
  it('POST /hr/frontline-staff/onboard without `employee` answers 400; with it, 201', async () => {
    const body = {
      firstName: 'Halima',
      lastName: `J1${w.run}`,
      phone: '+256700000431',
      roleName: 'Waiter',
    };
    const bare = await http()
      .post('/api/hr/frontline-staff/onboard')
      .set(v.as(manager.token))
      .send(body);
    expect(bare.status).toBe(400);
    const whole = await http()
      .post('/api/hr/frontline-staff/onboard')
      .set(v.as(manager.token))
      .send({ ...body, employee: { hireDate: '2026-12-27', employmentType: 'CASUAL' } });
    expect(whole.status).toBe(201);
  });
});

describe('T14 asked (J1 phase 3): CreateRefundDto.amount accepts a string', () => {
  it('a refund of "2500" (a decimal string) is taken as 2,500 exactly', async () => {
    const c = await paid('CASH', 10000);
    const r = await refund(c.orderId, c.paymentId, '2500');
    expect(r.status).toBe(201);
    expect(String(r.body.amount)).toBe('2500');
    const bad = await refund(c.orderId, c.paymentId, '25.555');
    expect(bad.status).toBe(400);
    const neg = await refund(c.orderId, c.paymentId, '-1');
    expect(neg.status).toBe(400);
  });
});

describe('T14 asked (J1 phase 3): a print job carries its bill number, version and total', () => {
  it('the queue shows which bill the paper was, its version and its total', async () => {
    const o = await orderWith(w, v, waiter, await table(), [[dish, 2]]);
    const p1 = await http()
      .post(`/api/pos/orders/${o.orderId}/bill/print`)
      .set(v.as(waiter.token))
      .send({});
    expect(p1.status).toBe(201);
    const q = await http().get('/api/print-jobs?station=BILL').set(v.as(waiter.token));
    expect(q.status).toBe(200);
    const job = q.body.data.find((j: { orderId: string }) => j.orderId === o.orderId);
    const bill = await w.prisma.billPrint.findFirstOrThrow({
      where: { orderId: o.orderId },
      orderBy: { version: 'desc' },
    });
    expect({ billNumber: job.billNumber, version: job.version, total: job.total }).toEqual({
      billNumber: bill.billNumber,
      version: 1,
      total: '20000.00',
    });
  });
});

describe('T14 asked (J1 phase 3): a second open order on an occupied table is refused unless it is a second bill', () => {
  it('a new order on a table with an open bill answers 409 TABLE_HAS_OPEN_ORDER; a split onto a second bill still works', async () => {
    const t = await table();
    const first = await orderWith(
      w,
      v,
      waiter,
      t,
      [
        [dish, 1],
        [dish, 1],
      ],
      false,
    );
    const again = await http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t });
    expect([again.status, again.body.code]).toEqual([409, 'TABLE_HAS_OPEN_ORDER']);
    expect(
      await w.prisma.order.count({
        where: { tableId: t, status: { notIn: ['CLOSED', 'VOIDED'] } },
      }),
    ).toBe(1);
    // the second bill: lines split onto their own order on the same table (the supervisor's)
    const split = await http()
      .post(`/api/pos/orders/${first.orderId}/split-items`)
      .set(v.as(supervisor.token))
      .send({ items: [{ orderItemId: first.lineIds[1], quantity: 1 }] });
    expect(split.status).toBe(200);
    expect(
      await w.prisma.order.count({
        where: { tableId: t, status: { notIn: ['CLOSED', 'VOIDED'] } },
      }),
    ).toBe(2);
    // the person says it is a second bill: a new order opens beside the open ones
    const said = await http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t, secondBill: true });
    expect(said.status).toBe(201);
    expect(
      await w.prisma.order.count({
        where: { tableId: t, status: { notIn: ['CLOSED', 'VOIDED'] } },
      }),
    ).toBe(3);
    // control: once the table is free again, a new order opens
    const free = await table();
    expect(
      (
        await http()
          .post('/api/pos/orders')
          .set(v.as(waiter.token))
          .send({ serviceType: 'DINE_IN', tableId: free })
      ).status,
    ).toBe(201);
  });
});

describe("T14 asked (J1 phase 3): a reservation's day is the branch's business day", () => {
  it('a booking at 01:30 belongs to the business day before (the day ends at 05:00)', async () => {
    await w.prisma.branch.update({ where: { id: v.B }, data: { timezone: 'Africa/Kampala' } });
    const day = new Date(Date.now() + 10 * 24 * 3600_000).toISOString().slice(0, 10);
    const next = new Date(Date.parse(`${day}T00:00:00Z`) + 24 * 3600_000)
      .toISOString()
      .slice(0, 10);
    const r = await http()
      .post('/api/reservations')
      .set(v.as(manager.token))
      .send({ customerName: 'J1 Late Party', partySize: 2, reservationAt: `${next}T01:30` });
    expect(r.status).toBe(201);
    const onDay = await http().get(`/api/reservations?date=${day}`).set(v.as(manager.token));
    const onNext = await http().get(`/api/reservations?date=${next}`).set(v.as(manager.token));
    const ids = (b: any) =>
      (Array.isArray(b) ? b : (b.data ?? [])).map((x: { id: string }) => x.id);
    expect([ids(onDay.body).includes(r.body.id), ids(onNext.body).includes(r.body.id)]).toEqual([
      true,
      false,
    ]);
    // control: a booking at 19:00 on the next day is on the next day
    const evening = await http()
      .post('/api/reservations')
      .set(v.as(manager.token))
      .send({ customerName: 'J1 Evening Party', partySize: 2, reservationAt: `${next}T19:00` });
    expect(evening.status).toBe(201);
    const onNext2 = await http().get(`/api/reservations?date=${next}`).set(v.as(manager.token));
    expect(ids(onNext2.body)).toContain(evening.body.id);
  });
});

describe('T14 asked (J1 phase 3): the seating moves and split take an Idempotency-Key', () => {
  it('moving a table twice with one key moves it once and answers the second as the first', async () => {
    const from = await table();
    const to = await table();
    await orderWith(w, v, waiter, from, [[dish, 1]]);
    const key = `j1-move-${w.run}`;
    // moving a table is the supervisor's (pos:order:transfer)
    const first = await http()
      .post(`/api/tables/${from}/move`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send({ toTableId: to });
    const second = await http()
      .post(`/api/tables/${from}/move`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send({ toTableId: to });
    expect(first.status).toBe(200);
    // without a key the second move would be refused (nothing is left on the first table)
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    // control: a new key really runs again, and is refused
    const third = await http()
      .post(`/api/tables/${from}/move`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', `${key}-b`)
      .send({ toTableId: to });
    expect(third.status).toBeGreaterThanOrEqual(400);
  });

  it('a split by guest sent twice with one key splits once', async () => {
    const t = await table();
    const o = await orderWith(w, v, waiter, t, [], false);
    // two guests on the bill
    for (const guest of [1, 2]) {
      const add = await http()
        .post(`/api/pos/orders/${o.orderId}/items`)
        .set(v.as(waiter.token))
        .send({ menuItemId: dish, quantity: 1, guest });
      expect(add.status).toBe(201);
    }
    const key = `j1-split-${w.run}`;
    const first = await http()
      .post(`/api/pos/orders/${o.orderId}/split-by-guest`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send({});
    const second = await http()
      .post(`/api/pos/orders/${o.orderId}/split-by-guest`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send({});
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    const children = await w.prisma.order.count({ where: { splitFromOrderId: o.orderId } });
    expect(children).toBe(1);
    expect((first.body.children ?? []).length).toBe(1);
  });

  it('a refund sent twice with one key refunds once', async () => {
    const c = await paid('CASH', 10000);
    const key = `j1-refund-${w.run}`;
    const body = { paymentId: c.paymentId, amount: 1000, reason: 'J1 double tap' };
    const first = await http()
      .post(`/api/pos/orders/${c.orderId}/refunds`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send(body);
    const second = await http()
      .post(`/api/pos/orders/${c.orderId}/refunds`)
      .set(v.as(supervisor.token))
      .set('Idempotency-Key', key)
      .send(body);
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.body.id).toBe(first.body.id);
    expect(await w.prisma.refund.count({ where: { paymentId: c.paymentId } })).toBe(1);
  });
});
