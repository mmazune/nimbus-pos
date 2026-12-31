import { JobRole, Prisma } from '@prisma/client';
import { clock } from '../clock';

/** Any Prisma client or transaction: the resolver reads people, roles, extras and stand-ins. */
export type RightsDb = Pick<
  Prisma.TransactionClient,
  'user' | 'userRole' | 'membership' | 'employee' | 'role' | 'personGrant' | 'standIn'
>;

/** Where one right held here comes from (RS25). */
export interface RightSource {
  key: string;
  from: 'ROLE' | 'EXTRA' | 'STAND_IN';
  roleId?: string;
  roleName?: string;
  grantId?: string;
  givenById?: string;
  untilAt?: string | null;
  limitAmount?: string | null;
  limitPer?: string | null;
  mayPassOn?: boolean;
  standInId?: string;
  standInForId?: string;
}

export interface Removal {
  key: string;
  grantId: string;
  givenById: string;
  untilAt: string | null;
}

export interface RightsAnswer {
  permissions: string[];
  jobRoles: JobRole[];
  /** The roles held here now (the business's own version where it has one). */
  roles: { id: string; name: string; level: string; jobRole: JobRole | null }[];
  sources: RightSource[];
  removed: Removal[];
  /** Why nothing is held here, when nothing is. */
  stopped?: 'INACTIVE' | 'MEMBERSHIP_NOT_ACTIVE' | 'EMPLOYEE_STOPPED';
}

/** T19-D6: never carried by a stand-in: pay, personal details, and giving rights. */
export function standInMayCarry(key: string): boolean {
  return !(
    key.startsWith('pos:hr:compensation') ||
    key.startsWith('pos:hr:employees') ||
    key.startsWith('pos:hr:contracts') ||
    key.startsWith('pos:payroll') ||
    key.startsWith('pos:perm:') ||
    key.startsWith('identity:') ||
    key.startsWith('auth:') ||
    key.startsWith('tenancy:membership') ||
    key.startsWith('hr:frontline-staff') ||
    key.startsWith('onboarding:')
  );
}

const EMPTY = (stopped?: RightsAnswer['stopped']): RightsAnswer => ({
  permissions: [],
  jobRoles: [],
  roles: [],
  sources: [],
  removed: [],
  stopped,
});

/**
 * T19-D3: the one place that answers which rights a person holds here, now, and where each came
 * from. The permission guard (through the token strategy, on every request that names a branch),
 * the answer checks and the giving checks read this; the token's own list is never authority for
 * a branch.
 *
 *  1. The person is active; their membership at this branch, if any, is ACTIVE; their employee
 *     record is not suspended or let go (a stopped person holds nothing, at once: part 7).
 *  2. Roles held here now: a role for this organisation (this branch, or every branch of it)
 *     inside its first and last day. One with no organisation counts only at a branch where the
 *     membership is ACTIVE (T19-D8). A shipped role counts as the business's own version of it
 *     where the business has one (T19-D2); a role put away counts nowhere.
 *  3. Extras given to the person at this branch, active and inside their dates.
 *  4. For a stand-in who said yes, inside its dates: the covered person's roles and extras, less
 *     pay, personal details and giving rights (T19-D6) and what was left out.
 *  5. Removals beat everything (RS18).
 */
export async function rightsHere(
  db: RightsDb,
  userId: string,
  ctx: { organizationId: string; branchId: string },
  opts: { at?: Date; noStandIn?: boolean } = {},
): Promise<RightsAnswer> {
  const at = opts.at ?? clock.now();
  const [user, membership, employee] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { isActive: true } }),
    db.membership.findUnique({
      where: { userId_branchId: { userId, branchId: ctx.branchId } },
      select: { roleId: true, status: true, organizationId: true },
    }),
    db.employee.findUnique({ where: { userId }, select: { status: true, orgId: true } }),
  ]);
  if (!user?.isActive) return EMPTY('INACTIVE');
  if (membership && membership.status !== 'ACTIVE') return EMPTY('MEMBERSHIP_NOT_ACTIVE');
  if (
    employee &&
    employee.orgId === ctx.organizationId &&
    (employee.status === 'SUSPENDED' || employee.status === 'TERMINATED')
  )
    return EMPTY('EMPLOYEE_STOPPED');

  const urs = await db.userRole.findMany({
    where: {
      userId,
      AND: [
        { OR: [{ orgId: null }, { orgId: ctx.organizationId }] },
        { OR: [{ branchId: null }, { branchId: ctx.branchId }] },
        { OR: [{ validFrom: null }, { validFrom: { lte: at } }] },
        { OR: [{ validTo: null }, { validTo: { gt: at } }] },
      ],
    },
    include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
  });
  const memberHere = !!membership && membership.organizationId === ctx.organizationId;
  // The business's own versions of the shipped roles, by the shipped role they stand for.
  const shippedHeld = [...new Set(urs.filter((u) => !u.role.orgId).map((u) => u.roleId))];
  const own = shippedHeld.length
    ? await db.role.findMany({
        where: { orgId: ctx.organizationId, replacesId: { in: shippedHeld } },
        include: { rolePermissions: { include: { permission: true } } },
      })
    : [];
  const versionOf = new Map(own.map((c) => [c.replacesId!, c]));
  type R = (typeof urs)[number]['role'];
  const held = new Map<string, R>();
  for (const ur of urs) {
    if (!ur.orgId && !memberHere) continue;
    let role: R = ur.role;
    if (role.orgId && role.orgId !== ctx.organizationId) continue;
    if (!role.orgId) role = (versionOf.get(role.id) as R | undefined) ?? role;
    if (role.putAwayAt || !role.isActive) continue;
    held.set(role.id, role);
  }

  const sources: RightSource[] = [];
  const keys = new Set<string>();
  for (const role of held.values()) {
    for (const rp of role.rolePermissions) {
      keys.add(rp.permission.action);
      sources.push({
        key: rp.permission.action,
        from: 'ROLE',
        roleId: role.id,
        roleName: role.name,
      });
    }
  }

  const grants = await db.personGrant.findMany({
    where: {
      userId,
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
      status: 'ACTIVE',
      fromAt: { lte: at },
      OR: [{ untilAt: null }, { untilAt: { gt: at } }],
    },
    orderBy: { createdAt: 'asc' },
  });
  const removed: Removal[] = [];
  for (const g of grants) {
    if (g.effect === 'REMOVE') {
      removed.push({
        key: g.key,
        grantId: g.id,
        givenById: g.givenById,
        untilAt: g.untilAt?.toISOString() ?? null,
      });
      continue;
    }
    keys.add(g.key);
    sources.push({
      key: g.key,
      from: 'EXTRA',
      grantId: g.id,
      givenById: g.givenById,
      untilAt: g.untilAt?.toISOString() ?? null,
      limitAmount: g.limitAmount?.toFixed(2) ?? null,
      limitPer: g.limitPer ?? null,
      mayPassOn: g.mayPassOn,
    });
  }

  if (!opts.noStandIn) {
    const covers = await db.standIn.findMany({
      where: {
        standInUserId: userId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: 'ACCEPTED',
        fromAt: { lte: at },
        untilAt: { gt: at },
      },
    });
    for (const s of covers) {
      const theirs = await rightsHere(db, s.coveredUserId, ctx, { at, noStandIn: true });
      for (const k of theirs.permissions) {
        if (!standInMayCarry(k) || s.leftOut.includes(k)) continue;
        keys.add(k);
        sources.push({
          key: k,
          from: 'STAND_IN',
          standInId: s.id,
          standInForId: s.coveredUserId,
          untilAt: s.untilAt.toISOString(),
        });
      }
    }
  }

  for (const r of removed) keys.delete(r.key);
  const permissions = [...keys].sort();
  const kept = sources.filter((s) => keys.has(s.key));
  const roles = [...held.values()].map((r) => ({
    id: r.id,
    name: r.name,
    level: r.level,
    jobRole: r.jobRole,
  }));
  const jobRoles = [...new Set(roles.map((r) => r.jobRole).filter((r): r is JobRole => !!r))];
  return { permissions, jobRoles, roles, sources: kept, removed };
}
