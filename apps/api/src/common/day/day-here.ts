import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { clock } from '../clock';
import { businessDayOf } from '../../modules/approval-requests/business-day';

type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

/** T21A part 2: the life of a day (`business_days.status`). A locked month is L1's flag. */
export type DayStatus = 'OPEN' | 'CLOSING' | 'CLOSED' | 'SIGNED';
export const NOT_CLOSED: DayStatus[] = ['OPEN', 'CLOSING'];
export const IS_CLOSED: DayStatus[] = ['CLOSED', 'SIGNED'];
export type OpenedHow = 'FIRST_ACT' | 'CUT_OFF' | 'BY_HAND' | 'BEFORE_T21A';

export interface DayRef {
  id: string;
  day: string;
  number: number;
  status: DayStatus;
}

/** Kampala's offset from UTC, in hours (no summer time). */
const ZONE_HOURS = 3;

/** The UTC instant a business day starts at, by the venue's cut-off hour. */
export function dayStartsAt(day: string, endsHour: number): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) + (endsHour - ZONE_HOURS) * 3_600_000);
}

export function dayAfter(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** The day the clock alone would name. Only the functions of this folder call it (T21A-D2). */
export function clockDay(at: Date, endsHour: number): string {
  return businessDayOf(at, endsHour);
}

export async function endsHourHere(db: Pick<Tx, 'orgSettings'>, orgId: string): Promise<number> {
  const s = await db.orgSettings.findUnique({
    where: { orgId },
    select: { businessDayEndsHour: true },
  });
  return s?.businessDayEndsHour ?? 5;
}

export function dayLockKey(branchId: string) {
  return `day:${branchId}`;
}

const ref = (r: { id: string; day: string; number: number | null; status: string }): DayRef => ({
  id: r.id,
  day: r.day,
  number: r.number ?? 0,
  status: r.status as DayStatus,
});

/** T16B part 0a (V3-108): hours after the cut-off that a night still holds whoever was on it. */
export async function nightHoldsHoursHere(db: Pick<Tx, 'orgSettings'>, orgId: string) {
  const s = await db.orgSettings.findUnique({
    where: { orgId },
    select: { nightHoldsHours: true },
  });
  return s?.nightHoldsHours ?? 4;
}

/**
 * Was this person on that night: a till, a shift or a clock-in of this branch still open that
 * began before the day's cut-off moment. Somebody who came in after the cut-off was not.
 *
 * T16B part 0a (V3-108): the night lets go. Nobody stays on it later than `nightHoldsHours` (4)
 * after its cut-off, whatever shift, clock-in or drawer was left open: from then every act stands
 * on the new day, and what was left open is on the old day's list with its name. A sign-in alone
 * never holds anybody on a night (T21A counted one used in the last 10 minutes).
 */
export async function onThatNight(
  db: Tx,
  ctx: Ctx,
  userId: string,
  cutOff: Date,
  now: Date,
  holdsHours = 4,
): Promise<boolean> {
  if (now.getTime() >= cutOff.getTime() + holdsHours * 3_600_000) return false;
  const [till, shift, clockIn] = await Promise.all([
    db.tillSession.findFirst({
      where: {
        branchId: ctx.branchId,
        operatorUserId: userId,
        status: 'OPEN',
        openedAt: { lt: cutOff },
      },
      select: { id: true },
    }),
    db.shift.findFirst({
      where: {
        branchId: ctx.branchId,
        openedById: userId,
        status: 'OPEN',
        openedAt: { lt: cutOff },
      },
      select: { id: true },
    }),
    db.attendanceRecord.findFirst({
      where: {
        branchId: ctx.branchId,
        userId,
        clockInAt: { not: null, lt: cutOff },
        clockOutAt: null,
      },
      select: { id: true },
    }),
  ]);
  return !!(till || shift || clockIn);
}

/**
 * Opens a day, or finds it when somebody else just did. The number is the branch's next one.
 * Serialised by its own advisory lock (never the day lock, which writers hold shared and the
 * close takes exclusive), and by the unique (branch, day).
 */
export async function openDay(
  tx: Tx,
  ctx: Ctx,
  day: string,
  how: OpenedHow,
  byUserId: string | null,
  at: Date,
): Promise<DayRef> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dayopen:${ctx.branchId}`}))`;
  const had = await tx.businessDay.findUnique({
    where: { branchId_day: { branchId: ctx.branchId, day } },
  });
  if (had) return ref(had);
  const [n] = await tx.$queryRaw<{ n: number }[]>`
    SELECT COALESCE(max("number"), 0)::int + 1 AS n FROM "business_days" WHERE "branch_id" = ${ctx.branchId}`;
  const row = await tx.businessDay.create({
    data: {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      day,
      number: n.n,
      status: 'OPEN',
      openedAt: at,
      openedById: byUserId,
      openedHow: how,
    },
  });
  return ref(row);
}

export class DayClosed extends ConflictException {
  constructor(day: string, closedAt: Date | null, nextDayStartsAt?: string) {
    super({
      code: 'DAY_CLOSED',
      message: `The business day ${day} is closed. What came late goes in as a late entry.`,
      day,
      closedAt,
      nextDayStartsAt,
    });
  }
}

/** T16B part 0c (V3-109): an act other than a payment on a bill a close left behind. */
export class LeftByTheClose extends ConflictException {
  constructor(day: string, closedAt: Date | null) {
    super({
      code: 'CARRY_FIRST',
      message: `This bill was left open when ${day} closed. It can be paid now; to add to it or change it, a supervisor or a manager carries it over first.`,
      day,
      closedAt,
      whoCarries: ['SUPERVISOR', 'MANAGER'],
    });
  }
}

/**
 * T21A part 2 (T21A-D2): the one answer to "which day is it here, now, for this act". Every write
 * that is dated by a business day asks it inside its own transaction; it takes the branch's day
 * lock SHARED (the close takes it EXCLUSIVE), so nothing lands in a day between the close's read
 * and its commit.
 *
 *  - An act on a bill belongs to the bill's day while that day is not closed (the night belongs
 *    to the day it opened on, V3-66). A bill carried to tomorrow, whose day has closed, moves to
 *    the open day with its first act after the close. Any other act on a bill of a closed day is
 *    refused: it comes in as a late entry (part 6).
 *  - Any other act takes the branch's newest day that is not closed, while the clock is still in
 *    it or while the person was on that night. Past the cut-off, anybody else opens the next day
 *    (by itself, for whoever was not on last night's shift).
 *  - With no day open the act opens one, the day after the last, or the clock's day if later.
 *
 * `open: false` answers without opening anything (a read: "which day is it").
 */
export async function dayHere(
  tx: Tx,
  ctx: Ctx,
  opts: {
    userId?: string | null;
    orderId?: string | null;
    at?: Date;
    open?: boolean;
    early?: boolean;
    /** T16B part 0c: the act is a payment, which carries a bill left by a close by itself. */
    pay?: boolean;
  } = {},
): Promise<DayRef> {
  const at = opts.at ?? clock.now();
  const open = opts.open !== false;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${dayLockKey(ctx.branchId)}))`;
  const E = await endsHourHere(tx, ctx.organizationId);
  const today = clockDay(at, E);

  if (opts.orderId) {
    const o = await tx.order.findUnique({
      where: { id: opts.orderId },
      select: {
        id: true,
        tradingDay: true,
        splitFromOrderId: true,
        metadata: true,
        createdAt: true,
      },
    });
    let billDay = o?.tradingDay ?? null;
    if (o && !billDay && o.splitFromOrderId) {
      const parent = await tx.order.findUnique({
        where: { id: o.splitFromOrderId },
        select: { tradingDay: true },
      });
      billDay = parent?.tradingDay ?? null;
    }
    if (o && billDay) {
      const d = await tx.businessDay.findUnique({
        where: { branchId_day: { branchId: ctx.branchId, day: billDay } },
      });
      if (!d || (NOT_CLOSED as string[]).includes(d.status)) {
        return d ? ref(d) : openDay(tx, ctx, billDay, 'FIRST_ACT', opts.userId ?? null, at);
      }
      let carried = (o.metadata as { carriedOver?: { fromDay?: string } } | null)?.carriedOver;
      if (!carried) {
        // T16B part 0c (V3-109): a bill a close left behind is paid at once. Paying it carries it
        // to today by itself, for anybody who may take money; any other act still needs
        // somebody to carry it over, and the answer says who.
        if (!opts.pay) throw new LeftByTheClose(billDay, d.closedAt);
        carried = { fromDay: billDay };
        (o as { metadata: Prisma.JsonValue }).metadata = {
          ...((o.metadata as Prisma.JsonObject | null) ?? {}),
          carriedOver: {
            fromDay: billDay,
            byUserId: opts.userId ?? null,
            at: at.toISOString(),
            reason: 'Paid after the close: carried to today by the payment (V3-109)',
            how: 'BY_PAYMENT',
          },
        };
      }
      // Carried to tomorrow: the bill goes to the day that is open now, whole (tomorrow opens
      // early for it when the clock is still inside the closed day).
      const now = await dayHere(tx, ctx, { userId: opts.userId, at, open, early: true });
      await tx.order.update({
        where: { id: o.id },
        data: {
          tradingDay: now.day,
          metadata: {
            ...((o.metadata as Prisma.JsonObject | null) ?? {}),
            carriedIn: { fromDay: billDay, toDay: now.day, at: at.toISOString() },
          } as Prisma.InputJsonValue,
        },
      });
      return now;
    }
  }

  const days = await tx.businessDay.findMany({
    where: { branchId: ctx.branchId },
    orderBy: { day: 'desc' },
    take: 4,
  });
  const opened = days
    .filter((d) => (NOT_CLOSED as string[]).includes(d.status))
    .sort((a, b) => a.day.localeCompare(b.day));
  // An older night still open (its last drawer not counted): whoever was on it stays in it.
  const holds =
    opened.length && opts.userId ? await nightHoldsHoursHere(tx, ctx.organizationId) : 4;
  for (const d of opened) {
    if (d.day >= today) return ref(d);
    const cutOff = dayStartsAt(dayAfter(d.day), E);
    if (opts.userId && (await onThatNight(tx, ctx, opts.userId, cutOff, at, holds))) return ref(d);
  }
  const newest = opened[opened.length - 1];
  const last = days[0];
  // The clock is still inside a day that is closed: a new act waits for the next day, which opens
  // at the cut-off or by hand (T21A-D16); a bill carried over opens it early.
  if (last && last.day >= today && (IS_CLOSED as string[]).includes(last.status)) {
    if (!open) return ref(last);
    if (!opts.early) {
      throw new DayClosed(
        last.day,
        last.closedAt,
        dayStartsAt(dayAfter(last.day), E).toISOString(),
      );
    }
    return openDay(tx, ctx, dayAfter(last.day), 'FIRST_ACT', opts.userId ?? null, at);
  }
  // Past the cut-off, for somebody who was not on last night's shift (or an act with no
  // person): the clock's day, opened by itself at the cut-off.
  if (!open)
    return newest && !opts.userId ? ref(newest) : { id: '', day: today, number: 0, status: 'OPEN' };
  return openDay(tx, ctx, today, newest ? 'CUT_OFF' : 'FIRST_ACT', opts.userId ?? null, at);
}

/**
 * T21A part 2: the day a write outside a transaction belongs to (a till opened, a shift, a
 * clock-in): the same one function, in a short transaction of its own (opening the day when it
 * is the first act).
 */
export async function dayForWrite(
  db: { $transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> },
  ctx: Ctx,
  userId: string | null,
): Promise<string> {
  return (await db.$transaction((tx) => dayHere(tx, ctx, { userId }))).day;
}

/** The day a reader means by "today" here: the newest day not closed, else the clock's. */
export async function dayNow(db: Tx | Prisma.TransactionClient, ctx: Ctx, at = clock.now()) {
  const E = await endsHourHere(db, ctx.organizationId);
  const today = clockDay(at, E);
  const d = await db.businessDay.findFirst({
    where: { branchId: ctx.branchId, status: { in: NOT_CLOSED } },
    orderBy: { day: 'desc' },
  });
  return d && d.day <= today ? d.day : d && d.day > today ? d.day : today;
}
