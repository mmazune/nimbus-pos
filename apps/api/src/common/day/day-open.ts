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
 * the closed day and is refused with 409 DAY_CLOSED (with when the next business day starts),
 * unless it finishes a bill carried over to tomorrow (02-life-cycles.md section 11).
 */
export function dayLockKey(branchId: string) {
  return `day:${branchId}`;
}

export async function assertDayOpen(
  tx: Tx,
  ctx: { organizationId: string; branchId: string },
  opts: { orderId?: string } = {},
  at = new Date(),
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${dayLockKey(ctx.branchId)}))`;
  const s = await tx.orgSettings.findUnique({
    where: { orgId: ctx.organizationId },
    select: { businessDayEndsHour: true },
  });
  const endsHour = s?.businessDayEndsHour ?? 5;
  const day = businessDayOf(at, endsHour);
  const closed = await tx.businessDay.findUnique({
    where: { branchId_day: { branchId: ctx.branchId, day } },
    select: { closedAt: true },
  });
  if (!closed) return;
  // The documented way out for guests past midnight (02-life-cycles.md section 11): a bill
  // carried to tomorrow keeps taking its lines, sends and payment after the close.
  if (opts.orderId) {
    const o = await tx.order.findUnique({
      where: { id: opts.orderId },
      select: { metadata: true },
    });
    if ((o?.metadata as { carriedOver?: unknown } | null)?.carriedOver) return;
  }
  // The next business day starts at the venue's hour, Kampala time (UTC+3), the day after.
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const nextDayStartsAt = new Date(next.getTime() + (endsHour - 3) * 3600_000);
  throw new ConflictException({
    code: 'DAY_CLOSED',
    message: `The business day ${day} is closed. New sales start with the next business day; a carried-over bill can still be finished.`,
    day,
    closedAt: closed.closedAt,
    nextDayStartsAt: nextDayStartsAt.toISOString(),
  });
}

/** Taken by the day close: waits for writers in flight, holds new ones until it commits. */
export async function lockDayExclusive(tx: Tx, branchId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${dayLockKey(branchId)}))`;
}
