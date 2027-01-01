import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { DigitKind, DigitUse, MoneySeen, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PinRefusal, underPinTries } from '../pin/pin-on-device';
import { rightsHere } from '../auth/rights-here';
import { pinOwner } from '../auth/pin-lookup';
import { dayHere } from '../day/day-here';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
type Db = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

/** The rights that let a person answer for a supervisor (approval-requests). */
export const SUPERVISOR_RIGHTS = ['pos:approvals:answer', 'pos:approvals:answer-manager'];
export const SLOW_WINDOW_MINUTES = 15;

/** Four digits, nothing more: never a whole phone number, never a whole card number (S-3). */
export function lastFour(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!/^[0-9]{4}$/.test(s)) {
    throw new BadRequestException({
      code: 'LAST_FOUR_DIGITS',
      message: 'Type the last 4 digits of the message, not the whole number',
    });
  }
  return s;
}

export interface PinOf {
  /** The PIN typed on this device by the named person. */
  pin: string;
}

type TxRunner = Parameters<typeof underPinTries>[0];

/**
 * A named person by the PIN they type on this device (limited per device, every refusal counted).
 * With `rights`, the person must hold one of them here.
 */
export async function personFromPin(
  prisma: TxRunner,
  lookupHash: (branchId: string, pin: string) => string,
  ctx: Ctx,
  pin: string,
  callerId: string,
  what: string,
  rights: string[] | null,
): Promise<string> {
  return underPinTries(prisma, callerId, ctx.branchId, what, async (tx) => {
    // T21A part 1: the one lookup.
    const ownerId = await pinOwner(tx as any, lookupHash, ctx.branchId, String(pin));
    const u = await tx.user.findUnique({
      where: { id: ownerId ?? '' },
      include: {
        userRoles: {
          include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
        },
        memberships: { where: { branchId: ctx.branchId, status: 'ACTIVE' }, select: { id: true } },
      },
    });
    const ok =
      !!u &&
      u.isActive &&
      u.quickPinEnabled &&
      !!u.quickPinHash &&
      u.memberships.length > 0 &&
      !(u.pinLockedUntil && u.pinLockedUntil > new Date()) &&
      (await bcrypt.compare(String(pin), u.quickPinHash));
    if (!ok) {
      return new PinRefusal(
        new UnauthorizedException({ code: 'PIN_NOT_RECOGNISED', message: 'PIN not recognised' }),
      );
    }
    if (rights) {
      // T19-D3: the PIN's owner's rights here, from the one resolver.
      const perms = (await rightsHere(tx as any, u!.id, ctx)).permissions;
      if (!rights.some((r) => perms.includes(r))) {
        return new PinRefusal(
          new ForbiddenException({
            code: 'NEEDS_SUPERVISOR',
            message: 'A supervisor says yes to this one',
          }),
        );
      }
    }
    return u!.id;
  });
}

export interface DigitsIn {
  kind: DigitKind;
  last4: string;
  use: DigitUse;
  subjectId: string;
  /** What it paid for, in words: "bill ORD-000031", "deposit for Nakato's booking". */
  subjectLabel: string;
  amount: Decimal;
  network?: string | null;
  paymentId?: string | null;
  claimedById: string;
  /** The named second person who looked at it with the cashier (already checked by PIN). */
  letThroughById?: string | null;
}

/** Who used these digits today, and for what. */
export async function digitsUsedToday(db: Db, ctx: Ctx, kind: DigitKind, last4: string) {
  // T21A part 2: the digits of the day the house is in (the night runs to its last count).
  const day = (await dayHere(db, ctx, { open: false })).day;
  return db.digitClaim.findMany({
    where: { branchId: ctx.branchId, tradingDay: day, kind, last4 },
    orderBy: { claimNo: 'asc' },
  });
}

/**
 * Claims the digits for one thing (S-3). The first use of the day is claim 1. Another use needs a
 * named second person and is the next claim. Two people claiming the same digits at once both try
 * the same claim number; the unique key lets exactly one through and the other is answered who
 * used them and for what. Runs inside the payment's transaction, so a refusal writes nothing.
 */
export async function claimDigits(db: Db, ctx: Ctx, d: DigitsIn) {
  // T21A part 2: the digits of the day the house is in (the night runs to its last count).
  const day = (await dayHere(db, ctx, { open: false })).day;
  const before = await db.digitClaim.findMany({
    where: { branchId: ctx.branchId, tradingDay: day, kind: d.kind, last4: d.last4 },
    orderBy: { claimNo: 'desc' },
    take: 1,
  });
  const used = before[0];
  if (used && !d.letThroughById) throw await digitsRefusal(db, used);
  const claimNo = used ? used.claimNo + 1 : 1;
  try {
    // A savepoint, so the refusal below can still read in this transaction.
    await db.$executeRaw`SAVEPOINT digit_claim`;
    const c = await db.digitClaim.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        tradingDay: day,
        kind: d.kind,
        last4: d.last4,
        claimNo,
        use: d.use,
        subjectId: d.subjectId,
        subjectLabel: d.subjectLabel,
        paymentId: d.paymentId ?? null,
        amount: d.amount,
        network: d.network ?? null,
        claimedById: d.claimedById,
        letThroughById: used ? d.letThroughById : null,
      },
    });
    await db.$executeRaw`RELEASE SAVEPOINT digit_claim`;
    return c;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      await db.$executeRaw`ROLLBACK TO SAVEPOINT digit_claim`;
      const winner = await db.digitClaim.findFirst({
        where: { branchId: ctx.branchId, tradingDay: day, kind: d.kind, last4: d.last4 },
        orderBy: { claimNo: 'desc' },
      });
      throw winner ? await digitsRefusal(db, winner) : e;
    }
    throw e;
  }
}

async function digitsRefusal(db: Db, used: { claimedById: string; subjectLabel: string; amount: Decimal; createdAt: Date; last4: string }) {
  const who = await db.user.findUnique({
    where: { id: used.claimedById },
    select: { firstName: true, lastName: true },
  });
  const name = who ? `${who.firstName} ${who.lastName}`.trim() : 'someone';
  return new ConflictException({
    code: 'DIGITS_USED_TODAY',
    message: `The digits ${used.last4} were used today by ${name} for ${used.subjectLabel} (UGX ${new Decimal(used.amount).toFixed(0)}). A second person can look at it with you and let it through.`,
    usedBy: name,
    usedFor: used.subjectLabel,
    amount: new Decimal(used.amount).toFixed(2),
    at: used.createdAt.toISOString(),
  });
}

/** The "messages are slow" window open now in this branch, if any. */
export async function openSlowWindow(db: Db, ctx: Ctx, at = new Date()) {
  return db.slowMessageWindow.findFirst({
    where: { branchId: ctx.branchId, openedAt: { lte: at }, endsAt: { gt: at } },
    orderBy: { openedAt: 'desc' },
  });
}

/**
 * V3-63: "not seen" above the venue's limit needs the supervisor, unless "messages are slow" is
 * open. Returns what the payment keeps: the window it was taken in, the supervisor who said yes.
 */
export async function judgeSeen(
  db: Db,
  ctx: Ctx,
  seen: MoneySeen,
  amount: Decimal,
  supervisorId: string | null,
) {
  if (seen === 'SEEN') return { slowWindowId: null, supervisorId: null };
  const s = await db.orgSettings.findUnique({
    where: { orgId: ctx.organizationId },
    select: { notSeenLimit: true },
  });
  const limit = new Decimal(s?.notSeenLimit ?? 20000);
  const window = await openSlowWindow(db, ctx);
  if (amount.lte(limit)) return { slowWindowId: window?.id ?? null, supervisorId: null };
  if (window) return { slowWindowId: window.id, supervisorId: null };
  if (!supervisorId) {
    throw new ForbiddenException({
      code: 'NOT_SEEN_NEEDS_SUPERVISOR',
      message: `Not seen and above UGX ${limit.toFixed(0)}: the supervisor says yes with their PIN`,
      limit: limit.toFixed(2),
    });
  }
  return { slowWindowId: null, supervisorId };
}
