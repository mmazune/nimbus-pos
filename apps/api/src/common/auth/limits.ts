import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { businessDayOf } from '../../modules/approval-requests/business-day';
import { clock } from '../clock';

type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

/** The four limits of an evening that add up (S-12, S-15, V3-62). */
export type LimitCode = 'GIVE_AWAY' | 'TAKE_OFF' | 'ACT_ALONE' | 'PAY_OUT_ONE_NAME';

const SETTING: Record<LimitCode, string> = {
  GIVE_AWAY: 'giveAwayEveningLimit',
  TAKE_OFF: 'takeOffEveningLimit',
  ACT_ALONE: 'actAloneEveningLimit',
  PAY_OUT_ONE_NAME: 'payOutOneNameEveningLimit',
};

export class LimitReached extends ForbiddenException {
  constructor(code: LimitCode, limit: Decimal, used: Decimal, amount: Decimal) {
    super({
      code: 'LIMIT_REACHED',
      limit: code,
      message: `This goes past the limit for the evening (${limit.toFixed(0)}): ${used.toFixed(0)} is already used and this is ${amount.toFixed(0)}. The manager answers it.`,
      limitAmount: limit.toFixed(2),
      used: used.toFixed(2),
      amount: amount.toFixed(2),
    });
  }
}

/**
 * T19 part 4: one counter per person, limit and evening. Her own word, her yes to others and
 * what she does alone all land in the same counter (S-15), so ten small ones are one large one.
 * The sum is read and the use written under one advisory lock on (branch, person, limit,
 * evening), inside the act's own transaction: two at the same moment cannot both pass, and an
 * act that rolls back takes its use with it.
 */
export async function useLimit(
  tx: Tx,
  ctx: Ctx,
  args: {
    code: LimitCode;
    userId: string;
    byUserId: string;
    amount: Decimal | string | number;
    how: 'own' | 'yes' | 'alone';
    subjectType: string;
    subjectId: string;
    approvalId?: string | null;
    /** The limit for this person, when it is not the venue's (a grant's own limit). */
    limit?: Decimal | null;
    at?: Date;
    /** Over the limit: answer null instead of refusing (the act then asks the manager). */
    orNull?: boolean;
  },
): Promise<{ used: Decimal; limit: Decimal; left: Decimal } | null> {
  const s = await tx.orgSettings.findUnique({ where: { orgId: ctx.organizationId } });
  const endsHour = s?.businessDayEndsHour ?? 5;
  const day = businessDayOf(args.at ?? clock.now(), endsHour);
  const limit =
    args.limit ?? new Decimal(((s as any)?.[SETTING[args.code]] ?? defaults[args.code]).toString());
  const amount = new Decimal(args.amount.toString());
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`limit:${ctx.branchId}:${args.userId}:${args.code}:${day}`}))`;
  const [row] = await tx.$queryRaw<{ s: string }[]>`
    SELECT COALESCE(sum(amount), 0)::text AS s FROM limit_uses
     WHERE branch_id = ${ctx.branchId} AND user_id = ${args.userId} AND code = ${args.code}
       AND business_day = ${day}`;
  const used = new Decimal(row.s);
  if (used.add(amount).gt(limit)) {
    if (args.orNull) return null;
    throw new LimitReached(args.code, limit, used, amount);
  }
  await tx.limitUse.create({
    data: {
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      userId: args.userId,
      code: args.code,
      businessDay: day,
      amount,
      how: args.how,
      byUserId: args.byUserId,
      subjectType: args.subjectType,
      subjectId: args.subjectId,
      approvalId: args.approvalId ?? null,
    },
  });
  return { used: used.add(amount), limit, left: limit.sub(used.add(amount)) };
}

export const defaults: Record<LimitCode, number> = {
  GIVE_AWAY: 50000,
  TAKE_OFF: 100000,
  ACT_ALONE: 50000,
  PAY_OUT_ONE_NAME: 60000,
};
