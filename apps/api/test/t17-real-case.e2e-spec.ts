import * as fs from 'fs';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { join } from 'path';
import { Decimal } from '@prisma/client/runtime/library';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { MeasuresService } from '../src/measures/measures.service';
import { JobsService } from '../src/modules/jobs/jobs.service';

/**
 * T17 Done-when 1, the real case: Tapas Downtown on Saturday 26 December 2026, trading until 01:30.
 *
 * Through the API: a bill with four covers paid in cash; a bill printed, then a line taken off
 * after the print (void after print), paid by card; a bill with no covers paid by card; a bill paid
 * by mobile money the cashier did not see (NOT_SEEN). The API takes its time from the database's
 * own clock (an order's day comes from `created_at`, a refund's from a trigger on `completed_at`),
 * so the bills are moved to their Saturday in SQL before the day closes, as the house tests do
 * (t6-approvals); T17-D33.
 *
 *  1. The owner's home for the Saturday = the sales reports = their CSV = the kept totals, to the
 *     shilling; report 1's cash = the home's cash.
 *  2. The manager closes the Saturday; the kept totals are built in the close.
 *  3. Sunday: a line of a Saturday bill is given back (a refund with its lines), on Sunday's day.
 *  4. Someone changes a Saturday payment in raw SQL.
 *  5. Monday 02:00: the nightly comparison. Server A (a second process with the whole API) claims
 *     the run and is killed by its pid in the middle of it; server B takes it over past A's lease.
 *     The run happened once, its checks are written once, and the change is told once.
 *
 * Run three times in a row (Done-when 1): each run is its own fresh venue.
 */
jest.setTimeout(600000);

const SAT = '2026-12-26';
const SUN = '2026-12-27';
const NIGHT = new Date('2026-12-27T23:00:00Z'); // Monday 28 December, 02:00 in Kampala

describe('T17 Done-when 1: Tapas Downtown, Saturday 26 December 2026', () => {
  let w: T2World;
  let v: Venue;
  let owner: P;
  let manager: P;
  let waiter: P;
  let waiter2: P;
  let cashier: P;
  let supervisor: P;
  const bills: string[] = [];
  let measures: MeasuresService;

  /** Moves a bill, its payments and its prints to an hour of a Kampala evening. */
  const moveBill = async (orderId: string, day: string, hhmm: string) => {
    const at = new Date(`${day}T${hhmm}:00+03:00`);
    await w.prisma
      .$executeRaw`UPDATE orders SET trading_day = ${day}, created_at = ${at}, closed_at = CASE WHEN closed_at IS NULL THEN NULL ELSE ${new Date(at.getTime() + 40 * 60_000)}::timestamp END WHERE id = ${orderId}`;
    await w.prisma
      .$executeRaw`UPDATE payments SET trading_day = ${day}, created_at = ${new Date(at.getTime() + 39 * 60_000)}, posted_at = ${new Date(at.getTime() + 39 * 60_000)} WHERE order_id = ${orderId}`;
  };
  const csvSum = (csv: string, col: string) => {
    const [head, ...rows] = csv.trim().split('\n');
    const i = head.split(',').indexOf(col);
    return rows.reduce((s, r) => s.add(new Decimal(r.split(',')[i] || 0)), new Decimal(0));
  };

  beforeAll(async () => {
    assertDisposableEventDb();
    w = await bootWorld();
    v = await freshVenue(w, 'real case');
    await w.prisma.branch.update({
      where: { id: v.B },
      data: { name: `Tapas Downtown (T17 ${w.run})` },
    });
    owner = await v.person('Owner', 'Ama');
    manager = await v.person('Manager', 'Kato');
    waiter = await v.person('Waiter', 'Nakato');
    waiter2 = await v.person('Waiter', 'Mukasa');
    cashier = await v.person('Cashier', 'Okello');
    supervisor = await v.person('Supervisor', 'Achen');
    await openShifts(w, v, [waiter, waiter2, cashier, supervisor]);
    measures = w.app.get(MeasuresService);
  });

  afterAll(async () => {
    await w?.app.close();
  });

  it('the night, the home, the reports, the close, the Sunday refund, the change and the 02:00 check', async () => {
    const tilapia = await v.item('Whole grilled tilapia', 32000);
    const paella = await v.item('Seafood paella', 45000);
    const juice = await v.item('Passion juice', 6000, { station: 'BAR', itemType: 'DRINK' });
    const [t1, t2, t3, t4] = [
      await v.table('S1'),
      await v.table('S2'),
      await v.table('S3'),
      await v.table('S4'),
    ];
    const pay = async (orderId: string, payments: Record<string, unknown>[]) => {
      const r = await w
        .http()
        .post(`/api/pos/orders/${orderId}/close`)
        .set(v.as(cashier.token))
        .send({ payments });
      expect(r.status).toBe(200);
    };
    const total = async (orderId: string) =>
      (await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).total.toFixed(2);

    // A: four covers, tilapia and two juices, cash (19:10).
    const a = await orderWith(w, v, waiter, t1.id, [
      [tilapia.id, 1],
      [juice.id, 2],
    ]);
    expect(
      (
        await w
          .http()
          .post(`/api/pos/orders/${a.orderId}/guests`)
          .set(v.as(waiter.token))
          .send({ count: 4 })
      ).status,
    ).toBe(200);
    await pay(a.orderId, [{ method: 'CASH', amount: await total(a.orderId) }]);
    // B: printed, then a paella taken off after the print (made), the rest by card (22:40).
    const b = await orderWith(w, v, waiter2, t2.id, [
      [paella.id, 2],
      [juice.id, 1],
    ]);
    expect(
      (
        await w
          .http()
          .post(`/api/pos/orders/${b.orderId}/bill/print`)
          .set(v.as(waiter2.token))
          .send({})
      ).status,
    ).toBe(201);
    const off = await w
      .http()
      .post(`/api/pos/orders/${b.orderId}/items/${b.lineIds[0]}/void`)
      .set(v.as(supervisor.token))
      .send({ reason: 'GUEST_COMPLAINT', wasMade: true, quantity: 1 });
    expect(off.status).toBe(200);
    await pay(b.orderId, [{ method: 'CARD', amount: await total(b.orderId), last4: '4417' }]);
    // C: no covers, a tilapia, by card (23:55).
    const c = await orderWith(w, v, waiter, t3.id, [[tilapia.id, 1]]);
    await pay(c.orderId, [{ method: 'CARD', amount: await total(c.orderId), last4: '0921' }]);
    // D: two juices, mobile money the cashier did not see (01:10, after midnight, still Saturday).
    const d = await orderWith(w, v, waiter2, t4.id, [[juice.id, 2]]);
    await pay(d.orderId, [
      {
        method: 'MOMO',
        amount: await total(d.orderId),
        last4: '7781',
        network: 'MTN',
        seen: 'NOT_SEEN',
      },
    ]);
    bills.push(a.orderId, b.orderId, c.orderId, d.orderId);
    await moveBill(a.orderId, SAT, '19:10');
    await moveBill(b.orderId, SAT, '22:40');
    await moveBill(c.orderId, SAT, '23:55');
    await moveBill(d.orderId, SUN, '01:10');
    await w.prisma.$executeRaw`UPDATE orders SET trading_day = ${SAT} WHERE id = ${d.orderId}`;
    await w.prisma
      .$executeRaw`UPDATE payments SET trading_day = ${SAT} WHERE order_id = ${d.orderId}`;
    const momo = await w.prisma.payment.findFirstOrThrow({ where: { orderId: d.orderId } });
    expect(momo).toMatchObject({ status: 'COMPLETED', verificationStatus: 'UNVERIFIED' });

    // 1. The owner's home for the Saturday, beside the sales reports and their CSV.
    const H = v.as(owner.token);
    const home = (await w.http().get(`/api/dash/owner?day=${SAT}`).set(H)).body;
    const q = `from=${SAT}&to=${SAT}`;
    const byItem = (await w.http().get(`/api/report-book/sales-by-item?${q}`).set(H)).body;
    const byItemCsv = (await w.http().get(`/api/report-book/sales-by-item?${q}&format=csv`).set(H))
      .text;
    const byWaiter = (await w.http().get(`/api/report-book/sales-by-waiter?${q}`).set(H)).body;
    const byWaiterCsv = (
      await w.http().get(`/api/report-book/sales-by-waiter?${q}&format=csv`).set(H)
    ).text;
    const day1 = (await w.http().get(`/api/report-book/day?${q}`).set(H)).body;
    const voids = (await w.http().get(`/api/report-book/voids?${q}`).set(H)).body;
    const D = (x: unknown) => new Decimal(String(x ?? 0));
    expect(home.today.orderCount).toBe(4);
    expect(D(home.today.subtotalSales).eq(D(byItem.totals.value))).toBe(true);
    expect(D(byItem.totals.value).eq(csvSum(byItemCsv, 'value'))).toBe(true);
    expect(D(home.today.grossSales).eq(D(byWaiter.totals.net))).toBe(true);
    expect(D(byWaiter.totals.value).eq(csvSum(byWaiterCsv, 'value'))).toBe(true);
    expect(D(home.today.netSales).add(D(home.today.taxTotal)).eq(D(home.today.grossSales))).toBe(
      true,
    );
    expect(D(home.paymentMix.cash).eq(D(day1.totals.paidCash))).toBe(true);
    expect(D(home.paymentMix.card).eq(D(day1.totals.paidCard))).toBe(true);
    expect(D(home.paymentMix.momo).eq(D(day1.totals.paidMobileMoney))).toBe(true);
    // The void after print is one line, at its price, made; it is on report 1 and the voids report.
    expect(voids.totals.lines).toBe(1);
    expect(D(voids.totals.value).eq(D(45000))).toBe(true);
    expect(voids.rows[0]).toMatchObject({ made: 'yes', reason: 'GUEST_COMPLAINT' });
    expect(D(day1.totals.voidValueMade).eq(D(45000))).toBe(true);
    // The bill with no covers is counted as such.
    const ctx = { organizationId: w.orgId, branchId: v.B } as any;
    const f = { from: SAT, to: SAT, branchIds: [v.B] };
    const covers = await measures.figureOf(ctx, 'guests.covers', f);
    expect(D(covers.value).eq(D(4))).toBe(true);
    expect(JSON.stringify(covers.missing)).toMatch(/cover/i);

    // 2. The manager closes the Saturday; the kept totals then answer the same, to the shilling.
    const close = await w.http().post('/api/day-close').set(v.as(manager.token)).send({ day: SAT });
    expect(close.status).toBe(200);
    const kept = await measures.values(
      ctx,
      ['sales.gross', 'sales.net', 'sales.charged', 'money.taken'],
      f,
    );
    const built = await w.prisma.$queryRaw<
      { n: bigint }[]
    >`SELECT count(*) AS n FROM day_totals WHERE branch_id = ${v.B} AND business_day = ${SAT}`;
    expect(Number(built[0].n)).toBeGreaterThan(0);
    expect(kept['sales.gross']!.eq(D(home.today.subtotalSales))).toBe(true);
    expect(kept['sales.net']!.eq(D(home.today.netSales))).toBe(true);
    expect(kept['sales.charged']!.eq(D(home.today.grossSales))).toBe(true);
    const homeAfter = (await w.http().get(`/api/dash/owner?day=${SAT}`).set(H)).body;
    expect(homeAfter.today).toEqual(home.today);

    // 3. Sunday: a juice of bill A is given back; the refund belongs to Sunday, not to Saturday.
    const back = await w
      .http()
      .post(`/api/pos/orders/${a.orderId}/lines/${a.lineIds[1]}/give-back`)
      .set(v.as(manager.token))
      .send({ quantity: 1, reason: 'Warm juice' });
    expect(back.status).toBe(201);
    const sunNoon = new Date(`${SUN}T12:00:00+03:00`);
    await w.prisma
      .$executeRaw`UPDATE refunds SET created_at = ${sunNoon}, completed_at = ${sunNoon} WHERE order_id = ${a.orderId}`;
    const sunRefund = await measures.values(ctx, ['loss.refunds'], {
      from: SUN,
      to: SUN,
      branchIds: [v.B],
    });
    expect(sunRefund['loss.refunds']!.gt(0)).toBe(true);
    const satAfterRefund = await measures.values(ctx, ['sales.charged', 'loss.refunds'], f);
    expect(satAfterRefund['loss.refunds']!.eq(0)).toBe(true);
    expect(satAfterRefund['sales.charged']!.eq(kept['sales.charged']!)).toBe(true);
    expect(
      (await w.http().post('/api/day-close').set(v.as(manager.token)).send({ day: SUN })).status,
    ).toBe(200);

    // 4. Someone changes a Saturday cash payment in raw SQL, behind the API.
    await w.prisma
      .$executeRaw`UPDATE payments SET amount = amount + 1000 WHERE order_id = ${a.orderId}`;

    // 5. Monday 02:00, two servers. The comparison last ran on Sunday at 02:00 (the night of the
    // 26th), so Monday's night is the one due. A claims it and is killed by its pid in the middle.
    const lastNight = new Date(NIGHT.getTime() - 24 * 3600_000);
    await w.prisma.$executeRaw`
      INSERT INTO job_runs (id, job_code, scope_id, org_id, branch_id, due_at, business_day, state, tries, finished_at)
      VALUES (${'jr-real-' + w.run}, 'measures.compare', ${v.B}, ${w.orgId}, ${v.B}, ${lastNight}, ${SAT}, 'DONE', 1, ${lastNight})`;
    const child: ChildProcess = spawn(
      process.execPath,
      ['-r', 'ts-node/register', join(__dirname, 'support', 't17-real-a.ts')],
      {
        cwd: join(__dirname, '..'),
        env: {
          ...process.env,
          TS_NODE_TRANSPILE_ONLY: '1',
          JOBS_RUNNER: 'off',
          T17_AT: NIGHT.toISOString(),
          T17_BRANCH: v.B,
          T17_WORK_MS: '120000',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let out = '';
    const exited = new Promise<number | null>((ok) => child.on('exit', (code) => ok(code)));
    const claimed = await new Promise<string>((ok, no) => {
      const t = setTimeout(() => no(new Error(`server A claimed nothing: ${out}`)), 180_000);
      child.stdout!.on('data', (x) => {
        out += String(x);
        const m = out.match(/CLAIMED (\S+) (\d+)/);
        if (m) {
          clearTimeout(t);
          ok(m[1]);
        }
      });
      child.stderr!.on('data', (x) => (out += String(x)));
    });
    expect(child.pid).toBeGreaterThan(0);
    child.kill('SIGKILL');
    await exited;
    const lease = await w.prisma.$queryRaw<
      { s: number }[]
    >`SELECT lease_seconds AS s FROM jobs WHERE code = 'measures.compare'`;
    const later = new Date(NIGHT.getTime() + (Number(lease[0].s) + 1) * 1000);
    const B = w.app.get(JobsService).serverOf({ server: 'server-B', now: () => later });
    const r = await B.tick(later, { jobCodes: ['measures.compare'], scopeIds: [v.B] });
    expect(r.done).toContain(claimed);
    const runs = await w.prisma.$queryRaw<
      { id: string; state: string; tries: number; claimed_by: string; business_day: string }[]
    >`
      SELECT id, state::text, tries, claimed_by, business_day FROM job_runs
       WHERE job_code = 'measures.compare' AND scope_id = ${v.B} AND due_at = ${NIGHT}`;
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      id: claimed,
      state: 'DONE',
      claimed_by: 'server-B',
      tries: 2,
      business_day: SUN,
    });
    // Its checks were written once, by B, for the closed Saturday.
    const checks = await w.prisma.$queryRaw<{ n: bigint; days: string[]; differ: bigint }[]>`
      SELECT count(*) AS n, array_agg(DISTINCT business_day) AS days, count(*) FILTER (WHERE differs) AS differ
        FROM measure_checks WHERE job_run_id = ${claimed}`;
    expect(checks[0].days).toEqual([SAT]);
    expect(Number(checks[0].differ)).toBeGreaterThan(0);
    // The change is told, once: money.collected on the Saturday does not agree with its kept total.
    const told = await w.prisma.staffAlert.findMany({
      where: { branchId: v.B, kind: 'MEASURES_DIFFER', subjectId: `money.collected@${SAT}` },
    });
    expect(told).toHaveLength(1);
    const again = await B.tick(new Date(later.getTime() + 60_000), {
      jobCodes: ['measures.compare'],
      scopeIds: [v.B],
    });
    expect(again.done).not.toContain(claimed);
    expect(
      await w.prisma.staffAlert.count({
        where: { branchId: v.B, kind: 'MEASURES_DIFFER', subjectId: `money.collected@${SAT}` },
      }),
    ).toBe(1);

    // The proof of this run, appended (three runs make three blocks).
    const dir = path.join(__dirname, '..', '..', '..', 'reports', 'proof', 'T17');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(
      path.join(dir, 'done1_real_case.md'),
      [
        `## Run of ${new Date().toISOString()} (venue ${v.B})`,
        '',
        `- Saturday ${SAT}, four bills: home gross ${home.today.grossSales}, net ${home.today.netSales}, VAT ${home.today.taxTotal}, before VAT and discounts ${home.today.subtotalSales}; cash ${home.paymentMix.cash}, card ${home.paymentMix.card}, mobile money ${home.paymentMix.momo}.`,
        `- Sales by item ${byItem.totals.value} = its CSV ${csvSum(byItemCsv, 'value').toFixed(2)}; sales by waiter net ${byWaiter.totals.net}; report 1 cash ${day1.totals.paidCash}; kept after close: before VAT ${kept['sales.gross']}, net ${kept['sales.net']}, charged ${kept['sales.charged']}.`,
        `- Void after print: ${voids.totals.lines} line, ${voids.totals.value}, made. Covers ${covers.value}; the bill with none is named in what is missing. Mobile money not seen: ${momo.verificationStatus}.`,
        `- Sunday ${SUN} refund ${sunRefund['loss.refunds']} on Sunday; Saturday's refunds stay ${satAfterRefund['loss.refunds']}.`,
        `- 02:00 on Monday: server A (pid ${child.pid}) claimed run ${claimed} and was killed; server B finished it (tries ${runs[0].tries}); ${checks[0].n} checks for ${checks[0].days.join(', ')}, ${checks[0].differ} differ; MEASURES_DIFFER for money.collected@${SAT} told ${told.length} time.`,
        '',
      ].join('\n'),
    );
  });
});
