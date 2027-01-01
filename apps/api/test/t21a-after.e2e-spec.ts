// T21A parts 3, 6 and 7 through the routes: who closes tonight is named and told; every open tab
// goes to tomorrow in one act; a back-dated entry is never a sale; each entry has its right, its
// reason and its second person; whoever closed does not sign; a signed day opens again only with a
// second person, a reason and within its days back; the month in one answer; days closed and not
// signed after 3 days are told to the owner once a day. Fictional cast only; PINs made here.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, orderWith, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { DaysService } from '../src/modules/day-close/days.service';

jest.setTimeout(300_000);

const K = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+03:00`);
const at = (day: string, hhmm: string) => {
  const t = K(day, hhmm);
  clock.set(() => new Date(t.getTime()));
};
const plus = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const ok = (r: { status: number; body: any }, want: number[]): { status: number; body: any } => {
  if (!want.includes(r.status)) throw new Error(`${r.status} ${JSON.stringify(r.body)}`);
  return r;
};

let w: T2World;
let endsBefore: number | null = null;
const http = () => w.http();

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
  if (w) {
    await w.prisma.orgSettings.update({ where: { orgId: w.orgId }, data: { businessDayEndsHour: endsBefore ?? 5 } });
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
  return { v, owner, manager, accountant, supervisor, waiter, ctx: { organizationId: w.orgId, branchId: v.B } };
}
const shift = async (v: Venue, p: P) => ok(await http().post('/api/shifts/open').set(v.as(p.token)).send({}), [200, 201]);

/** A day with one paid bill, closed by the manager. */
async function closedDay(x: Awaited<ReturnType<typeof venue>>, day: string, table: string) {
  const dish = await x.v.item(`Matooke ${table}`, 12000);
  at(day, '19:00');
  await shift(x.v, x.waiter);
  const b = await orderWith(w, x.v, x.waiter, (await x.v.table(table)).id, [[dish.id, 1]]);
  ok(
    await http()
      .post(`/api/pos/orders/${b.orderId}/close`)
      .set(x.v.as(x.manager.token))
      .send({ payments: [{ method: 'CARD', amount: '12000.00', last4: String(5000 + table.length) }] }),
    [200],
  );
  ok(await http().post(`/api/days/${day}/close`).set(x.v.as(x.manager.token)).send({}), [200]);
  return dish;
}

describe('part 3: who closes, and the tabs in one act', () => {
  it('the manager names who closes tonight and that person is told; the open tabs go to tomorrow together', async () => {
    const day = '2026-10-05';
    const x = await venue('T21A closer', day);
    at(day, '18:00');
    await shift(x.v, x.waiter);
    const named = ok(await http().post(`/api/days/${day}/closer`).set(x.v.as(x.manager.token)).send({ userId: x.supervisor.userId }), [200, 201]);
    expect(named.body.closer).toBeTruthy();
    const told = await w.prisma.staffAlert.findFirst({ where: { branchId: x.v.B, kind: 'DAY_CLOSER_NAMED', subjectId: day, state: 'OPEN' } });
    expect((told?.payload as any)?.personId).toBe(x.supervisor.userId);
    // A waiter is not somebody who closes.
    const waiterNamed = await http().post(`/api/days/${day}/closer`).set(x.v.as(x.manager.token)).send({ userId: x.waiter.userId });
    expect([waiterNamed.status, waiterNamed.body.code]).toEqual([400, 'CANNOT_CLOSE']);
    // Nor may a waiter name anybody.
    expect((await http().post(`/api/days/${day}/closer`).set(x.v.as(x.waiter.token)).send({ userId: x.supervisor.userId })).status).toBe(403);

    const dish = await x.v.item('Rolex', 5000);
    const t1 = await orderWith(w, x.v, x.waiter, (await x.v.table('C1')).id, [[dish.id, 1]]);
    const t2 = await orderWith(w, x.v, x.waiter, (await x.v.table('C2')).id, [[dish.id, 2]]);
    const before = ok(await http().get(`/api/days/${day}`).set(x.v.as(x.manager.token)), [200]).body;
    const openBefore = (before.left ?? []).filter((l: any) => l.kind === 'OPEN_TABLE').map((l: any) => l.subjectId).sort();
    expect(openBefore).toEqual([t1.orderId, t2.orderId].sort());
    const carried = ok(await http().post(`/api/days/${day}/carry-all`).set(x.v.as(x.supervisor.token)).send({ reason: 'Regulars stay on' }), [200, 201]).body;
    expect(carried.carried).toBe(2);
    const after = ok(await http().get(`/api/days/${day}`).set(x.v.as(x.manager.token)), [200]).body;
    expect((after.left ?? []).filter((l: any) => l.kind === 'OPEN_TABLE')).toEqual([]);
    const orders = await w.prisma.order.findMany({ where: { id: { in: [t1.orderId, t2.orderId] } }, select: { metadata: true } });
    const batches = new Set(orders.map((o) => (o.metadata as any)?.carriedOver?.batch));
    expect(batches.size).toBe(1);
  });
});

describe('part 6: back-dated entries and adjustments', () => {
  it('a back-dated entry is never a sale; each entry needs its right and a second person who is somebody else', async () => {
    const day = '2026-10-12';
    const x = await venue('T21A past', day);
    await closedDay(x, day, 'P1');
    // T16B 0d: an entry does its act, so it names what it changes.
    const rice = await w.prisma.inventoryItem.create({
      data: { orgId: w.orgId, branchId: x.v.B, name: `Rice T21A ${w.run}`, unit: 'g', stockKind: 'WEIGHT', costPerBase: 0.01 } as any,
    });
    const bill = await w.prisma.order.findFirstOrThrow({ where: { branchId: x.v.B, tradingDay: day } });
    at(plus(day, 1), '12:00');
    const sale = await http().post(`/api/days/${day}/backdated`).set(x.v.as(x.manager.token)).send({ reasonCode: 'COUNT_NOT_ENTERED', subjectType: 'Sale' });
    expect([sale.status, sale.body.code]).toEqual([400, 'NEVER_A_SALE']);
    const badReason = await http().post(`/api/days/${day}/backdated`).set(x.v.as(x.manager.token)).send({ reasonCode: 'FORGOT', subjectType: 'StockCount' });
    expect([badReason.status, badReason.body.code]).toEqual([400, 'REASON']);
    const count = ok(
      await http().post(`/api/days/${day}/backdated`).set(x.v.as(x.manager.token)).send({ reasonCode: 'COUNT_NOT_ENTERED', subjectType: 'StockCount', words: 'The bar count was on paper', payload: { lines: [{ inventoryItemId: rice.id, counted: 1000, unit: 'g' }] } }),
      [201],
    ).body;
    const self = await http().post(`/api/days/entries/${count.id}/decide`).set(x.v.as(x.manager.token)).send({ yes: true });
    expect([self.status, self.body.code]).toEqual([403, 'SECOND']);
    ok(await http().post(`/api/days/entries/${count.id}/decide`).set(x.v.as(x.owner.token)).send({ yes: true }), [200]);
    const adj = ok(
      await http().post(`/api/days/${day}/adjustments`).set(x.v.as(x.accountant.token)).send({ reasonCode: 'TIP_WRONG', subjectType: 'Payment', amount: '2000.00', words: 'Tip keyed as 20,000', payload: { orderId: bill.id } }),
      [201],
    ).body;
    ok(await http().post(`/api/days/entries/${adj.id}/decide`).set(x.v.as(x.manager.token)).send({ yes: true }), [200]);
    // A waiter makes no adjustment.
    expect((await http().post(`/api/days/${day}/adjustments`).set(x.v.as(x.waiter.token)).send({ reasonCode: 'OTHER' })).status).toBe(403);
    const entries = ok(await http().get(`/api/days/${day}/entries`).set(x.v.as(x.manager.token)), [200]).body;
    const kinds = (entries.items ?? []).map((e: any) => `${e.kind}:${e.state}`).sort();
    expect(kinds).toEqual(expect.arrayContaining(['ADJUSTMENT:ACCEPTED', 'BACKDATED:ACCEPTED']));
    const d = await w.prisma.businessDay.findUniqueOrThrow({ where: { branchId_day: { branchId: x.v.B, day } } });
    expect(d.reportVersion).toBe(3); // the first version, and one for each entry let in
  });
});

describe('part 7: the signature, opening again, the month, and the days not signed', () => {
  it('whoever closed does not sign; opening a signed day needs a second person, a reason and its days back', async () => {
    const day = '2026-10-19';
    const x = await venue('T21A sign', day);
    await closedDay(x, day, 'S1');
    at(plus(day, 2), '12:00');
    const closer = await http().post(`/api/days/${day}/sign`).set(x.v.as(x.manager.token)).send({});
    expect([closer.status, closer.body.code]).toEqual([403, 'CLOSER_SIGNS']);
    ok(await http().post(`/api/days/${day}/sign`).set(x.v.as(x.accountant.token)).send({ ticks: { cash: true } }), [200, 201]);
    const sig = await w.prisma.daySignature.findFirstOrThrow({ where: { branchId: x.v.B, day, what: 'SIGNED' } });
    expect(sig.byUserId).toBe(x.accountant.userId);

    const managerPin = await x.v.pinFor(x.manager, x.owner);
    const manager2 = await x.v.person('Manager', 'Joseph');
    const manager2Pin = await x.v.pinFor(manager2, x.owner);
    // A supervisor holds none of the rights of a second person for opening a signed day.
    const supervisorPin = await x.v.pinFor(x.supervisor, x.manager);
    const sup = await http().post(`/api/days/${day}/reopen`).set(x.v.as(x.manager.token)).send({ secondPin: supervisorPin, why: 'A card batch was keyed twice' });
    expect(sup.status).toBe(403);
    const noWhy = await http().post(`/api/days/${day}/reopen`).set(x.v.as(x.manager.token)).send({ secondPin: managerPin });
    expect([noWhy.status, noWhy.body.code]).toEqual([400, 'WHY']);
    // Two days back: too far for the manager (1), inside the accountant's 3.
    const manager = await http().post(`/api/days/${day}/reopen`).set(x.v.as(x.manager.token)).send({ secondPin: manager2Pin, why: 'A card batch was keyed twice' });
    expect([manager.status, manager.body.code]).toEqual([403, 'TOO_FAR_BACK']);
    const acc = ok(
      await http().post(`/api/days/${day}/reopen`).set(x.v.as(x.accountant.token)).send({ secondPin: managerPin, why: 'A card batch was keyed twice' }),
      [200, 201],
    ).body;
    expect([acc.status, acc.secondId]).toEqual(['CLOSED', x.manager.userId]);
    const reopened = await w.prisma.daySignature.findFirstOrThrow({ where: { branchId: x.v.B, day, what: 'REOPENED' } });
    expect([reopened.byUserId, reopened.secondById]).toEqual([x.accountant.userId, x.manager.userId]);

    const month = ok(await http().get(`/api/days/month/${day.slice(0, 7)}`).set(x.v.as(x.owner.token)), [200]).body;
    const list = Array.isArray(month) ? month : month.days;
    expect(list).toHaveLength(31);
    expect(list.find((d: any) => d.day === day)?.status).toBe('CLOSED');
  });

  it('days closed and not signed after 3 days: the owner is told, once a day', async () => {
    const day = '2026-10-26';
    const x = await venue('T21A unsigned', day);
    await closedDay(x, day, 'U1');
    const days = w.app.get(DaysService);
    expect(await days.tellUnsigned(x.ctx, K(plus(day, 2), '12:00'))).toBe(0);
    expect(await days.tellUnsigned(x.ctx, K(plus(day, 4), '12:00'))).toBe(1);
    expect(await days.tellUnsigned(x.ctx, K(plus(day, 4), '18:00'))).toBe(0);
    const open = await w.prisma.staffAlert.findMany({ where: { branchId: x.v.B, kind: 'DAYS_NOT_SIGNED', state: 'OPEN' } });
    expect(open).toHaveLength(1);
    expect((open[0].payload as any).days).toEqual([day]);
    // The next day: yesterday's notice is cleared and one new one is raised.
    expect(await days.tellUnsigned(x.ctx, K(plus(day, 5), '12:00'))).toBe(1);
    expect(await w.prisma.staffAlert.count({ where: { branchId: x.v.B, kind: 'DAYS_NOT_SIGNED', state: 'OPEN' } })).toBe(1);
  });
});
