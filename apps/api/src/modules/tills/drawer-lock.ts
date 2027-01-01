import { Prisma } from '@prisma/client';
import { normalizeTillCode } from '../quick-sale/till-code';

type Tx = Prisma.TransactionClient;

/**
 * T21A 0g: cash going into a drawer and a drawer being counted over never cross. A cash payment
 * takes its drawer's lock shared (a payment with no till code counts in every drawer: it takes
 * the branch's "every drawer" key); a take-over takes its drawer's key and the "every drawer" key
 * exclusive, then works out what should be there. So a payment lands wholly before the count or
 * wholly after it, in the new drawer.
 */
const key = (branchId: string, code: string | null) =>
  `drawer:${branchId}:${code ? String(normalizeTillCode(code)) : '*'}`;

export async function drawerLockShared(tx: Tx, branchId: string, tillCode: string | null) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${key(branchId, tillCode)}))`;
}

export async function drawerLockExclusive(tx: Tx, branchId: string, tillCode: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key(branchId, tillCode)}))`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key(branchId, null)}))`;
}
