// T16B part 0: what T21A left, each repair written red first (Done-when 2). Tapas Downtown, cut-off
// 05:00, the test clock. Fictional cast only; PINs are made here and never written.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { DaysService } from '../src/modules/day-close/days.service';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(600_000);

const FRI = '2026-12-25';
const SAT = '2026-12-26';
const SUN = '2026-12-27';
const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
const dayAdd = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

let w: T2World;
let endsBefore: number | null = null;
const at = (day: string, hhmm: string) => {
  const t = K(day, hhmm);
  clock.set(() => new Date(t.getTime()));
};
const http = () => w.http();
const ok = (r: { status: number; body: any }, want: number[]) => {
  if (!want.includes(r.status)) throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
  return r;
};
const seen: string[] = [];
const note = (s: string) => seen.push(s);

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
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
  fs.writeFileSync(
    path.join(PROOF, `part0_seen_${process.env.T16B_LABEL ?? 'run'}.txt`),
    seen.join('\n') + '\n',
  );
  if (w) {
    await w.prisma.orgSettings.update({
      where: { orgId: w.orgId },
      data: { businessDayEndsHour: endsBefore ?? 5 },
    });
    await w.app.close();
  }
});

/** A fresh venue whose first day is `day`, with the people the tests need. */
async function venue(label: string, day: string) {
  at(day, '16:00');
  const v = await freshVenue(w, `T16B 0 ${label}`);
  const P_ = async (role: string, name: string) => v.person(role, name);
  return { v, P: P_ };
}
const shiftOpen = async (v: Venue, p: P) =>
  ok(await http().post('/api/shifts/open').set(v.as(p.token)).send({}), [200, 201, 409]).body;
const tillOpen = async (v: Venue, p: P, code: string, float = 50000) =>
  ok(
    await http()
      .post('/api/tills/open')
      .set(v.as(p.token))
      .send({ tillCode: code, openingFloat: float }),
    [200, 201],
  ).body;
const pay = async (v: Venue, p: P, orderId: string, payments: Record<string, unknown>[]) =>
  http().post(`/api/pos/orders/${orderId}/close`).set(v.as(p.token)).send({ payments });

// ── 0a. The night lets go (V3-108) ──────────────────────────────────────────────────────────
describe('0a: the night lets go', () => {
  it("Saturday ran late and nobody closed it: Sunday's order, cash and paper stand on Sunday, Saturday's list names what was left", async () => {
    const { v, P: mk } = await venue('0a real', SAT);
    const samuel = await mk('Waiter', 'Samuel');
    const mercy = await mk('Cashier', 'Mercy');
    const irene = await mk('Accountant', 'Irene');
    const dish = await v.item('Tapas for the table', 64000);
    const starter = await v.item('Olives', 12000);
    // Irene's laptop has been signed in since Friday.
    await w.prisma.session.updateMany({
      where: { userId: irene.userId },
      data: { createdAt: K(FRI, '18:00') },
    });
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    await shiftOpen(v, mercy);
    const mercyTill = await tillOpen(v, mercy, `T16B-M-${w.run}`);
    // Samuel clocks in at the door and never clocks out.
    const emp = await w.prisma.employee.findFirstOrThrow({ where: { userId: samuel.userId } });
    ok(
      await http()
        .post('/api/hr/attendance/clock')
        .set(v.as(samuel.token))
        .send({ employeeId: emp.id }),
      [200, 201],
    );
    at(SAT, '21:00');
    const sat = await orderWith(w, v, samuel, (await v.table('S1')).id, [[starter.id, 1]]);
    ok(await pay(v, mercy, sat.orderId, [{ method: 'CASH', amount: '12000.00' }]), [200]);
    const satPaidBefore = await w.prisma.payment.aggregate({
      where: { branchId: v.B, tradingDay: SAT },
      _sum: { amount: true },
    });

    // Sunday 11:10: six hours past the cut-off, all three are still "on Saturday" by what they left.
    at(SUN, '11:10');
    await w.prisma.session.updateMany({
      where: { userId: irene.userId },
      data: { lastActivityAt: K(SUN, '11:09') },
    });
    const sun = await orderWith(w, v, samuel, (await v.table('S2')).id, [[dish.id, 1]]);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: sun.orderId } });
    note(`0a order taken Sunday 11:10 by Samuel (shift open since Saturday): day ${o.tradingDay}`);
    expect(o.tradingDay).toBe(SUN);
    ok(await pay(v, mercy, sun.orderId, [{ method: 'CASH', amount: '64000.00' }]), [200]);
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: sun.orderId } });
    note(`0a cash taken Sunday by Mercy (Saturday's drawer still open): day ${p.tradingDay}`);
    expect(p.tradingDay).toBe(SUN);
    const paper = ok(
      await http()
        .post('/api/handed-in')
        .set(v.as(irene.token))
        .send({
          form: 'IN',
          answers: { kind: 'SUPPLIER', what: "The supplier's paper for the gas came today" },
        }),
      [201],
    ).body;
    note(
      `0a paper written Sunday by Irene (signed in since Friday): day ${paper.businessDay ?? paper.day}`,
    );
    expect(paper.businessDay ?? paper.day).toBe(SUN);

    // Saturday's list names the shift, the clock-in and the drawer; Saturday has not moved.
    const manager = await mk('Manager', 'Moses');
    const satDay = ok(await http().get(`/api/days/${SAT}`).set(v.as(manager.token)), [200]).body;
    const kinds = (satDay.left as { kind: string; personId: string | null }[]).map(
      (l) =>
        `${l.kind}:${l.personId === samuel.userId ? 'Samuel' : l.personId === mercy.userId ? 'Mercy' : '?'}`,
    );
    note(`0a Saturday's list: ${kinds.join(', ')}`);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'ON_SHIFT:Samuel',
        'ON_SHIFT:Mercy',
        'TILL_NOT_COUNTED:Mercy',
        'ON_THE_CLOCK:Samuel',
      ]),
    );
    const satPaidAfter = await w.prisma.payment.aggregate({
      where: { branchId: v.B, tradingDay: SAT },
      _sum: { amount: true },
    });
    expect(String(satPaidAfter._sum.amount)).toBe(String(satPaidBefore._sum.amount));
    // The sale was never refused, and the drawer's paper says how much of another day it holds.
    const till = ok(
      await http().get(`/api/tills/${mercyTill.id}/summary`).set(v.as(manager.token)),
      [200],
    ).body;
    note(`0a Mercy's Saturday drawer: other days ${JSON.stringify(till.fromOtherDays ?? null)}`);
    expect(till.fromOtherDays).toEqual([{ day: SUN, cash: '64000.00' }]);
  });

  it("seven days on which one person never closes her shift: each day's money is that day's own", async () => {
    const start = '2027-02-01';
    const { v, P: mk } = await venue('0a week', start);
    const ruth = await mk('Cashier', 'Ruth');
    const dish = await v.item('Rolex', 8000);
    at(start, '09:00');
    await shiftOpen(v, ruth);
    const code = `T16B-R-${w.run}`;
    await tillOpen(v, ruth, code, 10000);
    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = dayAdd(start, i);
      days.push(d);
      at(d, '12:00');
      const o = await orderWith(w, v, ruth, (await v.table(`W${i}`)).id, [[dish.id, i + 1]]);
      ok(
        await pay(v, ruth, o.orderId, [{ method: 'CASH', amount: `${8000 * (i + 1)}.00` }]),
        [200],
      );
    }
    const byDay: string[] = [];
    for (let i = 0; i < 7; i++) {
      const s = await w.prisma.payment.aggregate({
        where: { branchId: v.B, tradingDay: days[i] },
        _sum: { amount: true },
      });
      byDay.push(`${days[i]} ${s._sum.amount ?? 0}`);
    }
    note(`0a seven days, Ruth's shift never closed: ${byDay.join('; ')}`);
    for (let i = 0; i < 7; i++) expect(byDay[i]).toBe(`${days[i]} ${8000 * (i + 1)}`);
  });
});

// ── 0b. Late cash is last night's (V3-110) ─────────────────────────────────────────────────
describe("0b: late cash belongs to its own night's drawer", () => {
  it("a late cash sale does not raise what today's drawer should hold; Saturday's drawer paper says so", async () => {
    const { v, P: mk } = await venue('0b', SAT);
    const ivan = await mk('Cashier', 'Ivan');
    const manager = await mk('Manager', 'Moses');
    const dish = await v.item('Tapas for the table', 64000);
    const code = `T16B-I-${w.run}`;
    at(SAT, '17:00');
    await shiftOpen(v, ivan);
    const satTill = await tillOpen(v, ivan, code, 50000);
    at(SAT, '20:00');
    const a = await orderWith(w, v, ivan, (await v.table('B1')).id, [[dish.id, 1]]);
    ok(await pay(v, ivan, a.orderId, [{ method: 'CASH', amount: '64000.00' }]), [200]);
    at(SUN, '04:30');
    ok(
      await http()
        .post(`/api/tills/${satTill.id}/reconcile`)
        .set(v.as(ivan.token))
        .send({ countedCash: 114000 }),
      [200],
    );
    const s = await w.prisma.shift.findFirstOrThrow({
      where: { branchId: v.B, openedById: ivan.userId, status: 'OPEN' },
    });
    ok(await http().post(`/api/shifts/${s.id}/close`).set(v.as(ivan.token)).send({}), [200, 201]);
    at(SUN, '04:50');
    ok(await http().post(`/api/days/${SAT}/close`).set(v.as(manager.token)).send({}), [200]);
    at(SUN, '10:00');
    await shiftOpen(v, ivan);
    const sunTill = await tillOpen(v, ivan, code, 50000);
    at(SUN, '11:00');
    const late = ok(
      await http()
        .post(`/api/days/${SAT}/late-entries`)
        .set(v.as(ivan.token))
        .send({
          reasonCode: 'OFFLINE_DEVICE',
          words: 'The phone lost the network',
          deviceAt: K(SAT, '22:15').toISOString(),
          sale: {
            clientSaleId: `t16b-0b-${w.run}`,
            tillCode: code,
            lines: [{ menuItemId: dish.id, quantity: 1 }],
            payment: { method: 'CASH', tenderedAmount: 64000 },
          },
        }),
      [201],
    ).body;
    ok(
      await http()
        .post(`/api/days/entries/${late.id}/decide`)
        .set(v.as(manager.token))
        .send({ yes: true }),
      [200],
    );
    const today = ok(
      await http().get(`/api/tills/${sunTill.id}/summary`).set(v.as(manager.token)),
      [200],
    ).body;
    note(
      `0b Sunday's drawer should hold ${today.computedExpectedCash} after the late 64,000 of Saturday`,
    );
    expect(String(today.computedExpectedCash)).toBe('50000');
    const night = ok(
      await http().get(`/api/tills/${satTill.id}/summary`).set(v.as(manager.token)),
      [200],
    ).body;
    note(`0b Saturday's drawer: late cash ${night.lateCash ?? null}`);
    expect(night.lateCash).toBe('64000.00');
  });
});

// ── 0c. A bill that a close left behind can be paid (V3-109) ───────────────────────────────
describe('0c: a bill a forced close left behind is paid at once', () => {
  it("the cashier takes Table 9's 48,000 at once, and it is today's; any other act says who carries it", async () => {
    const { v, P: mk } = await venue('0c', SAT);
    const waiter = await mk('Waiter', 'Amina');
    const cashier = await mk('Cashier', 'Mercy');
    const manager = await mk('Manager', 'Moses');
    const supervisor = await mk('Supervisor', 'Grace');
    const dish = await v.item('Goat platter', 48000);
    const extra = await v.item('Chapati', 2000);
    at(SAT, '17:00');
    await shiftOpen(v, waiter);
    await shiftOpen(v, cashier);
    at(SAT, '22:00');
    const t9 = await orderWith(w, v, waiter, (await v.table('T9')).id, [[dish.id, 1]]);
    const pin = await v.pinFor(supervisor, manager);
    at(SUN, '04:55');
    ok(
      await http()
        .post(`/api/days/${SAT}/close`)
        .set(v.as(manager.token))
        .send({ how: 'FORCED', secondPin: pin, why: 'Table 9 walked away from the bar' }),
      [200],
    );
    at(SUN, '10:00');
    await shiftOpen(v, cashier);
    await shiftOpen(v, waiter);
    const more = await http()
      .post(`/api/pos/orders/${t9.orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId: extra.id, quantity: 1 });
    note(
      `0c adding to the left bill: ${more.status} ${more.body.code} who=${JSON.stringify(more.body.whoCarries ?? null)}`,
    );
    expect(more.status).toBe(409);
    expect(more.body.code).toBe('CARRY_FIRST');
    expect(more.body.whoCarries).toEqual(expect.arrayContaining(['SUPERVISOR', 'MANAGER']));
    const r = await pay(v, cashier, t9.orderId, [{ method: 'CASH', amount: '48000.00' }]);
    note(`0c paying the left bill: ${r.status} ${r.body.code ?? ''}`);
    expect(r.status).toBe(200);
    const p = await w.prisma.payment.findFirstOrThrow({ where: { orderId: t9.orderId } });
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: t9.orderId } });
    expect([p.tradingDay, o.tradingDay]).toEqual([SUN, SUN]);
  });
});

// ── 0d. What is let in does what it says (V3-110) ──────────────────────────────────────────
describe('0d: late entries do their act on that day, in the act that lets them in', () => {
  let v: Venue, store: P, manager: P, owner: P;
  let item: { id: string };
  beforeAll(async () => {
    const x = await venue('0d', SAT);
    v = x.v;
    store = await x.P('Store Manager', 'Judith');
    manager = await x.P('Manager', 'Moses');
    owner = await x.P('Owner', 'Esther');
    item = await w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `Goat meat T16B ${w.run}`,
        unit: 'kg',
        stockKind: 'WEIGHT',
        costPerBase: 0.02,
      } as any,
    });
    at(SAT, '17:00');
    await shiftOpen(v, store);
    at(SUN, '04:50');
    const s = await w.prisma.shift.findFirstOrThrow({ where: { branchId: v.B, status: 'OPEN' } });
    ok(await http().post(`/api/shifts/${s.id}/close`).set(v.as(store.token)).send({}), [200, 201]);
    ok(await http().post(`/api/days/${SAT}/close`).set(v.as(manager.token)).send({}), [200]);
    at(SUN, '10:00');
  });

  it('a back-dated waste writes its stock on Saturday inside the yes', async () => {
    const e = ok(
      await http()
        .post(`/api/days/${SAT}/backdated`)
        .set(v.as(store.token))
        .send({
          reasonCode: 'WASTE_NOT_ENTERED',
          words: 'Two plates dropped at the grill',
          subjectType: 'Waste',
          payload: {
            lines: [
              {
                inventoryItemId: item.id,
                amount: 300,
                unit: 'g',
                reason: 'BURNT_DROPPED_OR_BROKEN',
              },
            ],
          },
        }),
      [201],
    ).body;
    ok(
      await http()
        .post(`/api/days/entries/${e.id}/decide`)
        .set(v.as(manager.token))
        .send({ yes: true }),
      [200],
    );
    const rows = await w.prisma.stockMovement.findMany({
      where: { inventoryItemId: item.id, type: 'WASTE' },
    });
    note(
      `0d back-dated waste let in: ${rows.length} stock rows, days ${rows.map((r) => r.businessDay).join(',')}`,
    );
    expect(rows.map((r) => [r.amount, r.businessDay])).toEqual([[-300, SAT]]);
  });

  it('a back-dated count writes its difference on Saturday', async () => {
    const e = ok(
      await http()
        .post(`/api/days/${SAT}/backdated`)
        .set(v.as(store.token))
        .send({
          reasonCode: 'COUNT_NOT_ENTERED',
          words: 'The count was on paper',
          subjectType: 'Count',
          payload: { lines: [{ inventoryItemId: item.id, counted: 2000, unit: 'g' }] },
        }),
      [201],
    ).body;
    ok(
      await http()
        .post(`/api/days/entries/${e.id}/decide`)
        .set(v.as(owner.token))
        .send({ yes: true }),
      [200],
    );
    const rows = await w.prisma.stockMovement.findMany({
      where: { inventoryItemId: item.id, type: 'COUNT_ADJUST' },
    });
    note(
      `0d back-dated count let in: ${rows.map((r) => `${r.amount}@${r.businessDay}`).join(',')}`,
    );
    // The shelf held -300 g after the waste; counted 2,000 g: +2,300 on Saturday.
    expect(rows.map((r) => [r.amount, r.businessDay])).toEqual([[2300, SAT]]);
  });

  it('a wrong way of paying is not offered as an adjustment; a tip is a new row on that day', async () => {
    const r = await http().post(`/api/days/${SAT}/adjustments`).set(v.as(manager.token)).send({
      reasonCode: 'METHOD_WRONG',
      words: 'Card, not cash',
      subjectType: 'Payment',
      payload: {},
    });
    note(`0d METHOD_WRONG: ${r.status} ${r.body.code}`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('NOT_OFFERED');
  });

  it('a late sale and its new version are one transaction', async () => {
    const dish = await v.item('Late dish', 10000);
    const e = ok(
      await http()
        .post(`/api/days/${SAT}/late-entries`)
        .set(v.as(manager.token))
        .send({
          reasonCode: 'OFFLINE_DEVICE',
          deviceAt: K(SAT, '22:00').toISOString(),
          sale: {
            clientSaleId: `t16b-0d-${w.run}`,
            tillCode: 'T16B-D',
            lines: [{ menuItemId: dish.id, quantity: 1 }],
            payment: { method: 'CASH', tenderedAmount: 10000 },
          },
        }),
      [201],
    ).body;
    const days = w.app.get(DaysService);
    const spy = jest
      .spyOn(days, 'newVersion')
      .mockRejectedValueOnce(new Error('the version failed'));
    const r = await http()
      .post(`/api/days/entries/${e.id}/decide`)
      .set(v.as(owner.token))
      .send({ yes: true });
    spy.mockRestore();
    const orders = await w.prisma.order.count({
      where: { branchId: v.B, items: { some: { menuItemId: dish.id } } },
    });
    note(`0d version fails inside the yes: answer ${r.status}, bills written ${orders}`);
    expect(r.status).toBeGreaterThanOrEqual(500);
    expect(orders).toBe(0);
  });
});

// ── 0e. Whoever stood beside it does not accept it (V3-111) ────────────────────────────────
describe('0e: whoever stood beside it does not accept it', () => {
  it('the manager who counted a drawer with its cashier does not accept that count', async () => {
    const { v, P: mk } = await venue('0e count', SAT);
    const mercy = await mk('Cashier', 'Mercy');
    const moses = await mk('Manager', 'Moses');
    at(SAT, '17:00');
    await shiftOpen(v, mercy);
    const t = await tillOpen(v, mercy, `T16B-E-${w.run}`, 50000);
    at(SUN, '04:30');
    ok(
      await http()
        .post(`/api/tills/${t.id}/reconcile`)
        .set(v.as(moses.token))
        .send({ countedCash: 20000, varianceReason: 'Counted with Mercy' }),
      [200],
    );
    const dc = await w.prisma.handedIn.findFirstOrThrow({ where: { branchId: v.B, form: 'DC' } });
    expect(dc.withUserId).toBe(moses.userId);
    const r = await http()
      .post(`/api/handed-in/${dc.id}/accept`)
      .set(v.as(moses.token))
      .send({ words: 'ok' });
    note(`0e the one who stood beside the count accepts it: ${r.status} ${r.body.code ?? ''}`);
    expect(r.status).toBe(403);
  });

  it('the second name of a forced close does not sign the day; reopening a signed day needs a second who may open or sign', async () => {
    const { v, P: mk } = await venue('0e sign', SAT);
    const m1 = await mk('Manager', 'Moses');
    const m2 = await mk('Manager', 'Ruth');
    const owner = await mk('Owner', 'Esther');
    const sup = await mk('Supervisor', 'Grace');
    at(SAT, '17:00');
    await shiftOpen(v, sup);
    const pin2 = await v.pinFor(m2, owner);
    at(SUN, '04:55');
    ok(
      await http()
        .post(`/api/days/${SAT}/close`)
        .set(v.as(m1.token))
        .send({ how: 'FORCED', secondPin: pin2, why: 'Grace left without closing' }),
      [200],
    );
    at(SUN, '12:00');
    const r = await http().post(`/api/days/${SAT}/sign`).set(v.as(m2.token)).send({});
    note(`0e the forced close's second name signs: ${r.status} ${r.body.code ?? ''}`);
    expect(r.status).toBe(403);
    ok(await http().post(`/api/days/${SAT}/sign`).set(v.as(owner.token)).send({}), [200]);
    // A reader only (the supervisor is given pos:reports:day:read, not open or sign) is no second.
    await w.prisma.personGrant.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        userId: sup.userId,
        key: 'pos:reports:day:read',
        effect: 'ADD',
        fromAt: K(SUN, '11:00'),
        givenById: owner.userId,
        why: 'Reads the day reports this week',
        status: 'ACTIVE',
      } as any,
    });
    const supPin = await v.pinFor(sup, owner);
    const re = await http()
      .post(`/api/days/${SAT}/reopen`)
      .set(v.as(m1.token))
      .send({ why: 'A bill was rung on the wrong day', secondPin: supPin });
    note(`0e reopen with a reader as the second: ${re.status} ${re.body.code ?? ''}`);
    expect(re.status).toBe(403);
  });
});

// ── 0f. A paper opened and not answered climbs ─────────────────────────────────────────────
describe('0f: a paper opened and not answered still climbs', () => {
  it('the manager opens an urgent incident and does nothing: after the hour it climbs to the owner', async () => {
    const { v, P: mk } = await venue('0f', SAT);
    const sup = await mk('Supervisor', 'Grace');
    const manager = await mk('Manager', 'Moses');
    const owner = await mk('Owner', 'Esther');
    at(SAT, '20:00');
    await shiftOpen(v, sup);
    const p = ok(
      await http()
        .post('/api/handed-in')
        .set(v.as(sup.token))
        .send({ form: 'IN', answers: { kind: 'FIGHT', what: 'Two guests fought at the bar' } }),
      [201],
    ).body;
    at(SAT, '20:10');
    ok(await http().get(`/api/handed-in/${p.id}`).set(v.as(manager.token)), [200]);
    at(SAT, '21:20');
    await w.app.get(DaysService).tick({ organizationId: w.orgId, branchId: v.B });
    const now = ok(await http().get(`/api/handed-in/${p.id}`).set(v.as(owner.token)), [200]).body;
    note(`0f opened at 20:10, not answered: at 21:20 it stands at ${now.toLevel}`);
    expect(now.toLevel).toBe('OWNER');
  });
});

// ── 0g. PINs ───────────────────────────────────────────────────────────────────────────────
describe('0g: a PIN', () => {
  const fresh = (n: number) =>
    String(200000 + ((Date.now() * 11 + n * 7919) % 700000)).slice(0, 6) + '53';
  async function setPin(v: Venue, p: P, issuer: P, pin: string) {
    const s = await http()
      .post(`/api/auth/users/${p.userId}/issue-quick-pin`)
      .set(v.as(issuer.token))
      .send({ branchId: v.B });
    expect(s.status).toBe(201);
    const len: number = s.body.pinLength;
    const digits = pin.slice(0, len).padEnd(len, '7');
    const r = await http()
      .post('/api/auth/pin-setup')
      .send({ setupToken: s.body.pinSetup.setupToken, pin: digits, pinConfirm: digits });
    return { status: r.status, body: r.body, digits };
  }
  const signIn = (v: Venue, pin: string) =>
    http().post('/api/auth/quick-pin-login').send({ branchId: v.B, pin, platform: 'POS_DESKTOP' });

  it('the digits of somebody who left are free again', async () => {
    const { v, P: mk } = await venue('0g leaver', SAT);
    const manager = await mk('Manager', 'Moses');
    const old = await mk('Waiter', 'Peter');
    const next = await mk('Waiter', 'Brian');
    const digits = fresh(1);
    expect((await setPin(v, old, manager, digits)).status).toBe(200);
    // Peter leaves: his account and his place here are ended.
    await w.prisma.user.update({ where: { id: old.userId }, data: { isActive: false } });
    await w.prisma.membership.updateMany({
      where: { userId: old.userId },
      data: { status: 'INACTIVE' } as any,
    });
    const r = await setPin(v, next, manager, digits);
    note(`0g a leaver's digits: ${r.status} ${r.body.code ?? ''}`);
    expect(r.status).toBe(200);
  });

  it('somebody who moves away and comes back is found by the PIN she has now', async () => {
    const a = (await venue('0g move A', SAT)).v;
    const bx = await venue('0g move B', SAT);
    const b = bx.v;
    const managerA = await a.person('Manager', 'Moses');
    const ownerB = await bx.P('Owner', 'Esther');
    const grace = await a.person('Supervisor', 'Grace');
    const sup = await w.prisma.role.findFirstOrThrow({
      where: { name: 'Supervisor', orgId: null },
    });
    const m = await w.prisma.membership.create({
      data: { userId: grace.userId, organizationId: w.orgId, branchId: b.B, roleId: sup.id },
    });
    const first = await setPin(a, grace, managerA, fresh(2));
    expect((await signIn(b, first.digits)).status).toBe(201);
    // She moves away from B for a while, and sets a new PIN in A.
    await w.prisma.membership.update({ where: { id: m.id }, data: { status: 'INACTIVE' } as any });
    const second = await setPin(a, grace, managerA, fresh(3));
    expect(second.status).toBe(200);
    // She comes back to B.
    await w.prisma.membership.update({ where: { id: m.id }, data: { status: 'ACTIVE' } as any });
    const now = await signIn(b, second.digits);
    const old = await signIn(b, first.digits);
    note(`0g back in B: the PIN she has now ${now.status}, the old one ${old.status}`);
    expect([now.status, old.status]).toEqual([201, 401]);
    void ownerB;
  });

  it('a PIN that could not be carried to a second house is said to the person and her manager', async () => {
    const a = (await venue('0g clash A', SAT)).v;
    const bx = await venue('0g clash B', SAT);
    const b = bx.v;
    const managerA = await a.person('Manager', 'Moses');
    const managerB = await bx.P('Manager', 'Ruth');
    const brian = await bx.P('Supervisor', 'Brian');
    const grace = await a.person('Supervisor', 'Grace');
    // Grace sets her PIN in the first house; Brian, in the second, holds the same digits.
    const gracePin = await setPin(a, grace, managerA, fresh(4));
    expect(gracePin.status).toBe(200);
    expect((await setPin(b, brian, managerB, gracePin.digits)).status).toBe(200);
    // Then Grace starts working in the second house too; her next sign-in carries her PIN there.
    const sup = await w.prisma.role.findFirstOrThrow({
      where: { name: 'Supervisor', orgId: null },
    });
    await w.prisma.membership.create({
      data: { userId: grace.userId, organizationId: w.orgId, branchId: b.B, roleId: sup.id },
    });
    const r = await signIn(a, gracePin.digits);
    note(
      `0g a PIN that clashes in the second house at sign-in: ${r.status} notCarried=${JSON.stringify(r.body.notCarried ?? null)}`,
    );
    expect(r.status).toBe(201);
    expect(r.body.notCarried).toEqual([expect.objectContaining({ branchId: b.B })]);
    const alert = await w.prisma.staffAlert.findFirst({
      where: { branchId: b.B, kind: 'PIN_NOT_CARRIED' as any, subjectId: grace.userId },
    });
    expect(alert).not.toBeNull();
  });
});

// ── 0h. A refund's "same day" is the house's day ───────────────────────────────────────────
describe("0h: a refund's same day is the house's day", () => {
  it("a supervisor on Saturday's night refunds Saturday's bill at 06:00 at once: it is still Saturday", async () => {
    const { v, P: mk } = await venue('0h', SAT);
    const sup = await mk('Supervisor', 'Grace');
    const cashier = await mk('Cashier', 'Mercy');
    const dish = await v.item('Paella', 45000);
    at(SAT, '18:00');
    await shiftOpen(v, sup);
    await shiftOpen(v, cashier);
    const code = `T16B-H-${w.run}`;
    await tillOpen(v, cashier, code, 50000);
    at(SAT, '23:00');
    const o = await orderWith(w, v, sup, (await v.table('H1')).id, [[dish.id, 1]]);
    ok(await pay(v, cashier, o.orderId, [{ method: 'CASH', amount: '45000.00' }]), [200]);
    at(SUN, '06:00');
    const pmt = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    const r = ok(
      await http()
        .post(`/api/pos/orders/${o.orderId}/refunds`)
        .set(v.as(sup.token))
        .send({ paymentId: pmt.id, amount: 10000, reason: 'Paella came cold' }),
      [201],
    ).body;
    const refund = await w.prisma.refund.findUniqueOrThrow({ where: { id: r.id ?? r.refund?.id } });
    note(
      `0h the supervisor's refund at 06:00 on Saturday's night: ${refund.status}, day ${refund.businessDay}`,
    );
    expect(refund.status).toBe('COMPLETED');
    expect(refund.businessDay).toBe(SAT);
  });

  it('Sunday opened by hand at 04:00: a bill paid at 04:30 is refunded by the supervisor at 06:00 at once', async () => {
    const { v, P: mk } = await venue('0h2', SAT);
    const sup = await mk('Supervisor', 'Grace');
    const cashier = await mk('Cashier', 'Mercy');
    const manager = await mk('Manager', 'Moses');
    const dish = await v.item('Paella', 45000);
    at(SAT, '18:00');
    await shiftOpen(v, manager);
    at(SUN, '03:30');
    const s = await w.prisma.shift.findFirstOrThrow({ where: { branchId: v.B, status: 'OPEN' } });
    ok(
      await http().post(`/api/shifts/${s.id}/close`).set(v.as(manager.token)).send({}),
      [200, 201],
    );
    ok(await http().post(`/api/days/${SAT}/close`).set(v.as(manager.token)).send({}), [200]);
    at(SUN, '04:00');
    const opened = ok(
      await http().post('/api/days/open').set(v.as(manager.token)).send({}),
      [200, 201],
    ).body;
    expect(opened.day).toBe(SUN);
    await shiftOpen(v, sup);
    await shiftOpen(v, cashier);
    await tillOpen(v, cashier, `T16B-H2-${w.run}`, 50000);
    at(SUN, '04:30');
    const o = await orderWith(w, v, sup, (await v.table('H2')).id, [[dish.id, 1]]);
    ok(await pay(v, cashier, o.orderId, [{ method: 'CASH', amount: '45000.00' }]), [200]);
    const pmt = await w.prisma.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    expect(pmt.tradingDay).toBe(SUN);
    at(SUN, '06:00');
    const r = ok(
      await http()
        .post(`/api/pos/orders/${o.orderId}/refunds`)
        .set(v.as(sup.token))
        .send({ paymentId: pmt.id, amount: 10000, reason: 'Paella came cold' }),
      [201],
    ).body;
    const refund = await w.prisma.refund.findUniqueOrThrow({ where: { id: r.id ?? r.refund?.id } });
    note(
      `0h Sunday opened by hand at 04:00, paid 04:30, the supervisor's refund at 06:00: ${refund.status}, day ${refund.businessDay}`,
    );
    expect(refund.status).toBe('COMPLETED');
    expect(refund.businessDay).toBe(SUN);
  });
});

// ── 0i. A stock row from a bill takes the bill's day ───────────────────────────────────────
describe("0i: stock stands on the bill's day, and the register reads the stored day", () => {
  it("Saturday's last table sent at 05:20, after Sunday opened: its stock leaves on Saturday", async () => {
    const { v, P: mk } = await venue('0i', SAT);
    const samuel = await mk('Waiter', 'Samuel');
    const keeper = await mk('Store Manager', 'Judith');
    const manager = await mk('Manager', 'Moses');
    const allan = await mk('Bartender', 'Allan');
    const beer = await w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `Beer T16B ${w.run}`,
        unit: 'pc',
        stockKind: 'COUNT',
        costPerBase: 3,
      } as any,
    });
    const dish = await v.item('Beer', 6000, {
      soldAs: 'AS_BOUGHT',
      stockItemId: beer.id,
      station: 'BAR',
      itemType: 'DRINK',
    });
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    await shiftOpen(v, allan);
    at(SAT, '23:30');
    const o = await orderWith(w, v, samuel, (await v.table('I1')).id, [[dish.id, 1]], false);
    at(SUN, '05:10');
    await shiftOpen(v, keeper); // Sunday opens at the cut-off
    const sunDay = await w.prisma.businessDay.findUnique({
      where: { branchId_day: { branchId: v.B, day: SUN } },
    });
    expect(sunDay?.status).toBe('OPEN');
    at(SUN, '05:20');
    ok(
      await http().post(`/api/pos/orders/${o.orderId}/send`).set(v.as(samuel.token)).send({}),
      [200, 201],
    );
    const rows = await w.prisma.stockMovement.findMany({
      where: { inventoryItemId: beer.id, type: 'SALE' },
    });
    note(
      `0i stock of Saturday's bill sent at 05:20: days ${rows.map((r) => r.businessDay).join(',')}`,
    );
    expect(rows.map((r) => r.businessDay)).toEqual([SAT]);
    // Waste written by Samuel (still on Saturday's night) at 05:25 is Saturday's in the register.
    at(SUN, '05:25');
    ok(
      await http().post('/api/stock/take-out').set(v.as(allan.token)).send({
        inventoryItemId: beer.id,
        amount: '1',
        unit: 'pc',
        reason: 'BURNT_DROPPED_OR_BROKEN',
      }),
      [200, 201],
    );
    const waste = await w.prisma.stockMovement.findFirstOrThrow({
      where: { inventoryItemId: beer.id, type: 'WASTE' },
    });
    expect(waste.businessDay).toBe(SAT);
    const fig = ok(
      await http().get(`/api/measures/stock.waste?from=${SAT}&to=${SAT}`).set(v.as(manager.token)),
      [200],
    ).body;
    note(`0i the register's waste for Saturday: ${fig.value}`);
    expect(String(fig.value)).toBe('3000.00');
  });
});
