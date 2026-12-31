// RT9 probes: the fix(rt6f) commits against the findings they claim to close —
// R23 across organisations, R26 across branches, R6 on decline, R1 with a post-close void.
// Each test states the correct behaviour. Fictional cast; passwords and PINs made here only.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World, makeItem, makeTable, ensureShift } from './support/t2-helpers';
import { makeEmployee, givePin, paidOrder } from './support/t6-helpers';
import { plantInvitationToken } from './support/t15-tokens';

jest.setTimeout(240000);

let w: T2World;
type Staff = Awaited<ReturnType<typeof makeEmployee>>;
let manager: Staff;
let cashier: Staff;
let supervisor: Staff;
let waiter: Staff;
const http = () => w.http();

beforeAll(async () => {
  w = await bootWorld();
  manager = await makeEmployee(w, 'Manager', 'Tumi');
  cashier = await makeEmployee(w, 'Cashier', 'Ugo');
  supervisor = await makeEmployee(w, 'Supervisor', 'Vero');
  waiter = await makeEmployee(w, 'Waiter', 'Wanja');
  await ensureShift(w, waiter.token);
  await ensureShift(w, cashier.token);
});
afterAll(async () => w?.app.close());

/** A manager of a second, fictional organisation, signed in there. */
async function otherOrgManager() {
  const org = await w.prisma.organization.create({
    data: {
      name: `RT9 Other Org ${w.run}`,
      slug: `rt9-${w.run}-${randomBytes(2).toString('hex')}`,
    } as any,
  });
  const branch = await w.prisma.branch.create({
    data: { organizationId: org.id, name: `RT9 Other Branch ${w.run}` } as any,
  });
  const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Manager', orgId: null } });
  const password = `RT9-${randomBytes(10).toString('hex')}#1a`;
  const user = await w.prisma.user.create({
    data: {
      email: `rt9.othermgr.${w.run}.${randomBytes(2).toString('hex')}@example.test`,
      passwordHash: await bcrypt.hash(password, 4),
      firstName: 'Xena',
      lastName: 'Fictional',
    },
  });
  await w.prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  await w.prisma.membership.create({
    data: {
      userId: user.id,
      organizationId: org.id,
      branchId: branch.id,
      roleId: role.id,
      isDefaultBranch: true,
    },
  });
  const login = await http().post('/api/auth/login').send({ email: user.email, password });
  return { token: login.body.accessToken as string, branchId: branch.id };
}

describe('RT9 the fix(rt6f) commits', () => {
  it("R23 across organisations: a second organisation's invitation cannot set the password of an account another made", async () => {
    const email = `rt9.invitee.${w.run}@example.test`;
    const first = await http()
      .post('/api/onboarding/invitations')
      .set(w.as(manager.token))
      .send({ invitations: [{ email, roleName: 'Manager' }] });
    expect(first.status).toBeLessThan(300);
    const other = await otherOrgManager();
    const second = await http()
      .post('/api/onboarding/invitations')
      .set({ Authorization: `Bearer ${other.token}`, 'X-Branch-Id': other.branchId })
      .send({ invitations: [{ email, roleName: 'Manager' }] });
    // T15 2b(c): no token in the answer; plant one the second organisation could have
    // [emulation], and try both doors: the link and the second organisation's till.
    const invitationId = second.body?.invitations?.[0]?.invitationId;
    const chosen = `Taken-${randomBytes(6).toString('hex')}-9a`;
    if (invitationId) {
      const token = await plantInvitationToken(w.prisma as any, invitationId);
      await http()
        .post('/api/auth/invitations/accept')
        .send({ invitationToken: token, newPassword: chosen });
      await http()
        .post(`/api/onboarding/invitations/${invitationId}/accept-on-till`)
        .set({ Authorization: `Bearer ${other.token}`, 'X-Branch-Id': other.branchId })
        .send({ newPassword: chosen });
    }
    const login = await http().post('/api/auth/login').send({ email, password: chosen });
    expect(login.status).toBe(401);
  });

  it('R26 across branches: a manager of this branch cannot change the PIN settings of someone only in another branch', async () => {
    const otherBranch = await w.prisma.branch.create({
      data: { organizationId: w.orgId, name: `RT9 Second Branch ${w.run}` } as any,
    });
    const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Supervisor', orgId: null } });
    const u = await w.prisma.user.create({
      data: {
        email: `rt9.elsewhere.${w.run}@example.test`,
        passwordHash: await bcrypt.hash(randomBytes(16).toString('hex'), 4),
        firstName: 'Yusuf',
        lastName: 'Fictional',
      },
    });
    await w.prisma.userRole.create({ data: { userId: u.id, roleId: role.id } });
    await w.prisma.membership.create({
      data: { userId: u.id, organizationId: w.orgId, branchId: otherBranch.id, roleId: role.id },
    });
    const r = await http()
      .patch(`/api/auth/users/${u.id}/quick-pin-settings`)
      .set(w.as(manager.token))
      .send({ quickPinEnabled: false });
    expect([403, 404]).toContain(r.status);
  });

  it("R6 on decline: the till's own operator cannot decline the shortage on their own till", async () => {
    await ensureShift(w, supervisor.token);
    const t = await http()
      .post('/api/tills/open')
      .set(w.as(supervisor.token))
      .send({ tillCode: `RT9-OP-${w.run}`, openingFloat: 50000 });
    const r = await http()
      .post(`/api/tills/${t.body.id}/reconcile`)
      .set(w.as(cashier.token))
      .send({ countedCash: 20000, varianceReason: 'counted by the cashier' });
    expect(r.body.signOff.required).toBe(true);
    const self = await http()
      .post(`/api/approval-requests/${r.body.signOff.approvalRequestId}/decide`)
      .set(w.as(supervisor.token))
      .send({ decision: 'DECLINE' });
    expect(self.status).toBe(403);
  });

  it('R1 with a post-close void: a refund and a post-close void at once never return more than was paid', async () => {
    const pin = await givePin(w, manager.userId);
    const item = (await makeItem(w, 'RT9 Platter', 50000, 'KITCHEN')).id;
    const { orderId, paymentId } = await paidOrder(
      w,
      waiter.token,
      cashier.token,
      (await makeTable(w, 'RT9R')).id,
      item,
      50000,
    );
    await Promise.all([
      http()
        .post(`/api/pos/orders/${orderId}/refunds`)
        .set(w.as(manager.token))
        .send({ paymentId, amount: 30000, reason: 'RT9 race' }),
      http()
        .post(`/api/pos/orders/${orderId}/post-close-void`)
        .set(w.as(manager.token))
        .send({ reason: 'RT9 race', managerPin: pin }),
    ]);
    // A post-close void hands the whole payment back (payment REFUNDED, order VOIDED).
    const refunds = await w.prisma.refund.findMany({ where: { orderId } });
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    const back =
      refunds.reduce((s, x) => s + Number(x.amount), 0) + (order.status === 'VOIDED' ? 50000 : 0);
    expect(back).toBeLessThanOrEqual(50000);
  });
});
