import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

const KAMPALA_MS = 3 * 3600_000;

/** Day of week (0 = Sunday) and minute of day in Kampala. */
export function kampalaClock(at: Date) {
  const k = new Date(at.getTime() + KAMPALA_MS);
  return { day: k.getUTCDay(), minute: k.getUTCHours() * 60 + k.getUTCMinutes() };
}

/**
 * T9 phase 5 — the happy-hour price of an item at a moment, or null. A window may cross
 * midnight (start > end): then it runs from start on the listed day into the next morning.
 *
 * T15 phase 1 (b): a line with a serving takes only a window set for that serving (its own
 * price: a double is never charged the single's happy price); a line without a serving takes
 * only a window set without one. Omitting the serving keeps T9's meaning.
 */
export async function happyHourPrice(
  db: Prisma.TransactionClient | { happyHour: Prisma.TransactionClient['happyHour'] },
  branchId: string,
  menuItemId: string,
  at: Date,
  menuItemServingId: string | null = null,
): Promise<{ id: string; price: Decimal } | null> {
  const rows = await db.happyHour.findMany({
    where: { branchId, menuItemId, menuItemServingId, isActive: true },
    orderBy: { createdAt: 'desc' },
  });
  const { day, minute } = kampalaClock(at);
  for (const h of rows) {
    const inside =
      h.startMinute <= h.endMinute
        ? h.days.includes(day) && minute >= h.startMinute && minute < h.endMinute
        : (h.days.includes(day) && minute >= h.startMinute) ||
          (h.days.includes((day + 6) % 7) && minute < h.endMinute);
    if (inside) return { id: h.id, price: new Decimal(h.price) };
  }
  return null;
}
