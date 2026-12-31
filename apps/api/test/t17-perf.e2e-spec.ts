import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { DayTotalsService } from '../src/measures/day-totals.service';
import { MeasuresService } from '../src/measures/measures.service';
import { dayAdd } from '../src/measures/filters';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * T17 Done-when 8: the owner's home answers in under 300 ms with 400 days of 600 bills.
 *
 * One bill is made through the API (two lines sent, paid in cash, closed); it is then copied in
 * SQL, 600 times a day for 400 business days (240,000 bills, 480,000 lines, 240,000 payments). The
 * 399 days before today are closed and their kept totals built by the register's own build; today
 * stays open and is read from its rows. `GET /api/dash/owner` (today and the month so far) is then
 * timed 30 times after 5 warm-up calls. The result goes to reports/proof/T17/done8_owner_home.md.
 *
 *   T17_PERF=1 loadmaster run api-e2e -- t17-perf      (on its own database: it writes 1.5M rows)
 */
const run = process.env.T17_PERF === '1' ? describe : describe.skip;
jest.setTimeout(3_600_000);

const DAYS = 400;
const BILLS = 600;

run('T17 Done-when 8: the owner home on 400 days × 600 bills', () => {
  let w: T2World;
  let v: Venue;
  let owner: P;

  beforeAll(async () => {
    assertDisposableEventDb();
    w = await bootWorld();
    v = await freshVenue(w, 'perf');
    owner = await v.person('Owner', 'Ama');
    const waiter = await v.person('Waiter', 'Nakato');
    const cashier = await v.person('Cashier', 'Okello');
    await openShifts(w, v, [waiter, cashier]);
    const fish = await v.item('T17 perf tilapia', 32000);
    const juice = await v.item('T17 perf juice', 6000, { station: 'BAR', itemType: 'DRINK' });
    const t = await v.table('P1');
    const a = await orderWith(w, v, waiter, t.id, [
      [fish.id, 1],
      [juice.id, 2],
    ]);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: a.orderId } });
    const c = await w
      .http()
      .post(`/api/pos/orders/${a.orderId}/close`)
      .set(v.as(cashier.token))
      .send({ payments: [{ method: 'CASH', amount: order.total.toString() }] });
    expect(c.status).toBe(200);
  });

  afterAll(async () => {
    await w?.app.close();
  });

  it('answers in under 300 ms (p95 of 30 calls)', async () => {
    const measures = w.app.get(MeasuresService);
    const totals = w.app.get(DayTotalsService);
    const today = await measures.today(w.orgId);
    const first = dayAdd(today, -(DAYS - 1));
    const tpl = await w.prisma.order.findFirstOrThrow({
      where: { branchId: v.B },
      select: { id: true },
    });
    const t0 = Date.now();

    // 600 bills a day for 400 days: each a copy of the template bill, its lines and its payment.
    // A plain scratch table (a TEMP one lives on one pooled connection only), dropped at the end.
    await w.prisma.$executeRawUnsafe('DROP TABLE IF EXISTS t17_perf_bills');
    await w.prisma.$executeRawUnsafe(
      `
      CREATE UNLOGGED TABLE t17_perf_bills AS
      SELECT d, n, to_char(($1::date + d), 'YYYY-MM-DD') AS day,
             ($1::date + d)::timestamp + interval '9 hours' + (n * interval '20 seconds') AS at,
             'perf-${w.run}-' || d || '-' || n AS oid
        FROM generate_series(0, ${DAYS - 1}) d, generate_series(1, ${BILLS}) n`,
      first,
    );
    await w.prisma.$executeRaw`DELETE FROM t17_perf_bills WHERE day = ${today} AND n = 1`;
    await w.prisma.$executeRawUnsafe(
      `
      INSERT INTO orders
      SELECT (jsonb_populate_record(NULL::orders, to_jsonb(o) || jsonb_build_object(
               'id', b.oid, 'order_number', 'P' || b.d || '-' || b.n, 'client_sale_id', NULL,
               'trading_day', b.day, 'created_at', b.at, 'updated_at', b.at + interval '40 minutes',
               'closed_at', b.at + interval '40 minutes'))).*
        FROM orders o, t17_perf_bills b WHERE o.id = $1`,
      tpl.id,
    );
    await w.prisma.$executeRawUnsafe(
      `
      INSERT INTO order_items
      SELECT (jsonb_populate_record(NULL::order_items, to_jsonb(i) || jsonb_build_object(
               'id', b.oid || '-' || i.id, 'order_id', b.oid, 'created_at', b.at, 'updated_at', b.at,
               'sent_at', b.at + interval '1 minute'))).*
        FROM order_items i, t17_perf_bills b WHERE i.order_id = $1`,
      tpl.id,
    );
    await w.prisma.$executeRawUnsafe(
      `
      INSERT INTO payments
      SELECT (jsonb_populate_record(NULL::payments, to_jsonb(p) || jsonb_build_object(
               'id', b.oid || '-' || p.id, 'order_id', b.oid, 'trading_day', b.day,
               'created_at', b.at + interval '39 minutes', 'updated_at', b.at + interval '39 minutes',
               'posted_at', b.at + interval '39 minutes'))).*
        FROM payments p, t17_perf_bills b WHERE p.order_id = $1`,
      tpl.id,
    );
    const loaded = Date.now() - t0;

    // The days before today are closed, and built as a close builds them.
    const closer = await w.prisma.user.findFirstOrThrow({ where: { id: owner.userId } });
    const t1 = Date.now();
    for (let k = DAYS - 1; k >= 1; k--) {
      const day = dayAdd(today, -k);
      await w.prisma.$executeRaw`
        INSERT INTO business_days (id, org_id, branch_id, day, status, closed_by_id, closed_at, report)
        VALUES (${`perf-day-${v.B}-${day}`}, ${w.orgId}, ${v.B}, ${day}, 'CLOSED', ${closer.id},
                (${day}::date + 1)::timestamp + interval '2 hours', '{}'::jsonb)`;
      await totals.build(w.prisma, w.orgId, v.B, day, 'CLOSE');
    }
    const built = Date.now() - t1;

    const counts = await w.prisma.$queryRaw<
      { bills: bigint; lines: bigint; pays: bigint; kept: bigint; days: bigint }[]
    >`
      SELECT (SELECT count(*) FROM orders WHERE branch_id = ${v.B}) AS bills,
             (SELECT count(*) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.branch_id = ${v.B}) AS lines,
             (SELECT count(*) FROM payments WHERE branch_id = ${v.B}) AS pays,
             (SELECT count(*) FROM day_totals WHERE branch_id = ${v.B}) AS kept,
             (SELECT count(*) FROM business_days WHERE branch_id = ${v.B}) AS days`;
    const c = counts[0];
    expect(Number(c.bills)).toBe(DAYS * BILLS);
    expect(Number(c.days)).toBe(DAYS - 1);

    // The load takes longer than a sign-in lasts: a second owner of the venue signs in now.
    const reader = await v.person('Owner', 'Nansubuga');
    const call = async () => {
      const s = process.hrtime.bigint();
      const r = await w.http().get('/api/dash/owner').set(v.as(reader.token));
      const ms = Number(process.hrtime.bigint() - s) / 1e6;
      expect(r.status).toBe(200);
      return { ms, body: r.body };
    };
    for (let i = 0; i < 5; i++) await call();
    const times: number[] = [];
    let body: any;
    for (let i = 0; i < 30; i++) {
      const r = await call();
      times.push(r.ms);
      body = r.body;
    }
    times.sort((x, y) => x - y);
    const p50 = times[14];
    const p95 = times[28];

    // The answer is right as well as fast: today is 600 bills, the month so far is its days' bills.
    const dayOfMonth = Number(today.slice(8, 10));
    expect(body.today.orderCount).toBe(BILLS);
    expect(body.mtd.orderCount).toBe(BILLS * dayOfMonth);
    const fromRows = await measures.figureOf(
      { organizationId: w.orgId, branchId: v.B } as any,
      'sales.net',
      { from: `${today.slice(0, 8)}01`, to: today, branchIds: [v.B] },
      { raw: true },
    );
    expect(new Decimal(String(body.mtd.netSales)).eq(new Decimal(String(fromRows.value)))).toBe(
      true,
    );

    const dir = path.join(__dirname, '..', '..', '..', 'reports', 'proof', 'T17');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'done8_owner_home.md'),
      [
        `# T17 Done-when 8: the owner's home on ${DAYS} days × ${BILLS} bills`,
        '',
        `Written by \`apps/api/test/t17-perf.e2e-spec.ts\` on ${new Date().toISOString()}.`,
        '',
        `- Loaded: ${c.bills} bills, ${c.lines} lines, ${c.pays} payments in ${(loaded / 1000).toFixed(1)} s; ${c.days} days closed and built (${c.kept} kept rows) in ${(built / 1000).toFixed(1)} s.`,
        `- Today ${today}: open, read from its ${BILLS} bills' rows; the month so far: ${dayOfMonth - 1} kept days and today.`,
        `- \`GET /api/dash/owner\`, 30 calls after 5 warm-up calls: p50 **${p50.toFixed(1)} ms**, p95 **${p95.toFixed(1)} ms**, slowest ${times[29].toFixed(1)} ms (the bar: 300 ms).`,
        `- The answer: today ${body.today.orderCount} bills, net ${body.today.netSales}; month so far ${body.mtd.orderCount} bills, net ${body.mtd.netSales} (equal to the register read from rows alone).`,
        '',
        `All 30 times (ms): ${times.map((t) => t.toFixed(1)).join(', ')}`,
        '',
        `On what load: one ${os.cpus().length}-core Mac (${os.cpus()[0]?.model ?? 'cpu'}), ${(os.totalmem() / 2 ** 30).toFixed(0)} GB, Postgres 16 in Docker on the same machine; load average ${os
          .loadavg()
          .map((x) => x.toFixed(1))
          .join(
            ' / ',
          )} (1, 5, 15 min) while timing; the API in this test process, calls one after another (one owner, no other traffic); other sessions' checks were running beside it under loadmaster.`,
        '',
      ].join('\n'),
    );
    await w.prisma.$executeRawUnsafe('DROP TABLE IF EXISTS t17_perf_bills');
    expect(p95).toBeLessThan(300);
  });
});
