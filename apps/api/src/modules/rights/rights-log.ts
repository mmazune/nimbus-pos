import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { clock } from '../../common/clock';

type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId?: string | null };

export interface RightsLine {
  what: string;
  actorId?: string | null;
  forUserId?: string | null;
  roleId?: string | null;
  before?: unknown;
  after?: unknown;
  why?: string | null;
  secondById?: string | null;
}

/**
 * T19 part 8: the rights log. Every give, take-back, refusal, role change, stand-in and stop is a
 * line, written in the same transaction as the act; the database keeps each line as written
 * (trigger t17_kept_as_written on rights_changes).
 */
@Injectable()
export class RightsLog {
  async write(tx: Tx, ctx: Ctx, l: RightsLine) {
    return tx.rightsChange.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId ?? null,
        actorId: l.actorId ?? null,
        forUserId: l.forUserId ?? null,
        roleId: l.roleId ?? null,
        what: l.what,
        before: l.before == null ? Prisma.JsonNull : (l.before as Prisma.InputJsonValue),
        after: l.after == null ? Prisma.JsonNull : (l.after as Prisma.InputJsonValue),
        why: l.why ?? null,
        secondById: l.secondById ?? null,
        at: clock.now(),
      },
    });
  }
}
