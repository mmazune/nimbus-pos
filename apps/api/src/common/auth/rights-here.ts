import { JobRole, Prisma } from '@prisma/client';

type Db = { userRole: Prisma.TransactionClient['userRole'] };

/**
 * T13 (RT9 F25, F30): a person's rights and job roles that apply in this organisation and branch.
 * The session token carries the union of every role a person holds, and frontline onboarding
 * writes roles scoped to one branch (`UserRole.branchId`): a supervisor of branch A is a waiter
 * in branch B. Checks that decide who may ANSWER (approve a request, give on the house, close
 * the day, read an alert told to a role) use this, never the token's list. A role with no
 * organisation or branch applies everywhere, as before (RT6 R10).
 */
export async function rightsHere(
  db: Db,
  userId: string,
  ctx: { organizationId: string; branchId: string },
): Promise<{ permissions: string[]; jobRoles: JobRole[] }> {
  const urs = await db.userRole.findMany({
    where: {
      userId,
      AND: [
        { OR: [{ orgId: null }, { orgId: ctx.organizationId }] },
        { OR: [{ branchId: null }, { branchId: ctx.branchId }] },
      ],
    },
    include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
  });
  const permissions = [
    ...new Set(urs.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.action))),
  ];
  const jobRoles = [...new Set(urs.map((ur) => ur.role.jobRole).filter((r): r is JobRole => !!r))];
  return { permissions, jobRoles };
}
