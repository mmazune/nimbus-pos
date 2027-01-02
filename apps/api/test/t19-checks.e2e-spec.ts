// T19 Done-when 3, 4 and 5.
// 3: each check of `04`, by its own case: the ceiling, never to oneself, the last owner, an ended
//    right, a stand-in passing on, the RS7 wall, pay to a manager, and no answer to one's own ask
//    on any channel. Each was seen red on its planted fault (reports/proof/T19/dw3_red.txt).
// 4: ten acts of 15,000 at once against a limit of 100,000: six pass.
// 5: a person stopped while signed in on 3 devices is refused on each within 5 s.
// Fictional cast only; passwords and PINs are made here and never written.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';
import { clock } from '../src/common/clock';

jest.setTimeout(240_000);

let w: T2World;
let v: Venue;
let owner: P, manager: P, su1: P, su2: P, su3: P, su4: P, waiter: P, waiter2: P;
const http = () => w.http();
const later = (ms: number) => new Date(Date.now() + ms).toISOString();
const H = 3600_000;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T19 checks');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  su1 = await v.person('Supervisor', 'Grace');
  su2 = await v.person('Supervisor', 'Joy');
  su3 = await v.person('Supervisor', 'Rita');
  su4 = await v.person('Supervisor', 'Lydia');
  waiter = await v.person('Waiter', 'Amina');
  waiter2 = await v.person('Waiter', 'Kato');
});
afterAll(async () => {
  clock.reset();
  await w?.app.close();
});

const give = (by: P, to: P, body: Record<string, unknown>) =>
  http()
    .post(`/api/rights/people/${to.userId}/grants`)
    .set(v.as(by.token))
    .send({ why: 'for the test', ...body });

describe('Done-when 3: every check of 04, each on its own case', () => {
  it('the ceiling: no more than your own limit (RS14)', async () => {
    const own = await give(owner, su1, {
      key: 'pos:menu:write',
      limitAmount: '10000',
      limitPer: 'ACT',
      noEnd: true,
      mayPassOn: true,
    });
    expect([own.status, own.body.status]).toEqual([201, 'ACTIVE']);
    const over = await give(su1, waiter, {
      key: 'pos:menu:write',
      limitAmount: '20000',
      limitPer: 'ACT',
      untilAt: later(2 * H),
    });
    expect([over.status, over.body.code]).toEqual([403, 'OVER_OWN_LIMIT']);
    const inside = await give(su1, waiter, {
      key: 'pos:menu:write',
      limitAmount: '10000',
      limitPer: 'ACT',
      untilAt: later(2 * H),
    });
    expect(inside.status).toBe(201);
    // And never longer than 12 hours from a supervisor (RS20).
    const long = await give(su1, waiter, {
      key: 'pos:menu:write',
      limitAmount: '5000',
      limitPer: 'ACT',
      untilAt: later(13 * H),
    });
    expect([long.status, long.body.code]).toEqual([403, 'TOO_LONG']);
  });

  it('never to oneself (RS15), and the attempt is logged', async () => {
    const r = await give(manager, manager, { key: 'pos:menu:write', noEnd: true });
    expect([r.status, r.body.code]).toEqual([403, 'TO_ONESELF']);
    const line = await w.prisma.rightsChange.findFirst({
      where: { actorId: manager.userId, forUserId: manager.userId, what: 'REFUSED' },
    });
    expect(line).not.toBeNull();
  });

  it('the last owner cannot step down (RS27); with a second owner she can (T19-D18)', async () => {
    // A business of its own: the shared test business has many owners.
    const org = await w.prisma.organization.create({
      data: { name: `T19 one owner ${w.run}`, slug: `t19-one-owner-${w.run}` },
    });
    const B = (
      await w.prisma.branch.create({
        data: { organizationId: org.id, name: `T19 one owner ${w.run}` } as any,
      })
    ).id;
    const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Owner', orgId: null } });
    const make = async (first: string, n: number) => {
      const password = `T19-${randomBytes(12).toString('base64url')}#1a`;
      const email = `t19.owner.${w.run}.${n}@example.test`;
      const u = await w.prisma.user.create({
        data: {
          email,
          passwordHash: await bcrypt.hash(password, 4),
          firstName: first,
          lastName: 'T19',
        },
      });
      await w.prisma.userRole.create({
        data: { userId: u.id, roleId: role.id, orgId: org.id } as any,
      });
      await w.prisma.membership.create({
        data: {
          userId: u.id,
          organizationId: org.id,
          branchId: B,
          roleId: role.id,
          isDefaultBranch: true,
        },
      });
      const l = await http().post('/api/auth/login').send({ email, password });
      expect(l.status).toBe(201);
      const ur = await w.prisma.userRole.findFirstOrThrow({
        where: { userId: u.id, roleId: role.id },
      });
      return {
        id: u.id,
        urId: ur.id,
        as: { Authorization: `Bearer ${l.body.accessToken}`, 'X-Branch-Id': B },
      };
    };
    const only = await make('Esther', 1);
    const r = await http()
      .post(`/api/rights/user-roles/${only.urId}/end`)
      .set(only.as)
      .send({ why: 'stepping down' });
    expect([r.status, r.body.code]).toEqual([403, 'LAST_OWNER']);
    expect(
      (await w.prisma.userRole.findUniqueOrThrow({ where: { id: only.urId } })).validTo,
    ).toBeNull();
    // Control: with a second owner, the same step goes through.
    await make('Florence', 2);
    const ok = await http()
      .post(`/api/rights/user-roles/${only.urId}/end`)
      .set(only.as)
      .send({ why: 'stepping down' });
    expect(ok.status).toBe(200);
    expect(
      (await w.prisma.userRole.findUniqueOrThrow({ where: { id: only.urId } })).validTo,
    ).not.toBeNull();
  });

  it('an ended right counts no more', async () => {
    const g = await give(manager, waiter2, { key: 'pos:menu:write', untilAt: later(1 * H) });
    expect([g.status, g.body.status]).toEqual([201, 'ACTIVE']);
    const before = await http()
      .post('/api/menu/categories')
      .set(v.as(waiter2.token))
      .send({ name: `Before ${w.run}` });
    expect(before.status).toBe(201);
    const t0 = Date.now();
    clock.set(() => new Date(Date.now() - t0 + t0 + 2 * H));
    try {
      const me = await http().get('/api/rights/me').set(v.as(waiter2.token));
      expect(me.body.rights.map((r: any) => r.key)).not.toContain('pos:menu:write');
      const after = await http()
        .post('/api/menu/categories')
        .set(v.as(waiter2.token))
        .send({ name: `After ${w.run}` });
      expect(after.status).toBe(403);
    } finally {
      clock.reset();
    }
  });

  it('a stand-in never passes on what they hold as a stand-in (RS16)', async () => {
    const si = await http()
      .post('/api/rights/stand-ins')
      .set(v.as(owner.token))
      .send({
        coveredUserId: manager.userId,
        standInUserId: su2.userId,
        untilAt: later(6 * H),
        why: 'Moses is away',
      });
    expect(si.status).toBe(201);
    expect(
      (
        await http()
          .post(`/api/rights/stand-ins/${si.body.id}/answer`)
          .set(v.as(su2.token))
          .send({ yes: true })
      ).status,
    ).toBe(200);
    const me = await http().get('/api/rights/me').set(v.as(su2.token));
    expect(me.body.rights.find((r: any) => r.key === 'pos:menu:write')?.from[0]).toMatch(
      /^For Moses/,
    );
    const r = await give(su2, waiter, { key: 'pos:menu:write', untilAt: later(2 * H) });
    expect([r.status, r.body.code]).toEqual([403, 'NOT_PASSED_ON']);
    // Nor the giving rights or the pay of the one they stand for.
    expect(me.body.rights.map((x: any) => x.key)).not.toContain('pos:perm:person:grant');
    expect(me.body.rights.map((x: any) => x.key)).not.toContain('pos:hr:compensation:create');
  });

  it('the RS7 wall: no buying or ledger right for the floor', async () => {
    const r = await give(manager, waiter, { key: 'pos:purchasing:write', noEnd: true });
    expect([r.status, r.body.code]).toEqual([403, 'RS7_WALL']);
    const l = await give(owner, su3, {
      key: 'pos:accounting:journals:create',
      untilAt: later(2 * H),
    });
    // T16B part 1 (V3-104): the owner may cross it, after one sentence; she is asked to be sure.
    expect([l.status, l.body.code, l.body.wall]).toEqual([409, 'SURE', 'RS7_WALL']);
  });

  it('pay never to a manager (R14) but by the owner, when she is sure (V3-104)', async () => {
    const r = await give(owner, manager, { key: 'pos:hr:compensation:read', noEnd: true });
    expect([r.status, r.body.code, r.body.wall]).toEqual([409, 'SURE', 'PAY_TO_MANAGER']);
  });

  it('no answer to one’s own ask, on any channel', async () => {
    await openShifts(w, v, [su3, manager]);
    const dish = await v.item('Own ask fish', 15000);
    const t = await v.table('OWN');
    const o = await orderWith(w, v, su3, t.id, [[dish.id, 1]]);
    const ask = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void-request`)
      .set(v.as(su3.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
    expect(ask.status).toBe(201);
    // From Approvals.
    const own = await http()
      .post(`/api/approval-requests/${ask.body.id}/decide`)
      .set(v.as(su3.token))
      .send({ decision: 'APPROVE' });
    expect([own.status, own.body.code]).toEqual([403, 'OWN_REQUEST']);
    // With her own PIN on her own device.
    const pin = await v.pinFor(su3, manager);
    const byPin = await http()
      .post(`/api/approval-requests/${ask.body.id}/pin`)
      .set(v.as(su3.token))
      .send({ pin, decision: 'APPROVE' });
    expect([byPin.status, byPin.body.code]).toEqual([403, 'OWN_REQUEST']);
    // The one who stands in for the asker, and the asker's own stand-in, never answer it.
    const t2 = await v.table('PAIR');
    const o2 = await orderWith(w, v, manager, t2.id, [[dish.id, 1]]);
    const ask2 = await http()
      .post(`/api/pos/orders/${o2.orderId}/items/${o2.lineIds[0]}/void-request`)
      .set(v.as(manager.token))
      .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
    expect(ask2.status).toBe(201);
    const pair = await http()
      .post(`/api/approval-requests/${ask2.body.id}/decide`)
      .set(v.as(su2.token))
      .send({ decision: 'APPROVE' });
    expect([pair.status, pair.body.code]).toEqual([403, 'STAND_IN_PAIR']);
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id: ask2.body.id } });
    expect(req.status).toBe('PENDING');
  });
});

describe('T19-D32: a PIN typed at the asker’s terminal is the person here', () => {
  it('a supervisor with no shift and no live sign-in answers a till ask by PIN on the asking device', async () => {
    await openShifts(w, v, [waiter2]);
    const dish = await v.item('Pin here fish', 12000);
    const t = await v.table('PINHERE');
    const o = await orderWith(w, v, waiter2, t.id, [[dish.id, 1]]);
    const askOf = async (line: string) =>
      (
        await http()
          .post(`/api/pos/orders/${o.orderId}/items/${line}/void-request`)
          .set(v.as(waiter2.token))
          .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false })
      ).body.id as string;
    const pin = await v.pinFor(su1, manager);
    // su1 has no shift, no clock-in, and her sign-in was last used an hour ago.
    await w.prisma.session.updateMany({
      where: { userId: su1.userId },
      data: { lastActivityAt: new Date(Date.now() - H) },
    });
    const id = await askOf(o.lineIds[0]);
    const byPin = await http()
      .post(`/api/approval-requests/${id}/pin`)
      .set(v.as(waiter2.token))
      .send({ pin, decision: 'APPROVE' });
    expect([200, 201]).toContain(byPin.status);
    const req = await w.prisma.approvalRequest.findUniqueOrThrow({ where: { id } });
    expect([req.status, req.decidedById]).toEqual(['APPROVED', su1.userId]);
  });
});

describe('Done-when 4: limits add up', () => {
  it('ten acts of 15,000 at once against a limit of 100,000: six pass', async () => {
    await openShifts(w, v, [waiter]);
    const dish = await v.item('Ten times fish', 15000);
    const asks: string[] = [];
    for (let i = 0; i < 10; i++) {
      const t = await v.table(`TEN${i}`);
      const o = await orderWith(w, v, waiter, t.id, [[dish.id, 1]]);
      const a = await http()
        .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void-request`)
        .set(v.as(waiter.token))
        .send({ reason: 'GUEST_CHANGED_MIND', wasMade: false });
      expect(a.status).toBe(201);
      asks.push(a.body.id);
    }
    const res = await Promise.all(
      asks.map((id) =>
        http()
          .post(`/api/approval-requests/${id}/decide`)
          .set(v.as(su4.token))
          .send({ decision: 'APPROVE' }),
      ),
    );
    const passed = res.filter((r) => r.status === 200).length;
    const refused = res.filter((r) => r.status === 409 && r.body.code === 'LIMIT_REACHED').length;
    expect([passed, refused]).toEqual([6, 4]);
    const used = await w.prisma.limitUse.findMany({
      where: { userId: su4.userId, code: 'TAKE_OFF' },
    });
    expect(used.reduce((s, u) => s + Number(u.amount), 0)).toBe(90000);
    // The four left go to the manager.
    const left = await w.prisma.approvalRequest.findMany({
      where: { id: { in: asks }, status: 'PENDING' },
    });
    expect(left.map((r) => r.level)).toEqual(['MANAGER', 'MANAGER', 'MANAGER', 'MANAGER']);
  });
});

describe('Done-when 5: stopped on three devices at once', () => {
  it('each device is refused within 5 s, and the open sign-ins end', async () => {
    const password = `T19-${randomBytes(12).toString('base64url')}#1a`;
    const email = `t19.stop.${w.run}@example.test`;
    const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Waiter', orgId: null } });
    const u = await w.prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 4),
        firstName: 'Brian',
        lastName: 'T19',
      },
    });
    await w.prisma.userRole.create({ data: { userId: u.id, roleId: role.id } });
    await w.prisma.membership.create({
      data: {
        userId: u.id,
        organizationId: w.orgId,
        branchId: v.B,
        roleId: role.id,
        isDefaultBranch: true,
      },
    });
    await w.prisma.employee.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        userId: u.id,
        employeeCode: `T19-${w.run}-STOP`,
        firstName: 'Brian',
        lastName: 'T19',
        phone: '+256 700 000 919',
        hireDate: new Date('2026-01-05'),
        employmentType: 'PERMANENT',
      } as any,
    });
    const tokens: string[] = [];
    for (let i = 0; i < 3; i++) {
      const l = await http().post('/api/auth/login').send({ email, password });
      expect(l.status).toBe(201);
      tokens.push(l.body.accessToken);
    }
    for (const t of tokens)
      expect((await http().get('/api/pos/orders').set(v.as(t))).status).toBe(200);
    const stop = await http()
      .post(`/api/rights/people/${u.id}/stop`)
      .set(v.as(manager.token))
      .send({ kind: 'STOP', why: 'stopped pending a talk' });
    expect(stop.status).toBe(200);
    expect(stop.body.sessionsEnded).toBeGreaterThanOrEqual(3);
    const t0 = Date.now();
    const after = await Promise.all(tokens.map((t) => http().get('/api/pos/orders').set(v.as(t))));
    const ms = Date.now() - t0;
    expect(after.map((r) => r.status)).toEqual([401, 401, 401]);
    expect(ms).toBeLessThan(5000);
    const live = await w.prisma.session.count({ where: { userId: u.id, revokedAt: null } });
    expect(live).toBe(0);
  });
});
