import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { businessDayOf } from '../../modules/approval-requests/business-day';

type Tx = Prisma.TransactionClient;

/**
 * T13 (RT9 F5, decision D1): a closed business day takes no more sales. Every write that adds
 * money to a day (a new order, a line, a send, a payment) runs this inside its transaction: it
 * takes the branch's day lock SHARED, so writers never wait on each other, while the day close
 * takes the same lock EXCLUSIVE and so waits for writers already in flight and holds new ones
 * back until it has read its loose ends and figures. A writer that comes after the close finds
 * the closed day and is refused with 409 DAY_CLOSED.
 */
export function dayLockKey(branchId: string) {
  return `day:${branchId}`;
}

export async function assertDayOpen(
  tx: Tx,
  ctx: { organizationId: string; branchId: string },
  at = new Date(),
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${dayLockKey(ctx.branchId)}))`;
  const s = await tx.orgSettings.findUnique({
    where: { orgId: ctx.organizationId },
    select: { businessDayEndsHour: true },
  });
  const day = businessDayOf(at, s?.businessDayEndsHour ?? 5);
  const closed = await tx.businessDay.findUnique({
    where: { branchId_day: { branchId: ctx.branchId, day } },
    select: { closedAt: true },
  });
  if (closed) {
    throw new ConflictException({
      code: 'DAY_CLOSED',
      message: `The business day ${day} is closed; it takes no more sales`,
      day,
    });
  }
}

/** Taken by the day close: waits for writers in flight, holds new ones until it commits. */
export async function lockDayExclusive(tx: Tx, branchId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${dayLockKey(branchId)}))`;
}
