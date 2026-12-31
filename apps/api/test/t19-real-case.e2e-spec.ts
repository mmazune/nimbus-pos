// T19 Done-when 1: the real case, as one test.
// Saturday 26 Dec 2026, 20:00, 40 tables open. The cashier goes home sick. The supervisor and a
// waiter count the drawer, each with a PIN: the till goes on in the supervisor's name and the
// first till closes with its own difference. From then on the supervisor answers nothing new.
// A 30,000 discount goes to the manager, who is away, so to his stand-in; nobody answers in 3
// minutes, the supervisor acts alone, and it is first on the owner's list. A second 30,000 is
// refused: the 50,000 is for the evening. At midnight the stand-in ends. On Sunday the owner
// takes back the supervisor's extra right while she is signed in; her next press is refused
// within 5 s. Fictional cast only; PINs are made here and never written.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { clock } from '../src/common/clock';

jest.setTimeout(240_000);

// Kampala is UTC+3.
const at = (local: string) => new Date(`${local}+03:00`);
/** The one clock (T19 common/clock) starts at `d` and runs on from there. */
const setClock = (d: Date) => {
  const t0 = Date.now();
  clock.set(() => new Date(d.getTime() + (Date.now() - t0)));
};

let w: T2World;
let v: Venue;
let owner: P, manager: P, standIn: P, supervisor: P, cashier: P, waiter: P;
let supPin: string, waiterPin: string;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19 real case');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  standIn = await v.person('Event Manager', 'Ruth');
  supervisor = await v.person('Supervisor', 'Grace');
  cashier = await v.person('Cashier', 'Mercy');
  waiter = await v.person('Waiter', 'Amina');
  supPin = await v.pinFor(supervisor, manager);
  waiterPin = await v.pinFor(waiter, manager);
});
afterAll(async () => {
  clock.reset();
  await w?.app.close();
});

/** Someone who went home: no shift, no clock-in, no use of a sign-in in the last 10 minutes. */
async function wentHome(p: P, now: Date) {
  await w.prisma.session.updateMany({
    where: { userId: p.userId },
    data: { lastActivityAt: new Date(now.getTime() - 60 * 60_000) },
  });
}

it('the real case: Saturday night to Sunday morning', async () => {
  const http = () => w.http();
  const sat20 = at('2026-12-26T20:00:00');
  setClock(sat20);

  // The owner sets the manager's stand-in for the evening, to midnight; Ruth says yes.
  const si = await http()
    .post('/api/rights/stand-ins')
    .set(v.as(owner.token))
    .send({
      coveredUserId: manager.userId,
      standInUserId: standIn.userId,
      fromAt: at('2026-12-26T12:00:00').toISOString(),
      untilAt: at('2026-12-27T00:00:00').toISOString(),
      why: 'Moses is off on Saturday evening',
    });
  expect(si.status).toBe(201);
  const yes = await http()
    .post(`/api/rights/stand-ins/${si.body.id}/answer`)
    .set(v.as(standIn.token))
    .send({ yes: true });
  expect([yes.status, yes.body.status]).toEqual([200, 'ACCEPTED']);

  // The owner gives the supervisor an extra right she has not by her role (menu changes).
  const extra = await http()
    .post(`/api/rights/people/${supervisor.userId}/grants`)
    .set(v.as(owner.token))
    .send({
      key: 'pos:menu:write',
      why: 'Grace updates the specials board this week',
      noEnd: true,
    });
  expect(extra.status).toBe(201);
  expect(extra.body.status).toBe('ACTIVE');
  const mayMenu = await http()
    .post('/api/menu/categories')
    .set(v.as(supervisor.token))
    .send({ name: `Specials ${w.run}` });
  expect(mayMenu.status).toBe(201);

  // 40 tables open; the cashier's till holds the float.
  await openShifts(w, v, [waiter, cashier, supervisor]);
  const dish = await v.item('Goat stew', 40000);
  const bills: { orderId: string; lineIds: string[] }[] = [];
  for (let i = 0; i < 40; i++) {
    const t = await v.table(`RC${i}`);
    bills.push(await orderWith(w, v, waiter, t.id, [[dish.id, 1]]));
  }
  const open = await http()
    .post('/api/tills/open')
    .set(v.as(cashier.token))
    .send({ tillCode: `RC-${w.run}`, openingFloat: 100000 });
  expect(open.status).toBe(201);
  const firstTill = open.body.id;

  // The managers are away tonight.
  await wentHome(manager, sat20);
  await wentHome(owner, sat20);

  // The cashier goes home sick: the supervisor and a waiter count the drawer, each with a PIN.
  const take = await http()
    .post(`/api/tills/${firstTill}/take-over`)
    .set(v.as(supervisor.token))
    .send({ counted: '98000', myPin: supPin, secondPin: waiterPin });
  expect(take.status).toBe(200);
  expect(take.body).toMatchObject({
    oldTillClosed: true,
    operatorUserId: supervisor.userId,
    counted: '98000.00',
  });
  // The answer never says what should have been there.
  expect(JSON.stringify(take.body)).not.toMatch(/expected|variance|difference|short|over/i);
  const old = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: firstTill } });
  expect([old.status, String(old.countedCash), String(old.variance)]).toEqual([
    'CLOSED',
    '98000',
    '-2000',
  ]);
  const fresh = await w.prisma.tillSession.findUniqueOrThrow({
    where: { id: take.body.newTillId },
  });
  expect([fresh.status, fresh.operatorUserId, String(fresh.openingFloat)]).toEqual([
    'OPEN',
    supervisor.userId,
    '98000',
  ]);
  const counts = await w.prisma.moneyCount.findMany({ where: { tillSessionId: firstTill } });
  expect(counts.map((c) => [c.kind, c.countedById, c.secondById])).toEqual([
    ['TAKE_OVER', supervisor.userId, waiter.userId],
  ]);
  // Somebody else checks the new till: Ruth, standing in, with the waiter's PIN.
  const check = await http()
    .post(`/api/tills/${take.body.newTillId}/check-count`)
    .set(v.as(standIn.token))
    .send({ counted: '98000', secondPin: waiterPin });
  expect(check.status).toBe(200);
  expect(JSON.stringify(check.body)).not.toMatch(/expected|variance|difference/i);

  // S-16: from now on the supervisor answers nothing new.
  const voidAsk = await http()
    .post(`/api/pos/orders/${bills[0].orderId}/items/${bills[0].lineIds[0]}/void-request`)
    .set(v.as(waiter.token))
    .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
  expect(voidAsk.status).toBe(201);
  const noAnswer = await http()
    .post(`/api/approval-requests/${voidAsk.body.id}/decide`)
    .set(v.as(supervisor.token))
    .send({ decision: 'APPROVE' });
  expect([noAnswer.status, noAnswer.body.code]).toEqual([403, 'HOLDS_A_TILL']);

  // A 30,000 discount: to the manager, who is away, so to his stand-in.
  const ask1 = await http()
    .post(`/api/pos/orders/${bills[1].orderId}/discount-request`)
    .set(v.as(supervisor.token))
    .send({ type: 'FIXED', value: 30000, reason: 'a wedding party waited an hour' });
  expect(ask1.status).toBe(201);
  const req1 = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: ask1.body.id } });
  expect([req1.level, req1.climbedToId]).toEqual(['MANAGER', standIn.userId]);
  const may = await http()
    .get('/api/rights/may')
    .query({ key: 'pos:discount:request', amount: '30000' })
    .set(v.as(supervisor.token));
  expect(may.body.answer).toBe('ask');
  expect(may.body.who.map((x: any) => x.userId)).toEqual([standIn.userId]);
  // Too soon to act alone.
  const soon = await http()
    .post(`/api/approval-requests/${ask1.body.id}/act-alone`)
    .set(v.as(supervisor.token))
    .send({});
  expect([soon.status, soon.body.code]).toEqual([409, 'TOO_SOON']);
  // Nobody answers in 3 minutes: she acts alone.
  setClock(at('2026-12-26T20:03:30'));
  const alone = await http()
    .post(`/api/approval-requests/${ask1.body.id}/act-alone`)
    .set(v.as(supervisor.token))
    .send({ version: req1.version });
  expect(alone.status).toBe(200);
  expect(alone.body).toMatchObject({ status: 'APPROVED', actedAlone: true });
  const bill1 = await w.prisma.order.findUniqueOrThrow({ where: { id: bills[1].orderId } });
  expect(String(bill1.discount)).toBe('30000');
  // It is first on the owner's list.
  const list = await http().get('/api/rights/open-tonight').set(v.as(owner.token));
  expect(list.status).toBe(200);
  expect(list.body.items[0]).toMatchObject({
    kind: 'ACTED_ALONE',
    id: ask1.body.id,
    personId: supervisor.userId,
  });
  expect(list.body.count).toMatchObject({ BILL: 40, TILL: 1, ACTED_ALONE: 1 });

  // A second 30,000 is refused: the 50,000 is for the evening.
  const ask2 = await http()
    .post(`/api/pos/orders/${bills[2].orderId}/discount-request`)
    .set(v.as(supervisor.token))
    .send({ type: 'FIXED', value: 30000, reason: 'the same party, a second table' });
  expect(ask2.status).toBe(201);
  setClock(at('2026-12-26T20:08:00'));
  const alone2 = await http()
    .post(`/api/approval-requests/${ask2.body.id}/act-alone`)
    .set(v.as(supervisor.token))
    .send({});
  expect([alone2.status, alone2.body.code]).toEqual([403, 'LIMIT_REACHED']);
  const bill2 = await w.prisma.order.findUniqueOrThrow({ where: { id: bills[2].orderId } });
  expect(String(bill2.discount)).toBe('0');
  // Ruth, standing in, may still answer it.
  const ruthCan = await http().get('/api/rights/me').set(v.as(standIn.token));
  expect(
    ruthCan.body.rights.find((r: any) => r.key === 'pos:approvals:answer-manager')?.from[0],
  ).toMatch(/^For Moses/);

  // At midnight the stand-in ends.
  setClock(at('2026-12-27T00:00:30'));
  const ruthAfter = await http().get('/api/rights/me').set(v.as(standIn.token));
  expect(ruthAfter.body.rights.map((r: any) => r.key)).not.toContain(
    'pos:approvals:answer-manager',
  );
  const late = await http()
    .post(`/api/approval-requests/${ask2.body.id}/decide`)
    .set(v.as(standIn.token))
    .send({ decision: 'APPROVE' });
  expect(late.status).toBe(403);

  // Sunday: the owner takes back the supervisor's extra right while she is signed in.
  setClock(at('2026-12-27T11:00:00'));
  const back = await http()
    .post(`/api/rights/grants/${extra.body.id}/take-back`)
    .set(v.as(owner.token))
    .send({ why: 'specials are done' });
  expect(back.status).toBe(200);
  const t0 = Date.now();
  const press = await http()
    .post('/api/menu/categories')
    .set(v.as(supervisor.token))
    .send({ name: `Sunday ${w.run}` });
  const ms = Date.now() - t0;
  expect(press.status).toBe(403);
  expect(ms).toBeLessThan(5000);

  // The rights log holds each step, both names on the stand-in's lines.
  const log = await w.prisma.rightsChange.findMany({
    where: { orgId: w.orgId, branchId: v.B },
    orderBy: { at: 'asc' },
  });
  expect(log.map((l) => l.what)).toEqual(
    expect.arrayContaining(['STAND_IN_SET', 'GRANT_GIVEN', 'GRANT_TAKEN_BACK']),
  );
});
