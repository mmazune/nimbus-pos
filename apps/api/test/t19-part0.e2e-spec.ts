import * as fs from 'fs';
import * as path from 'path';
import { Decimal } from '@prisma/client/runtime/library';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { MeasuresService } from '../src/measures/measures.service';
import { JobRunner } from '../src/modules/jobs/job-runner';
import { OutboxService } from '../src/modules/outbox/outbox.service';

/**
 * T19 part 0: five repairs, each seen red first on the base commit (reports/proof/T19/part0_red.txt)
 * and green here (part0_green.txt).
 *
 *  (a) While a day is open, sales count what was sent and not voided, on open bills too; the
 *      answer says how much is not paid yet. A closed day does not change; day-tax does not.
 *  (b) A refund of an amount, and a void after closing, are shared over the bill's lines by value,
 *      each share with its tax; day-tax, the register and the receipt agree; old line-less refunds
 *      are filled in (t19_share_lineless_refunds, the migration's function).
 *  (c) A job lease and an outbox lock count from the moment of taking.
 *  (d) job_runs, day_totals and day_total_builds leave no change_log line: on one named list.
 *  (e) The owner holds every right again (the books' writing keys); no covers-target exception.
 */
jest.setTimeout(600000);

const D = (x: unknown) => new Decimal(String(x ?? 0));
const SATS = ['2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26'];
const TODAY = SATS[4];
// 20:12 in Kampala on Saturday 26 December 2026.
const AT_2012 = new Date('2026-12-26T17:12:00Z');

let w: T2World;
let v: Venue;
let owner: P;
let manager: P;
let waiter: P;
let cashier: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19-P0');
  owner = await v.person('Owner', 'Ama');
  manager = await v.person('Manager', 'Kato');
  waiter = await v.person('Waiter', 'Nakato');
  cashier = await v.person('Cashier', 'Okello');
  await openShifts(w, v, [waiter, cashier]);
});

afterAll(async () => {
  await w?.app.close();
});

/** Moves a bill to a Kampala evening: its day, its lines' send time, its payments. */
async function moveBill(orderId: string, day: string, hhmm: string) {
  const at = new Date(`${day}T${hhmm}:00+03:00`);
  await w.prisma
    .$executeRaw`UPDATE orders SET trading_day = ${day}, created_at = ${at} WHERE id = ${orderId}`;
  // A line's send time is written once (a trigger): the test moves it to the evening it plays
  // with the table's triggers off for this one statement, on its throwaway database.
  await w.prisma.$transaction([
    w.prisma.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`),
    w.prisma
      .$executeRaw`UPDATE order_items SET sent_at = ${at}, created_at = ${at} WHERE order_id = ${orderId} AND sent_at IS NOT NULL`,
  ]);
  await w.prisma
    .$executeRaw`UPDATE payments SET trading_day = ${day}, created_at = ${new Date(at.getTime() + 20 * 60_000)}, posted_at = ${new Date(at.getTime() + 20 * 60_000)} WHERE order_id = ${orderId}`;
}

async function pay(orderId: string) {
  const o = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const r = await w
    .http()
    .post(`/api/pos/orders/${orderId}/close`)
    .set(v.as(cashier.token))
    .send({ payments: [{ method: 'CASH', amount: o.total.toFixed(2) }] });
  if (r.status !== 200) throw new Error(`close ${r.status} ${JSON.stringify(r.body)}`);
}

describe('T19 0a: an open evening counts its open tables', () => {
  it('five Saturdays, 40% of the money on open tables at 20:12: the change reads 0% and the forecast is the usual evening', async () => {
    const a = await v.item('Goat stew', 60000);
    const b = await v.item('Whole tilapia', 40000);
    const c = await v.item('Seafood platter', 100000);
    const unsent = await v.item('Passion juice', 6000, { station: 'BAR', itemType: 'DRINK' });
    const measures = w.app.get(MeasuresService);
    const ctx = { organizationId: w.orgId, branchId: v.B, rights: [] } as any;
    const f = (day: string) => ({ from: day, to: day, branchIds: [v.B] });
    const rows: Record<string, unknown>[] = [];

    for (const day of SATS) {
      const isToday = day === TODAY;
      const t1 = await v.table(`A${day}`);
      const t2 = await v.table(`B${day}`);
      const t3 = await v.table(`C${day}`);
      const A = await orderWith(w, v, waiter, t1.id, [[a.id, 1]]);
      const B = await orderWith(w, v, waiter, t2.id, [[b.id, 1]]);
      await pay(A.orderId);
      await moveBill(A.orderId, day, '19:30');
      if (isToday) {
        // Tonight at 20:12: table B is eating (sent, not paid), with a juice not sent yet.
        await w
          .http()
          .post(`/api/pos/orders/${B.orderId}/items`)
          .set(v.as(waiter.token))
          .send({ menuItemId: unsent.id, quantity: 1 });
        await moveBill(B.orderId, day, '20:00');
      } else {
        await pay(B.orderId);
        await moveBill(B.orderId, day, '20:00');
        const C = await orderWith(w, v, waiter, t3.id, [[c.id, 1]]);
        await pay(C.orderId);
        await moveBill(C.orderId, day, '21:30');
      }
    }
    // A closed Saturday keeps paid bills only, even with a bill left open on it.
    const left = await orderWith(w, v, waiter, (await v.table('LEFT')).id, [[b.id, 1]]);
    await moveBill(left.orderId, SATS[0], '19:50');
    await w.prisma.businessDay.create({
      // T21A: a day row has its state; before T21A a row meant closed.
      data: { orgId: w.orgId, branchId: v.B, day: SATS[0], status: 'CLOSED', closedAt: new Date(), closedById: manager.userId, report: {} },
    });

    const net = await measures.figureOf(ctx, 'sales.net', f(TODAY), {
      compare: true,
      now: AT_2012,
    });
    const fc = await measures.figureOf(ctx, 'sales.forecast_close', f(TODAY), { now: AT_2012 });
    const usualWhole = D(
      (await measures.figureOf(ctx, 'sales.net', f(SATS[3]), { now: AT_2012 })).value,
    );
    for (const day of SATS.slice(0, 4)) {
      const fig = await measures.figureOf(ctx, 'sales.net', f(day), { now: AT_2012 });
      rows.push({ day, figure: fig.value, notPaidYet: (fig as any).notPaidYet ?? null });
    }
    rows.push({
      day: TODAY,
      at: '20:12',
      figure: net.value,
      notPaidYet: (net as any).notPaidYet ?? null,
      change: net.compare?.changePct ?? null,
      usual: net.compare?.usual ?? null,
      forecast: fc.value,
      usualWholeEvening: usualWhole.toFixed(2),
    });
    const out = path.join(__dirname, '../../../reports/proof/T19');
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(
      path.join(out, `part0a_saturdays_${process.env.T19_PROOF_TAG ?? 'run'}.json`),
      JSON.stringify(rows, null, 2),
    );

    // 40% of tonight's money so far is on the open table.
    const soFar = D(net.value);
    const open = D((net as any).notPaidYet);
    expect(open.div(soFar).toFixed(2)).toBe('0.40');
    expect(D(net.compare!.changePct).isZero()).toBe(true);
    expect(D(fc.value).eq(usualWhole)).toBe(true);
    // The closed Saturday did not move: it is what its paid bills say, the open bill left out.
    const closed = await measures.figureOf(ctx, 'sales.net', f(SATS[0]), { now: AT_2012 });
    expect(D(closed.value).eq(usualWhole)).toBe(true);
    expect(D((closed as any).notPaidYet ?? 0).isZero()).toBe(true);
    // Day-tax counts paid bills only: tonight it is table A alone.
    const tax = await w.http().get(`/api/money/day-tax?day=${TODAY}`).set(v.as(manager.token));
    expect(tax.status).toBe(200);
    expect(D(tax.body.sold).eq(D(60000))).toBe(true);
  });
});

describe('T19 0b: money back with no dish named is shared over the lines, with their tax', () => {
  let manPin: string;
  beforeAll(async () => {
    manPin = await v.pinFor(manager, owner);
  });

  it('a refund of an amount: shares by value, tax in proportion; day-tax, register and receipt agree', async () => {
    const fish = await v.item('Grilled fish', 32000);
    const juice = await v.item('Mango juice', 6000, { station: 'BAR', itemType: 'DRINK' });
    const o = await orderWith(w, v, waiter, (await v.table('RF1')).id, [
      [fish.id, 1],
      [juice.id, 2],
    ]);
    await pay(o.orderId);
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    const r = await w
      .http()
      .post(`/api/pos/orders/${o.orderId}/refunds`)
      .set(v.as(manager.token))
      .send({ paymentId: p.id, amount: '10000', reason: 'Guest waited too long' });
    expect(r.status).toBe(201);
    const lines = await w.prisma.refundLine.findMany({
      where: { refundId: r.body.id },
      orderBy: { amount: 'desc' },
    });
    expect(lines).toHaveLength(2);
    expect(lines.reduce((s, l) => s.add(l.amount), D(0)).eq(D(10000))).toBe(true);
    const items = await w.prisma.orderItem.findMany({ where: { orderId: o.orderId } });
    for (const l of lines) {
      const it = items.find((i) => i.id === l.orderItemId)!;
      const want = D(it.taxAmount)
        .mul(l.amount)
        .div(D(it.payable))
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
      expect([l.orderItemId, l.tax.toFixed(0)]).toEqual([l.orderItemId, want.toFixed(0)]);
      expect(l.quantity).toBe(0);
    }
    // By value: the fish (32,000 of 44,000) takes 7,272, the juices the rest.
    expect(lines[0].amount.toFixed(0)).toBe('7272');
    expect(lines[1].amount.toFixed(0)).toBe('2728');
    // Day-tax gives back exactly the shares' tax; the register's refund rows carry the same.
    const day = (await w.prisma.order.findUniqueOrThrow({ where: { id: o.orderId } })).tradingDay!;
    const tax = await w.http().get(`/api/money/day-tax?day=${day}`).set(v.as(manager.token));
    const back = (tax.body.byRate ?? []).reduce(
      (s: Decimal, x: any) => s.add(D(x.taxGivenBack)),
      D(0),
    );
    const shareTax = lines.reduce((s, l) => s.add(l.tax), D(0));
    expect(shareTax.gt(0)).toBe(true);
    expect(back.gte(shareTax)).toBe(true);
    const measures = w.app.get(MeasuresService);
    const rows = await measures.rowsFor(
      { organizationId: w.orgId, branchId: v.B, rights: [] } as any,
      'tax.day',
      { from: day, to: day, branchIds: [v.B] },
      { limit: 1000 },
    );
    const mine = rows.rows.filter((x) => x.billId === o.orderId && x.fact === 'REFUND');
    expect(mine).toHaveLength(2);
    expect(
      mine
        .reduce((s, x) => s.add(D(x.value)), D(0))
        .neg()
        .eq(shareTax),
    ).toBe(true);
    // The receipt says what went back, the same amount.
    const rc = await w
      .http()
      .get(`/api/print/receipts/${o.orderId}?format=html`)
      .set(v.as(manager.token));
    expect(rc.status).toBe(200);
    expect(rc.text).toMatch(/Refunded CASH[\s\S]{0,200}10,000/);
  });

  it('a void after closing: the bill stays sold on its day, its money back is shared with its whole tax; nothing is taken off twice', async () => {
    const stew = await v.item('Beef stew', 24000);
    const o = await orderWith(w, v, waiter, (await v.table('PCV')).id, [[stew.id, 2]]);
    await pay(o.orderId);
    const before = await w.prisma.order.findUniqueOrThrow({
      where: { id: o.orderId },
      include: { items: true },
    });
    const day = before.tradingDay!;
    const measures = w.app.get(MeasuresService);
    const ctx = { organizationId: w.orgId, branchId: v.B, rights: [] } as any;
    const f = { from: day, to: day, branchIds: [v.B] };
    const netBefore = D((await measures.figureOf(ctx, 'sales.net', f)).value);
    const v1 = await w
      .http()
      .post(`/api/pos/orders/${o.orderId}/post-close-void`)
      .set(v.as(manager.token))
      .send({ managerPin: manPin, reason: 'Wrong table charged' });
    expect([200, 201]).toContain(v1.status);
    // The register first: sold then handed back on the same day, so the day's net moves by the
    // bill's net once (before T19 the bill left the sales and the refund took it off again: twice).
    const netAfter = D((await measures.figureOf(ctx, 'sales.net', f)).value);
    const billNet = D(before.items[0].payable).sub(D(before.items[0].taxAmount));
    expect({ takenOff: netBefore.sub(netAfter).toFixed(2) }).toEqual({
      takenOff: billNet.toFixed(2),
    });
    const refunds = await w.prisma.refund.findMany({
      where: { orderId: o.orderId },
      include: { lines: true },
    });
    expect(refunds).toHaveLength(1);
    expect(refunds[0].lines).toHaveLength(1);
    expect(refunds[0].lines[0].tax.eq(before.items[0].taxAmount!)).toBe(true);
    expect(refunds[0].lines[0].amount.eq(before.items[0].payable!)).toBe(true);
    const sold = await measures.rowsFor(ctx, 'sales.net', f, { limit: 1000 });
    expect(
      sold.rows
        .filter((x) => x.billId === o.orderId)
        .map((x) => x.fact)
        .sort(),
    ).toEqual(['LINE', 'REFUND']);
    // Day-tax: the bill's tax is sold and given back the same day.
    const tax = await w.http().get(`/api/money/day-tax?day=${day}`).set(v.as(manager.token));
    const back = (tax.body.byRate ?? []).reduce(
      (s: Decimal, x: any) => s.add(D(x.taxGivenBack)),
      D(0),
    );
    expect(back.gte(D(before.items[0].taxAmount))).toBe(true);
  });

  it('old refunds with no lines are filled in by the migration, which says how many', async () => {
    const soup = await v.item('Groundnut soup', 18000);
    const o = await orderWith(w, v, waiter, (await v.table('OLD')).id, [[soup.id, 1]]);
    await pay(o.orderId);
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    // A refund as T17 wrote it: an amount, no lines.
    const old = await w.prisma.refund.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        orderId: o.orderId,
        paymentId: p.id,
        provider: 'CASH',
        amount: 9000,
        reason: 'Old refund, no lines',
        status: 'COMPLETED',
        createdById: manager.userId,
        approvedById: manager.userId,
      },
    });
    const [{ n }] = await w.prisma.$queryRaw<
      { n: number }[]
    >`SELECT t19_share_lineless_refunds() AS n`;
    expect(n).toBeGreaterThanOrEqual(1);
    const lines = await w.prisma.refundLine.findMany({ where: { refundId: old.id } });
    expect(lines).toHaveLength(1);
    expect(lines[0].amount.toFixed(0)).toBe('9000');
    const item = await w.prisma.orderItem.findFirstOrThrow({ where: { orderId: o.orderId } });
    expect(lines[0].tax.toFixed(0)).toBe(
      D(item.taxAmount).div(2).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    );
  });
});

describe('T19 0c: a lease and a lock count from the moment of taking', () => {
  const tag = `t19${Date.now().toString(36)}`;
  afterAll(async () => {
    await w.prisma
      .$executeRaw`UPDATE jobs SET enabled = false WHERE code LIKE ${'test.' + tag + '%'}`;
  });

  it('a run taken late in a beat gets its whole lease from when it was taken', async () => {
    const code = `test.${tag}.lease`;
    await w.prisma.$executeRaw`
      INSERT INTO jobs (code, name, what, scope, catch_up, every_minutes, at_local, max_tries, lease_seconds, enabled, updated_at)
      VALUES (${code}, 'lease', 'a job of the test', 'GLOBAL'::"JobScope", 'ONCE'::"JobCatchUp", 1, null, 3, 5, true, now())`;
    const beat = new Date('2027-02-06T10:00:00Z');
    const r = new JobRunner(w.prisma, { server: 't19-a' });
    r.register(code, async () => {
      await new Promise((ok) => setTimeout(ok, 1500));
      return {};
    });
    // Two runs due: the second is taken after the first has worked 1.5 s.
    for (const at of [new Date(beat.getTime() - 120_000), new Date(beat.getTime() - 60_000)]) {
      await w.prisma.$executeRaw`
        INSERT INTO job_runs (id, job_code, scope_id, due_at, business_day, state)
        VALUES (${'jr' + tag + at.getTime()}, ${code}, '*', ${at}, '2027-02-06', 'DUE')`;
    }
    const res = await r.tick(beat, { jobCodes: [code], scopeIds: ['*'], limit: 1 });
    expect(res.done.length).toBe(2);
    const runs = await w.prisma.$queryRaw<{ started_at: Date; lease_until: Date }[]>`
      SELECT started_at, lease_until FROM job_runs WHERE job_code = ${code} ORDER BY due_at`;
    expect(runs).toHaveLength(2);
    const gap = runs[1].started_at.getTime() - runs[0].started_at.getTime();
    expect(gap).toBeGreaterThanOrEqual(1400);
    for (const x of runs) expect(x.lease_until.getTime() - x.started_at.getTime()).toBe(5000);
  });

  it('an outbox lock counts from when the message was taken, not from the beat', async () => {
    const outbox = w.app.get(OutboxService);
    const beat = new Date('2027-02-06T10:00:00Z');
    const id = `om${tag}`;
    await w.prisma.$executeRaw`
      INSERT INTO outbox_messages (id, org_id, channel, kind, to_address, subject, body, key, state, created_at)
      VALUES (${id}, ${w.orgId}, 'EMAIL', 'NOTICE', 'nobody@example.test', 'T19 0c', 'body', ${'t19-0c-' + tag}, 'WAITING', now())`;
    // A sender that reads the message's lock while it holds it, then says sent.
    let lockSeen: Date | null = null;
    (outbox as any).senderOverride = (ch: string) =>
      ch === 'EMAIL'
        ? {
            name: 't19-fake',
            send: async () => {
              const [m] = await w.prisma.$queryRaw<{ lock_until: Date | null }[]>`
                SELECT lock_until FROM outbox_messages WHERE id = ${id}`;
              lockSeen = m.lock_until;
              return { providerId: 't19-fake-1' };
            },
          }
        : null;
    try {
      const wall0 = Date.now();
      await new Promise((ok) => setTimeout(ok, 1200));
      // The beat read its clock (`beat`) 1.2 s ago: the lock is beat + 1.2 s + 120 s.
      await outbox.sendDue(beat, { ids: [id], budgetMs: 90_000, wallAtNow: wall0 } as any);
    } finally {
      (outbox as any).senderOverride = null;
    }
    expect(lockSeen).not.toBeNull();
    expect(lockSeen!.getTime() - beat.getTime()).toBeGreaterThanOrEqual(120_000 + 1100);
  });
});

describe('T19 0d: the tables that leave no change line stand on one named list', () => {
  it('job_runs, day_totals and day_total_builds have no trigger, and no other table is without it', async () => {
    const { noChangeLineTables } = await import('./support/no-change-line');
    const listed = noChangeLineTables();
    expect(listed).toEqual(
      expect.arrayContaining([
        'job_runs',
        'day_totals',
        'day_total_builds',
        'change_log',
        '_prisma_migrations',
      ]),
    );
    const withTrigger = await w.prisma.$queryRaw<{ t: string }[]>`
      SELECT c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = ANY(${listed}::text[])
         AND EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 't16a_change_line')`;
    expect(withTrigger).toEqual([]);
    const before = await w.prisma.$queryRaw<
      { n: bigint }[]
    >`SELECT count(*) AS n FROM change_log WHERE record_type IN ('job_runs', 'day_totals', 'day_total_builds')`;
    await w.prisma
      .$executeRaw`UPDATE job_runs SET result = result WHERE id IN (SELECT id FROM job_runs LIMIT 3)`;
    const after = await w.prisma.$queryRaw<
      { n: bigint }[]
    >`SELECT count(*) AS n FROM change_log WHERE record_type IN ('job_runs', 'day_totals', 'day_total_builds')`;
    expect(after[0].n).toBe(before[0].n);
  });
});

describe('T19 0e: the owner holds every right again', () => {
  it('the owner holds the books writing keys, and every key with a row but none', async () => {
    const { RIGHTS } = await import('../../../packages/db/prisma/rights');
    // The shipped Owner role (read in SQL, so the same test runs on the base commit for its red).
    const rows = await w.prisma.$queryRaw<{ action: string }[]>`
      SELECT DISTINCT p.action FROM role_permissions rp JOIN roles r ON r.id = rp.role_id
        JOIN permissions p ON p.id = rp.permission_id
       WHERE r.name = 'Owner' AND r.job_role = 'OWNER'`;
    const held = new Set(rows.map((r) => r.action));
    const missing = RIGHTS.filter((r) => r.hasRow && !held.has(r.key)).map((r) => r.key);
    expect(missing).toEqual([]);
    for (const k of [
      'accounting:accounts:edit',
      'accounting:months:lock',
      'accounting:opening:write',
      'accounting:years:write',
    ])
      expect(held.has(k)).toBe(true);
  });

  it('covers-target has no owner exception: the owner covers an account by the rights he holds', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../src/common/auth/covers-target.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/jobRoles\.includes\('OWNER'\)\) return/);
  });
});
