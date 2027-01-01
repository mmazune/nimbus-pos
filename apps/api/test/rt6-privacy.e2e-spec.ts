// RT6 review probes (phase 0 of T9) — privacy, credentials and rights (review steps 3 and 4).
// Each test states the CORRECT behaviour; it fails while the fault named in
// docs/reviews/t6-engines-2.md is there. Fictional cast; passwords and PINs made here only.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';
import { makeEmployee, findSecrets } from './support/t6-helpers';
import { plantInvitationToken } from './support/t15-tokens';
import { RIGHTS, RIGHTS_BY_KEY } from '../../../packages/db/prisma/rights';

const NO_ROW_KEYS = RIGHTS.filter((r) => !r.hasRow).map((r) => r.key);

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let waiter: Staff;
let cashier: Staff;
let supervisor: Staff;
let otherBranchId: string;

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Nora');
  waiter = await makeEmployee(w, 'Waiter', 'Oscar');
  cashier = await makeEmployee(w, 'Cashier', 'Phiona');
  supervisor = await makeEmployee(w, 'Supervisor', 'Quentin');
  otherBranchId = (
    await w.prisma.branch.findFirstOrThrow({
      where: { organizationId: w.orgId, id: { not: w.branchId } },
    })
  ).id;
});
afterAll(async () => w?.app.close());

/** A person with a password nobody in the test knows, in the given branch and role. */
async function personElsewhere(roleName: string, branchId: string) {
  const email = `rt6.${roleName.toLowerCase()}.${w.run}.${randomBytes(3).toString('hex')}@example.test`;
  const role = await w.prisma.role.findFirstOrThrow({ where: { name: roleName, orgId: null } });
  const user = await w.prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(randomBytes(16).toString('hex'), 4),
      firstName: 'Rhoda',
      lastName: 'Fictional',
    },
  });
  await w.prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  await w.prisma.membership.create({
    data: { userId: user.id, organizationId: w.orgId, branchId, roleId: role.id },
  });
  return { email, userId: user.id };
}

describe('Credentials (step 3)', () => {
  it("R23: a manager's invitation to an existing person's email cannot be used to set that person's password", async () => {
    const owner = await personElsewhere('Owner', otherBranchId);
    const inv = await w
      .http()
      .post('/api/onboarding/invitations')
      .set(w.as(manager.token))
      .send({ invitations: [{ email: owner.email, roleName: 'Accountant' }] });
    // T15 2b(c): the answer carries no token; the test plants one the inviter could have
    // [emulation], and tries both doors: the link and the till.
    const invitationId = inv.body?.invitations?.[0]?.invitationId;
    const chosen = `Taken-${randomBytes(6).toString('hex')}-9a`;
    if (invitationId) {
      const token = await plantInvitationToken(w.prisma as any, invitationId);
      await w
        .http()
        .post('/api/auth/invitations/accept')
        .send({ invitationToken: token, newPassword: chosen });
      await w
        .http()
        .post(`/api/onboarding/invitations/${invitationId}/accept-on-till`)
        .set(w.as(manager.token))
        .send({ newPassword: chosen });
    }
    const login = await w
      .http()
      .post('/api/auth/login')
      .send({ email: owner.email, password: chosen });
    expect(login.status).toBe(401);
  });

  it('R24: frontline onboarding refuses an existing person who holds a non-frontline role (an owner)', async () => {
    const owner = await personElsewhere('Owner', otherBranchId);
    const r = await w
      .http()
      .post('/api/hr/frontline-staff/onboard')
      .set(w.as(manager.token))
      .send({
        email: owner.email,
        firstName: 'Rhoda',
        lastName: 'Fictional',
        phone: '+256 700 000 612',
        roleName: 'Waiter',
        employee: { hireDate: '2026-11-26', employmentType: 'PERMANENT' },
      });
    expect([400, 403, 409]).toContain(r.status);
  });

  it("R25: a PIN setup (which ends the old PIN) by the identity route acts only on people of the caller's branch", async () => {
    const elsewhere = await personElsewhere('Waiter', otherBranchId);
    const r = await w
      .http()
      .post(`/api/auth/users/${elsewhere.userId}/issue-quick-pin`)
      .set(w.as(manager.token))
      .send({ branchId: otherBranchId });
    expect([403, 404]).toContain(r.status);
  });

  it('R26: quick-PIN settings and status of a person in another organisation are not reachable', async () => {
    const org = await w.prisma.organization.create({
      data: { name: `RT6 Fictional Org ${w.run}`, slug: `rt6-${w.run}` } as any,
    });
    const stranger = await w.prisma.user.create({
      data: {
        email: `rt6.stranger.${w.run}@example.test`,
        passwordHash: await bcrypt.hash(randomBytes(16).toString('hex'), 4),
        firstName: 'Stranger',
        lastName: 'Fictional',
      },
    });
    await w.prisma.membership.create({
      data: {
        userId: stranger.id,
        organizationId: org.id,
        branchId: (
          await w.prisma.branch.create({
            data: { organizationId: org.id, name: `RT6 Far Branch ${w.run}` } as any,
          })
        ).id,
        roleId: (await w.prisma.role.findFirstOrThrow({ where: { name: 'Waiter', orgId: null } })).id,
      },
    });
    const status = await w
      .http()
      .get(`/api/auth/users/${stranger.id}/quick-pin-status`)
      .set(w.as(manager.token));
    const settings = await w
      .http()
      .patch(`/api/auth/users/${stranger.id}/quick-pin-settings`)
      .set(w.as(manager.token))
      .send({ quickPinEnabled: false });
    expect([403, 404]).toContain(status.status);
    expect([400, 403, 404]).toContain(settings.status);
  });

  it('[emulation] a setup token after 15 minutes, or after a newer setup, sets no PIN', async () => {
    const issue = () =>
      w
        .http()
        .post(`/api/auth/users/${waiter.userId}/issue-quick-pin`)
        .set(w.as(w.tokens.owner))
        .send({ branchId: w.branchId });
    const t1 = (await issue()).body.pinSetup.setupToken as string;
    await w.prisma.pinSetupToken.updateMany({
      where: { userId: waiter.userId, consumedAt: null, invalidatedAt: null },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const late = await w
      .http()
      .post('/api/auth/pin-setup')
      .send({ setupToken: t1, pin: '583920', pinConfirm: '583920' });
    expect(late.status).toBe(409);
    const t2 = (await issue()).body.pinSetup.setupToken as string;
    await issue(); // a newer setup replaces t2
    const replaced = await w
      .http()
      .post('/api/auth/pin-setup')
      .send({ setupToken: t2, pin: '583921', pinConfirm: '583921' });
    expect(replaced.status).toBe(409);
  });

  it('forgot-password never answers a token on this (non-production) server with the stub off', async () => {
    const r = await w.http().post('/api/auth/forgot-password').send({ email: 'waiter@demo.local' });
    expect(r.status).toBeLessThan(300);
    expect(JSON.stringify(r.body)).not.toMatch(/token/i);
  });

  it("no list a waiter, cashier or supervisor can read carries a hash, a PIN or another person's pay", async () => {
    const paths = [
      '/api/hr/employees',
      '/api/hr/leave',
      '/api/hr/shift-swaps',
      '/api/attendance/records',
      '/api/hr/contracts',
      '/api/payroll/my-slips',
      '/api/auth/me',
      '/api/users',
      '/api/approval-requests?scope=all',
    ];
    const hits: string[] = [];
    for (const who of [waiter, cashier, supervisor, manager]) {
      for (const p of paths) {
        const r = await w.http().get(p).set(w.as(who.token));
        const found = findSecrets(JSON.stringify(r.body ?? ''), []);
        if (found.length) hits.push(`${who.firstName} ${p}: ${found.join(',')}`);
        if (
          who !== manager &&
          r.status === 200 &&
          /"(salaryAmount|baseSalary|grossPay)":\s*"?[1-9]/.test(JSON.stringify(r.body))
        ) {
          hits.push(`${who.firstName} ${p}: pay`);
        }
      }
    }
    expect(hits).toEqual([]);
  });
});

describe('Rights (step 4)', () => {
  it('a manager reads no compensation by any route', async () => {
    const routes = [
      '/api/hr/compensation-profiles',
      '/api/hr/employees?view=full',
      `/api/hr/employees/${waiter.employeeId}?view=full`,
    ];
    const got: string[] = [];
    for (const p of routes) {
      const r = await w.http().get(p).set(w.as(manager.token));
      if (r.status === 200) got.push(p);
    }
    expect(got).toEqual([]);
  });

  it('a supervisor of this branch cannot act in the other branch by changing the header', async () => {
    const r = await w
      .http()
      .get('/api/pos/orders')
      .set({ Authorization: `Bearer ${supervisor.token}`, 'X-Branch-Id': otherBranchId });
    expect([403, 404]).toContain(r.status);
  });

  // K4 part 5 replaced the D8 ("no role holds them"): the billing, franchise, developer,
  // merchant and support keys now have the holders 10-people-and-access §6 rules (their lines in
  // packages/db/prisma/rights.ts), and the ops keys still have none. Each key is held by exactly
  // the roles its line names.
  it('D8: billing, franchise, developer, merchant and support keys are held only as ruled; ops keys by no one', async () => {
    const rows = await w.prisma.$queryRaw<{ action: string; role: string }[]>`
      SELECT DISTINCT p.action, r.name AS role FROM role_permissions rp
      JOIN permissions p ON p.id = rp.permission_id JOIN roles r ON r.id = rp.role_id
      WHERE p.action ~ '^(billing|franchise|dev|merchant|support|ops):'
        AND p.action <> 'franchise:forecast:read'`; // a C-21 finance key, granted on purpose
    const held = new Map<string, string[]>();
    for (const r of rows) held.set(r.action, [...(held.get(r.action) ?? []), r.role].sort());
    expect(rows.length).toBeGreaterThan(0);
    for (const [action, roles] of held) {
      const line = RIGHTS_BY_KEY.get(action);
      expect([action, roles]).toEqual([action, line ? [...line.holders].sort() : []]);
    }
    expect(NO_ROW_KEYS).toHaveLength(8);
    for (const k of NO_ROW_KEYS) expect([k, held.get(k) ?? []]).toEqual([k, []]);
  });

  it('D9: the operator portal answers no venue role', async () => {
    const r = await w.http().get('/api/ops/customers').set(w.as(w.tokens.owner));
    expect([401, 403, 404]).toContain(r.status);
  });
});
