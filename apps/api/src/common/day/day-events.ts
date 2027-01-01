/**
 * T21A: what the day listens for. A drawer counted (the reconcile, a take-over's old till): its
 * drawer count is handed in, and the day may close by itself when nothing is left.
 */
export const TILL_COUNTED = 't21a.till.counted';

export interface TillCounted {
  ctx: { organizationId: string; branchId: string };
  tillId: string;
  byUserId: string;
  reason: string | null;
  /** T16B parts 0a and 0b: cash of other days in this drawer, and cash rung late for its night. */
  otherDays?: { lateCash: string; fromOtherDays: { day: string; cash: string }[] };
}
