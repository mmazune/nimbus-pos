/**
 * T19 part 2: what each right is, for the rules that stop a person from giving too much. One line
 * a pattern: [key or prefix ending in ':' or '*', classes, why]. Every key in rights.ts must match
 * at least one line; `pnpm check:register` and the rights tests fail on a key that matches none.
 *
 *   money      takes, gives back or moves money (a second person to give it, RS17)
 *   pay        pay, pay runs and slips (never given below the owner; never to a manager, R14)
 *   personal   a person's own details (never to a stand-in, T19-D6)
 *   people     people, their roles, rights, sign-in and PINs (a second person to give it)
 *   period     a locked month, a year, the first day of the books (a second person to give it)
 *   buying     purchase orders, suppliers and their bills (the RS7 wall)
 *   ledger     the books (the RS7 wall)
 *   owner      one of the owner's six acts (RS10): never given
 *   nimbus     Nimbus's own staff: no venue role holds it, never given
 *   plain      none of the above
 */
export type RightClass =
  | 'money'
  | 'pay'
  | 'personal'
  | 'people'
  | 'period'
  | 'buying'
  | 'ledger'
  | 'owner'
  | 'nimbus'
  | 'plain';

type Line = readonly [pattern: string, classes: string, why: string];

// prettier-ignore
const LINES: readonly Line[] = [
  // RS10: the owner's six acts. (1) a branch; (2) the plan and who pays; (3)(6) an owner, the owner role, an owner's sign-in; (4) close the business; (5) data sharing.
  ['tenancy:branch:write', 'owner', 'RS10 (1): add or close a branch'],
  ['billing:subscription:write', 'owner money', 'RS10 (2): the plan'],
  ['billing:pesapal:checkout', 'owner money', 'RS10 (2): who pays'],
  ['tenancy:org:write', 'owner', 'RS10 (4): the business itself'],
  ['pos:perm:owner', 'owner', 'RS10 (3)(6): an owner, the owner role'],
  // Pay (R14, R29, RS6).
  ['pos:hr:compensation:', 'pay', 'pay rates'],
  ['pos:payroll:', 'pay money', 'pay runs, slips, adjustments'],
  // People and their details.
  ['pos:hr:employees:', 'people personal', 'a person\'s record'],
  ['pos:hr:contracts:', 'people personal', 'a person\'s contract'],
  ['pos:hr:', 'people', 'attendance, leave, positions, swaps'],
  ['hr:frontline-staff', 'people', 'staff and their PINs'],
  ['pos:staff:', 'people', 'awards, insights, promotions'],
  ['pos:workforce:', 'people', 'rota'],
  ['identity:', 'people', 'accounts, sessions, the access grid'],
  ['auth:', 'people', 'PINs and credential resets'],
  ['tenancy:membership:', 'people', 'who belongs to a branch'],
  ['onboarding:', 'people', 'inviting people'],
  ['pos:perm:', 'people', 'giving rights (T19)'],
  ['pos:people:', 'people', 'stopping and letting go (T19 part 7)'],
  // The books (RS7) and their periods.
  ['accounting:months:', 'ledger period', 'a locked month'],
  ['accounting:years:', 'ledger period', 'a year of the books'],
  ['accounting:opening:', 'ledger period', 'the first day of the books'],
  ['accounting:ap:', 'ledger buying money', 'supplier bills and payments'],
  ['accounting:ar:', 'ledger money', 'customer accounts and invoices'],
  ['accounting:', 'ledger', 'the books'],
  ['pos:accounting:', 'ledger', 'the books (older keys)'],
  ['finance:', 'ledger', 'budgets and the demand calendar'],
  // Buying (RS7).
  ['pos:purchasing:', 'buying', 'purchase orders'],
  ['procurement:', 'buying', 'buying advice'],
  ['franchise:transfer:', 'buying money', 'moving stock between branches for money'],
  // Money at the till.
  ['pos:payment:', 'money', 'payments'],
  ['pos:refund:', 'money', 'refunds'],
  ['pos:discount:', 'money', 'discounts'],
  ['pos:till:', 'money', 'the drawer'],
  ['pos:void:', 'money', 'a void after close'],
  ['pos:order:item:void', 'money', 'a void of a sent line'],
  ['pos:orders:void', 'money', 'a void of a bill'],
  ['pos:orders:close', 'money', 'taking payment for a bill'],
  ['pos:approvals:', 'money', 'answering asks about money'],
  ['merchant:', 'money', 'payment set-up'],
  ['billing:', 'money', 'what Nimbus is paid'],
  ['pos:shift:', 'money', 'shifts that hold tills'],
  // Nimbus's own.
  ['ops:', 'nimbus', 'K4 D5: Nimbus\'s operator portal'],
  ['support:', 'nimbus', 'Nimbus support sessions'],
  // The rest: named, so a new area is seen and classed on purpose.
  ['alerts:', 'plain', 'alert rules and deliveries'],
  ['approvals:', 'plain', 'retired inbox keys'],
  ['audit:', 'plain', 'reading the audit'],
  ['day-flags:', 'plain', 'marking a day'],
  ['dev:', 'plain', 'API keys and webhooks'],
  ['devices:', 'plain', 'devices (T20)'],
  ['exports:', 'plain', 'exports'],
  ['flags:', 'plain', 'feature flags'],
  ['franchise:', 'plain', 'group views (T50)'],
  ['hms:', 'plain', 'hotel link'],
  ['idempotency:', 'plain', 'request keys'],
  ['jobs:', 'plain', 'the clock'],
  ['maintenance:', 'plain', 'maintenance'],
  ['measures:', 'plain', 'figures'],
  ['owner:', 'plain', 'the owner\'s live view'],
  ['pos:analytics:', 'plain', 'reading'],
  ['pos:cost:', 'plain', 'costs'],
  ['pos:dash:', 'plain', 'dashboards'],
  ['pos:delivery:', 'plain', 'receiving goods'],
  ['pos:documents:', 'plain', 'documents'],
  ['pos:event:', 'plain', 'events'],
  ['pos:feedback:', 'plain', 'guest feedback'],
  ['pos:floor:', 'plain', 'the floor'],
  ['pos:inventory:', 'plain', 'stock'],
  ['pos:kds:', 'plain', 'the kitchen'],
  ['pos:menu:', 'plain', 'the menu'],
  ['pos:order:', 'plain', 'moving, splitting, merging bills'],
  ['pos:orders:', 'plain', 'orders'],
  ['pos:open-tonight:', 'plain', 'tonight\'s open list (T19 part 9)'],
  // T21A: the day's life, papers handed in, and what comes after the close (RS35).
  ['pos:day:force-close', 'period money', 'closing a day with things left (two names)'],
  ['pos:day:reopen', 'period', 'opening a signed day again'],
  ['pos:day:report:sign', 'period', 'signing a day'],
  ['pos:day:reads:', 'money', 'reading MTN, Airtel and the card machine for the house'],
  ['pos:day:', 'plain', 'opening and closing the day'],
  ['pos:period:', 'period money', 'writing into a day that is closed'],
  ['pos:handin:check', 'people', 'checking papers handed in'],
  ['pos:handin:', 'plain', 'papers handed in'],
  ['pos:receipt:', 'plain', 'receipts'],
  ['pos:recipe:', 'plain', 'recipes'],
  ['pos:reports:', 'plain', 'reports'],
  ['pos:reservation:', 'plain', 'bookings'],
  ['pos:stock:', 'plain', 'stock'],
  ['pos:store:', 'plain', 'the store'],
  ['pos:table:', 'plain', 'tables'],
  ['pos:tax:', 'plain', 'tax settings'],
  ['registers:', 'plain', 'what went wrong'],
  ['sync:', 'plain', 'sync'],
  ['tenancy:', 'plain', 'reading the business, its settings'],
  ['trail:', 'plain', 'the trail'],
  ['training:', 'plain', 'training sessions'],
];

const matches = (pattern: string, key: string) =>
  pattern.endsWith(':')
    ? key.startsWith(pattern)
    : key === pattern || key.startsWith(`${pattern}:`);

/** Every line that covers the key (the first match for its "why"; the classes are all of them). */
export function classesOf(key: string): RightClass[] | null {
  const hit = LINES.filter(([p]) => matches(p, key));
  if (!hit.length) return null;
  const out = new Set<RightClass>();
  for (const [, c] of hit) for (const x of c.split(' ')) out.add(x as RightClass);
  // A key is plain only when nothing more specific covers it.
  if (out.size > 1) out.delete('plain');
  return [...out];
}

export function isClass(key: string, c: RightClass): boolean {
  return (classesOf(key) ?? []).includes(c);
}

/** RS17: giving or widening one of these waits for a person who is neither giver nor receiver. */
export function needsSecondPerson(key: string): boolean {
  const c = classesOf(key) ?? [];
  return c.some(
    (x) => x === 'money' || x === 'pay' || x === 'people' || x === 'period' || x === 'ledger',
  );
}

export const RIGHT_CLASS_LINES = LINES;
