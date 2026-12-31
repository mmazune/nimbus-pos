import { Injectable } from '@nestjs/common';
import type { AlertChannel } from '@prisma/client';
import { OutboxService } from '../outbox/outbox.service';
import { refusesAmount } from '../outbox/mail-sender';

/**
 * Channel Dispatcher
 *
 * T17 part 3: the alert and digest channels (EMAIL / SMS / SLACK) hand their message to the
 * outbox. Before T17 the adapters here wrote a log line and answered "sent": nothing ever left,
 * and those deliveries are marked NEVER_SENT (migration 20261231120100). Now:
 *  - `dispatch` checks the channel (active, an address it can use) and says where it would go;
 *    it sends nothing and never answers "sent".
 *  - `hand` writes the outbox message for a delivery, in the caller's transaction, and ties the
 *    delivery to it. The outbox marks the delivery SENT only when the provider answers with its
 *    id; SMS and Slack have no sender yet, so their messages wait, saying "No sender is set".
 *  - A message carries no amount and no guest name: it names the kind and asks the reader to
 *    open Nimbus (the summary with its figures stays on the delivery's payload, inside Nimbus).
 */

export type DispatchOutcome =
    | { ok: true; queued: true; to: string; mode: 'outbox' }
    | { ok: false; retryable: boolean; failureReason: string; error: string; mode: 'outbox' };

export interface DispatchPayload {
    title: string;
    message: string;
    severity: string;
    alertType: string;
    context?: Record<string, unknown>;
}

type Channel = Pick<AlertChannel, 'id' | 'code' | 'type' | 'config' | 'status'>;

const plain = (s: string) => s.replace(/^DIGEST:/, '').replace(/[_:]+/g, ' ').toLowerCase().trim();

@Injectable()
export class ChannelDispatcherService {
    constructor(private readonly outbox: OutboxService) {}

    /**
     * Checks the channel and finds its address. Never throws. `forceFailure` gives a
     * deterministic retryable failure (POST /alerts/test exercises the retry path with it).
     */
    async dispatch(
        channel: Channel,
        _payload: DispatchPayload,
        opts: { forceFailure?: boolean } = {},
    ): Promise<DispatchOutcome> {
        if (channel.status !== 'ACTIVE') {
            return {
                ok: false,
                retryable: false,
                failureReason: 'CHANNEL_DISABLED',
                error: `Channel ${channel.code} is not ACTIVE`,
                mode: 'outbox',
            };
        }
        if (opts.forceFailure) {
            return {
                ok: false,
                retryable: true,
                failureReason: 'FORCED_TEST_FAILURE',
                error: 'Forced failure requested by test alert dispatcher',
                mode: 'outbox',
            };
        }
        const to = this.addressOf(channel);
        if (!to) {
            const what =
                channel.type === 'EMAIL'
                    ? 'Email channel requires a valid `to` address in config'
                    : channel.type === 'SMS'
                        ? 'SMS channel requires a valid `to` phone in config'
                        : `Unsupported channel type ${channel.type}`;
            return {
                ok: false,
                retryable: false,
                failureReason:
                    channel.type === 'EMAIL' || channel.type === 'SMS' ? 'BAD_RECIPIENT' : 'UNSUPPORTED_CHANNEL_TYPE',
                error: what,
                mode: 'outbox',
            };
        }
        return { ok: true, queued: true, to, mode: 'outbox' };
    }

    /** Where a channel's message goes, or null when its config has no usable address. */
    addressOf(channel: Channel): string | null {
        const cfg = (channel.config as Record<string, unknown> | null) ?? {};
        switch (channel.type) {
            case 'EMAIL': {
                const to = (cfg.to as string) || (cfg.recipient as string) || '';
                return to.includes('@') ? to : null;
            }
            case 'SMS': {
                const to = ((cfg.to as string) || (cfg.phone as string) || '').replace(/\s+/g, '');
                return /^\+?\d{6,15}$/.test(to) ? to : null;
            }
            case 'SLACK':
                // The webhook stays in the channel's config; the message names the channel only.
                return `slack:${channel.code}`;
            default:
                return null;
        }
    }

    /**
     * Writes the outbox message of one delivery (one try of it: `attempt`), in `db`, and ties the
     * delivery to it. The text names the kind, never an amount.
     */
    async hand(
        db: any,
        delivery: { id: string; orgId: string },
        channel: Channel,
        payload: DispatchPayload,
        attempt = 1,
        branchId: string | null = null,
    ) {
        const to = this.addressOf(channel);
        if (!to) return null;
        const digest = payload.alertType.startsWith('DIGEST');
        const title = refusesAmount(payload.title) ? '' : payload.title.replace(/^Digest:\s*/, '');
        const subject = digest
            ? `Your Nimbus digest${title ? `: ${title}` : ''} is ready`
            : `Nimbus: ${plain(payload.alertType)} (${payload.severity.toLowerCase()})`;
        const body = digest
            ? `Your digest${title ? ` "${title}"` : ''} is ready in Nimbus. Open Nimbus to read it.`
            : `An alert waits for you in Nimbus: ${plain(payload.alertType)}, ${payload.severity.toLowerCase()}. Open Nimbus to see it.`;
        const m = await this.outbox.write(db, {
            orgId: delivery.orgId,
            branchId,
            channel: channel.type as 'EMAIL' | 'SMS' | 'SLACK',
            kind: digest ? 'DIGEST' : 'ALERT',
            to,
            subject,
            body,
            key: `delivery:${delivery.id}:${attempt}`,
            source: { type: 'AlertDelivery', id: delivery.id },
        });
        await db.alertDelivery.update({ where: { id: delivery.id }, data: { outboxMessageId: m.id } });
        return m;
    }
}
