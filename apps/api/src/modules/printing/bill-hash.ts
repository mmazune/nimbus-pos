import { createHash } from 'crypto';

/**
 * T13 phase 4 — what a printed bill showed, reduced to one fingerprint: its live lines (id,
 * quantity, price) and its total. A bill whose fingerprint changed since its last print is
 * "Bill changed"; printing it again makes the next version.
 */
export function billFingerprint(
  lines: { id: string; quantity: number; price: unknown; voidedAt: Date | null }[],
  total: unknown,
): string {
  const live = lines
    .filter((l) => !l.voidedAt)
    .map((l) => `${l.id}:${l.quantity}:${String(l.price)}`)
    .sort()
    .join('|');
  return createHash('sha256')
    .update(`${live}#${String(total)}`)
    .digest('hex');
}
