import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { rightsHere, RightsDb } from './rights-here';

type Db = RightsDb & { rolePermission: Prisma.TransactionClient['rolePermission'] };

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
  // T19-D29: the actor's rights are read at every branch of this business where they are an
  // active member (an invitation is pinned to the business's first branch, which need not be
  // the inviter's); the target's at the branch the account is opened for.
  const places = await db.membership.findMany({
    where: { userId: actorId, organizationId: ctx.organizationId, status: 'ACTIVE' },
    select: { branchId: true },
  });
  const branches = [...new Set([ctx.branchId, ...places.map((p) => p.branchId)])];
  const [target, ...actorAt] = await Promise.all([
    rightsHere(db, targetUserId, ctx),
    ...branches.map((b) =>
      rightsHere(db, actorId, { organizationId: ctx.organizationId, branchId: b }),
    ),
  ]);
  const actor = { permissions: [...new Set(actorAt.flatMap((a) => a.permissions))] };
  // T19 0e (RS5, V3-100): the owner holds every right again, the books' writing keys included,
  // so he covers every account by his rights; the L1-D25 exception for the owner is gone.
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
