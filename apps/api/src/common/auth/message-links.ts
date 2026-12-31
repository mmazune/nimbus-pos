import { createHash, createHmac, randomBytes } from 'crypto';

/**
 * T17 part 3 (T17-D11): the token a message's link carries is derived from the message's own
 * outbox key with the server's secret, so each try of the same message sends the same words (the
 * provider's idempotency key then replays, never sends twice). The record keeps only the token's
 * hash, as before; the outbox keeps `{{link}}`; no log, answer or trail ever holds the token.
 *
 * The page the link opens is not built yet (T17-G7): the API's own routes accept the token
 * (`POST /api/auth/invitations/accept`, `POST /api/auth/reset-password`).
 */
export type LinkKind = 'INVITATION' | 'PASSWORD_RESET';

const PREFIX: Record<LinkKind, string> = { INVITATION: 'inv_', PASSWORD_RESET: 'prt_' };
const PAGE: Record<LinkKind, string> = { INVITATION: '/accept-invite', PASSWORD_RESET: '/reset-password' };

/**
 * The secret links are made with: LINK_SECRET, else the token signing key (the same on every
 * server, so any server makes the same link for a message). Outside production with neither, one
 * made for this process (a link then lives as long as the process), as the token keys do.
 */
let made: string | null = null;
function secret(): string {
  const s = process.env.LINK_SECRET || process.env.JWT_SIGNING_KEY;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('No LINK_SECRET or JWT_SIGNING_KEY is set: a link cannot be made');
  return (made ??= randomBytes(32).toString('hex'));
}

export function linkToken(kind: LinkKind, messageKey: string, subjectId: string): string {
  const mac = createHmac('sha256', secret()).update(`${kind}\n${messageKey}\n${subjectId}`).digest('hex');
  return `${PREFIX[kind]}${mac.slice(0, 48)}`;
}

export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export function linkUrl(kind: LinkKind, token: string): string {
  const base = (process.env.APP_URL || process.env.WEB_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');
  return `${base}${PAGE[kind]}?token=${encodeURIComponent(token)}`;
}
