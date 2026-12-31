import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { LocalMail } from './support/t17-mail-server';
import { OutboxService } from '../src/modules/outbox/outbox.service';
import { ResendSender, NO_SENDER } from '../src/modules/outbox/mail-sender';

/**
 * T17 part 3: messages that really leave (Done-when 4). A small mail server on 127.0.0.1 answers
 * like Resend; no real key, address or message leaves the machine.
 *  - No sender set: the message waits, saying so, and is never marked sent.
 *  - One key, ten calls: sent once, the provider's id kept.
 *  - Three failures: failed; listed among the failed; sent again by hand.
 */
jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let mail: LocalMail;
let outbox: OutboxService;
const tag = Date.now().toString(36);

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'T17-OUT');
  manager = await v.person('Manager', 'Peter');
  mail = await new LocalMail().start();
  outbox = w.app.get(OutboxService);
});

afterAll(async () => {
  if (outbox) outbox.senderOverride = null;
  await mail?.stop();
  await w?.app.close();
});

const noSender = () => (outbox.senderOverride = () => null);
const localSender = () =>
  (outbox.senderOverride = (ch) => (ch === 'EMAIL' ? new ResendSender('re_test_not_a_real_key', 'Nimbus <no-reply@example.test>', mail.url, 3000) : null));
const message = (key: string, over: Record<string, unknown> = {}) =>
  outbox.write(w.prisma as any, {
    orgId: w.orgId,
    branchId: v.B,
    channel: 'EMAIL',
    kind: 'NOTICE',
    to: `t17.${key}@example.test`,
    subject: 'Two bills wait for you',
    body: 'Two bills wait for your yes in Nimbus.',
    key: `t17:${tag}:${key}`,
    ...over,
  } as any);
const row = (id: string) => w.prisma.outboxMessage.findUniqueOrThrow({ where: { id } });

describe('T17 part 3: the outbox', () => {
  it('with no sender set a message waits, says so, and is never marked sent', async () => {
    noSender();
    const m = await message('nosender');
    expect(m).toMatchObject({ state: 'WAITING', waitingReason: NO_SENDER });
    await outbox.sendDue(new Date());
    expect(await row(m.id)).toMatchObject({ state: 'WAITING', waitingReason: NO_SENDER, tries: 0, providerId: null, sentAt: null });
    // Not even by hand in SQL: a SENT message carries the provider's own id.
    await expect(
      w.prisma.$executeRaw`UPDATE outbox_messages SET state = 'SENT', sent_at = now() WHERE id = ${m.id}`,
    ).rejects.toThrow(/outbox_messages_sent_check/);
    // It is listed among the messages that never arrived, with why.
    const failed = await w.http().get('/api/outbox-messages/failed').set(v.as(manager.token));
    expect(failed.status).toBe(200);
    expect(failed.body.messages.find((x: any) => x.id === m.id)).toMatchObject({ why: NO_SENDER });
  });

  it('one key, ten calls: one message, sent once, with the provider id kept', async () => {
    localSender();
    const ten = await Promise.all(Array.from({ length: 10 }, () => message('once')));
    expect(new Set(ten.map((m) => m.id)).size).toBe(1);
    const before = mail.delivered.size;
    await Promise.all(Array.from({ length: 10 }, () => outbox.sendDue(new Date(), { ids: [ten[0].id] })));
    const sent = await row(ten[0].id);
    expect(sent).toMatchObject({ state: 'SENT', provider: 'resend', tries: 1 });
    expect(sent.providerId).toBe(mail.delivered.get(sent.key)!.id);
    expect(mail.delivered.size - before).toBe(1);
    expect(mail.calls.filter((c) => c.key === sent.key)).toHaveLength(1);
  });

  it('three failures: failed, listed, then sent again by hand (B-ALR-007, B-ALR-008)', async () => {
    localSender();
    const m = await message('fails');
    mail.failNext(3);
    const t0 = new Date('2027-01-09T08:00:00Z');
    await outbox.sendDue(t0, { ids: [m.id] });
    await outbox.sendDue(new Date(t0.getTime() + 3 * 60_000), { ids: [m.id] });
    await outbox.sendDue(new Date(t0.getTime() + 8 * 60_000), { ids: [m.id] });
    expect(await row(m.id)).toMatchObject({ state: 'FAILED', tries: 3 });
    const failed = await w.http().get('/api/outbox-messages/failed').set(v.as(manager.token));
    expect(failed.body.messages.map((x: any) => x.id)).toContain(m.id);
    const again = await w.http().post(`/api/outbox-messages/${m.id}/retry`).set(v.as(manager.token)).send({});
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ state: 'SENT' });
    expect(again.body.providerId).toBeTruthy();
    const said = await w.prisma.auditLog.findFirst({ where: { action: 'MESSAGE_SENT_AGAIN', entityId: m.id } });
    expect(said?.actorUserId).toBe(manager.userId);
    // Sent: sending again is refused.
    expect((await w.http().post(`/api/outbox-messages/${m.id}/retry`).set(v.as(manager.token)).send({})).status).toBe(409);
  });

  it('messages that wait for a sender never hold back a message that has one', async () => {
    localSender();
    for (let i = 0; i < 25; i++) await message(`sms${i}`, { channel: 'SMS', to: '+256700000101' });
    const m = await message('behind');
    await outbox.sendDue(new Date());
    expect((await row(m.id)).state).toBe('SENT');
  });

  it('a message carries no amount and no long number', async () => {
    await expect(message('money', { body: 'You sold UGX 1,250,000 tonight' })).rejects.toThrow(/never a currency/);
    await expect(message('money2', { subject: 'Sales 1,250,000' })).rejects.toThrow(/never an amount/);
  });
});
