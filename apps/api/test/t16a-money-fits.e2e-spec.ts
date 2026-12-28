// T16A part 0: money fits. The drawn full house sells UGX 290,049,000 in one night; a bill, a till
// count, a shift total and a pay run of that size are written and read back whole. No money column
// narrower than numeric(18,2) is left. Fictional cast only; passwords and PINs are made at run time.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

const FULL_HOUSE = '290049000.00';

let w: T2World;
let v: Venue;
let waiter: P;
let cashier: P;
let tillId: string;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T16A money');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [waiter, cashier]);
  const t = await w
    .http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `T16A0-${w.run}`, openingFloat: 50000 });
  if (t.status !== 201) throw new Error(`till ${t.status} ${JSON.stringify(t.body)}`);
  tillId = t.body.id;
});
afterAll(async () => w?.app.close());

describe('the full house fits', () => {
  it('a bill of UGX 290,049,000 is sold, paid in cash, counted, closed into a shift and read back whole', async () => {
    const house = await v.item('T16A the whole house', 290049000);
    const o = await orderWith(w, v, waiter, (await v.table('T16A0')).id, [[house.id, 1]]);
    const pay = await w
      .http()
      .post(`/api/pos/orders/${o.orderId}/close`)
      .set(v.as(cashier.token))
      .send({ payments: [{ method: 'CASH', amount: FULL_HOUSE }] });
    expect(pay.status).toBe(200);

    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } });
    expect(order.total.toFixed(2)).toBe(FULL_HOUSE);
    expect(order.subtotal.toFixed(2)).toBe(FULL_HOUSE);
    const payment = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    expect(payment.amount.toFixed(2)).toBe(FULL_HOUSE);

    // the till count: float 50,000 + the night
    const count = await w
      .http()
      .post(`/api/tills/${tillId}/reconcile`)
      .set(v.as(cashier.token))
      .send({ countedCash: 290099000 });
    expect(count.status).toBe(200);
    const till = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: tillId } });
    expect(till.countedCash!.toFixed(2)).toBe('290099000.00');
    expect(till.expectedCash.toFixed(2)).toBe('290099000.00');

    // the shift total
    const shift = await w.prisma.shift.findFirstOrThrow({
      where: { branchId: v.B, status: 'OPEN', openedById: cashier.userId },
    });
    const close = await w
      .http()
      .post(`/api/shifts/${shift.id}/close`)
      .set(v.as(cashier.token))
      .send({});
    expect([200, 201]).toContain(close.status);
    const summary = await w.prisma.shiftCloseSummary.findFirstOrThrow({
      where: { shiftId: shift.id },
    });
    expect(summary.grossSales.toFixed(2)).toBe(FULL_HOUSE);
    expect(summary.cashSales.toFixed(2)).toBe(FULL_HOUSE);
  });

  it('a pay run of UGX 290,049,000 is written and read back whole', async () => {
    const run = await w.prisma.payRun.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `T16A full house ${w.run}`,
        periodStart: new Date('2026-12-01'),
        periodEnd: new Date('2026-12-31'),
        builtById: cashier.userId,
        grossTotal: FULL_HOUSE,
        netTotal: '290048999.99',
      },
    });
    const back = await w.prisma.payRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(back.grossTotal.toFixed(2)).toBe(FULL_HOUSE);
    expect(back.netTotal.toFixed(2)).toBe('290048999.99');
  });
});

describe('no money column is narrower than numeric(18,2)', () => {
  // What is left at two decimals and fewer than 18 digits is a score, a rating or a percentage.
  const NOT_MONEY = /(score|rating|pct|percent|penalty|percentile|multiplier|_rate|^rate)$/;

  it('lists every numeric(p,2) column with p < 18, and each one is not money', async () => {
    const rows = await w.prisma.$queryRaw<{ table_name: string; column_name: string; p: number }[]>`
      SELECT table_name, column_name, numeric_precision AS p
      FROM information_schema.columns
      WHERE table_schema = 'public' AND data_type = 'numeric'
        AND numeric_scale = 2 AND numeric_precision < 18
      ORDER BY table_name, column_name`;
    const money = rows.filter((r) => !NOT_MONEY.test(r.column_name));
    // printed so the report can list them
    console.log(
      `numeric(p<18,2) columns left: ${rows.length}\n` +
        rows.map((r) => `  ${r.table_name}.${r.column_name} numeric(${r.p},2)`).join('\n'),
    );
    expect(money).toEqual([]);
    expect(rows.length).toBeGreaterThan(0); // the query sees columns at all
  });
});
