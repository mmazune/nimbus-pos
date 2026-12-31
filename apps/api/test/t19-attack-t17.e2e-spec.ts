import { Decimal } from '@prisma/client/runtime/library';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { MeasuresService } from '../src/measures/measures.service';
import { DayTotalsService } from '../src/measures/day-totals.service';
import { JobRunner } from '../src/modules/jobs/job-runner';
import { OutboxService } from '../src/modules/outbox/outbox.service';

/**
 * T19 part 0, the second reading: T17's five places (T19-D7), three attacks each. What held and
 * what broke is in reports/T19_REPORT.md ("T17's five places").
 *
 *  1. The register's sources (now with open bills, T19 0a).
 *  2. The kept totals (built from the same rows).
 *  3. The clock (the lease and its fence).
 *  4. The outbox (never sent twice, never sent without a provider id).
 *  5. The account doors and the trail.
 */
jest.setTimeout(600000);

const D = (x: unknown) => new Decimal(String(x ?? 0));
let w: T2World;
let v: Venue;
let v2: Venue;
let owner: P;
let manager: P;
let waiter: P;
let cashier: P;
let waiter2: P;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19-ATK');
  v2 = await freshVenue(w, 'T19-ATK2');
  owner = await v.person('Owner', 'Ama');
  manager = await v.person('Manager', 'Kato');
  waiter = await v.person('Waiter', 'Nakato');
  cashier = await v.person('Cashier', 'Okello');
  waiter2 = await v2.person('Waiter', 'Apio');
  await openShifts(w, v, [waiter, cashier]);
  await openShifts(w, v2, [waiter2]);
});

afterAll(async () => {
  await w?.app.close();
});

const ctxOf = (B: string) => ({ organizationId: w.orgId, branchId: B, rights: [] }) as any;
const dayOf = async (orderId: string) =>
  (await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).tradingDay!;
async function net(B: string, day: string, o: { raw?: boolean } = {}) {
  const m = w.app.get(MeasuresService);
  return D(
    (await m.figureOf(ctxOf(B), 'sales.net', { from: day, to: day, branchIds: [B] }, o as any))
      .value,
  );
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
const netOfLines = async (orderId: string) => {
  const items = await w.prisma.orderItem.findMany({
    where: { orderId, voidedAt: null, sentAt: { not: null } },
  });
  return items.reduce((s, i) => s.add(D(i.payable)).sub(D(i.taxAmount)), D(0));
};

describe("T17 place 1: the register's sources", () => {
  it('1a. two open bills merged tonight: their lines count once, on the bill they went to', async () => {
    const fish = await v.item('Atk fish', 30000);
    const a = await orderWith(w, v, waiter, (await v.table('M1')).id, [[fish.id, 1]]);
    const b = await orderWith(w, v, waiter, (await v.table('M2')).id, [[fish.id, 2]]);
    const day = await dayOf(a.orderId);
    const before = await net(v.B, day);
    const both = (await netOfLines(a.orderId)).add(await netOfLines(b.orderId));
    const r = await w
      .http()
      .post('/api/pos/orders/merge')
      .set(v.as(manager.token))
      .send({ sourceOrderId: a.orderId, targetOrderId: b.orderId, reason: 'one party' });
    expect([200, 201]).toContain(r.status);
    const after = await net(v.B, day);
    expect(after.toFixed(2)).toBe(before.toFixed(2));
    const rows = await w.app
      .get(MeasuresService)
      .rowsFor(ctxOf(v.B), 'sales.net', { from: day, to: day, branchIds: [v.B] }, { limit: 5000 });
    const mine = rows.rows.filter((x) => x.billId === a.orderId || x.billId === b.orderId);
    expect(mine.every((x) => x.billId === b.orderId)).toBe(true);
    expect(mine.reduce((s, x) => s.add(D(x.value)), D(0)).toFixed(2)).toBe(both.toFixed(2));
  });

  it("1b. another branch's open table is never in this branch's evening", async () => {
    const goat = await v2.item('Atk goat', 45000);
    const before = await net(
      v.B,
      await w.prisma.order
        .findFirstOrThrow({ where: { branchId: v.B } })
        .then((o) => o.tradingDay!),
    );
    const o = await orderWith(w, v2, waiter2, (await v2.table('X1')).id, [[goat.id, 1]]);
    const day = await dayOf(o.orderId);
    expect((await net(v2.B, day)).gt(0)).toBe(true);
    expect((await net(v.B, day)).toFixed(2)).toBe(before.toFixed(2));
  });

  it('1c. an open bill counts its sent lines only, and says the same as not paid yet', async () => {
    const stew = await v.item('Atk stew', 20000);
    const soda = await v.item('Atk soda', 3000, { station: 'BAR', itemType: 'DRINK' });
    const o = await orderWith(w, v, waiter, (await v.table('S1')).id, [[stew.id, 1]]);
    const day = await dayOf(o.orderId);
    const m = w.app.get(MeasuresService);
    const f = { from: day, to: day, branchIds: [v.B] };
    const a1 = await m.figureOf(ctxOf(v.B), 'sales.net', f);
    await w
      .http()
      .post(`/api/pos/orders/${o.orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: soda.id, quantity: 2 });
    const a2 = await m.figureOf(ctxOf(v.B), 'sales.net', f);
    // The soda is on the bill but not sent: nothing moved.
    expect(D(a2.value).toFixed(2)).toBe(D(a1.value).toFixed(2));
    expect(D((a2 as any).notPaidYet).toFixed(2)).toBe(D((a1 as any).notPaidYet).toFixed(2));
    // What is not paid yet is the open bills' sent lines, to the shilling.
    const open = await w.prisma.order.findMany({
      where: {
        branchId: v.B,
        tradingDay: day,
        status: { notIn: ['CLOSED', 'VOIDED'] },
        mergedIntoOrderId: null,
      },
    });
    let want = D(0);
    for (const x of open) want = want.add(await netOfLines(x.id));
    expect(D((a2 as any).notPaidYet).toFixed(2)).toBe(want.toFixed(2));
  });
});

describe('T17 place 2: the kept totals', () => {
  const PAST = '2026-12-01';
  async function moveTo(orderId: string, day: string) {
    const at = new Date(`${day}T19:00:00+03:00`);
    await w.prisma
      .$executeRaw`UPDATE orders SET trading_day = ${day}, created_at = ${at} WHERE id = ${orderId}`;
    await w.prisma.$transaction([
      w.prisma.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`),
      w.prisma
        .$executeRaw`UPDATE order_items SET sent_at = ${at}, created_at = ${at} WHERE order_id = ${orderId} AND sent_at IS NOT NULL`,
    ]);
    await w.prisma
      .$executeRaw`UPDATE payments SET trading_day = ${day}, created_at = ${at}, posted_at = ${at} WHERE order_id = ${orderId}`;
  }

  it('2a. a past day never closed, with a table left open: the kept total and the rows agree (T19-D16)', async () => {
    const rice = await v.item('Atk rice', 15000);
    const paid = await orderWith(w, v, waiter, (await v.table('P1')).id, [[rice.id, 2]]);
    await pay(paid.orderId);
    const left = await orderWith(w, v, waiter, (await v.table('P2')).id, [[rice.id, 1]]);
    await moveTo(paid.orderId, PAST);
    await moveTo(left.orderId, PAST);
    expect(await w.prisma.businessDay.count({ where: { branchId: v.B, day: PAST } })).toBe(0);
    await w.app.get(DayTotalsService).build(w.prisma as any, w.orgId, v.B, PAST, 'REBUILD' as any);
    const kept = await net(v.B, PAST);
    const raw = await net(v.B, PAST, { raw: true });
    expect(kept.toFixed(2)).toBe(raw.toFixed(2));
    // The day was never closed, so it is still open: the table left counts, as not paid yet.
    expect(kept.toFixed(2)).toBe(
      (await netOfLines(paid.orderId)).add(await netOfLines(left.orderId)).toFixed(2),
    );
  });

  it('2b. a void after closing on a kept day: rebuilt, the kept total moves by the bill once', async () => {
    const DAY = '2026-12-02';
    const beef = await v.item('Atk beef', 26000);
    const o = await orderWith(w, v, waiter, (await v.table('V1')).id, [[beef.id, 1]]);
    await pay(o.orderId);
    await moveTo(o.orderId, DAY);
    const dt = w.app.get(DayTotalsService);
    await dt.build(w.prisma as any, w.orgId, v.B, DAY, 'REBUILD' as any);
    const before = await net(v.B, DAY);
    const pin = await v.pinFor(manager, owner);
    const r = await w
      .http()
      .post(`/api/pos/orders/${o.orderId}/post-close-void`)
      .set(v.as(manager.token))
      .send({ managerPin: pin, reason: 'Charged twice' });
    expect([200, 201]).toContain(r.status);
    // The money went back today, not on the bill's day: the bill's own day keeps its sale.
    await dt.build(w.prisma as any, w.orgId, v.B, DAY, 'REBUILD' as any);
    expect((await net(v.B, DAY)).toFixed(2)).toBe(before.toFixed(2));
    expect((await net(v.B, DAY, { raw: true })).toFixed(2)).toBe(before.toFixed(2));
  });

  it('2c. two builds of one day at once leave one set of kept rows, equal to the rows', async () => {
    const DAY = '2026-12-03';
    const tea = await v.item('Atk tea', 4000, { station: 'BAR', itemType: 'DRINK' });
    for (const t of ['T1', 'T2', 'T3']) {
      const o = await orderWith(w, v, waiter, (await v.table(t + DAY)).id, [[tea.id, 3]]);
      await pay(o.orderId);
      await moveTo(o.orderId, DAY);
    }
    const dt = w.app.get(DayTotalsService);
    await Promise.all([
      dt.build(w.prisma as any, w.orgId, v.B, DAY, 'REBUILD' as any),
      dt.build(w.prisma as any, w.orgId, v.B, DAY, 'REBUILD' as any),
    ]);
    const dup = await w.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT 1 FROM day_totals WHERE branch_id = ${v.B} AND business_day = ${DAY}
         GROUP BY fact, section_id, hour, method, person_id, item_id HAVING count(*) > 1) d`;
    expect(dup[0].n).toBe(0);
    expect((await net(v.B, DAY)).toFixed(2)).toBe((await net(v.B, DAY, { raw: true })).toFixed(2));
  });
});

describe('T17 place 3: the clock', () => {
  const tag = `t19a${Date.now().toString(36)}`;
  beforeAll(async () => {
    await w.prisma.$executeRawUnsafe(
      'CREATE TABLE IF NOT EXISTS t19_effects (run_id TEXT NOT NULL, server TEXT NOT NULL)',
    );
  });
  afterAll(async () => {
    await w.prisma.$executeRawUnsafe('DROP TABLE IF EXISTS t19_effects');
    await w.prisma
      .$executeRaw`UPDATE jobs SET enabled = false WHERE code LIKE ${'test.' + tag + '%'}`;
  });
  async function job(name: string, lease = 5) {
    const code = `test.${tag}.${name}`;
    await w.prisma.$executeRaw`
      INSERT INTO jobs (code, name, what, scope, catch_up, every_minutes, at_local, max_tries, lease_seconds, enabled, updated_at)
      VALUES (${code}, ${name}, 'a job of the test', 'GLOBAL'::"JobScope", 'ONCE'::"JobCatchUp", 1, null, 3, ${lease}, true, now())`;
    return code;
  }
  async function due(code: string, at: Date) {
    const id = `jr${tag}${code.length}${at.getTime()}`;
    await w.prisma.$executeRaw`
      INSERT INTO job_runs (id, job_code, scope_id, due_at, business_day, state)
      VALUES (${id}, ${code}, '*', ${at}, '2027-03-01', 'DUE')`;
    return id;
  }
  const effects = (id: string) =>
    w.prisma.$queryRaw<{ server: string }[]>`SELECT server FROM t19_effects WHERE run_id = ${id}`;
  const runner = (server: string, code: string, slow = 0, fail = false) => {
    const r = new JobRunner(w.prisma, { server });
    r.register(code, async ({ tx, run }: any) => {
      if (slow) await new Promise((ok) => setTimeout(ok, slow));
      await tx.$executeRaw`INSERT INTO t19_effects (run_id, server) VALUES (${run.id}, ${server})`;
      if (fail) throw new Error('the work failed');
      return {};
    });
    return r;
  };

  it('3a. two servers beat at the same moment on one due run: it runs once', async () => {
    const code = await job('once');
    const beat = new Date('2027-03-01T10:00:00Z');
    const id = await due(code, new Date(beat.getTime() - 60_000));
    const o = { jobCodes: [code], scopeIds: ['*'] };
    await Promise.all([runner('A', code, 300).tick(beat, o), runner('B', code, 300).tick(beat, o)]);
    expect(await effects(id)).toHaveLength(1);
  });

  it("3b. a lease that ran out is taken by the other server; the first one's late finish is refused and leaves nothing", async () => {
    const code = await job('stale', 5);
    const beat = new Date('2027-03-01T11:00:00Z');
    const id = await due(code, new Date(beat.getTime() - 60_000));
    const A = runner('A', code);
    const [mine] = (await A.claim(beat, { jobCodes: [code], scopeIds: ['*'] })).filter(
      (r) => r.id === id,
    );
    expect(mine).toBeTruthy();
    // Six seconds later by the clock, A's lease of five has run out: B takes the run and does it.
    const later = new Date(beat.getTime() + 6_000);
    await runner('B', code).tick(later, { jobCodes: [code], scopeIds: ['*'] });
    expect(await A.execute(mine, beat)).toBe('stale');
    expect((await effects(id)).map((e) => e.server)).toEqual(['B']);
  });

  it('3c. work that fails leaves none of its writes, and the run is due again with its try counted', async () => {
    const code = await job('fails');
    const beat = new Date('2027-03-01T12:00:00Z');
    const id = await due(code, new Date(beat.getTime() - 60_000));
    await runner('A', code, 0, true).tick(beat, { jobCodes: [code], scopeIds: ['*'] });
    expect(await effects(id)).toHaveLength(0);
    const [r] = await w.prisma.$queryRaw<
      { state: string; tries: number }[]
    >`SELECT state::text, tries FROM job_runs WHERE id = ${id}`;
    expect(r.tries).toBe(1);
    expect(r.state).not.toBe('DONE');
  });
});

describe('T17 place 4: the outbox', () => {
  const tag = `t19o${Date.now().toString(36)}`;
  let outbox: OutboxService;
  beforeAll(() => {
    outbox = w.app.get(OutboxService);
  });
  afterEach(() => {
    (outbox as any).senderOverride = null;
  });
  async function message(n: string) {
    const id = `om${tag}${n}`;
    await w.prisma.$executeRaw`
      INSERT INTO outbox_messages (id, org_id, channel, kind, to_address, subject, body, key, state, created_at)
      VALUES (${id}, ${w.orgId}, 'EMAIL', 'NOTICE', 'nobody@example.test', 'T19 attack', 'body', ${'t19-atk-' + tag + n}, 'WAITING', now())`;
    return id;
  }
  const fake =
    (calls: { id: string; key: string }[], o: { slow?: number; fail?: boolean } = {}) =>
    (ch: string) =>
      ch === 'EMAIL'
        ? {
            name: 't19-fake',
            send: async (m: any) => {
              calls.push({ id: m.key, key: m.key });
              if (o.slow) await new Promise((ok) => setTimeout(ok, o.slow));
              if (o.fail) throw new Error('the provider said no');
              return { providerId: `p-${calls.length}` };
            },
          }
        : null;

  it('4a. two beats send at the same moment: the message is handed to the provider once', async () => {
    const id = await message('a');
    const calls: { id: string; key: string }[] = [];
    (outbox as any).senderOverride = fake(calls, { slow: 300 });
    const now = new Date();
    await Promise.all([outbox.sendDue(now, { ids: [id] }), outbox.sendDue(now, { ids: [id] })]);
    expect(calls).toHaveLength(1);
    const [m] = await w.prisma.$queryRaw<
      { state: string; provider_id: string }[]
    >`SELECT state::text, provider_id FROM outbox_messages WHERE id = ${id}`;
    expect(m).toEqual({ state: 'SENT', provider_id: 'p-1' });
  });

  it('4b. a lock that ran out mid-send: the second try carries the same key, so the provider keeps one', async () => {
    const id = await message('b');
    const calls: { id: string; key: string }[] = [];
    (outbox as any).senderOverride = fake(calls);
    const t0 = new Date();
    // Server A took it and was never heard from: its lock is in the past.
    await w.prisma
      .$executeRaw`UPDATE outbox_messages SET lock_until = ${new Date(t0.getTime() - 1000)} WHERE id = ${id}`;
    await outbox.sendDue(t0, { ids: [id] });
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe(`t19-atk-${tag}b`);
    const again = await outbox.sendDue(new Date(t0.getTime() + 1000), { ids: [id] });
    expect(again.sent).toBe(0);
  });

  it('4c. nothing is SENT without a provider id, and a failed send is not sent', async () => {
    const id = await message('c');
    await expect(
      w.prisma
        .$executeRaw`UPDATE outbox_messages SET state = 'SENT', sent_at = now() WHERE id = ${id}`,
    ).rejects.toThrow(/outbox_messages_sent_check/);
    const calls: { id: string; key: string }[] = [];
    (outbox as any).senderOverride = fake(calls, { fail: true });
    await outbox.sendDue(new Date(), { ids: [id] });
    const [m] = await w.prisma.$queryRaw<
      { state: string; tries: number; lock_until: Date | null }[]
    >`
      SELECT state::text, tries, lock_until FROM outbox_messages WHERE id = ${id}`;
    expect(m.state).not.toBe('SENT');
    expect(m.tries).toBe(1);
    expect(m.lock_until).toBeNull();
  });
});

describe('T17 place 5: the account doors and the trail', () => {
  const employeeOf = async (p: P) =>
    (await w.prisma.employee.findFirstOrThrow({ where: { userId: p.userId } })).id;

  it("5a. with the owner's exception gone (T19 0e), a manager still cannot reset the owner's account", async () => {
    const r = await w
      .http()
      .post(`/api/hr/employees/${await employeeOf(owner)}/credential-reset`)
      .set(v.as(manager.token))
      .send({});
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(
      await w.prisma.passwordResetToken.count({
        where: { userId: owner.userId, purpose: 'FORCE_RESET_BY_ADMIN' },
      }),
    ).toBe(0);
  });

  it("5b. the owner still covers the manager by the rights he holds: the owner may reset the manager's account", async () => {
    const r = await w
      .http()
      .post(`/api/hr/employees/${await employeeOf(manager)}/credential-reset`)
      .set(v.as(owner.token))
      .send({});
    expect(r.status).toBeLessThan(300);
  });

  it('5c. a trail line is kept as written: it cannot be changed, removed or emptied', async () => {
    const [line] = await w.prisma.$queryRaw<
      { id: string }[]
    >`SELECT id::text FROM change_log ORDER BY id DESC LIMIT 1`;
    expect(line).toBeTruthy();
    await expect(
      w.prisma.$executeRawUnsafe(
        `UPDATE change_log SET record_type = 'x' WHERE id::text = '${line.id}'`,
      ),
    ).rejects.toThrow();
    await expect(
      w.prisma.$executeRawUnsafe(`DELETE FROM change_log WHERE id::text = '${line.id}'`),
    ).rejects.toThrow();
    await expect(w.prisma.$executeRawUnsafe('TRUNCATE change_log')).rejects.toThrow();
  });
});
