import { allocateNumber } from './allocate';
import { Prisma } from '@prisma/client';

type Db = { $queryRaw: Prisma.TransactionClient['$queryRaw'] };

/** Tables and columns that carry a branch-scoped `PREFIX-000123` number (constants only). */
const TARGETS = {
  reservations: 'reservation_number',
  events: 'event_number',
  event_bookings: 'booking_number',
  event_tickets: 'ticket_number',
} as const;

/**
 * T9 (the R2 class, found again in the default run): the next `PREFIX-n` for a branch is the
 * numeric MAX of the numbers that have that exact shape, plus one — never "the newest row by
 * time, plus one", which a row of another shape (or a tie in time) turns into a number that
 * already exists. Callers retry on a unique clash (two at the same instant).
 */
export async function nextNumber(
  db: Db,
  table: keyof typeof TARGETS,
  branchId: string,
  prefix: string,
): Promise<string> {
  // T13 phase 2: one allocator for every number (common/numbering/allocate.ts).
  const kind = (
    {
      reservations: 'reservation',
      events: 'event',
      event_bookings: 'booking',
      event_tickets: 'ticket',
    } as const
  )[table];
  return allocateNumber(db as any, kind, branchId, prefix);
}

/** Runs `fn` again (up to `tries` times) when it fails on a unique constraint. */
export async function retryOnUnique<T>(fn: () => Promise<T>, tries = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code !== 'P2002' || i >= tries) throw e;
    }
  }
}
