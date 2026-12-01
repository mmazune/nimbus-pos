import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * RT6 R17 — a PIN typed on someone else's device (take-out above the limit, receiving a store
 * request) is limited per asking session: five wrong PINs in fifteen minutes, then the device
 * waits. A wrong PIN matches nobody, so it cannot count against "the owner's" lockout; it
 * counts against the person who keeps typing. Each refusal is an audit row (never the PIN).
 */
export const PIN_ON_DEVICE_REFUSED = 'PIN_ON_DEVICE_REFUSED';
export const PIN_ON_DEVICE_MAX_TRIES = 5;
export const PIN_ON_DEVICE_WINDOW_MINUTES = 15;

type Db = { auditLog: Prisma.TransactionClient['auditLog'] };

export async function assertPinTriesLeft(db: Db, callerId: string, branchId: string) {
  const since = new Date(Date.now() - PIN_ON_DEVICE_WINDOW_MINUTES * 60_000);
  const refused = await db.auditLog.count({
    where: {
      actorUserId: callerId,
      action: PIN_ON_DEVICE_REFUSED,
      createdAt: { gte: since },
      metadata: { path: ['branchId'], equals: branchId },
    },
  });
  if (refused >= PIN_ON_DEVICE_MAX_TRIES) {
    throw new HttpException(
      {
        code: 'PIN_TRIES_USED',
        message: `Too many wrong PINs on this device; wait ${PIN_ON_DEVICE_WINDOW_MINUTES} minutes or ask in person`,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

export async function recordPinRefused(db: Db, callerId: string, branchId: string, what: string) {
  await db.auditLog.create({
    data: {
      actorUserId: callerId,
      action: PIN_ON_DEVICE_REFUSED,
      entityType: 'PinOnDevice',
      entityId: null,
      metadata: { branchId, what },
    },
  });
}

/** Only roles that apply in this organisation and branch (none set = everywhere). RT6 R10. */
export function rolesHere<T extends { orgId: string | null; branchId: string | null }>(
  userRoles: T[],
  ctx: { organizationId: string; branchId: string },
): T[] {
  return userRoles.filter(
    (ur) =>
      (!ur.orgId || ur.orgId === ctx.organizationId) &&
      (!ur.branchId || ur.branchId === ctx.branchId),
  );
}
