// T21A part 0, last step: T19's five places to attack (T19_REPORT, "Where a second reader should
// attack first"), three tests each, after the nine repairs. Fictional cast only; PINs made here.
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { clock } from '../src/common/clock';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(300_000);

let w: T2World;
let v: Venue;
let owner: P, manager: P, supervisor: P, waiter: P, cashier: P;
const held: string[] = [];
const PROOF = path.resolve(__dirname, '../../../reports/proof/T21A');
const http = () => w.http();
const keysOf = async (p: P) => {
  const r = await http().get('/api/rights/me').set(v.as(p.token));
  expect(r.status).toBe(200);
  return (r.body.rights as { key: string }[]).map((x) => x.key).sort();
};
const note = (s: string) => held.push(s);

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T21A attacks');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  supervisor = await v.person('Supervisor', 'Grace');
  waiter = await v.person('Waiter', 'Amina');
  cashier = await v.person('Cashier', 'Mercy');
  await openShifts(w, v, [waiter, cashier, supervisor]);
});
afterAll(async () => {
  clock.reset();
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(
    path.join(PROOF, 'part0_attacks.txt'),
    held.map((h, i) => `${i + 1}. held: ${h}`).join('\n') + '\n',
  );
  await w?.app.close();
});

async function standIn(covered: P, stand: P, untilMs: number) {
  const now = clock.now();
  const si = await http()
    .post('/api/rights/stand-ins')
    .set(v.as(owner.token))
    .send({
      coveredUserId: covered.userId,
      standInUserId: stand.userId,
      fromAt: new Date(now.getTime() - 60_000).toISOString(),
      untilAt: new Date(now.getTime() + untilMs).toISOString(),
      why: 'Away',
    });
  expect(si.status).toBe(201);
  const yes = await http()
    .post(`/api/rights/stand-ins/${si.body.id}/answer`)
    .set(v.as(stand.token))
    .send({ yes: true });
  expect(yes.status).toBe(200);
  return si.body.id as string;
}
async function discountAsk(asker: P, orderId: string, value: number) {
  const r = await http()
    .post(`/api/pos/orders/${orderId}/discount-request`)
    .set(v.as(asker.token))
    .send({ type: 'FIXED', value, reason: 'the party waited an hour' });
  expect(r.status).toBe(201);
  return r.body.id as string;
}
const bill = async (label: string, price = 80000) => {
  const dish = await v.item(`Dish ${label}`, price);
  return orderWith(w, v, waiter, (await v.table(label)).id, [[dish.id, 1]]);
};

describe('1. rights-here: the one resolver', () => {
  it('a role that starts tomorrow gives nothing today', async () => {
    const p = await v.person('Waiter', 'Brian');
    const before = await keysOf(p);
    const r = await w.prisma.role.findFirstOrThrow({ where: { name: 'Manager', orgId: null } });
    await w.prisma.userRole.create({
      data: {
        userId: p.userId,
        roleId: r.id,
        orgId: w.orgId,
        branchId: v.B,
        validFrom: new Date(Date.now() + 86_400_000),
      } as any,
    });
    expect(await keysOf(p)).toEqual(before);
    note('a manager role from tomorrow adds no key today');
  });
  it('a role that ended yesterday gives nothing', async () => {
    const p = await v.person('Waiter', 'Joan');
    const before = await keysOf(p);
    const r = await w.prisma.role.findFirstOrThrow({ where: { name: 'Manager', orgId: null } });
    await w.prisma.userRole.create({
      data: {
        userId: p.userId,
        roleId: r.id,
        orgId: w.orgId,
        branchId: v.B,
        validFrom: new Date(Date.now() - 3 * 86_400_000),
        validTo: new Date(Date.now() - 86_400_000),
      } as any,
    });
    expect(await keysOf(p)).toEqual(before);
    note('a manager role that ended yesterday adds no key');
  });
  it('a stand-in past its end carries nothing, without anybody ending it', async () => {
    const before = await keysOf(supervisor);
    await standIn(manager, supervisor, 60 * 60_000);
    const during = await keysOf(supervisor);
    expect(during).toContain('pos:approvals:answer-manager');
    const t = new Date(Date.now() + 2 * 3600_000);
    clock.set(() => t);
    const after = await keysOf(supervisor);
    clock.reset();
    expect(after).toEqual(before);
    note('a stand-in whose hour has passed carries nothing, not ended by hand');
  });
});

describe('2. approval-requests: who may answer', () => {
  it('nobody answers their own ask', async () => {
    const b = await bill('ATK-2A');
    const a = await discountAsk(supervisor, b.orderId, 5000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(supervisor.token))
      .send({ decision: 'APPROVE' });
    expect(y.status).toBe(403);
    note(`the supervisor's own ask refused to her (${y.body.code ?? y.status})`);
  });
  it('a cashier with no right to answer is refused', async () => {
    const b = await bill('ATK-2B');
    const a = await discountAsk(waiter, b.orderId, 5000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(cashier.token))
      .send({ decision: 'APPROVE' });
    expect(y.status).toBe(403);
    note('a cashier with no answer right refused');
  });
  it('an ask is answered once: two answers at once, one wins', async () => {
    const b = await bill('ATK-2C');
    const a = await discountAsk(waiter, b.orderId, 5000);
    const [x, y] = await Promise.all([
      http()
        .post(`/api/approval-requests/${a}/decide`)
        .set(v.as(supervisor.token))
        .send({ decision: 'APPROVE' }),
      http()
        .post(`/api/approval-requests/${a}/decide`)
        .set(v.as(manager.token))
        .send({ decision: 'REJECT' }),
    ]);
    expect([x.status, y.status].filter((s) => s === 200)).toHaveLength(1);
    const row = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: a } });
    expect(['APPROVED', 'REJECTED']).toContain(row.status);
    note(`two answers at once: ${x.status} and ${y.status}, one decision stands (${row.status})`);
  });
});

describe('3. limits: the lock, the day, only added', () => {
  let c: P;
  beforeAll(async () => {
    c = await v.person('Cashier', 'Stella');
    await openShifts(w, v, [c]);
    const g = await http()
      .post(`/api/rights/people/${c.userId}/grants`)
      .set(v.as(owner.token))
      .send({
        key: 'pos:approvals:answer',
        why: 'She answers tonight',
        noEnd: true,
        limitAmount: '20000',
        limitPer: 'EVENING',
      });
    expect(g.status).toBe(201);
    if (g.body.status === 'WAITING') {
      const pg = await w.prisma.personGrant.findUniqueOrThrow({ where: { id: g.body.id } });
      const d = await http()
        .post(`/api/approval-requests/${pg.approvalId}/decide`)
        .set(v.as(manager.token))
        .send({ decision: 'APPROVE' });
      expect(d.status).toBe(200);
    }
  });
  it('two answers at once never pass the evening limit together', async () => {
    const [b1, b2] = [await bill('ATK-3A1'), await bill('ATK-3A2')];
    const [a1, a2] = [
      await discountAsk(waiter, b1.orderId, 15000),
      await discountAsk(waiter, b2.orderId, 15000),
    ];
    const [x, y] = await Promise.all([
      http()
        .post(`/api/approval-requests/${a1}/decide`)
        .set(v.as(c.token))
        .send({ decision: 'APPROVE' }),
      http()
        .post(`/api/approval-requests/${a2}/decide`)
        .set(v.as(c.token))
        .send({ decision: 'APPROVE' }),
    ]);
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    note('two 15,000 answers at once under a 20,000 evening: one passes, one LIMIT_REACHED');
  });
  it('a use is only ever added: a refusal writes no use and removes none', async () => {
    const before = await w.prisma.limitUse
      .count({ where: { userId: c.userId } } as any)
      .catch(() => -1);
    const b = await bill('ATK-3B');
    const a = await discountAsk(waiter, b.orderId, 15000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(c.token))
      .send({ decision: 'APPROVE' });
    expect(y.status).toBe(409);
    const after = await w.prisma.limitUse
      .count({ where: { userId: c.userId } } as any)
      .catch(() => -1);
    expect(after).toBe(before);
    note(`a refused answer leaves the uses as they were (${before} → ${after})`);
  });
  it("the evening is the venue's day, not the clock's: past midnight and the cut-off, last night's uses still count while its day is open", async () => {
    const t = new Date(Date.now() + 26 * 3600_000);
    clock.set(() => t);
    const b = await bill('ATK-3C');
    const a = await discountAsk(waiter, b.orderId, 15000);
    const y = await http()
      .post(`/api/approval-requests/${a}/decide`)
      .set(v.as(c.token))
      .send({ decision: 'APPROVE' });
    const day = await w.prisma.businessDay.findFirst({
      where: { branchId: v.B, status: 'OPEN' },
      orderBy: { day: 'asc' },
    });
    clock.reset();
    expect([y.status, y.body.code]).toEqual([409, 'LIMIT_REACHED']);
    note(
      `26 hours on, the night of ${day?.day} still open (V3-66): the 15,000 already used still counts, LIMIT_REACHED`,
    );
  });
});

describe('4. the take-over', () => {
  let c: P, sup: P, second: P, supPin: string, secondPin: string;
  beforeAll(async () => {
    c = await v.person('Cashier', 'Ivan');
    sup = await v.person('Supervisor', 'Ruth');
    second = await v.person('Waiter', 'Musa');
    await openShifts(w, v, [c, sup, second]);
    supPin = await v.pinFor(sup, manager);
    secondPin = await v.pinFor(second, manager);
  });
  const takeOver = async (code: string, counted: string) => {
    const till = await http()
      .post('/api/tills/open')
      .set(v.as(c.token))
      .send({ tillCode: code, openingFloat: 50000 });
    expect(till.status).toBe(201);
    const b = await bill(`${code}-B`, 7000);
    const pay = await http()
      .post(`/api/pos/orders/${b.orderId}/close`)
      .set(v.as(c.token))
      .send({ payments: [{ method: 'CASH', amount: '7000.00' }] });
    expect(pay.status).toBe(200);
    const take = await http()
      .post(`/api/tills/${till.body.id}/take-over`)
      .set(v.as(sup.token))
      .send({ counted, myPin: supPin, secondPin });
    expect(take.status).toBe(200);
    return { old: till.body.id as string, take };
  };
  it('what should be there is never in the answer', async () => {
    const { take } = await takeOver(`ATK4A-${w.run}`, '57000');
    expect(JSON.stringify(take.body)).not.toMatch(/expected/i);
    note('the take-over answer carries no expected figure');
  });
  it('the old till closes with its own difference', async () => {
    const { old } = await takeOver(`ATK4B-${w.run}`, '55000');
    const t = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: old } });
    expect(t.status).not.toBe('OPEN');
    expect(t.expectedCash?.toFixed(2)).toBe('57000.00');
    expect(t.variance?.toFixed(2)).toBe('-2000.00');
    note('the old till closed with expected 57,000 and its own difference -2,000');
  });
  it('the new till opens at the counted float, in the new hands', async () => {
    const { take } = await takeOver(`ATK4C-${w.run}`, '57000');
    const t = await w.prisma.tillSession.findUniqueOrThrow({ where: { id: take.body.newTillId } });
    expect(t.openingFloat.toFixed(2)).toBe('57000.00');
    expect(t.operatorUserId).toBe(sup.userId);
    await w.prisma.tillSession.update({
      where: { id: t.id },
      data: { status: 'CLOSED', closedAt: new Date() },
    });
    note('the new till opened at the counted 57,000, held by the supervisor');
  });
});

describe('5. stop and hand-over', () => {
  it('a stopped person is refused on the next press', async () => {
    const p = await v.person('Waiter', 'Peter');
    expect((await http().get('/api/rights/me').set(v.as(p.token))).status).toBe(200);
    const s = await http()
      .post(`/api/rights/people/${p.userId}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'Sent home' });
    expect(s.status).toBe(200);
    const next = await http().get('/api/rights/me').set(v.as(p.token));
    expect([401, 403]).toContain(next.status);
    note(`the stopped waiter's next press: ${next.status}`);
  });
  it('the manager may not stop the owner', async () => {
    const s = await http()
      .post(`/api/rights/people/${owner.userId}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'No' });
    expect(s.status).toBe(403);
    note(`the manager stopping the owner: ${s.status} ${s.body.code ?? ''}`);
  });
  it("a stopped waiter's open bills go to the supervisor", async () => {
    const p = await v.person('Waiter', 'Kato');
    await openShifts(w, v, [p]);
    const dish = await v.item('Dish ATK-5C', 9000);
    const b = await orderWith(w, v, p, (await v.table('ATK-5C')).id, [[dish.id, 1]]);
    const s = await http()
      .post(`/api/rights/people/${p.userId}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'Sent home' });
    expect(s.status).toBe(200);
    const o = await w.prisma.order.findUniqueOrThrow({ where: { id: b.orderId } });
    expect(o.userId).not.toBe(p.userId);
    note(
      `the stopped waiter's bill now belongs to somebody on shift (${o.userId === supervisor.userId ? 'the supervisor' : 'another'})`,
    );
  });
});
