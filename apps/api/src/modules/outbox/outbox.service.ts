import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { JobsService } from '../jobs/jobs.service';
import { NO_SENDER, Outbound, refusesAmount, SendRefused, Sender, senderFor } from './mail-sender';

type Db = Prisma.TransactionClient | PrismaService;
export type Channel = 'EMAIL' | 'SMS' | 'SLACK';
export type MessageKind = 'INVITATION' | 'PASSWORD_RESET' | 'DIGEST' | 'ALERT' | 'NOTICE';

export interface NewMessage {
  orgId: string | null;
  branchId?: string | null;
  channel: Channel;
  kind: MessageKind;
  to: string;
  subject: string;
  /** The text. `{{link}}` stands where the link goes; the link is made at send time only. */
  body: string;
  /** One key, one message: a second write with the same key finds the first. */
  key: string;
  /** The record that makes the link (an invitation, a reset), when the message carries one. */
  link?: { kind: 'INVITATION' | 'PASSWORD_RESET'; subjectId: string };
  source?: { type: string; id: string };
  createdById?: string | null;
}

/** Makes the link of a message at send time. Its token is derived from the message key (T17-D11), so every try sends the same text; only the token hash is stored on the record. */
export type Linker = (db: Db, subjectId: string, messageKey: string) => Promise<string | null>;

const MAX_TRIES = 3;
const LOCK_MS = 120_000;
const mid = () => `om${Date.now().toString(36)}${randomBytes(8).toString('hex')}`;

/**
 * T17 part 3: one outbox for messages. A message is written in the same transaction as the act
 * (`write`), and sent later by the runner (`outbox.send`). States: WAITING, SENT, FAILED, DROPPED.
 * It is not the accounting outbox (PostingEvent is L2's).
 *
 *  - Nothing is ever marked SENT that did not leave: SENT is written only after the provider
 *    answered with its own id, and the id is kept.
 *  - No sender set: the message waits, saying "No sender is set", and no try is counted.
 *  - The same key twice sends once: the key is unique here and is the provider's idempotency key.
 *  - No link or token is stored: `{{link}}` is filled at send time by the linker of its record,
 *    which stores only the new token's hash (T17-D6). The stored body keeps `{{link}}`.
 *  - Three failed tries, then FAILED; "send it again" puts it back to WAITING (B-ALR-008).
 */
@Injectable()
export class OutboxService implements OnModuleInit {
  private readonly linkers = new Map<string, Linker>();
  /** Tests give their own; otherwise read from the environment's names at each send. */
  senderOverride: ((channel: Channel) => Sender | null) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit() {
    this.jobs.register('outbox.send', async (c) => this.sendDue(c.now));
  }

  linker(kind: 'INVITATION' | 'PASSWORD_RESET', fn: Linker) {
    this.linkers.set(kind, fn);
  }

  private senderOf(channel: Channel): Sender | null {
    return this.senderOverride ? this.senderOverride(channel) : senderFor(channel);
  }

  /** Writes a message inside the caller's transaction. The same key returns the first message. */
  async write(db: Db, m: NewMessage) {
    const bad = refusesAmount(`${m.subject}\n${m.body}`);
    if (bad) throw new BadRequestException(`A message says what waits and how many, never ${bad}`);
    if (m.link && !m.body.includes('{{link}}'))
      throw new BadRequestException('A message with a link says where it goes: {{link}}');
    if (!m.link && m.body.includes('{{link}}'))
      throw new BadRequestException('A message without a link record carries no {{link}}');
    const id = mid();
    await db.$executeRaw`
      INSERT INTO outbox_messages (id, org_id, branch_id, channel, kind, to_address, subject, body,
                                   key, link_kind, link_subject_id, source_type, source_id,
                                   created_by_id, state, waiting_reason)
      VALUES (${id}, ${m.orgId}, ${m.branchId ?? null}, ${m.channel}::"OutboxChannel",
              ${m.kind}::"OutboxKind", ${m.to}, ${m.subject}, ${m.body}, ${m.key},
              ${m.link?.kind ?? null}, ${m.link?.subjectId ?? null}, ${m.source?.type ?? null},
              ${m.source?.id ?? null}, ${m.createdById ?? null}, 'WAITING',
              ${this.senderOf(m.channel) ? null : NO_SENDER})
      ON CONFLICT (key) DO NOTHING`;
    return (db as any).outboxMessage.findUniqueOrThrow({ where: { key: m.key } });
  }

  /** The messages of a record that has gone (a revoked invitation): they never leave. */
  async drop(db: Db, link: { kind: string; subjectId: string }, why: string) {
    return (db as any).outboxMessage.updateMany({
      where: { linkKind: link.kind, linkSubjectId: link.subjectId, state: 'WAITING' },
      data: { state: 'DROPPED', droppedReason: why, waitingReason: null },
    });
  }

  /** Takes the waiting messages that are due, one lock each (SKIP LOCKED), and sends them. */
  async sendDue(now = new Date(), only?: { ids?: string[] }) {
    const out = { sent: 0, waiting: 0, failed: 0, dropped: 0, retry: 0 };
    for (let round = 0; round < 20; round++) {
      const ids = only?.ids ?? null;
      const batch = await this.prisma.$queryRaw<
        { id: string; channel: Channel; to: string; subject: string; body: string; key: string; linkKind: string | null; linkSubjectId: string | null; tries: number }[]
      >`
        UPDATE outbox_messages m SET lock_until = ${new Date(now.getTime() + LOCK_MS)}
         WHERE m.id IN (
           SELECT id FROM outbox_messages
            WHERE state = 'WAITING' AND (lock_until IS NULL OR lock_until < ${now})
              AND (next_try_at IS NULL OR next_try_at <= ${now})
              AND (${ids}::text[] IS NULL OR id = ANY(${ids ?? []}::text[]))
            ORDER BY created_at, id LIMIT 20
            FOR UPDATE SKIP LOCKED)
        RETURNING m.id, m.channel::text AS channel, m.to_address AS "to", m.subject, m.body, m.key,
                  m.link_kind AS "linkKind", m.link_subject_id AS "linkSubjectId", m.tries`;
      if (!batch.length) break;
      let moved = 0;
      for (const m of batch) {
        const r = await this.sendOne(m, now);
        out[r]++;
        if (r !== 'waiting') moved++;
      }
      if (!moved) break; // all wait for a sender: nothing more this beat
    }
    return out;
  }

  private async sendOne(
    m: { id: string; channel: Channel; to: string; subject: string; body: string; key: string; linkKind: string | null; linkSubjectId: string | null; tries: number },
    now: Date,
  ): Promise<'sent' | 'waiting' | 'failed' | 'dropped' | 'retry'> {
    const sender = this.senderOf(m.channel);
    if (!sender) {
      await this.prisma.$executeRaw`
        UPDATE outbox_messages SET waiting_reason = ${NO_SENDER}, lock_until = NULL WHERE id = ${m.id}`;
      return 'waiting';
    }
    let text = m.body;
    if (m.linkKind) {
      const make = this.linkers.get(m.linkKind);
      const link = make && m.linkSubjectId ? await make(this.prisma, m.linkSubjectId, m.key) : null;
      if (!link) {
        await this.prisma.$executeRaw`
          UPDATE outbox_messages SET state = 'DROPPED', dropped_reason = 'its link is no longer live',
                 waiting_reason = NULL, lock_until = NULL WHERE id = ${m.id}`;
        return 'dropped';
      }
      text = text.split('{{link}}').join(link);
    }
    const msg: Outbound = { channel: m.channel, to: m.to, subject: m.subject, text, key: m.key };
    const tries = m.tries + 1;
    try {
      const s = await sender.send(msg);
      await this.prisma.$executeRaw`
        UPDATE outbox_messages SET state = 'SENT', sent_at = ${now}, provider = ${sender.name},
               provider_id = ${s.providerId}, tries = ${tries}, last_error = NULL,
               waiting_reason = NULL, lock_until = NULL
         WHERE id = ${m.id}`;
      await this.afterSent(m.id);
      return 'sent';
    } catch (e) {
      const r = e instanceof SendRefused ? e : new SendRefused(String((e as Error)?.message ?? e), true);
      const giveUp = !r.retryable || tries >= MAX_TRIES;
      const err = `${r.message}${r.maybeSent ? '; it may have arrived' : ''}`.slice(0, 1000);
      await this.prisma.$executeRaw`
        UPDATE outbox_messages SET state = ${giveUp ? 'FAILED' : 'WAITING'}::"OutboxState",
               tries = ${tries}, last_error = ${err}, provider = ${sender.name}, waiting_reason = NULL,
               lock_until = NULL,
               next_try_at = ${giveUp ? null : new Date(now.getTime() + 2 ** tries * 60_000)}
         WHERE id = ${m.id}`;
      if (giveUp) await this.afterFailed(m.id, err);
      return giveUp ? 'failed' : 'retry';
    }
  }

  /** The alert delivery that asked for it says so too. */
  private async afterSent(id: string) {
    const m = await this.prisma.outboxMessage.findUnique({ where: { id } });
    if (m?.sourceType === 'AlertDelivery' && m.sourceId)
      await this.prisma.alertDelivery.updateMany({
        where: { id: m.sourceId },
        data: { status: 'SENT', sentAt: m.sentAt, lastError: null, failureReason: null },
      });
  }

  private async afterFailed(id: string, err: string) {
    const m = await this.prisma.outboxMessage.findUnique({ where: { id } });
    if (m?.sourceType === 'AlertDelivery' && m.sourceId)
      await this.prisma.alertDelivery.updateMany({
        where: { id: m.sourceId },
        data: { status: 'RETRY_EXHAUSTED', lastError: err, failureReason: 'NOT_DELIVERED' },
      });
  }

  // ── B-ALR-007, B-ALR-008 ──

  /** Messages that never arrived: failed, and waiting with no sender, oldest first. */
  async failed(ctx: { organizationId: string }) {
    const rows = await this.prisma.outboxMessage.findMany({
      where: {
        orgId: ctx.organizationId,
        OR: [{ state: 'FAILED' }, { state: 'WAITING', waitingReason: { not: null } }],
      },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
    return {
      at: new Date().toISOString(),
      count: rows.length,
      messages: rows.map((r) => ({
        id: r.id,
        channel: r.channel,
        kind: r.kind,
        to: r.toAddress,
        subject: r.subject,
        state: r.state,
        why: r.state === 'FAILED' ? r.lastError : r.waitingReason,
        tries: r.tries,
        createdAt: r.createdAt,
      })),
    };
  }

  /** Send it again: back to WAITING with no tries, and one try now. */
  async retry(ctx: { organizationId: string }, userId: string, id: string, now = new Date()) {
    const m = await this.prisma.outboxMessage.findFirst({ where: { id, orgId: ctx.organizationId } });
    if (!m) throw new NotFoundException('No such message');
    if (m.state === 'SENT') throw new ConflictException('This message has left already');
    if (m.state === 'DROPPED') throw new ConflictException(`This message was dropped: ${m.droppedReason}`);
    await this.prisma.outboxMessage.update({
      where: { id },
      data: { state: 'WAITING', tries: 0, nextTryAt: null, lastError: null, lockUntil: null },
    });
    await this.audit.log({
      action: 'MESSAGE_SENT_AGAIN',
      actorUserId: userId,
      entityType: 'OutboxMessage',
      entityId: id,
      metadata: { orgId: ctx.organizationId, branchId: m.branchId, kind: m.kind, channel: m.channel },
    } as any);
    await this.sendDue(now, { ids: [id] });
    const after = await this.prisma.outboxMessage.findUniqueOrThrow({ where: { id } });
    return {
      id: after.id,
      state: after.state,
      why: after.state === 'FAILED' ? after.lastError : after.waitingReason,
      providerId: after.providerId,
      sentAt: after.sentAt,
      tries: after.tries,
    };
  }
}
