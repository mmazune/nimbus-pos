// T16B part 0, last step: T21A's five places to attack (T21A_REPORT, "Five places to attack
// first"), three tests each, after the ten repairs. Cut-off 05:00, the test clock. Fictional cast
// only; PINs are made here and never written.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { DaysService } from '../src/modules/day-close/days.service';
import { StockService } from '../src/modules/stock/stock.service';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(600_000);

const SAT = '2027-03-06';
const SUN = '2027-03-07';
const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');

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
const held: string[] = [];
const note = (s: string) => held.push(s);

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
    path.join(PROOF, 'part0_attacks.txt'),
    held.map((h, i) => `${i + 1}. ${h}`).join('\n') + '\n',
  );
  if (w) {
    await w.prisma.orgSettings.update({
      where: { orgId: w.orgId },
      data: { businessDayEndsHour: endsBefore ?? 5 },
    });
    await w.app.close();
  }
});

async function venue(label: string) {
  at(SAT, '16:00');
  return freshVenue(w, `T16B attack ${label}`);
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
const pay = async (v: Venue, p: P, orderId: string, amount: string) =>
  http()
    .post(`/api/pos/orders/${orderId}/close`)
    .set(v.as(p.token))
    .send({ payments: [{ method: 'CASH', amount }] });
const dayOf = async (orderId: string) =>
  (await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } })).tradingDay;
const tick = (v: Venue) => w.app.get(DaysService).tick({ organizationId: w.orgId, branchId: v.B });
const status = async (v: Venue, day: string) =>
  (await w.prisma.businessDay.findUnique({ where: { branchId_day: { branchId: v.B, day } } }))
    ?.status;

// ── 1. dayHere, the one answer to "which day is it" ────────────────────────────────────────
describe('1. dayHere', () => {
  it('a person on shift across the cut-off stays on Saturday; a person who was not is on Sunday', async () => {
    const v = await venue('1a');
    const samuel = await v.person('Waiter', 'Samuel');
    const amina = await v.person('Waiter', 'Amina');
    const dish = await v.item('Croquetas', 18000);
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    at(SUN, '05:30');
    const a = await orderWith(w, v, samuel, (await v.table('A1')).id, [[dish.id, 1]]);
    await shiftOpen(v, amina);
    const b = await orderWith(w, v, amina, (await v.table('A2')).id, [[dish.id, 1]]);
    const [da, db] = [await dayOf(a.orderId), await dayOf(b.orderId)];
    note(`1a Samuel (on since 17:00) at 05:30: ${da}; Amina (came at 05:30): ${db}`);
    expect([da, db]).toEqual([SAT, SUN]);
  });

  it('four hours after the cut-off the night lets Samuel go: his next order stands on Sunday', async () => {
    const v = await venue('1b');
    const samuel = await v.person('Waiter', 'Samuel');
    const dish = await v.item('Patatas', 14000);
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    at(SUN, '08:59');
    const a = await orderWith(w, v, samuel, (await v.table('B1')).id, [[dish.id, 1]]);
    at(SUN, '09:01');
    const b = await orderWith(w, v, samuel, (await v.table('B2')).id, [[dish.id, 1]]);
    const [da, db] = [await dayOf(a.orderId), await dayOf(b.orderId)];
    note(`1b Samuel's shift never closed: 08:59 ${da}, 09:01 ${db}`);
    expect([da, db]).toEqual([SAT, SUN]);
  });

  it("inside a closed day's clock a new bill is refused (D16); a left bill is paid and opens Sunday early", async () => {
    const v = await venue('1c');
    const manager = await v.person('Manager', 'Moses');
    const sup = await v.person('Supervisor', 'Grace');
    const owner = await v.person('Owner', 'Esther');
    const dish = await v.item('Paella', 48000);
    const mercy = await v.person('Cashier', 'Mercy');
    at(SAT, '17:00');
    await shiftOpen(v, sup);
    const code = `T16B-A1-${w.run}`;
    await tillOpen(v, sup, code);
    at(SAT, '22:00');
    const left = await orderWith(w, v, sup, (await v.table('C1')).id, [[dish.id, 1]]);
    const ruth = await v.person('Manager', 'Ruth');
    const pin = await v.pinFor(ruth, owner);
    at(SUN, '02:00');
    ok(
      await http()
        .post(`/api/days/${SAT}/close`)
        .set(v.as(manager.token))
        .send({ how: 'FORCED', secondPin: pin, why: 'Closing early for the power cut' }),
      [200],
    );
    at(SUN, '02:30');
    const r = await http()
      .post('/api/pos/orders')
      .set(v.as(sup.token))
      .send({ tableId: (await v.table('C2')).id, serviceType: 'DINE_IN' });
    await shiftOpen(v, mercy);
    const p = await pay(v, mercy, left.orderId, '48000.00');
    note(
      `1c a new bill at 02:30 after the close: ${r.status} ${r.body.code ?? ''}; the left bill paid: ${p.status}, day ${await dayOf(left.orderId)}`,
    );
    expect(r.status).toBe(409);
    expect(p.status).toBe(200);
    expect(await dayOf(left.orderId)).toBe(SUN);
  });
});

// ── 2. The close by itself against the list ────────────────────────────────────────────────
describe('2. the close by itself waits for the list', () => {
  it('a shift opened before the cut keeps the day from closing by itself', async () => {
    const v = await venue('2a');
    const samuel = await v.person('Waiter', 'Samuel');
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    at(SUN, '10:00');
    await tick(v);
    const s = await status(v, SAT);
    note(`2a a shift still open from Saturday, tick at 10:00: Saturday is ${s}`);
    expect(s).not.toBe('CLOSED');
  });

  it('somebody still clocked in from that night keeps it too (the new line)', async () => {
    const v = await venue('2b');
    const samuel = await v.person('Waiter', 'Samuel');
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    const emp = await w.prisma.employee.findFirstOrThrow({ where: { userId: samuel.userId } });
    ok(
      await http()
        .post('/api/hr/attendance/clock')
        .set(v.as(samuel.token))
        .send({ employeeId: emp.id }),
      [200, 201],
    );
    at(SUN, '03:00');
    const sh = await w.prisma.shift.findFirstOrThrow({ where: { branchId: v.B, status: 'OPEN' } });
    ok(
      await http().post(`/api/shifts/${sh.id}/close`).set(v.as(samuel.token)).send({}),
      [200, 201],
    );
    at(SUN, '10:00');
    await tick(v);
    const s = await status(v, SAT);
    note(`2b shift closed, clock-in left open, tick at 10:00: Saturday is ${s}`);
    expect(s).not.toBe('CLOSED');
  });

  it('with nothing left, the day closes by itself (the control)', async () => {
    const v = await venue('2c');
    const samuel = await v.person('Waiter', 'Samuel');
    at(SAT, '17:00');
    await shiftOpen(v, samuel);
    at(SUN, '03:00');
    const sh = await w.prisma.shift.findFirstOrThrow({ where: { branchId: v.B, status: 'OPEN' } });
    ok(
      await http().post(`/api/shifts/${sh.id}/close`).set(v.as(samuel.token)).send({}),
      [200, 201],
    );
    at(SUN, '10:00');
    await tick(v);
    const s = await status(v, SAT);
    note(`2c nothing left, tick at 10:00: Saturday is ${s}`);
    expect(['CLOSED', 'SIGNED']).toContain(s);
  });
});

// ── 3. The day stamp on insert ─────────────────────────────────────────────────────────────
describe('3. the day a stock row stands on', () => {
  let v: Venue;
  let keeper: P, judith: P, item: { id: string };
  beforeAll(async () => {
    v = await venue('3');
    keeper = await v.person('Store Manager', 'Peter');
    judith = await v.person('Store Manager', 'Judith');
    item = await w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `Rice T16B ${w.run}`,
        unit: 'g',
        stockKind: 'WEIGHT',
        costPerBase: 0.01,
      } as any,
    });
    at(SAT, '17:00');
    await shiftOpen(v, keeper);
    at(SUN, '05:10');
    await shiftOpen(v, judith); // Sunday opens at the cut-off
  });
  const takeOut = async (p: P, g: string) =>
    ok(
      await http()
        .post('/api/stock/take-out')
        .set(v.as(p.token))
        .send({ inventoryItemId: item.id, amount: g, unit: 'g', reason: 'SPOILED_OR_EXPIRED' }),
      [200, 201],
    );

  it("the keeper still on Saturday's night writes a late waste on Saturday", async () => {
    at(SUN, '05:20');
    await takeOut(keeper, '100');
    const r = await w.prisma.stockMovement.findFirstOrThrow({
      where: { inventoryItemId: item.id, userId: keeper.userId },
    });
    note(`3a Peter (on since 17:00) throws 100 g away at 05:20: ${r.businessDay}`);
    expect(r.businessDay).toBe(SAT);
  });

  it('Judith, who came at 05:10, writes the same minute on Sunday', async () => {
    at(SUN, '05:20');
    await takeOut(judith, '200');
    const r = await w.prisma.stockMovement.findFirstOrThrow({
      where: { inventoryItemId: item.id, userId: judith.userId },
    });
    note(`3b Judith at 05:20: ${r.businessDay}`);
    expect(r.businessDay).toBe(SUN);
  });

  it('a row with nobody behind it takes the newest day that is open (the stamp on insert)', async () => {
    const stock = w.app.get(StockService);
    const store = await stock.mainStore(w.prisma as any, {
      organizationId: w.orgId,
      branchId: v.B,
    });
    const row = await w.prisma.$transaction((tx) =>
      stock.move(
        tx,
        { organizationId: w.orgId, branchId: v.B },
        {
          storeId: store.id,
          inventoryItemId: item.id,
          amount: 50,
          type: 'COUNT_ADJUST',
          reason: 'T16B attack 3c',
        },
      ),
    );
    note(`3c a row with no person: ${row?.businessDay}`);
    expect(row?.businessDay).toBe(SUN);
  });
});

// ── 4. The refund's authority ──────────────────────────────────────────────────────────────
describe("4. a refund's same day is the house's day (0h replaces D31)", () => {
  let v: Venue;
  let sup: P, late: P, manager: P, cashier: P;
  let orderId: string, paymentId: string;
  beforeAll(async () => {
    v = await venue('4');
    sup = await v.person('Supervisor', 'Grace');
    late = await v.person('Supervisor', 'Brian');
    manager = await v.person('Manager', 'Moses');
    cashier = await v.person('Cashier', 'Mercy');
    const dish = await v.item('Gambas', 60000);
    at(SAT, '17:00');
    await shiftOpen(v, sup);
    await shiftOpen(v, cashier);
    await tillOpen(v, cashier, `T16B-A4-${w.run}`);
    at(SAT, '23:00');
    const o = await orderWith(w, v, sup, (await v.table('D1')).id, [[dish.id, 1]]);
    ok(await pay(v, cashier, o.orderId, '60000.00'), [200]);
    orderId = o.orderId;
    paymentId = (await w.prisma.payment.findFirstOrThrow({ where: { orderId } })).id;
  });
  const refund = async (p: P, amount: number) => {
    const r = ok(
      await http()
        .post(`/api/pos/orders/${orderId}/refunds`)
        .set(v.as(p.token))
        .send({ paymentId, amount, reason: 'Came cold' }),
      [201],
    ).body;
    return w.prisma.refund.findUniqueOrThrow({ where: { id: r.id ?? r.refund?.id } });
  };

  it("Grace, still on Saturday's night at 06:00, refunds at once", async () => {
    at(SUN, '06:00');
    const r = await refund(sup, 5000);
    note(`4a Grace at 06:00: ${r.status}`);
    expect(r.status).toBe('COMPLETED');
  });

  it('Brian, who came on Sunday, refunds a Saturday bill: it waits for a manager', async () => {
    at(SUN, '06:05');
    await shiftOpen(v, late);
    const r = await refund(late, 5000);
    note(`4b Brian (came 06:05) at 06:05: ${r.status}`);
    expect(r.status).toBe('PENDING');
  });

  it('the manager refunds at once on any day', async () => {
    at(SUN, '18:00');
    const r = await refund(manager, 5000);
    note(`4c the manager at 18:00: ${r.status}`);
    expect(r.status).toBe('COMPLETED');
  });
});

// ── 5. sightOf and the 17 roles ────────────────────────────────────────────────────────────
describe('5. who sees a paper', () => {
  let v: Venue;
  let owner: P, manager: P, auditor: P, waiter: P, cashier: P;
  let dcId: string;
  beforeAll(async () => {
    v = await venue('5');
    owner = await v.person('Owner', 'Esther');
    manager = await v.person('Manager', 'Moses');
    auditor = await v.person('Auditor', 'Joan');
    waiter = await v.person('Waiter', 'Amina');
    cashier = await v.person('Cashier', 'Mercy');
    at(SAT, '17:00');
    await shiftOpen(v, cashier);
    const t = await tillOpen(v, cashier, `T16B-A5-${w.run}`, 50000);
    at(SUN, '04:00');
    // Far off: the paper is sent to the manager, blind to its writer.
    ok(
      await http()
        .post(`/api/tills/${t.id}/reconcile`)
        .set(v.as(cashier.token))
        .send({ countedCash: 10000, varianceReason: 'Short' }),
      [200],
    );
    dcId = (await w.prisma.handedIn.findFirstOrThrow({ where: { branchId: v.B, form: 'DC' } })).id;
  });

  it('the owner and the manager see the difference while the writer does not', async () => {
    const o = ok(await http().get(`/api/handed-in/${dcId}`).set(v.as(owner.token)), [200]).body;
    const m = ok(await http().get(`/api/handed-in/${dcId}`).set(v.as(manager.token)), [200]).body;
    const c = ok(await http().get(`/api/handed-in/${dcId}`).set(v.as(cashier.token)), [200]).body;
    note(
      `5a difference seen: owner ${o.difference}, manager ${m.difference}, writer ${c.difference ?? 'hidden'}`,
    );
    expect(o.difference).toBe('-40000.00');
    expect(m.difference).toBe('-40000.00');
    expect(c.difference).toBeUndefined();
  });

  it('the auditor reads nothing that is not yet accepted', async () => {
    const r = await http().get(`/api/handed-in/${dcId}`).set(v.as(auditor.token));
    const l = await http().get('/api/handed-in').set(v.as(auditor.token));
    note(
      `5b the auditor opens the sent count: ${r.status}; her list: ${l.status} ${l.body.count ?? ''}`,
    );
    expect([403, 404]).toContain(r.status);
    if (l.status === 200) expect(l.body.count).toBe(0);
    else expect(l.status).toBe(403);
  });

  it('a waiter given pos:handin:read by an extra grant still reads nobody else’s paper', async () => {
    await w.prisma.personGrant.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        userId: waiter.userId,
        key: 'pos:handin:read',
        effect: 'ADD',
        fromAt: K(SAT, '12:00'),
        givenById: owner.userId,
        why: 'T16B attack 5c',
        status: 'ACTIVE',
      } as any,
    });
    const r = await http().get(`/api/handed-in/${dcId}`).set(v.as(waiter.token));
    note(`5c a waiter with the extra grant opens the count: ${r.status}`);
    expect([403, 404]).toContain(r.status);
  });
});
