// T21A Done-when 1: the real case, run three times with the test clock, each run its own fresh
// venue. Tapas Downtown, cut-off 04:00, Saturday 26 December 2026. Fictional cast only; PINs are
// made here and never written.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { DaysService } from '../src/modules/day-close/days.service';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(600_000);

const SAT = '2026-12-26';
const SUN = '2026-12-27';
const TUE = '2026-12-29';
const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');

let w: T2World;
let endsBefore: number | null = null;

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  const s = await w.prisma.orgSettings.findUnique({ where: { orgId: w.orgId } });
  endsBefore = s?.businessDayEndsHour ?? null;
  await w.prisma.orgSettings.upsert({
    where: { orgId: w.orgId },
    update: { businessDayEndsHour: 4 },
    create: { orgId: w.orgId, businessDayEndsHour: 4 } as any,
  });
});
afterAll(async () => {
  clock.reset();
  if (w) {
    await w.prisma.orgSettings.update({
      where: { orgId: w.orgId },
      data: { businessDayEndsHour: endsBefore ?? 5 },
    });
    await w.app.close();
  }
});

describe.each([1, 2, 3])('T21A Done-when 1: the real case, run %i', (run) => {
  let v: Venue;
  let owner: P, manager: P, accountant: P, supervisor: P, waiter: P, store: P;
  let ivan: P, mercy: P, stella: P;
  const log: string[] = [];
  const say = (s: string) => log.push(`${clock.now().toISOString()}  ${s}`);
  const http = () => w.http();
  const at = (day: string, hhmm: string) => {
    const t = K(day, hhmm);
    clock.set(() => new Date(t.getTime()));
  };
  const ok = (r: { status: number; body: any }, want: number[]): { status: number; body: any } => {
    if (!want.includes(r.status)) throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
    return r;
  };

  beforeAll(async () => {
    clock.set(() => K(SAT, '16:00'));
    v = await freshVenue(w, `T21A real ${run}`);
    await w.prisma.branch.update({
      where: { id: v.B },
      data: { name: `Tapas Downtown (T21A ${w.run} ${run})` },
    });
    owner = await v.person('Owner', 'Esther');
    manager = await v.person('Manager', 'Moses');
    accountant = await v.person('Accountant', 'Rehema');
    supervisor = await v.person('Supervisor', 'Grace');
    waiter = await v.person('Waiter', 'Amina');
    store = await v.person('Store Manager', 'Joel');
    ivan = await v.person('Cashier', 'Ivan');
    mercy = await v.person('Cashier', 'Mercy');
    stella = await v.person('Cashier', 'Stella');
  });

  it("the night, the close by itself, Sunday, the late bill, the signature and Tuesday's refund", async () => {
    // ── Saturday evening ──
    at(SAT, '17:00');
    for (const p of [supervisor, waiter, ivan, mercy, stella]) {
      ok(await http().post('/api/shifts/open').set(v.as(p.token)).send({}), [200, 201]);
    }
    const sat = await w.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: v.B, day: SAT } },
    });
    expect(sat.status).toBe('OPEN');
    expect(sat.number).toBe(1);
    say(`Saturday opened by the first act (${sat.openedHow}), number ${sat.number}`);

    const tills: Record<string, string> = {};
    for (const [p, code] of [
      [ivan, 'T21A-I'],
      [mercy, 'T21A-M'],
      [stella, 'T21A-S'],
    ] as [P, string][]) {
      const t = ok(
        await http()
          .post('/api/tills/open')
          .set(v.as(p.token))
          .send({ tillCode: code, openingFloat: 50000 }),
        [200, 201],
      );
      tills[p.firstName] = t.body.id;
    }
    const paella = await v.item('Seafood paella', 45000);
    const goat = await v.item('Goat platter', 60000);
    const wine = await v.item('House wine bottle', 90000, { station: 'BAR', itemType: 'DRINK' });
    const mix = await v.item('Tapas for the table', 64000);
    const pay = async (p: P, orderId: string, payments: Record<string, unknown>[]) =>
      ok(
        await http().post(`/api/pos/orders/${orderId}/close`).set(v.as(p.token)).send({ payments }),
        [200],
      );

    at(SAT, '19:10');
    const a = await orderWith(w, v, waiter, (await v.table('A1')).id, [[paella.id, 1]]);
    await pay(mercy, a.orderId, [{ method: 'CASH', amount: '45000.00' }]);
    at(SAT, '20:30');
    const b = await orderWith(w, v, waiter, (await v.table('A2')).id, [[wine.id, 1]]);
    await pay(stella, b.orderId, [{ method: 'CARD', amount: '90000.00', last4: '4417' }]);
    at(SAT, '21:45');
    const c = await orderWith(w, v, waiter, (await v.table('A3')).id, [[goat.id, 1]]);
    await pay(ivan, c.orderId, [{ method: 'CASH', amount: '60000.00' }]);
    at(SAT, '23:00');
    const d = await orderWith(w, v, waiter, (await v.table('A4')).id, [
      [goat.id, 2],
      [paella.id, 1],
      [mix.id, 1],
    ]);
    // 60000 × 2 + 45000 + 64000 = 229000, left open past the cut-off: 49000 cash and 180000 MTN at 04:20.

    // ── 23:40: an incident, urgent (a fight) ──
    at(SAT, '23:40');
    const inc = ok(
      await http()
        .post('/api/handed-in')
        .set(v.as(supervisor.token))
        .send({
          form: 'IN',
          answers: { kind: 'FIGHT', what: 'Two guests fought at the bar; both walked out' },
          private: { note: 'Staff note for the manager' },
        }),
      [201],
    ).body;
    expect(inc.toLevel).toBe('MANAGER');
    expect(inc.urgent).toBe(true);
    say('23:40 incident handed in by the supervisor, to the manager, urgent');

    // ── 00:45: past the hour, nobody opened it: it climbs to the owner ──
    at(SUN, '00:45');
    const days = w.app.get(DaysService);
    const tick1 = await days.tick({ organizationId: w.orgId, branchId: v.B });
    expect(tick1.climbed).toBeGreaterThanOrEqual(1);
    const seenByManager = ok(
      await http().get(`/api/handed-in/${inc.id}`).set(v.as(manager.token)),
      [200],
    ).body;
    const seenByOwner = ok(
      await http().get(`/api/handed-in/${inc.id}`).set(v.as(owner.token)),
      [200],
    ).body;
    for (const s of [seenByManager, seenByOwner]) {
      expect(s.toLevel).toBe('OWNER');
      expect((s.events as { what: string }[]).some((e) => e.what === 'CLIMBED')).toBe(true);
    }
    say('00:45 the incident climbed to the owner; the manager and the owner both see CLIMBED');

    // ── 04:20: 180,000 by MTN on the open bill: past the cut-off, still Saturday ──
    at(SUN, '04:20');
    await pay(mercy, d.orderId, [
      { method: 'CASH', amount: '49000.00' },
      { method: 'MOMO', amount: '180000.00', last4: '7781', network: 'MTN', seen: 'SEEN' },
    ]);
    const momo = await w.prisma.payment.findFirstOrThrow({
      where: { orderId: d.orderId, method: 'MOMO' },
    });
    expect(momo.tradingDay).toBe(SAT);
    const stillSat = ok(await http().get('/api/days').set(v.as(manager.token)), [200]).body;
    expect(stillSat.day).toBe(SAT);
    expect(stillSat.pastCutOff).toBe(true);
    expect(stillSat.status).toBe('OPEN');
    say(
      '04:20 MTN 180,000 belongs to Saturday; the clock only warns (pastCutOff true, still OPEN)',
    );

    // ── 04:25: the phones and the card are read, blind ──
    at(SUN, '04:25');
    for (const [source, amount] of [
      ['MTN', '180000'],
      ['CARD', '90000'],
    ]) {
      const r = ok(
        await http()
          .post(`/api/days/${SAT}/reads`)
          .set(v.as(supervisor.token))
          .send({ source, amount }),
        [201],
      ).body;
      expect(r).not.toHaveProperty('expected');
      expect(r).not.toHaveProperty('difference');
    }
    const blind = ok(await http().get(`/api/days/${SAT}`).set(v.as(manager.token)), [200]).body;
    expect(blind.reads.every((x: Record<string, unknown>) => !('difference' in x))).toBe(true);

    // ── 04:30: three blind drawers; Ivan is 7,000 short ──
    at(SUN, '04:30');
    const count = async (p: P, counted: number) =>
      ok(
        await http()
          .post(`/api/tills/${tills[p.firstName]}/reconcile`)
          .set(v.as(p.token))
          .send({
            countedCash: counted,
            varianceReason: counted ? 'Counted at the close' : undefined,
          }),
        [200],
      );
    await count(mercy, 50000 + 45000 + 49000);
    await count(stella, 50000);
    await count(ivan, 50000 + 60000 - 7000);
    const dcs = await w.prisma.handedIn.findMany({
      where: { branchId: v.B, form: 'DC', businessDay: SAT },
    });
    expect(dcs).toHaveLength(3);
    const ivanDc = dcs.find((x) => x.byUserId === ivan.userId)!;
    expect(ivanDc.state).toBe('SENT');
    expect(ivanDc.toLevel).toBe('MANAGER');
    expect(
      dcs
        .filter((x) => x.byUserId !== ivan.userId)
        .every((x) => x.state === 'ACCEPTED' && x.acceptedHow === 'SYSTEM'),
    ).toBe(true);
    // Blind: Ivan sees his count, not what should have been there.
    const ivanSees = ok(
      await http().get(`/api/handed-in/${ivanDc.id}`).set(v.as(ivan.token)),
      [200],
    ).body;
    expect(ivanSees.difference ?? null).toBeNull();
    expect(ivanSees.figures?.expected ?? null).toBeNull();
    say(
      '04:30 three drawers counted blind; Mercy and Stella accepted by the system; Ivan 7,000 short, to the manager',
    );

    // ── 04:35: the supervisor's shift report, sent back once ──
    at(SUN, '04:35');
    const sr = ok(
      await http()
        .post('/api/handed-in')
        .set(v.as(supervisor.token))
        .send({
          form: 'SR',
          answers: {
            lines: [
              { ok: true, words: 'Floor clean' },
              { ok: true, words: 'Stock room locked' },
            ],
          },
        }),
      [201],
    ).body;
    expect(sr.state).toBe('SENT');
    const back = ok(
      await http()
        .post(`/api/handed-in/${sr.id}/send-back`)
        .set(v.as(manager.token))
        .send({ question: "What happened to Ivan's drawer?" }),
      [200],
    ).body;
    expect(back.state).toBe('BACK');
    ok(
      await http()
        .post(`/api/handed-in/${sr.id}/send-back`)
        .set(v.as(manager.token))
        .send({ question: 'Again?' }),
      [409],
    );
    const sr2 = ok(
      await http()
        .post(`/api/handed-in/${sr.id}/answer`)
        .set(v.as(supervisor.token))
        .send({
          answers: {
            lines: [
              { ok: true, words: 'Floor clean' },
              { ok: true, words: 'Ivan gave change twice on one bill' },
            ],
          },
        }),
      [200],
    ).body;
    say(
      '04:35 the shift report was sent back once; a second send-back was refused; the supervisor answered',
    );

    // ── 04:40: the checks ──
    at(SUN, '04:40');
    ok(
      await http()
        .post(`/api/handed-in/${ivanDc.id}/accept`)
        .set(v.as(manager.token))
        .send({ words: 'Short 7,000; talk on Monday' }),
      [200],
    );
    ok(
      await http().post(`/api/handed-in/${sr2.id}/accept`).set(v.as(manager.token)).send({}),
      [200],
    );
    ok(
      await http()
        .post(`/api/handed-in/${inc.id}/accept`)
        .set(v.as(owner.token))
        .send({ words: 'Seen' }),
      [200],
    );
    for (const p of [waiter, ivan, mercy, stella, supervisor]) {
      const s = await w.prisma.shift.findFirstOrThrow({
        where: { branchId: v.B, openedById: p.userId, status: 'OPEN' },
      });
      ok(await http().post(`/api/shifts/${s.id}/close`).set(v.as(p.token)).send({}), [200, 201]);
    }
    const before = ok(await http().get(`/api/days/${SAT}`).set(v.as(manager.token)), [200]).body;
    if (before.left.length)
      say(`left before 04:50: ${JSON.stringify(before.left.map((l: { kind: string }) => l.kind))}`);
    expect(before.left).toEqual([]);

    // ── 04:50: nothing left: the day closes by itself ──
    at(SUN, '04:50');
    const tick2 = await days.tick({ organizationId: w.orgId, branchId: v.B });
    expect(tick2.closed).toContain(SAT);
    const closed = await w.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: v.B, day: SAT } },
    });
    expect(closed.status).toBe('CLOSED');
    expect(closed.closedHow).toBe('BY_ITSELF');
    expect(closed.closedAt?.toISOString()).toBe(K(SUN, '04:50').toISOString());
    const dr = await w.prisma.handedIn.findFirstOrThrow({
      where: { branchId: v.B, businessDay: SAT, form: 'DR' },
    });
    const wrong = (dr.wrong as { kind: string }[]) ?? [];
    expect(wrong.some((x) => x.kind === 'TILL')).toBe(true);
    expect(wrong.some((x) => x.kind === 'INCIDENT')).toBe(true);
    const after = ok(await http().get(`/api/days/${SAT}`).set(v.as(manager.token)), [200]).body;
    const mtn = after.reads.find((x: { source: string }) => x.source === 'MTN');
    const card = after.reads.find((x: { source: string }) => x.source === 'CARD');
    expect(mtn.difference).toBe('0.00');
    expect(card.difference).toBe('0.00');
    const supSees = ok(
      await http().get(`/api/days/${SAT}`).set(v.as(supervisor.token)),
      [200],
    ).body;
    expect(supSees.reads.every((x: Record<string, unknown>) => !('difference' in x))).toBe(true);
    say(
      `04:50 Saturday closed by itself; the day report lists ${wrong.length} things that went wrong (${[...new Set(wrong.map((x) => x.kind))].join(', ')}); MTN and card differences 0.00, shown to the manager only`,
    );

    // ── Sunday 06:00: the store keeper opens Sunday ──
    at(SUN, '06:00');
    ok(await http().post('/api/shifts/open').set(v.as(store.token)).send({}), [200, 201]);
    const sun = await w.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: v.B, day: SUN } },
    });
    expect(sun.status).toBe('OPEN');
    expect(sun.openedById).toBe(store.userId);
    expect(sun.number).toBe(2);
    say(
      `06:00 Sunday opened by the store keeper's first act (${sun.openedHow}), number ${sun.number}`,
    );

    // ── 11:00: a late 64,000 bill from a phone that was offline, with two people ──
    at(SUN, '11:00');
    const v1 = await w.prisma.dayReportVersion.findFirstOrThrow({
      where: { branchId: v.B, day: SAT, version: 1 },
    });
    const late = ok(
      await http()
        .post(`/api/days/${SAT}/late-entries`)
        .set(v.as(mercy.token))
        .send({
          reasonCode: 'OFFLINE_DEVICE',
          words: 'The bar phone lost the network from 22:00',
          deviceAt: K(SAT, '22:15').toISOString(),
          sale: {
            clientSaleId: `t21a-late-${w.run}-${run}`,
            tillCode: 'T21A-M',
            lines: [{ menuItemId: mix.id, quantity: 1 }],
            payment: { method: 'CASH', tenderedAmount: 64000 },
          },
        }),
      [201],
    ).body;
    expect(late.state).toBe('WAITING');
    ok(
      await http()
        .post(`/api/days/entries/${late.id}/decide`)
        .set(v.as(mercy.token))
        .send({ yes: true }),
      [403],
    );
    const decided = ok(
      await http()
        .post(`/api/days/entries/${late.id}/decide`)
        .set(v.as(manager.token))
        .send({ yes: true }),
      [200],
    ).body;
    expect(decided.state).toBe('ACCEPTED');
    const rep = ok(
      await http().get(`/api/days/${SAT}/report`).set(v.as(manager.token)),
      [200],
    ).body;
    expect(rep.line).toBe('as closed, now, 1 late entry');
    const v1Again = await w.prisma.dayReportVersion.findFirstOrThrow({ where: { id: v1.id } });
    expect(JSON.stringify(v1Again.report)).toBe(JSON.stringify(v1.report));
    const lateOrder = await w.prisma.order.findFirstOrThrow({ where: { id: decided.subjectId } });
    expect(lateOrder.tradingDay).toBe(SAT);
    say(
      `11:00 the late 64,000 bill was entered by the cashier and accepted by the manager: "${rep.line}"; version 1 unchanged`,
    );

    // ── 12:00: the accountant signs ──
    at(SUN, '12:00');
    const signed = ok(
      await http().post(`/api/days/${SAT}/sign`).set(v.as(accountant.token)).send({}),
      [200],
    ).body;
    expect(signed.status).toBe('SIGNED');
    const satNow = await w.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: v.B, day: SAT } },
    });
    expect(satNow.status).toBe('SIGNED');
    expect(satNow.signedById).toBe(accountant.userId);
    say('12:00 the accountant signed Saturday');

    // ── Tuesday: a 20,000 refund on Saturday's bill is Tuesday's money, pointing back ──
    at(TUE, '15:00');
    const pa = await w.prisma.payment.findFirstOrThrow({ where: { orderId: a.orderId } });
    const rf = ok(
      await http()
        .post(`/api/pos/orders/${a.orderId}/refunds`)
        .set(v.as(manager.token))
        .send({ paymentId: pa.id, amount: 20000, reason: 'Paella came cold' }),
      [201],
    ).body;
    const refund = await w.prisma.refund.findUniqueOrThrow({
      where: { id: rf.id ?? rf.refund?.id },
    });
    expect(refund.businessDay).toBe(TUE);
    const billOf = await w.prisma.order.findUniqueOrThrow({ where: { id: refund.orderId } });
    expect(billOf.tradingDay).toBe(SAT);
    const satLast = await w.prisma.businessDay.findUniqueOrThrow({
      where: { branchId_day: { branchId: v.B, day: SAT } },
    });
    expect(satLast.status).toBe('SIGNED');
    expect(satLast.reportVersion).toBe(2);
    say(
      "Tuesday 15:00 a 20,000 refund: its day is Tuesday, its bill's day is Saturday; signed Saturday did not move",
    );

    fs.mkdirSync(PROOF, { recursive: true });
    fs.writeFileSync(path.join(PROOF, `done1_real_case_run${run}.txt`), log.join('\n') + '\n');
  });
});
