import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { LocalMail } from './support/t17-mail-server';
import { OutboxService } from '../src/modules/outbox/outbox.service';
import { ResendSender } from '../src/modules/outbox/mail-sender';

/**
 * T17 part 3, Done-when 5: with a mailer, every door that sends a link is a door into an account.
 * A manager cannot get an accountant's (or the owner's) account by inviting, sending an invitation
 * again, resetting, changing the address, or changing it and then asking for a reset. Each test
 * was seen red (reports/proof/T17/part3_doors_red.txt): the first two before part 3 (L1 breaks
 * 3a, 3c), the other three with the check taken out by hand.
 *
 * And no link or token stays anywhere after the mail leaves: not in an answer, the trail or the
 * outbox (the body keeps `{{link}}`).
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let owner: P;
let manager: P;
let accountant: P;
let mail: LocalMail;
let outbox: OutboxService;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T17-DOOR');
  owner = await v.person('Owner', 'Grace');
  manager = await v.person('Manager', 'Peter');
  accountant = await v.person('Accountant', 'Agnes');
  mail = await new LocalMail().start();
  outbox = w.app.get(OutboxService);
  outbox.senderOverride = (ch) =>
    ch === 'EMAIL' ? new ResendSender('re_test_not_a_real_key', 'Nimbus <no-reply@example.test>', mail.url, 3000) : null;
});

afterAll(async () => {
  if (outbox) outbox.senderOverride = null;
  await mail?.stop();
  await w?.app.close();
});

const employeeOf = async (p: P) => (await w.prisma.employee.findFirstOrThrow({ where: { userId: p.userId } })).id;
const addressOf = async (p: P) => (await w.prisma.user.findUniqueOrThrow({ where: { id: p.userId } })).email;
const mailsTo = (to: string, kind?: string) =>
  w.prisma.outboxMessage.findMany({ where: { toAddress: to, ...(kind ? { kind: kind as any } : {}) }, orderBy: { createdAt: 'asc' } });
const invite = (p: P, roleName: string, email: string) =>
  w.http().post('/api/onboarding/invitations').set(v.as(p.token)).send({ invitations: [{ email, roleName, firstName: 'Ruth' }] });

describe('T17 part 3: the doors into an account', () => {
  it('1. inviting: a manager cannot invite an accountant; he may invite a manager (and a mail waits for that one)', async () => {
    const mine = `t17.door1.${w.run}@example.test`;
    const r = await invite(manager, 'Accountant', mine);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(await mailsTo(mine)).toHaveLength(0);
    // The control: what he holds himself he may hand on.
    const ok = await invite(manager, 'Manager', `t17.door1m.${w.run}@example.test`);
    expect(ok.status).toBe(201);
    const [m] = await mailsTo(`t17.door1m.${w.run}@example.test`, 'INVITATION');
    expect(m).toMatchObject({ state: 'WAITING', body: expect.stringContaining('{{link}}') });
    expect(JSON.stringify(ok.body)).not.toMatch(/inv_[0-9a-f]{16,}/);
  });

  it('2. sending again: a manager cannot send again an invitation that opens an accountant', async () => {
    const email = `t17.door2.${w.run}@example.test`;
    const made = await invite(owner, 'Accountant', email);
    expect(made.status).toBe(201);
    const id = made.body.invitations[0].invitationId;
    const r = await w.http().post(`/api/onboarding/invitations/${id}/resend`).set(v.as(manager.token)).send({});
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(await mailsTo(email, 'INVITATION')).toHaveLength(1);
    // The owner may: a second mail with its own key; the first one will never leave (its link died).
    const again = await w.http().post(`/api/onboarding/invitations/${id}/resend`).set(v.as(owner.token)).send({});
    expect(again.status).toBe(201);
    const two = await mailsTo(email, 'INVITATION');
    expect(two.map((m) => m.key)).toEqual([`invitation:${id}:0`, `invitation:${id}:1`]);
    await outbox.sendDue(new Date(), { ids: two.map((m) => m.id) });
    const after = await mailsTo(email, 'INVITATION');
    expect(after.map((m) => m.state)).toEqual(['DROPPED', 'SENT']);
  });

  it("3. resetting: a manager cannot open a reset for the accountant's account (it would be mailed)", async () => {
    const r = await w.http().post(`/api/hr/employees/${await employeeOf(accountant)}/credential-reset`).set(v.as(manager.token)).send({});
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(await w.prisma.passwordResetToken.count({ where: { userId: accountant.userId, purpose: 'FORCE_RESET_BY_ADMIN' } })).toBe(0);
    expect(await mailsTo(await addressOf(accountant), 'PASSWORD_RESET')).toHaveLength(0);
  });

  it("4. changing the address: a manager cannot move the accountant's address to his own mailbox", async () => {
    const before = await addressOf(accountant);
    const r = await w.http()
      .post(`/api/hr/employees/${await employeeOf(accountant)}/email`)
      .set(v.as(manager.token))
      .send({ email: `t17.door4.peter.${w.run}@example.test` });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('TARGET_HOLDS_MORE_RIGHTS');
    expect(await addressOf(accountant)).toBe(before);
  });

  it('5. a reset after an address changed by somebody else in the last day goes to neither address; the old one is told', async () => {
    // The owner may change it (she covers every account); a reset in the next 24 hours is held.
    const before = await addressOf(accountant);
    const fresh = `t17.door5.${w.run}@example.test`;
    const c = await w.http().post(`/api/hr/employees/${await employeeOf(accountant)}/email`).set(v.as(owner.token)).send({ email: fresh });
    expect(c.status).toBe(200);
    expect(c.body).toMatchObject({ changed: true, resetMailHeldUntil: expect.any(String) });
    const told = await mailsTo(before, 'NOTICE');
    expect(told.map((m) => m.subject)).toContain('The address of your Nimbus account was changed');

    // Asked by whoever types the new address at the sign-in page: no link anywhere, the old one told.
    const f = await w.http().post('/api/auth/forgot-password').send({ email: fresh });
    expect(f.status).toBe(200);
    expect(await mailsTo(fresh, 'PASSWORD_RESET')).toHaveLength(0);
    expect((await mailsTo(before, 'NOTICE')).map((m) => m.subject)).toContain('A new password was asked for your Nimbus account');
    expect(await w.prisma.passwordResetToken.count({ where: { userId: accountant.userId, purpose: 'FORGOT_PASSWORD' } })).toBe(0);
    // Asked by the owner for the person: the till can still spend it; nothing is mailed.
    const t = await w.http().post(`/api/hr/employees/${await employeeOf(accountant)}/credential-reset`).set(v.as(owner.token)).send({});
    expect(t.status).toBe(200);
    expect(await mailsTo(fresh, 'PASSWORD_RESET')).toHaveLength(0);

    // A day later the hold is over: the link goes to the account's address, and leaves once.
    await w.prisma.$executeRaw`UPDATE users SET email_changed_at = email_changed_at - interval '25 hours' WHERE id = ${accountant.userId}`;
    await w.http().post('/api/auth/forgot-password').send({ email: fresh });
    const [reset] = await mailsTo(fresh, 'PASSWORD_RESET');
    expect(reset).toBeTruthy();
    await outbox.sendDue(new Date(), { ids: [reset.id] });
    const sent = await w.prisma.outboxMessage.findUniqueOrThrow({ where: { id: reset.id } });
    expect(sent.state).toBe('SENT');

    // No link and no token stays: the outbox keeps {{link}}; the trail and the answer never held it.
    const delivered = mail.delivered.get(sent.key)!;
    const token = delivered.body.text.match(/token=([A-Za-z0-9_%]+)/)![1];
    expect(token).toMatch(/^prt_/);
    expect(sent.body).toContain('{{link}}');
    expect(sent.body).not.toContain(token);
    const trail = await w.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM audit_logs WHERE metadata::text LIKE ${'%' + token + '%'}`;
    expect(trail[0].n).toBe(0);
    const anywhere = await w.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM outbox_messages WHERE body LIKE ${'%' + token + '%'} OR subject LIKE ${'%' + token + '%'}`;
    expect(anywhere[0].n).toBe(0);
    // And the link works, once.
    const use = await w.http().post('/api/auth/reset-password').send({ resetToken: decodeURIComponent(token), newPassword: 'T17-a-new-one#2b' });
    expect(use.status).toBeLessThan(300);
    const twice = await w.http().post('/api/auth/reset-password').send({ resetToken: decodeURIComponent(token), newPassword: 'T17-a-new-one#3c' });
    expect(twice.status).toBe(409);
  });
});
