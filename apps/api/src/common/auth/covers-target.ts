import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { rightsHere } from './rights-here';

type Db = {
  userRole: Prisma.TransactionClient['userRole'];
  rolePermission: Prisma.TransactionClient['rolePermission'];
};

/**
 * T15 2b(c): a password is set on a venue till only by someone who already holds every right the
 * account will have here. Without this, a Manager could open a reset (or an invitation) for the
 * Owner or the Accountant on a till and type a password of his own: the account, and with it
 * `pos:hr:compensation:read`, would be his (rule 18, R29). Extra role ids (an invitation's role)
 * count as the target's too.
 */
export async function assertActorCoversTarget(
  db: Db,
  actorId: string,
  targetUserId: string,
  ctx: { organizationId: string; branchId: string },
  extraRoleIds: string[] = [],
): Promise<void> {
  const [actor, target] = await Promise.all([
    rightsHere(db, actorId, ctx),
    rightsHere(db, targetUserId, ctx),
  ]);
  // L1-D25: the Owner covers every account here. Before L1 he held every right, so this check
  // let him through by his rights; L1 part 7 keeps the books' writing keys for the Accountant
  // alone, and without this nobody could open an Accountant's account (the till is the only path:
  // the mailer is not built). The rule it guards (a Manager typing a password for an account that
  // holds more than he does) is unchanged.
  if (actor.jobRoles.includes('OWNER')) return;
  const wanted = new Set(target.permissions);
  if (extraRoleIds.length) {
    const rps = await db.rolePermission.findMany({
      where: { roleId: { in: extraRoleIds } },
      include: { permission: true },
    });
    for (const rp of rps) wanted.add(rp.permission.action);
  }
  const have = new Set(actor.permissions);
  const missing = [...wanted].filter((p) => !have.has(p)).sort();
  if (missing.length) {
    throw new ForbiddenException({
      code: 'TARGET_HOLDS_MORE_RIGHTS',
      message:
        'This account holds rights you do not have. Someone who holds all of them must open it on the till.',
    });
  }
}
