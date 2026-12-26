// T15: the review's v2 rights findings R1 and R2, which came with "probe to write before the fix".
// Written before the fix and run red first. People with roles in two branches, or in two
// organisations, are set up by Prisma [emulation by SQL], as the review asks. Fictional cast only;
// passwords are made here at load time and never written anywhere.
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, Venue, P } from './support/t13-helpers';

jest.setTimeout(240000);

let w: T2World;
let vA: Venue;
let vB: Venue;
const http = () => w.http();
const role = (name: string) => w.prisma.role.findUniqueOrThrow({ where: { name } });

/** A fresh login for a person whose roles were changed after their first one. */
async function loginAgain(userId: string): Promise<string> {
  const password = `T15-${randomBytes(12).toString('base64url')}#1a`;
  const u = await w.prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(password, 4) },
  });
  const r = await http().post('/api/auth/login').send({ email: u.email, password });
  if (r.status !== 201) throw new Error(`login gave ${r.status}`);
  return r.body.accessToken as string;
}

beforeAll(async () => {
  w = await bootWorld();
  vA = await freshVenue(w, 'R1 A');
  vB = await freshVenue(w, 'R1 B');
});
afterAll(async () => w?.app.close());

describe('RF R1: rights are the ones held in the branch the request is for', () => {
  it('a Waiter in branch A who is a Supervisor in branch B cannot, in A, void another waiter\'s line', async () => {
    const kato = await vA.person('Waiter', 'Kato');
    const lule = await vA.person('Waiter', 'Lule');
    const sup = await vA.person('Supervisor', 'Nakato');
    // Kato is also a Supervisor, in branch B only
    const supervisor = await role('Supervisor');
    await w.prisma.userRole.create({
      data: { userId: kato.userId, roleId: supervisor.id, orgId: w.orgId, branchId: vB.B } as any,
    });
    await w.prisma.membership.create({
      data: { userId: kato.userId, organizationId: w.orgId, branchId: vB.B, roleId: supervisor.id },
    });
    const katoNow: P = { ...kato, token: await loginAgain(kato.userId) };
    await openShifts(w, vA, [katoNow, lule]);
    const dish = await vA.item('T15 R1 Dish', 20000);
    const o = await orderWith(w, vA, lule, (await vA.table('R1')).id, [[dish.id, 2]]);
    const byKato = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void`)
      .set(vA.as(katoNow.token))
      .send({ reason: 'WRONG_ITEM', wasMade: true, quantity: 1 });
    expect(byKato.status).toBe(403);
    const line = await w.prisma.orderItem.findUniqueOrThrow({ where: { id: o.lineIds[0] } });
    expect(line.voidedAt).toBeNull();
    // control: branch A's own supervisor may void it
    const bySup = await http()
      .post(`/api/pos/orders/${o.orderId}/items/${o.lineIds[0]}/void`)
      .set(vA.as(sup.token))
      .send({ reason: 'WRONG_ITEM', wasMade: true, quantity: 1 });
    expect(bySup.status).toBeLessThan(300);
  });
});

describe('RF R2: an owner of another organisation is not an owner here', () => {
  it('the Owner of venue B, a Waiter in venue A, cannot reset the PIN of A\'s supervisor', async () => {
    const org2 = await w.prisma.organization.create({
      data: { name: `T15 Far Venue ${w.run}`, slug: `t15-far-${w.run}` } as any,
    });
    const farBranch = await w.prisma.branch.create({
      data: { organizationId: org2.id, name: `T15 Far Branch ${w.run}` } as any,
    });
    const [owner, waiter] = await Promise.all([role('Owner'), role('Waiter')]);
    const pw = `T15-${randomBytes(12).toString('base64url')}#1a`;
    const x = await w.prisma.user.create({
      data: {
        email: `t15.r2.${w.run}@example.test`,
        passwordHash: await bcrypt.hash(pw, 4),
        firstName: 'Opolot',
        lastName: 'Fictional',
      },
    });
    await w.prisma.userRole.create({
      data: { userId: x.id, roleId: owner.id, orgId: org2.id } as any,
    });
    await w.prisma.membership.create({
      data: { userId: x.id, organizationId: org2.id, branchId: farBranch.id, roleId: owner.id },
    });
    await w.prisma.userRole.create({
      data: { userId: x.id, roleId: waiter.id, orgId: w.orgId, branchId: vA.B } as any,
    });
    await w.prisma.membership.create({
      data: { userId: x.id, organizationId: w.orgId, branchId: vA.B, roleId: waiter.id },
    });
    const token = (await http().post('/api/auth/login').send({ email: x.email, password: pw })).body
      .accessToken as string;
    expect(token).toBeTruthy();
    const target = await vA.person('Supervisor', 'Apio');
    const mgr = await vA.person('Manager', 'Achen');
    // Apio has a PIN (set the usual way, by A's manager), so a reset would clear it
    await vA.pinFor(target, mgr);
    const tokensFor = () => w.prisma.pinSetupToken.count({ where: { userId: target.userId } });
    const before = await tokensFor();
    const pinBefore = (await w.prisma.user.findUniqueOrThrow({ where: { id: target.userId } }))
      .quickPinHash;
    expect(pinBefore).toBeTruthy();

    // with the branch named, and without it: both refused
    const withBranch = await http()
      .post(`/api/auth/users/${target.userId}/reset-quick-pin`)
      .set(vA.as(token))
      .send({ branchId: vA.B });
    const noBranch = await http()
      .post(`/api/auth/users/${target.userId}/reset-quick-pin`)
      .set({ Authorization: `Bearer ${token}` })
      .send({ branchId: vA.B });
    expect([403, 404]).toContain(withBranch.status);
    expect([403, 404]).toContain(noBranch.status);
    expect(JSON.stringify([withBranch.body, noBranch.body])).not.toMatch(/pst_/);
    // no PIN setup was started for A's supervisor by the stranger, and her PIN still stands
    expect(await tokensFor()).toBe(before);
    expect(
      (await w.prisma.user.findUniqueOrThrow({ where: { id: target.userId } })).quickPinHash,
    ).toBe(pinBefore);

    // control: A's own manager may reset it
    const ok = await http()
      .post(`/api/auth/users/${target.userId}/reset-quick-pin`)
      .set(vA.as(mgr.token))
      .send({ branchId: vA.B });
    expect(ok.status).toBeLessThan(300);
  });
});
