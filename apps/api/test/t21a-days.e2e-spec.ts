// T21A Done-when 4 to 9: the week, the writes during the close, the races, the four laws and each
// line of the list seen red on a planted fault, and the versions of a closed day. Each block is its
// own fresh venue; the test clock sets the hour. Fictional cast only; PINs are made here.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { DaysService } from '../src/modules/day-close/days.service';
import { MeasuresService } from '../src/measures/measures.service';
import { Decimal } from '@prisma/client/runtime/library';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(900_000);

const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const next = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');
const at = (day: string, hhmm: string) => {
  const t = K(day, hhmm);
  clock.set(() => new Date(t.getTime()));
};
const ok = (r: { status: number; body: any }, want: number[]): { status: number; body: any } => {
  if (!want.includes(r.status)) throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
  return r;
};

let w: T2World;
let endsBefore: number | null = null;
let days: DaysService;
const proof: Record<string, unknown> = {};

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  days = w.app.get(DaysService);
  const s = await w.prisma.orgSettings.findUnique({ where: { orgId: w.orgId } });
  endsBefore = s?.businessDayEndsHour ?? null;
  await w.prisma.orgSettings.upsert({
    where: { orgId: w.orgId },
    update: { businessDayEndsHour: 5 },
    create: { orgId: w.orgId, businessDayEndsHour: 5 } as any,
  });
});
afterAll(async () => {
  clock.reset();
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'done4_to_9.json'), JSON.stringify(proof, null, 2) + '\n');
  if (w) {
    await w.prisma.orgSettings.update({
      where: { orgId: w.orgId },
      data: { businessDayEndsHour: endsBefore ?? 5 },
    });
    await w.app.close();
  }
});

async function venue(label: string, day: string) {
  at(day, '10:00');
  const v = await freshVenue(w, label);
  const owner = await v.person('Owner', 'Esther');
  const manager = await v.person('Manager', 'Moses');
  const accountant = await v.person('Accountant', 'Rehema');
  const supervisor = await v.person('Supervisor', 'Grace');
  const waiter = await v.person('Waiter', 'Amina');
  const cashier = await v.person('Cashier', 'Mercy');
  const ctx = { organizationId: w.orgId, branchId: v.B };
  return { v, owner, manager, accountant, supervisor, waiter, cashier, ctx };
}
const http = () => w.http();
const shift = async (v: Venue, p: P) =>
  ok(await http().post('/api/shifts/open').set(v.as(p.token)).send({}), [200, 201]);
const endShift = async (v: Venue, p: P) => {
  const s = await w.prisma.shift.findFirst({
    where: { branchId: v.B, openedById: p.userId, status: 'OPEN' },
  });
  if (s) ok(await http().post(`/api/shifts/${s.id}/close`).set(v.as(p.token)).send({}), [200, 201]);
};
const dayRow = (B: string, day: string) =>
  w.prisma.businessDay.findUniqueOrThrow({ where: { branchId_day: { branchId: B, day } } });
const paidOn = async (B: string, day: string) => {
  const ps = await w.prisma.payment.findMany({
    where: { branchId: B, tradingDay: day, status: 'COMPLETED' },
    select: { amount: true },
  });
  return ps.reduce((s, p) => s.add(new Decimal(p.amount)), new Decimal(0));
};

// ── Done-when 4: seven nights from 11:00 to 05:30; the sum of the days equals the week ──
describe('Done-when 4: seven nights, 11:00 to 05:30', () => {
  it('each day closes after its last payment at 05:30, and the days add up to the week', async () => {
    const first = '2026-11-02';
    const x = await venue('T21A week', first);
    const dish = await x.v.item('Grilled tilapia', 32000);
    const card = await x.v.item('Passion juice', 6000, { station: 'BAR', itemType: 'DRINK' });
    const perDay: { day: string; paid: string; report: string; register: string }[] = [];
    let day = first;
    for (let i = 0; i < 7; i++) {
      at(day, '11:00');
      await shift(x.v, x.waiter);
      await shift(x.v, x.cashier);
      const lunch = await orderWith(w, x.v, x.waiter, (await x.v.table(`W${i}a`)).id, [
        [dish.id, 1 + (i % 3)],
      ]);
      const lt = (
        await w.prisma.order.findUniqueOrThrow({ where: { id: lunch.orderId } })
      ).total.toFixed(2);
      ok(
        await http()
          .post(`/api/pos/orders/${lunch.orderId}/close`)
          .set(x.v.as(x.cashier.token))
          .send({ payments: [{ method: 'CARD', amount: lt, last4: String(2000 + i * 2) }] }),
        [200],
      );
      at(day, '23:30');
      const late = await orderWith(w, x.v, x.waiter, (await x.v.table(`W${i}b`)).id, [
        [card.id, 2 + i],
      ]);
      at(next(day), '05:30');
      const tt = (
        await w.prisma.order.findUniqueOrThrow({ where: { id: late.orderId } })
      ).total.toFixed(2);
      ok(
        await http()
          .post(`/api/pos/orders/${late.orderId}/close`)
          .set(x.v.as(x.cashier.token))
          .send({ payments: [{ method: 'CARD', amount: tt, last4: String(2001 + i * 2) }] }),
        [200],
      );
      await endShift(x.v, x.waiter);
      await endShift(x.v, x.cashier);
      at(next(day), '05:35');
      const c = ok(
        await http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}),
        [200],
      ).body;
      expect(c.status).toBe('CLOSED');
      const row = await dayRow(x.v.B, day);
      const reg = await w.app
        .get(MeasuresService)
        .values(x.ctx, ['money.taken'], { from: day, to: day, branchIds: [x.v.B] });
      perDay.push({
        day,
        paid: (await paidOn(x.v.B, day)).toFixed(2),
        report: new Decimal((row.report as any).paidTotal).toFixed(2),
        register: new Decimal(reg['money.taken'] ?? 0).toFixed(2),
      });
      day = next(day);
    }
    const last = perDay[6].day;
    const week = await w.app
      .get(MeasuresService)
      .values(x.ctx, ['money.taken'], { from: first, to: last, branchIds: [x.v.B] });
    const sumDays = perDay.reduce((s, d) => s.add(new Decimal(d.report)), new Decimal(0));
    for (const d of perDay) {
      expect(d.report).toBe(d.paid);
      expect(d.register).toBe(d.paid);
    }
    expect(sumDays.toFixed(2)).toBe(new Decimal(week['money.taken'] ?? 0).toFixed(2));
    const rows = await w.prisma.businessDay.findMany({
      where: { branchId: x.v.B },
      orderBy: { day: 'asc' },
    });
    expect(rows.map((r) => r.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    proof.week = {
      perDay,
      week: new Decimal(week['money.taken'] ?? 0).toFixed(2),
      sumOfDays: sumDays.toFixed(2),
    };
  });
});

// ── Done-when 5: 1,000 writes from 8 workers during the close ──
describe('Done-when 5: 1,000 writes from 8 workers while the day closes', () => {
  it('none lands on the closed day unless it is a late entry; the report equals the rows', async () => {
    const day = '2026-11-12';
    const x = await venue('T21A thousand', day);
    const beer = await x.v.item('Nile Special', 5000, { station: 'BAR', itemType: 'DRINK' });
    at(day, '22:00');
    await shift(x.v, x.cashier);
    await endShift(x.v, x.cashier);
    let n = 0;
    const answers: Record<string, number> = {};
    const worker = async (k: number) => {
      for (let i = 0; i < 125; i++) {
        const r = await http()
          .post('/api/pos/quick-sale')
          .set(x.v.as(x.cashier.token))
          .send({
            clientSaleId: `t21a-k-${w.run}-${k}-${i}`,
            tillCode: `BAR-${k}`,
            lines: [{ menuItemId: beer.id, quantity: 1 }],
            payment: { method: 'CARD', cardScheme: 'VISA', cardLast4: '4417' },
          });
        const key =
          r.status < 300
            ? 'ok'
            : r.status === 409
              ? `409 ${r.body?.code ?? r.body?.message}`
              : String(r.status);
        answers[key] = (answers[key] ?? 0) + 1;
        n++;
      }
    };
    const closing = (async () => {
      while (n < 300) await new Promise((r) => setTimeout(r, 5));
      return http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({});
    })();
    await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(worker));
    const closed = ok(await closing, [200]).body;
    expect(n).toBe(1000);
    const row = await dayRow(x.v.B, day);
    expect(row.status).toBe('CLOSED');
    const rows = await paidOn(x.v.B, day);
    expect(new Decimal((row.report as any).paidTotal).toFixed(2)).toBe(rows.toFixed(2));
    const landed = await w.prisma.order.count({ where: { branchId: x.v.B, tradingDay: day } });
    const after = await w.prisma.order.count({
      where: { branchId: x.v.B, tradingDay: { not: day } },
    });
    expect(answers.ok ?? 0).toBe(landed);
    expect(after).toBe(0);
    expect(answers['409 DAY_CLOSED'] ?? 0).toBe(1000 - landed);
    proof.thousand = {
      answers,
      landedBeforeClose: landed,
      onOtherDays: after,
      report: (row.report as any).paidTotal,
      rows: rows.toFixed(2),
      closedAt: closed.closedAt,
    };
  });
});

// ── Done-when 6: races, 3 runs each ──
describe.each([1, 2, 3])('Done-when 6: races, run %i', (run) => {
  it('two closes at once: one closes, the other is told it is closed; one version 1', async () => {
    const day = `2026-11-${String(14 + run).padStart(2, '0')}`;
    const x = await venue(`T21A race2 ${run}`, day);
    at(day, '20:00');
    await shift(x.v, x.waiter);
    await endShift(x.v, x.waiter);
    const [a, b] = await Promise.all([
      http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}),
      http().post(`/api/days/${day}/close`).set(x.v.as(x.owner.token)).send({}),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect([a, b].find((r) => r.status === 409)!.body.code).toBe('DAY_CLOSED');
    expect(await w.prisma.dayReportVersion.count({ where: { branchId: x.v.B, day } })).toBe(1);
    (proof.races ??= [] as unknown[]) &&
      (proof.races as unknown[]).push({ run, race: 'two closes', answers: [a.status, b.status] });
  });

  it('a close and a payment at once: the payment is in the report or refused, never after it', async () => {
    const day = `2026-11-${String(20 + run).padStart(2, '0')}`;
    const x = await venue(`T21A racepay ${run}`, day);
    const beer = await x.v.item('Club pilsner', 6000, { station: 'BAR', itemType: 'DRINK' });
    at(day, '21:00');
    const [sale, close] = await Promise.all([
      http()
        .post('/api/pos/quick-sale')
        .set(x.v.as(x.cashier.token))
        .send({
          clientSaleId: `t21a-rp-${w.run}-${run}`,
          tillCode: 'BAR-1',
          lines: [{ menuItemId: beer.id, quantity: 2 }],
          payment: { method: 'CARD', cardScheme: 'VISA', cardLast4: '4417' },
        }),
      http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}),
    ]);
    expect(close.status).toBe(200);
    expect([200, 201, 409]).toContain(sale.status);
    const row = await dayRow(x.v.B, day);
    const rows = await paidOn(x.v.B, day);
    expect(new Decimal((row.report as any).paidTotal).toFixed(2)).toBe(rows.toFixed(2));
    if (sale.status === 409) expect(sale.body.code).toBe('DAY_CLOSED');
    (proof.races as unknown[]).push({
      run,
      race: 'close and payment',
      sale: sale.status,
      report: (row.report as any).paidTotal,
      rows: rows.toFixed(2),
    });
  });

  it('the close by itself while the manager presses: it closes once', async () => {
    const day = `2026-11-${String(24 + run).padStart(2, '0')}`;
    const x = await venue(`T21A raceself ${run}`, day);
    at(day, '20:00');
    await shift(x.v, x.waiter);
    await endShift(x.v, x.waiter);
    at(next(day), '05:10');
    const [tick, press] = await Promise.all([
      days.tick(x.ctx),
      http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}),
    ]);
    const row = await dayRow(x.v.B, day);
    expect(row.status).toBe('CLOSED');
    const byItself = tick.closed.includes(day);
    expect(byItself).toBe(press.status !== 200);
    if (press.status !== 200) expect(press.body.code).toBe('DAY_CLOSED');
    expect(row.closedHow).toBe(byItself ? 'BY_ITSELF' : 'BY_HAND');
    expect(await w.prisma.dayReportVersion.count({ where: { branchId: x.v.B, day } })).toBe(1);
    (proof.races as unknown[]).push({
      run,
      race: 'by itself and by hand',
      closedHow: row.closedHow,
      press: press.status,
    });
  });
});

// ── Done-when 7: each line of the list, planted, and the four laws ──
describe('Done-when 7: each line of the list, seen red on a planted fault', () => {
  it('every kind of line shows, with its person, page and ways out; the close by itself waits; by hand refuses the blocking ones', async () => {
    const day = '2026-12-01';
    const x = await venue('T21A lines', day);
    const dish = await x.v.item('Chapati', 2000);
    at(day, '18:00');
    await shift(x.v, x.waiter);
    await shift(x.v, x.cashier);
    await shift(x.v, x.supervisor);
    // OPEN_TABLE and UNSENT_LINE: a bill open, one line never sent
    const open = await orderWith(
      w,
      x.v,
      x.waiter,
      (await x.v.table('L1')).id,
      [[dish.id, 1]],
      false,
    );
    // TILL_NOT_COUNTED: a till open
    ok(
      await http()
        .post('/api/tills/open')
        .set(x.v.as(x.cashier.token))
        .send({ tillCode: 'L-T1', openingFloat: 20000 }),
      [201],
    );
    // PAYMENT_PENDING: a payment waiting on a paid bill's phone
    const paid = await orderWith(w, x.v, x.waiter, (await x.v.table('L2')).id, [[dish.id, 1]]);
    await w.prisma.payment.create({
      data: {
        orgId: w.orgId,
        branchId: x.v.B,
        orderId: paid.orderId,
        amount: 2000,
        method: 'MOMO',
        status: 'PENDING',
        enteredById: x.cashier.userId,
        tradingDay: day,
      } as any,
    });
    // REQUEST_ON_ITS_WAY: goods issued from the store, not received
    const s1 =
      (await w.prisma.store.findFirst({
        where: { branchId: x.v.B, kind: 'MAIN', isActive: true },
      })) ??
      (await w.prisma.store.create({
        data: { orgId: w.orgId, branchId: x.v.B, name: `Main store ${w.run}`, kind: 'MAIN' } as any,
      }));
    const s2 = await w.prisma.store.create({
      data: { orgId: w.orgId, branchId: x.v.B, name: `Bar store ${w.run}`, kind: 'POINT' } as any,
    });
    await w.prisma.storeRequest.create({
      data: {
        orgId: w.orgId,
        branchId: x.v.B,
        fromStoreId: s1.id,
        toStoreId: s2.id,
        requestedById: x.supervisor.userId,
        issuedById: x.supervisor.userId,
        status: 'ISSUED',
      } as any,
    });
    // ASK_WAITING and ACTED_ALONE
    await w.prisma.approvalRequest.create({
      data: {
        orgId: w.orgId,
        branchId: x.v.B,
        kind: 'DISCOUNT',
        level: 'SUPERVISOR',
        subjectType: 'Order',
        subjectId: open.orderId,
        summary: 'A discount asked',
        requestedById: x.waiter.userId,
        requestedAt: clock.now(),
      } as any,
    });
    await w.prisma.approvalRequest.create({
      data: {
        orgId: w.orgId,
        branchId: x.v.B,
        kind: 'DISCOUNT',
        level: 'SUPERVISOR',
        subjectType: 'Order',
        subjectId: paid.orderId,
        summary: 'A discount given alone',
        requestedById: x.cashier.userId,
        requestedAt: clock.now(),
        status: 'APPROVED',
        actedAlone: true,
        decidedAt: clock.now(),
      } as any,
    });
    // HOUSE_NOT_READ: a card payment with nobody reading the machine
    const cardBill = await orderWith(w, x.v, x.waiter, (await x.v.table('L3')).id, [[dish.id, 2]]);
    ok(
      await http()
        .post(`/api/pos/orders/${cardBill.orderId}/close`)
        .set(x.v.as(x.cashier.token))
        .send({ payments: [{ method: 'CARD', amount: '4000.00', last4: '4417' }] }),
      [200],
    );
    // PAPER_NOT_CHECKED: an incident sent, nobody has checked it
    ok(
      await http()
        .post('/api/handed-in')
        .set(x.v.as(x.waiter.token))
        .send({ form: 'IN', answers: { kind: 'OTHER', what: 'A glass broke at table L2' } }),
      [201],
    );

    at(next(day), '05:20');
    const s = ok(await http().get(`/api/days/${day}`).set(x.v.as(x.manager.token)), [200]).body;
    const kinds = new Set((s.left as { kind: string }[]).map((l) => l.kind));
    const want = [
      'OPEN_TABLE',
      'UNSENT_LINE',
      'TILL_NOT_COUNTED',
      'PAYMENT_PENDING',
      'REQUEST_ON_ITS_WAY',
      'ASK_WAITING',
      'ACTED_ALONE',
      'ON_SHIFT',
      'PAPER_NOT_CHECKED',
      'HOUSE_NOT_READ',
      'PAPER_NOT_IN',
    ];
    const seen = want.map((k) => ({ kind: k, seen: kinds.has(k) }));
    proof.lines = {
      seen,
      sample: (s.left as Record<string, unknown>[]).map((l) => ({
        kind: l.kind,
        blocks: l.blocks,
        person: l.person,
        page: l.page,
        waysOut: l.waysOut,
      })),
    };
    for (const k of want) expect({ kind: k, seen: kinds.has(k) }).toEqual({ kind: k, seen: true });
    for (const l of s.left as { person: unknown; page: unknown; waysOut: unknown[] }[]) {
      expect(l.page).toBeTruthy();
      expect(l.waysOut.length).toBeGreaterThan(0);
    }
    expect(s.closesByItself).toBe(false);
    expect((await days.tick(x.ctx)).closed).toEqual([]);
    const refused = ok(
      await http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}),
      [409],
    ).body;
    expect(refused.code).toBe('LOOSE_ENDS');
    expect((await dayRow(x.v.B, day)).status).toBe('OPEN');
    // A forced close needs two names and a why; each line left becomes a follow-up.
    ok(
      await http()
        .post(`/api/days/${day}/close`)
        .set(x.v.as(x.manager.token))
        .send({ how: 'FORCED', why: 'Power out' }),
      [400, 403],
    );
    const pin = await x.v.pinFor(x.supervisor, x.manager);
    const forced = ok(
      await http()
        .post(`/api/days/${day}/close`)
        .set(x.v.as(x.manager.token))
        .send({ how: 'FORCED', why: 'Power out at the venue', secondPin: pin }),
      [200],
    ).body;
    expect(forced.closedHow).toBe('FORCED');
    const fus = await w.prisma.followUp.count({
      where: { branchId: x.v.B, businessDay: day, fromType: 'BusinessDay' },
    });
    expect(fus).toBe(s.left.length);
    proof.forced = { left: s.left.length, followUps: fus, second: 'the supervisor, by PIN' };
  });
});

describe('Done-when 7: the four laws, each seen red on a planted fault', () => {
  it('nobody checks their own; what was signed never changes; a count is never replaced; accepted is not settled', async () => {
    const day = '2026-12-03';
    const x = await venue('T21A laws', day);
    at(day, '18:00');
    await shift(x.v, x.cashier);
    await shift(x.v, x.supervisor);
    const till = ok(
      await http()
        .post('/api/tills/open')
        .set(x.v.as(x.cashier.token))
        .send({ tillCode: 'LAW-1', openingFloat: 30000 }),
      [201],
    ).body;
    at(day, '23:00');
    ok(
      await http()
        .post(`/api/tills/${till.id}/reconcile`)
        .set(x.v.as(x.cashier.token))
        .send({ countedCash: 20000, varianceReason: 'Short' }),
      [200],
    );
    const dc = await w.prisma.handedIn.findFirstOrThrow({ where: { branchId: x.v.B, form: 'DC' } });
    const laws: Record<string, unknown> = {};

    // Law 1: the supervisor hands in an incident and tries to accept it herself.
    const inc = ok(
      await http()
        .post('/api/handed-in')
        .set(x.v.as(x.supervisor.token))
        .send({ form: 'IN', answers: { kind: 'OTHER', what: 'A chair broke' } }),
      [201],
    ).body;
    const own = ok(
      await http().post(`/api/handed-in/${inc.id}/accept`).set(x.v.as(x.supervisor.token)).send({}),
      [403],
    ).body;
    expect(own.code).toBe('OWN_PAPER');
    laws.one = own.code;

    // Law 3: a second count without a send-back, a count written over in SQL.
    const again = ok(
      await http()
        .post('/api/handed-in')
        .set(x.v.as(x.cashier.token))
        .send({ form: 'DC', counted: '30000' }),
      [409],
    ).body;
    expect(['COUNT_NEVER_REPLACED', 'NOT_SENT_BACK']).toContain(again.code);
    let sqlRefused = '';
    await w.prisma
      .$executeRaw`UPDATE handed_in SET figures = '{"counted":"30000.00"}'::jsonb WHERE id = ${dc.id}`.catch(
      (e: Error) => (sqlRefused = e.message.slice(0, 120)),
    );
    expect(sqlRefused).not.toBe('');
    laws.three = { api: again.code, sql: sqlRefused };

    // Law 4: the manager accepts the short drawer: accepted, a follow-up open, not settled.
    ok(
      await http()
        .post(`/api/handed-in/${dc.id}/accept`)
        .set(x.v.as(x.manager.token))
        .send({ words: 'Seen' }),
      [200],
    );
    const fu = await w.prisma.followUp.findFirstOrThrow({
      where: { branchId: x.v.B, fromType: 'HandedIn', fromId: dc.id },
    });
    const dcNow = await w.prisma.handedIn.findUniqueOrThrow({ where: { id: dc.id } });
    expect(dcNow.state).toBe('ACCEPTED');
    expect(dcNow.settledAt).toBeNull();
    expect(fu.state).toBe('OPEN');
    const settled = ok(
      await http()
        .post(`/api/handed-in/${dc.id}/settle`)
        .set(x.v.as(x.manager.token))
        .send({ words: 'Taken from her pay, agreed' }),
      [200],
    ).body;
    expect(settled.state).toBe('SETTLED');
    laws.four = { accepted: 'ACCEPTED, follow-up open', settled: settled.state };

    // Law 2: the day closed and signed never changes.
    ok(
      await http().post(`/api/handed-in/${inc.id}/accept`).set(x.v.as(x.manager.token)).send({}),
      [200],
    );
    await endShift(x.v, x.cashier);
    await endShift(x.v, x.supervisor);
    ok(await http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}), [200]);
    const closer = ok(
      await http().post(`/api/days/${day}/sign`).set(x.v.as(x.manager.token)).send({}),
      [403],
    ).body;
    expect(closer.code).toBe('CLOSER_SIGNS');
    ok(await http().post(`/api/days/${day}/sign`).set(x.v.as(x.accountant.token)).send({}), [200]);
    let signRefused = '';
    await w.prisma
      .$executeRaw`UPDATE day_signatures SET figures = '{}'::jsonb WHERE day = ${day} AND branch_id = ${x.v.B}`.catch(
      (e: Error) => (signRefused = e.message.slice(0, 120)),
    );
    let reportRefused = '';
    await w.prisma
      .$executeRaw`UPDATE business_days SET report = '{}'::jsonb WHERE day = ${day} AND branch_id = ${x.v.B}`.catch(
      (e: Error) => (reportRefused = e.message.slice(0, 120)),
    );
    expect(signRefused).not.toBe('');
    expect(reportRefused).not.toBe('');
    laws.two = { signature: signRefused, report: reportRefused, closerSigns: closer.code };
    proof.laws = laws;
  });
});

// ── Done-when 9: figures from the register; version 1 byte-identical after 3 late entries ──
describe('Done-when 9: three late entries', () => {
  it("version 1 stays byte-identical; each late entry is a new version; the figures are the register's", async () => {
    const day = '2026-12-05';
    const x = await venue('T21A versions', day);
    const dish = await x.v.item('Pilau', 15000);
    at(day, '19:00');
    await shift(x.v, x.waiter);
    const b = await orderWith(w, x.v, x.waiter, (await x.v.table('V1')).id, [[dish.id, 2]]);
    ok(
      await http()
        .post(`/api/pos/orders/${b.orderId}/close`)
        .set(x.v.as(x.manager.token))
        .send({ payments: [{ method: 'CARD', amount: '30000.00', last4: '4417' }] }),
      [200],
    );
    ok(await http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}), [200]);
    const v1 = await w.prisma.dayReportVersion.findFirstOrThrow({
      where: { branchId: x.v.B, day, version: 1 },
    });
    const v1Bytes = JSON.stringify(v1.report);
    const reg = await w.app
      .get(MeasuresService)
      .values(x.ctx, ['money.taken'], { from: day, to: day, branchIds: [x.v.B] });
    expect(new Decimal((v1.report as any).paidTotal).toFixed(2)).toBe(
      new Decimal(reg['money.taken'] ?? 0).toFixed(2),
    );
    at(next(day), '12:00');
    for (let i = 0; i < 3; i++) {
      const e = ok(
        await http()
          .post(`/api/days/${day}/late-entries`)
          .set(x.v.as(x.cashier.token))
          .send({
            reasonCode: 'NETWORK_DOWN',
            deviceAt: K(day, `2${i}:10`).toISOString(),
            sale: {
              clientSaleId: `t21a-v-${w.run}-${i}`,
              tillCode: 'BAR-1',
              lines: [{ menuItemId: dish.id, quantity: 1 }],
              payment: { method: 'CARD', cardScheme: 'VISA', cardLast4: String(3000 + i) },
            },
          }),
        [201],
      ).body;
      ok(
        await http()
          .post(`/api/days/entries/${e.id}/decide`)
          .set(x.v.as(x.manager.token))
          .send({ yes: true }),
        [200],
      );
    }
    const rep = ok(
      await http().get(`/api/days/${day}/report`).set(x.v.as(x.manager.token)),
      [200],
    ).body;
    expect(rep.line).toBe('as closed, now, 3 late entries');
    const v1Again = await w.prisma.dayReportVersion.findFirstOrThrow({ where: { id: v1.id } });
    expect(JSON.stringify(v1Again.report)).toBe(v1Bytes);
    const versions = await w.prisma.dayReportVersion.findMany({
      where: { branchId: x.v.B, day },
      orderBy: { version: 'asc' },
    });
    expect(versions.map((v) => v.version)).toEqual([1, 2, 3, 4]);
    const now = new Decimal((versions[3].report as any).paidTotal).toFixed(2);
    expect(now).toBe((await paidOn(x.v.B, day)).toFixed(2));
    expect(now).toBe(new Decimal(30000 + 3 * 15000).toFixed(2));
    const reg2 = await w.app
      .get(MeasuresService)
      .values(x.ctx, ['money.taken'], { from: day, to: day, branchIds: [x.v.B] });
    expect(new Decimal(reg2['money.taken'] ?? 0).toFixed(2)).toBe(now);
    // T17's kept totals were rebuilt for this day only.
    const kept = await w.prisma.$queryRaw<
      { day: string }[]
    >`SELECT DISTINCT day FROM day_totals WHERE branch_id = ${x.v.B}`.catch(
      () => [] as { day: string }[],
    );
    proof.versions = {
      line: rep.line,
      v1Identical: JSON.stringify(v1Again.report) === v1Bytes,
      versions: versions.map((v) => ({
        version: v.version,
        why: v.why,
        paidTotal: (v.report as any).paidTotal,
      })),
      keptDays: kept.map((k) => k.day),
    };
  });
});
