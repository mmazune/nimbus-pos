// T21A part 0: the second reading of T19, and its repairs, each seen red on the base first
// (`fce0d76a`). Fictional cast only; PINs are made here and never written.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { clock } from '../src/common/clock';
import { Prisma } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(240_000);

let w: T2World;
let v: Venue;
let owner: P, manager: P, supervisor: P, waiter: P, standIn: P;

const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T21A part 0');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Amina');
  standIn = await v.person('Event Manager', 'Ruth');
});
afterAll(async () => {
  clock.reset();
  await w?.app.close();
});

const http = () => w.http();
const keysOf = async (p: P) => {
  const r = await http().get('/api/rights/me').set(v.as(p.token));
  expect(r.status).toBe(200);
  return (r.body.rights as { key: string }[]).map((x) => x.key).sort();
};
/** The keys no stand-in ever carries (0a): RS7's wall, the owner's acts and Nimbus's own. */
const walled = (k: string) =>
  k.startsWith('pos:purchasing:') ||
  k.startsWith('procurement:') ||
  k.startsWith('accounting:') ||
  k.startsWith('pos:accounting:') ||
  k.startsWith('finance:') ||
  k.startsWith('franchise:transfer:') ||
  k === 'tenancy:org:write' ||
  k === 'tenancy:branch:write' ||
  k === 'billing:subscription:write' ||
  k === 'billing:pesapal:checkout' ||
  k.startsWith('pos:perm:owner') ||
  k.startsWith('dev:') ||
  k.startsWith('support:') ||
  k.startsWith('ops:');

async function standInFor(covered: P, stand: P, hours = 6) {
  const now = clock.now();
  const si = await http()
    .post('/api/rights/stand-ins')
    .set(v.as(owner.token))
    .send({
      coveredUserId: covered.userId,
      standInUserId: stand.userId,
      fromAt: new Date(now.getTime() - 60_000).toISOString(),
      untilAt: new Date(now.getTime() + hours * 3600_000).toISOString(),
      why: 'Away this evening',
    });
  expect(si.status).toBe(201);
  const yes = await http()
    .post(`/api/rights/stand-ins/${si.body.id}/answer`)
    .set(v.as(stand.token))
    .send({ yes: true });
  expect(yes.status).toBe(200);
  return si.body.id as string;
}

async function endStandIn(id: string) {
  const r = await http()
    .post(`/api/rights/stand-ins/${id}/end`)
    .set(v.as(owner.token))
    .send({ why: 'Back' });
  expect([200, 201]).toContain(r.status);
}

async function discountAsk(asker: P, orderId: string, value: number) {
  const r = await http()
    .post(`/api/pos/orders/${orderId}/discount-request`)
    .set(v.as(asker.token))
    .send({ type: 'FIXED', value, reason: 'the party waited an hour' });
  expect(r.status).toBe(201);
  return r.body.id as string;
}

/** The ask a waiting grant waits on (the grant's answer does not carry it). */
async function askOf(grantId: string) {
  const g = await w.prisma.personGrant.findUniqueOrThrow({ where: { id: grantId } });
  return g.approvalId as string;
}

async function giveAnswerRight(to: P, extra: Record<string, unknown> = {}) {
  const g = await http()
    .post(`/api/rights/people/${to.userId}/grants`)
    .set(v.as(owner.token))
    .send({ key: 'pos:approvals:answer', why: 'She answers tonight', noEnd: true, ...extra });
  expect(g.status).toBe(201);
  if (g.body.status === 'WAITING') {
    const d = await http()
      .post(`/api/approval-requests/${await askOf(g.body.id)}/decide`)
      .set(v.as(manager.token))
      .send({ decision: 'APPROVE' });
    expect(d.status).toBe(200);
  }
  return g.body.id as string;
}

describe('0a: a stand-in never walks through the wall of RS7', () => {
  it("a supervisor standing in for the manager carries none of the manager's buying, books, owner or Nimbus keys", async () => {
    const before = await keysOf(supervisor);
    const si = await standInFor(manager, supervisor);
    const during = await keysOf(supervisor);
    await endStandIn(si);
    const after = await keysOf(supervisor);
    fs.mkdirSync(PROOF, { recursive: true });
    fs.writeFileSync(
      path.join(PROOF, 'part0a_supervisor_rights.json'),
      JSON.stringify(
        {
          before: before.length,
          during: during.length,
          after: after.length,
          addedDuring: during.filter((k) => !before.includes(k)),
          walledDuring: during.filter(walled),
        },
        null,
        2,
      ),
    );
    // Standing in works: she answers at manager level while it runs.
    expect(during).toContain('pos:approvals:answer-manager');
    expect(during.filter(walled)).toEqual([]);
    expect(after).toEqual(before);
  });

  it('a stand-in is never the second person for giving a right', async () => {
    const si = await standInFor(manager, supervisor);
    const g = await http()
      .post(`/api/rights/people/${waiter.userId}/grants`)
      .set(v.as(owner.token))
      .send({ key: 'pos:refund:create', why: 'Amina takes back a wrong charge', noEnd: true });
    expect([g.status, g.body.status]).toEqual([201, 'WAITING']);
    const d = await http()
      .post(`/api/approval-requests/${await askOf(g.body.id)}/decide`)
      .set(v.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    await endStandIn(si);
    expect(d.status).toBe(403);
    const still = await w.prisma.personGrant.findUniqueOrThrow({ where: { id: g.body.id } });
    expect(still.status).toBe('WAITING');
  });
});

describe('0b: an account stopped, or with a role to come, is never open to somebody below it', () => {
  it('the manager may not reset the password of an accountant the owner has stopped', async () => {
    const acc = await v.person('Accountant', 'Sarah');
    const emp = await w.prisma.employee.findFirstOrThrow({ where: { userId: acc.userId } });
    const stop = await http()
      .post(`/api/rights/people/${acc.userId}/stop`)
      .set(v.as(owner.token))
      .send({ kind: 'STOP', why: 'Away while the books are checked' });
    expect(stop.status).toBe(200);
    const reset = await http()
      .post(`/api/hr/employees/${emp.id}/credential-reset`)
      .set(v.as(manager.token))
      .send({});
    expect([reset.status, reset.body.code]).toEqual([403, 'TARGET_HOLDS_MORE_RIGHTS']);
  });

  it('nor of a waiter whose owner role starts tomorrow', async () => {
    const p = await v.person('Waiter', 'Brian');
    const emp = await w.prisma.employee.findFirstOrThrow({ where: { userId: p.userId } });
    const ownerRole = await w.prisma.role.findFirstOrThrow({
      where: { name: 'Owner', orgId: null },
    });
    await w.prisma.userRole.create({
      data: {
        userId: p.userId,
        roleId: ownerRole.id,
        orgId: w.orgId,
        validFrom: new Date(Date.now() + 24 * 3600_000),
      } as any,
    });
    const reset = await http()
      .post(`/api/hr/employees/${emp.id}/credential-reset`)
      .set(v.as(manager.token))
      .send({});
    expect([reset.status, reset.body.code]).toEqual([403, 'TARGET_HOLDS_MORE_RIGHTS']);
  });
});

describe('0c and 0d: every limit that is written is obeyed', () => {
  let cashier: P, cashier2: P, tables: { orderId: string }[];
  beforeAll(async () => {
    cashier = await v.person('Cashier', 'Mercy');
    cashier2 = await v.person('Cashier', 'Stella');
    await openShifts(w, v, [waiter, cashier, cashier2, supervisor]);
    const dish = await v.item('Tilapia', 80000);
    tables = [];
    for (let i = 0; i < 8; i++) {
      const t = await v.table(`P0-${i}`);
      tables.push(await orderWith(w, v, waiter, t.id, [[dish.id, 1]]));
    }
  });

  it('0c: an extra "may answer, up to 20,000 a night" stops at 20,000', async () => {
    await giveAnswerRight(cashier, { limitAmount: '20000', limitPer: 'EVENING' });
    const a1 = await discountAsk(waiter, tables[0].orderId, 15000);
    const y1 = await http()
      .post(`/api/approval-requests/${a1}/decide`)
      .set(v.as(cashier.token))
      .send({ decision: 'APPROVE' });
    expect(y1.status).toBe(200);
    const a2 = await discountAsk(waiter, tables[1].orderId, 10000);
    const y2 = await http()
      .post(`/api/approval-requests/${a2}/decide`)
      .set(v.as(cashier.token))
      .send({ decision: 'APPROVE' });
    expect([y2.status, y2.body.code]).toEqual([409, 'LIMIT_REACHED']);
  });

  it('0c: "up to 20,000 for one act" refuses one of 25,000', async () => {
    const p = await v.person('Cashier', 'Joan');
    await giveAnswerRight(p, { limitAmount: '20000', limitPer: 'ACT' });
    const a = await discountAsk(waiter, tables[2].orderId, 25000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(p.token))
      .send({ decision: 'APPROVE' });
    expect([y.status, y.body.code]).toEqual([409, 'LIMIT_REACHED']);
  });

  it("0d: a cashier given the right to answer has the evening's limit too", async () => {
    await giveAnswerRight(cashier2);
    const a1 = await discountAsk(waiter, tables[3].orderId, 30000);
    const y1 = await http()
      .post(`/api/approval-requests/${a1}/decide`)
      .set(v.as(cashier2.token))
      .send({ decision: 'APPROVE' });
    expect(y1.status).toBe(200);
    const a2 = await discountAsk(waiter, tables[4].orderId, 30000);
    const y2 = await http()
      .post(`/api/approval-requests/${a2}/decide`)
      .set(v.as(cashier2.token))
      .send({ decision: 'APPROVE' });
    expect([y2.status, y2.body.code]).toEqual([409, 'LIMIT_REACHED']);
  });

  it('0d: a cashier holding a till says no yes to a discount on money in her own drawer', async () => {
    const till = await http()
      .post('/api/tills/open')
      .set(v.as(cashier.token))
      .send({ tillCode: `P0-${w.run}`, openingFloat: 50000 });
    expect(till.status).toBe(201);
    const a = await discountAsk(waiter, tables[5].orderId, 5000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(cashier.token))
      .send({ decision: 'APPROVE' });
    expect([y.status, y.body.code]).toEqual([403, 'HOLDS_A_TILL']);
  });

  it("0e: who answers in the manager's place answers as the manager, with both names", async () => {
    const si = await standInFor(manager, standIn);
    const a = await discountAsk(waiter, tables[6].orderId, 60000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(standIn.token))
      .send({ decision: 'APPROVE' });
    await endStandIn(si);
    expect(y.status).toBe(200);
    expect(y.body.answeredBy).toMatchObject({
      userId: standIn.userId,
      forUserId: manager.userId,
    });
    expect(y.body.answeredBy.name).toBeTruthy();
    expect(y.body.answeredBy.forName).toBeTruthy();
  });
});

describe('0f: stopping has a way back, and looks at every branch', () => {
  it('somebody above takes a stopped person back, with a reason: the old roles, a new password and PIN', async () => {
    const p = await v.person('Waiter', 'Okello');
    const rolesBefore = (await w.prisma.userRole.findMany({ where: { userId: p.userId } })).map(
      (r) => r.roleId,
    );
    const hashBefore = (await w.prisma.user.findUniqueOrThrow({ where: { id: p.userId } }))
      .passwordHash;
    const stop = await http()
      .post(`/api/rights/people/${p.userId}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'Sent home' });
    expect(stop.status).toBe(200);
    const noWhy = await http()
      .post(`/api/rights/people/${p.userId}/take-back`)
      .set(v.as(manager.token))
      .send({});
    expect(noWhy.status).toBe(400);
    const back = await http()
      .post(`/api/rights/people/${p.userId}/take-back`)
      .set(v.as(manager.token))
      .send({ why: 'Back from leave' });
    expect(back.status).toBe(201);
    // T15 2b(c): the reset token is never in an answer; its link goes to the person (or a till).
    expect(back.body.passwordSetup?.expiresAt).toBeTruthy();
    expect(JSON.stringify(back.body.passwordSetup)).not.toMatch(/token/i);
    expect(back.body.pinSetup?.setupToken).toBeTruthy();
    const rolesAfter = (await w.prisma.userRole.findMany({ where: { userId: p.userId } })).map(
      (r) => r.roleId,
    );
    expect(rolesAfter.sort()).toEqual(rolesBefore.sort());
    const emp = await w.prisma.employee.findFirstOrThrow({ where: { userId: p.userId } });
    expect(emp.status).toBe('ACTIVE');
    const m = await w.prisma.membership.findFirstOrThrow({
      where: { userId: p.userId, branchId: v.B },
    });
    expect(m.status).toBe('ACTIVE');
    // The old password and the old PIN no longer sign in.
    const user = await w.prisma.user.findUniqueOrThrow({ where: { id: p.userId } });
    expect(user.quickPinHash).toBeNull();
    expect(user.passwordHash).not.toBe(hashBefore);
  });

  it('a person is stopped only by somebody above them at every branch where they work', async () => {
    const p = await v.person('Waiter', 'Peter');
    const v2 = await freshVenue(w, 'T21A part 0 second house');
    const mgrRole = await w.prisma.role.findFirstOrThrow({
      where: { name: 'Manager', orgId: null },
    });
    await w.prisma.membership.create({
      data: { userId: p.userId, organizationId: w.orgId, branchId: v2.B, roleId: mgrRole.id },
    });
    await w.prisma.userRole.create({
      data: { userId: p.userId, roleId: mgrRole.id, orgId: w.orgId, branchId: v2.B } as any,
    });
    const stop = await http()
      .post(`/api/rights/people/${p.userId}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'Sent home' });
    expect([stop.status, stop.body.code]).toEqual([403, 'LEVEL']);
  });
});

describe('0g: a take-over works out what should be there inside its lock', () => {
  it('a cash payment at the same moment never makes a false difference', async () => {
    const c = await v.person('Cashier', 'Ivan');
    const sup = await v.person('Supervisor', 'Ruth');
    const second = await v.person('Waiter', 'Musa');
    await openShifts(w, v, [c, sup, second]);
    const supPin = await v.pinFor(sup, manager);
    const secondPin = await v.pinFor(second, manager);
    const dish = await v.item('Chapati', 5000);
    let wrong = 0;
    for (let round = 0; round < 12; round++) {
      const till = await http()
        .post('/api/tills/open')
        .set(v.as(c.token))
        .send({ tillCode: `P0G-${w.run}-${round}`, openingFloat: 100000 });
      expect(till.status).toBe(201);
      const t = await v.table(`P0G-${round}`);
      const bill = await orderWith(w, v, waiter, t.id, [[dish.id, 1]]);
      const total = (await w.prisma.order.findUniqueOrThrow({ where: { id: bill.orderId } })).total;
      const code = `P0G-${w.run}-${round}`;
      const [, take] = await Promise.all([
        http()
          .post(`/api/pos/orders/${bill.orderId}/close`)
          .set(v.as(c.token))
          .send({ payments: [{ method: 'CASH', amount: String(total), tillCode: code }] }),
        http()
          .post(`/api/tills/${till.body.id}/take-over`)
          .set(v.as(sup.token))
          .send({ counted: '100000', myPin: supPin, secondPin }),
      ]);
      expect(take.status).toBe(200);
      const old = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: till.body.id } });
      // What the old till should hold, worked out by the till itself now that everything landed.
      const sum = await http().get(`/api/tills/${till.body.id}/summary`).set(v.as(manager.token));
      expect(sum.status).toBe(200);
      const truth = new Prisma.Decimal(String(sum.body.computedExpectedCash)).toFixed(2);
      if (old.expectedCash?.toFixed(2) !== truth) wrong++;
      // The supervisor's new drawer is put away for the next round (outside what is tested).
      await w.prisma.tillSession.updateMany({
        where: { id: take.body.newTillId, status: 'OPEN' },
        data: { status: 'CLOSED', closedAt: new Date() },
      });
    }
    expect(wrong).toBe(0);
  });
});
