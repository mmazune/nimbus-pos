/**
 * T15 phase 1, ruling R29 (the owner's rule of 21 Aug 2026): a manager does not see what a
 * person is paid. Payslip amounts (gross, deductions, net and the component lines behind them)
 * are shown only to whoever holds the payroll right `pos:hr:compensation:read` (Owner and
 * Accountant today); everyone else who may list slips and runs sees who, which period and which
 * status, with the amounts withheld. Every person still sees their own slip in full at
 * GET /api/payroll/my-slips.
 *
 * The keys stay in the answer (value null) and `payWithheld: true` says why, so a screen never
 * reads a withheld amount as zero and no existing field disappears from the contract.
 * Bank details: no staff bank field exists in the schema (none is stored, so none is shown).
 */
export const PAYROLL_AMOUNTS_RIGHT = 'pos:hr:compensation:read';

type Obj = Record<string, unknown>;

const SLIP_AMOUNT_KEYS = ['grossPay', 'totalDeductions', 'netPay', 'componentSnapshot'] as const;
const RUN_AMOUNT_KEYS = ['grossTotal', 'netTotal', 'postingPayload'] as const;

function blank<T extends Obj>(o: T, keys: readonly string[]): T {
  const out: Obj = { ...o };
  for (const k of keys) if (k in out) out[k] = null;
  out.payWithheld = true;
  return out as T;
}

export function withholdSlip<T extends Obj>(slip: T): T {
  const out = blank(slip, SLIP_AMOUNT_KEYS) as Obj;
  // The slip's own run carries the run's totals: a run of one person IS that person's pay.
  if (out.payRun && typeof out.payRun === 'object') out.payRun = blank(out.payRun as Obj, RUN_AMOUNT_KEYS);
  return out as T;
}

export function withholdRun<T extends Obj>(run: T): T {
  const out = blank(run, RUN_AMOUNT_KEYS) as Obj;
  if (Array.isArray(out.paySlips)) out.paySlips = (out.paySlips as Obj[]).map(withholdSlip);
  return out as T;
}

/** A bonus, advance, penalty or deduction for a named person is a pay amount too. */
export function withholdAdjustment<T extends Obj>(a: T): T {
  return blank(a, ['amount']);
}

/** `{ data: [...] }` lists and single records alike. */
export function withholdPay<T>(
  answer: T,
  kind: 'slip' | 'run' | 'adjustment',
  seesPay: boolean,
): T {
  if (seesPay || answer === null || typeof answer !== 'object') return answer;
  const one =
    kind === 'slip' ? withholdSlip : kind === 'run' ? withholdRun : withholdAdjustment;
  const a = answer as unknown as Obj;
  if (Array.isArray(a.data)) return { ...a, data: (a.data as Obj[]).map(one) } as unknown as T;
  return one(a) as unknown as T;
}
