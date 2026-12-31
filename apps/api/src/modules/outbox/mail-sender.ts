/**
 * T17 part 3: the one small interface a message leaves through (T17-D7).
 *
 * Mail goes over HTTPS with `fetch` to a provider; Resend first. Its key is read from the
 * environment by name (`RESEND_API_KEY`), the sender's address from `MAIL_FROM`; tests point
 * `RESEND_BASE_URL` at a small server of their own on 127.0.0.1. With no key there is no sender,
 * and a message waits ("No sender is set"): nothing is ever marked sent that did not leave.
 * SMS and Slack have no sender yet; their messages wait the same way.
 */

export interface Outbound {
  channel: 'EMAIL' | 'SMS' | 'SLACK';
  to: string;
  subject: string;
  text: string;
  /** The outbox key: the provider's idempotency key, so the same key never sends twice. */
  key: string;
}

export interface Sent {
  providerId: string;
}

export class SendRefused extends Error {
  constructor(
    message: string,
    /** True when a later try may succeed (no answer, 429, 5xx). */
    readonly retryable: boolean,
    /** True when the provider may already hold this message (an answer lost on the way back). */
    readonly maybeSent = false,
  ) {
    super(message);
  }
}

export interface Sender {
  readonly name: string;
  send(m: Outbound): Promise<Sent>;
}

export const NO_SENDER = 'No sender is set';

/** Resend's `POST /emails` (docs: resend.com/docs/api-reference/emails/send-email). */
export class ResendSender implements Sender {
  readonly name = 'resend';
  constructor(
    private readonly key: string,
    private readonly from: string,
    private readonly base = 'https://api.resend.com',
    private readonly timeoutMs = 15_000,
  ) {}

  async send(m: Outbound): Promise<Sent> {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await fetch(`${this.base.replace(/\/$/, '')}/emails`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.key}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': m.key.slice(0, 256),
        },
        body: JSON.stringify({ from: this.from, to: [m.to], subject: m.subject, text: m.text }),
        signal: ctl.signal,
      });
    } catch (e) {
      // No answer: it may or may not have arrived. The next try uses the same key.
      throw new SendRefused(`no answer from the mail provider (${(e as Error).name})`, true, true);
    } finally {
      clearTimeout(t);
    }
    let body: any = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (res.ok && body && typeof body.id === 'string') return { providerId: body.id };
    const what = `${res.status}${body?.name ? ` ${body.name}` : ''}`;
    if (res.status === 409 && body?.name === 'invalid_idempotent_request') {
      // The provider already holds this key with another body: an earlier try may have left.
      throw new SendRefused(`the mail provider holds this key already (${what})`, false, true);
    }
    if (res.status === 409 || res.status === 429 || res.status >= 500)
      throw new SendRefused(`the mail provider refused for now (${what})`, true);
    throw new SendRefused(`the mail provider refused it (${what})`, false);
  }
}

/** The sender for a channel, from the environment's names; null when none is set. */
export function senderFor(channel: Outbound['channel'], env: NodeJS.ProcessEnv = process.env): Sender | null {
  if (channel !== 'EMAIL') return null;
  const key = env.RESEND_API_KEY;
  if (!key) return null;
  return new ResendSender(key, env.MAIL_FROM || 'Nimbus POS <no-reply@invalid.example>', env.RESEND_BASE_URL || undefined);
}

/**
 * No amount and no guest's name in any message (`04` part 12): a message says what waits and how
 * many. Money written with a currency or with thousands commas is refused at the door.
 */
export function refusesAmount(text: string): string | null {
  if (/\b(UGX|USD|KES|TZS|EUR|GBP)\b/i.test(text)) return 'a currency';
  if (/\d{1,3}(,\d{3})+/.test(text)) return 'an amount';
  if (/\b\d{5,}\b/.test(text)) return 'a long number';
  return null;
}
