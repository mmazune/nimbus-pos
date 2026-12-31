import { Prisma } from '@prisma/client';
import { clock } from '../clock';

type Db = Pick<Prisma.TransactionClient, 'shift' | 'attendanceRecord' | 'tillSession' | 'session'>;
type Ctx = { organizationId: string; branchId: string };

/** RS46: "active at that Branch in the last 10 minutes". */
export const ACTIVE_WINDOW_MS = 10 * 60_000;

/**
 * T19 part 5 (T19-D17, settles `04` open item 32 for P3): on shift here now means
 *  - a shift open at this branch in their name, or
 *  - a clock-in at this branch with no clock-out, or
 *  - until shift records are kept everywhere (labour level 0, P6): a live sign-in at this
 *    branch used in the last 10 minutes (RS46).
 * Someone who went home (no shift, no clock-in, no recent use) is not on shift.
 */
export async function onShift(db: Db, ctx: Ctx, userId: string): Promise<boolean> {
  const now = clock.now();
  const [s, a, live] = await Promise.all([
    db.shift.findFirst({
      where: { branchId: ctx.branchId, openedById: userId, status: 'OPEN' },
      select: { id: true },
    }),
    db.attendanceRecord.findFirst({
      where: {
        branchId: ctx.branchId,
        userId,
        clockInAt: { not: null, lte: now },
        clockOutAt: null,
      },
      select: { id: true },
    }),
    db.session.findFirst({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        lastActivityAt: { gte: new Date(now.getTime() - ACTIVE_WINDOW_MS) },
        OR: [{ branchId: ctx.branchId }, { branchId: null }],
      },
      select: { id: true },
    }),
  ]);
  return !!(s || a || live);
}

/** The till this person holds open here, if any (S-16, V3-62). */
export async function tillHeld(db: Db, ctx: Ctx, userId: string) {
  return db.tillSession.findFirst({
    where: { branchId: ctx.branchId, operatorUserId: userId, status: 'OPEN' },
    select: { id: true, openedAt: true, tillCode: true },
  });
}
