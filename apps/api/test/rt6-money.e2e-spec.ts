// RT6 review probes (phase 0 of T9) — approvals, refunds, till sign-off (review step 5).
// Each test states the CORRECT behaviour, so it fails while the fault named in
// docs/reviews/t6-engines-2.md is there. Fictional cast; PINs made through the real setup path.
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee, givePin, paidOrder } from './support/t6-helpers';
import { businessDayOf, sameBusinessDay } from '../src/modules/approval-requests/business-day';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let cashier: Staff;
let supervisor: Staff;
let supervisor2: Staff;
let manager: Staff;
let waiter: Staff;
let supPin: string;
let itemId: string;
let tableId: string;
const PRICE = 50000;

async function openTill(token: string, code: string) {
  await ensureShift(w, token);
  const r = await w
    .http()
    .post('/api/tills/open')
    .set(w.as(token))
    .send({ tillCode: code, openingFloat: 50000 });
  if (r.status !== 201) throw new Error(`till open gave ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.id as string;
}

beforeAll(async () => {
  w = await bootWorld();
  cashier = await makeEmployee(w, 'Cashier', 'Asha');
  supervisor = await makeEmployee(w, 'Supervisor', 'Bosco');
  supervisor2 = await makeEmployee(w, 'Supervisor', 'Cissy');
  manager = await makeEmployee(w, 'Manager', 'Dembe');
  waiter = await makeEmployee(w, 'Waiter', 'Esther');
  supPin = await givePin(w, supervisor.userId);
  itemId = (await makeItem(w, 'RT6 Platter', PRICE, 'KITCHEN')).id;
  tableId = (await makeTable(w, 'RT6M')).id;
  await ensureShift(w, waiter.token);
  await ensureShift(w, cashier.token);
});
afterAll(async () => w?.app.close());

describe('R1/R4 refunds: two at once never return more than was paid', () => {
  it('R1: two same-day refunds of 30,000 on a 50,000 payment, sent at once — at most 50,000 back', async () => {
    const { orderId, paymentId } = await paidOrder(
      w,
      waiter.token,
      cashier.token,
      tableId,
      itemId,
      PRICE,
    );
    const send = () =>
      w
        .http()
        .post(`/api/pos/orders/${orderId}/refunds`)
        .set(w.as(manager.token))
        .send({ paymentId, amount: 30000, reason: 'RT6 race' });
    const res = await Promise.all([send(), send(), send()]);
    const ok = res.filter((r) => r.status === 201);
    const refunds = await w.prisma.refund.findMany({ where: { paymentId } });
    const total = refunds.reduce((s, r) => s + Number(r.amount), 0);
    expect(ok.length).toBe(1);
    expect(total).toBeLessThanOrEqual(PRICE);
  });

  it('R4: a payment refunded in full by two refunds at once is marked REFUNDED', async () => {
    const { orderId, paymentId } = await paidOrder(
      w,
      waiter.token,
      cashier.token,
      tableId,
      itemId,
      PRICE,
    );
    const send = () =>
      w
        .http()
        .post(`/api/pos/orders/${orderId}/refunds`)
        .set(w.as(manager.token))
        .send({ paymentId, amount: 25000, reason: 'RT6 halves' });
    const res = await Promise.all([send(), send()]);
    expect(res.map((r) => r.status).sort()).toEqual([201, 201]);
    const p = await w.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(p.status).toBe('REFUNDED');
  });
});

describe('Refund by business day (step 5)', () => {
  it('the business-day hour and midnight fall where the venue says (endsHour 5, Kampala)', () => {
    // 23:30 Kampala and 00:30 the next calendar day: the same business day.
    expect(
      sameBusinessDay(new Date('2026-12-01T20:30:00Z'), new Date('2026-12-01T21:30:00Z'), 5),
    ).toBe(true);
    // 04:59 and 05:00 Kampala: different business days.
    expect(
      sameBusinessDay(new Date('2026-12-02T01:59:00Z'), new Date('2026-12-02T02:00:00Z'), 5),
    ).toBe(false);
    expect(businessDayOf(new Date('2026-12-02T01:59:00Z'), 5)).toBe('2026-12-01');
    expect(businessDayOf(new Date('2026-12-02T02:00:00Z'), 5)).toBe('2026-12-02');
  });

  it('[emulation] a supervisor refunds a bill paid one minute after the last 05:00 at once, and one paid one minute before it waits for a manager', async () => {
    const now = new Date();
    // The last 05:00 Kampala (02:00 UTC) at or before now.
    const boundary = new Date(now);
    boundary.setUTCHours(2, 0, 0, 0);
    if (boundary > now) boundary.setUTCDate(boundary.getUTCDate() - 1);
    const results: string[] = [];
    for (const offsetMin of [-1, +1]) {
      const at = new Date(boundary.getTime() + offsetMin * 60_000);
      if (at > now) continue; // the minute after has not happened yet
      const { orderId, paymentId } = await paidOrder(
        w,
        waiter.token,
        cashier.token,
        tableId,
        itemId,
        PRICE,
      );
      // T16B 0h: the bill's day is planted with its moment (the house day decides, not the clock).
      const tradingDay = new Date(at.getTime() - 2 * 3600_000).toISOString().slice(0, 10);
      await w.prisma.payment.update({
        where: { id: paymentId },
        data: { createdAt: at, tradingDay },
      });
      const r = await w
        .http()
        .post(`/api/pos/orders/${orderId}/refunds`)
        .set(w.as(supervisor.token))
        .send({ paymentId, amount: 1000, reason: 'RT6 day line' });
      expect(r.status).toBe(201);
      results.push(`${offsetMin}:${r.body.status}`);
    }
    expect(results[0]).toBe('-1:PENDING');
    if (results[1]) expect(results[1]).toBe('1:COMPLETED');
  });
});

describe('Till sign-off (step 5)', () => {
  it('a difference exactly at the limit (10,000) closes without a sign-off; one shilling above needs one', async () => {
    const t1 = await openTill(cashier.token, `RT6-L-${w.run}`);
    const at = await w
      .http()
      .post(`/api/tills/${t1}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 40000, varianceReason: 'exactly at the limit' });
    expect(at.status).toBe(200);
    expect(at.body.signOff.required).toBe(false);
    const t2 = await openTill(cashier.token, `RT6-L2-${w.run}`);
    const above = await w
      .http()
      .post(`/api/tills/${t2}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 39999, varianceReason: 'one shilling over the limit' });
    expect(above.status).toBe(200);
    expect(above.body.signOff.required).toBe(true);
  });

  it("R6: the till's own operator cannot sign off the shortage on their own till", async () => {
    const till = await openTill(supervisor.token, `RT6-OP-${w.run}`);
    const r = await w
      .http()
      .post(`/api/tills/${till}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 20000, varianceReason: 'counted by the cashier' });
    expect(r.status).toBe(200);
    expect(r.body.signOff.required).toBe(true);
    const reqId = r.body.signOff.approvalRequestId;
    const self = await w
      .http()
      .post(`/api/approval-requests/${reqId}/decide`)
      .set(w.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    expect(self.status).toBe(403);
  });

  it('R7: a declined count does not leave two open sessions on one till code', async () => {
    const code = `RT6-DC-${w.run}`;
    const till = await openTill(cashier.token, code);
    const r = await w
      .http()
      .post(`/api/tills/${till}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 10000, varianceReason: 'short' });
    const reqId = r.body.signOff.approvalRequestId;
    // While the count waits, someone opens the same drawer code again.
    const again = await w
      .http()
      .post('/api/tills/open')
      .set(w.as(supervisor2.token))
      .send({ tillCode: code, openingFloat: 50000 });
    await w
      .http()
      .post(`/api/approval-requests/${reqId}/decide`)
      .set(w.as(supervisor.token))
      .send({ decision: 'DECLINE' });
    const open = await w.prisma.tillSession.count({
      where: { branchId: w.branchId, tillCode: code, status: 'OPEN' },
    });
    expect(again.status === 201 ? open : 1).toBeLessThanOrEqual(1);
  });
});

describe('Requests for approval (step 5)', () => {
  let reqId: string;
  beforeAll(async () => {
    const till = await openTill(cashier.token, `RT6-RQ-${w.run}`);
    const r = await w
      .http()
      .post(`/api/tills/${till}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 5000, varianceReason: 'short' });
    reqId = r.body.signOff.approvalRequestId;
  });

  it('R8: a waiter cannot read a till request (it holds the counted and expected cash)', async () => {
    const r = await w.http().get(`/api/approval-requests/${reqId}`).set(w.as(waiter.token));
    expect([403, 404]).toContain(r.status);
  });

  it('R5: ten wrong PINs at once use up the five tries — the right PIN is then refused', async () => {
    const wrong = () =>
      w
        .http()
        .post(`/api/approval-requests/${reqId}/pin`)
        .set(w.as(cashier.token))
        .send({ pin: '90817', decision: 'APPROVE' });
    const codes = (await Promise.all(Array.from({ length: 10 }, wrong))).map((r) => r.status);
    // Each wrong PIN either reached the check (401) or found the tries used (429).
    expect(codes.filter((c) => c === 401).length).toBeLessThanOrEqual(5);
    expect(codes.every((c) => c === 401 || c === 429)).toBe(true);
    const right = await w
      .http()
      .post(`/api/approval-requests/${reqId}/pin`)
      .set(w.as(cashier.token))
      .send({ pin: supPin, decision: 'APPROVE' });
    expect(right.status).toBe(429);
  });

  it('one request answered twice at the same instant (decide and PIN): exactly one wins', async () => {
    // The PIN limit is per device too; the cashier above used theirs up on
    // purpose, so this race is asked from a fresh device (another cashier).
    const asker = await makeEmployee(w, 'Cashier', 'Gloria');
    const till = await openTill(asker.token, `RT6-2X-${w.run}`);
    const r = await w
      .http()
      .post(`/api/tills/${till}/reconcile`)
      .set(w.as(asker.token))
      .send({ countedCash: 5000, varianceReason: 'short' });
    const id = r.body.signOff.approvalRequestId;
    const [a, b] = await Promise.all([
      w
        .http()
        .post(`/api/approval-requests/${id}/decide`)
        .set(w.as(supervisor2.token))
        .send({ decision: 'APPROVE' }),
      w
        .http()
        .post(`/api/approval-requests/${id}/pin`)
        .set(w.as(asker.token))
        .send({ pin: supPin, decision: 'DECLINE' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });
});
