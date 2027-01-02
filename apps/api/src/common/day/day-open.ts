import { Prisma } from '@prisma/client';
import { DayRef, dayHere, dayLockKey } from './day-here';

type Tx = Prisma.TransactionClient;

export { dayLockKey };

/**
 * T13 (RT9 F5, decision D1), T21A part 2: every write that adds money to a day (a new order, a
 * line, a send, a payment) runs this inside its transaction. It asks the one function which day
 * it is here, now, for this act (`dayHere`, which takes the branch's day lock SHARED, so writers
 * never wait on each other, while the close takes it EXCLUSIVE). It answers the day the act
 * belongs to, opening it when it is the first act; an act on a bill of a closed day is refused
 * with 409 DAY_CLOSED (it comes in as a late entry), unless the bill was carried to tomorrow, in
 * which case the bill goes whole to the day that is open now.
 */
export async function assertDayOpen(
  tx: Tx,
  ctx: { organizationId: string; branchId: string },
  opts: { orderId?: string; userId?: string | null; pay?: boolean } = {},
  at?: Date,
): Promise<DayRef> {
  return dayHere(tx, ctx, { orderId: opts.orderId, userId: opts.userId, at, pay: opts.pay });
}

/** Taken by the day close: waits for writers in flight, holds new ones until it commits. */
export async function lockDayExclusive(tx: Tx, branchId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${dayLockKey(branchId)}))`;
}
