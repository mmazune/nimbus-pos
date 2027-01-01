import { JobRole, Prisma } from '@prisma/client';
import { clock } from '../clock';
import { classesOf } from './rights-classes';
import { WALLED } from './levels';

/** Any Prisma client or transaction: the resolver reads people, roles, extras and stand-ins. */
export type RightsDb = Pick<
  Prisma.TransactionClient,
  | 'user'
  | 'userRole'
  | 'membership'
  | 'employee'
  | 'role'
  | 'personGrant'
  | 'standIn'
  | '$queryRaw'
>;

/** One row of the one read (T21A 0i): who, a role's key, an extra, a removal, or a cover. */
interface ReadRow {
  src: 'WHO' | 'ROLE' | 'EXTRA' | 'REMOVE' | 'COVER';
  key: string | null;
  role_id: string | null;
  role_name: string | null;
  role_level: string | null;
  job_role: JobRole | null;
  grant_id: string | null;
  given_by_id: string | null;
  until_at: Date | null;
  limit_amount: string | null;
  limit_per: string | null;
  may_pass_on: boolean | null;
  covered_id: string | null;
  left_out: string[] | null;
  active: boolean | null;
  m_status: string | null;
  m_org: string | null;
  e_status: string | null;
  e_org: string | null;
}

/**
 * T21A 0i: everything the resolver needs about one person at one branch, in one query: whether
 * they are active and a member, their roles' keys (the business's own version of a shipped role,
 * inside the roles' dates, not put away), their extras and removals, and whom they stand in for.
 * Rows come in the order the rules are applied (who, roles, extras by age, covers).
 */
function readOne(
  db: RightsDb,
  userId: string,
  ctx: { organizationId: string; branchId: string },
  at: Date,
) {
  const o = ctx.organizationId;
  const b = ctx.branchId;
  return db.$queryRaw<ReadRow[]>`
    WITH who AS (
      SELECT u."is_active" AS active, m."status"::text AS m_status, m."organization_id" AS m_org,
             e."status"::text AS e_status, e."org_id" AS e_org
        FROM "users" u
        LEFT JOIN "memberships" m ON m."user_id" = u."id" AND m."branch_id" = ${b}
        LEFT JOIN "employees" e ON e."user_id" = u."id"
       WHERE u."id" = ${userId}
    ), urs AS (
      SELECT ur."org_id" AS ur_org, r."id" AS rid, r."org_id" AS r_org
        FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."role_id"
       WHERE ur."user_id" = ${userId}
         AND (ur."org_id" IS NULL OR ur."org_id" = ${o})
         AND (ur."branch_id" IS NULL OR ur."branch_id" = ${b})
         AND (ur."valid_from" IS NULL OR ur."valid_from" <= ${at})
         AND (ur."valid_to" IS NULL OR ur."valid_to" > ${at})
    ), held AS (
      SELECT DISTINCT COALESCE(v."id", urs.rid) AS id
        FROM urs
        LEFT JOIN LATERAL (
          SELECT x."id" FROM "roles" x
           WHERE urs.r_org IS NULL AND x."org_id" = ${o} AND x."replaces_id" = urs.rid
           ORDER BY x."created_at" DESC LIMIT 1
        ) v ON true
       WHERE (urs.ur_org IS NOT NULL OR EXISTS (SELECT 1 FROM who WHERE who.m_org = ${o}))
         AND (urs.r_org IS NULL OR urs.r_org = ${o})
    ), rows AS (
      SELECT 0 AS part, NULL::timestamp AS ord, 'WHO' AS src, NULL::text AS key,
             NULL::text AS role_id, NULL::text AS role_name, NULL::text AS role_level, NULL::text AS job_role,
             NULL::text AS grant_id, NULL::text AS given_by_id, NULL::timestamp AS until_at,
             NULL::text AS limit_amount, NULL::text AS limit_per, NULL::boolean AS may_pass_on,
             NULL::text AS covered_id, NULL::text[] AS left_out,
             who.active, who.m_status, who.m_org, who.e_status, who.e_org
        FROM who
      UNION ALL
      SELECT 1, NULL, 'ROLE', p."action", r."id", r."name", r."level"::text, r."job_role"::text,
             NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
        FROM held
        JOIN "roles" r ON r."id" = held.id AND r."put_away_at" IS NULL AND r."is_active"
        LEFT JOIN "role_permissions" rp ON rp."role_id" = r."id"
        LEFT JOIN "permissions" p ON p."id" = rp."permission_id"
      UNION ALL
      SELECT 2, g."created_at", CASE WHEN g."effect"::text = 'REMOVE' THEN 'REMOVE' ELSE 'EXTRA' END,
             g."key", NULL, NULL, NULL, NULL, g."id", g."given_by_id", g."until_at",
             g."limit_amount"::text, g."limit_per"::text, g."may_pass_on",
             NULL, NULL, NULL, NULL, NULL, NULL, NULL
        FROM "person_grants" g
       WHERE g."user_id" = ${userId} AND g."branch_id" = ${b} AND g."org_id" = ${o}
         AND g."status"::text = 'ACTIVE' AND g."from_at" <= ${at}
         AND (g."until_at" IS NULL OR g."until_at" > ${at})
      UNION ALL
      SELECT 3, s."created_at", 'COVER', NULL, NULL, NULL, NULL, NULL, s."id", NULL, s."until_at",
             NULL, NULL, NULL, s."covered_user_id", s."left_out", NULL, NULL, NULL, NULL, NULL
        FROM "stand_ins" s
       WHERE s."stand_in_user_id" = ${userId} AND s."branch_id" = ${b} AND s."org_id" = ${o}
         AND s."status"::text = 'ACCEPTED' AND s."from_at" <= ${at} AND s."until_at" > ${at}
    )
    SELECT * FROM rows ORDER BY part, ord NULLS FIRST, key`;
}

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

/**
 * T21A 0a (T21A-D13): what a stand-in carries is judged by the stand-in's own roles, not the
 * covered person's. Never: the owner's acts, Nimbus's own keys, the developer keys (T19-D6's list
 * below). The RS7 wall (buying, suppliers, the books) is carried only by a stand-in whose own
 * roles are not all walled (waiter, cashier, supervisor): a supervisor standing in for the
 * manager answers his asks, and never opens a purchase order or a book.
 */
export function standInMayCarryFor(key: string, standInJobRoles: JobRole[]): boolean {
  if (!standInMayCarry(key)) return false;
  const c = classesOf(key) ?? ['plain'];
  if (c.includes('owner') || c.includes('nimbus') || key.startsWith('dev:')) return false;
  const walled = standInJobRoles.every((r) => WALLED.includes(r));
  if (walled && (c.includes('buying') || c.includes('ledger'))) return false;
  return true;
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
  opts: { at?: Date; noStandIn?: boolean; ignoreStop?: boolean } = {},
): Promise<RightsAnswer> {
  const at = opts.at ?? clock.now();
  // T21A 0i: one query for the person's own rights (it was about a dozen), and one more for each
  // person they stand in for. Read at every press, so a change counts at the next one.
  const rows = await readOne(db, userId, ctx, at);
  const who = rows.find((r) => r.src === 'WHO');
  if (!who?.active) return EMPTY('INACTIVE');
  // T21A 0f: `ignoreStop` reads what a stopped person's roles are (for who may take them back).
  if (!opts.ignoreStop && who.m_status && who.m_status !== 'ACTIVE')
    return EMPTY('MEMBERSHIP_NOT_ACTIVE');
  if (
    !opts.ignoreStop &&
    who.e_status &&
    who.e_org === ctx.organizationId &&
    (who.e_status === 'SUSPENDED' || who.e_status === 'TERMINATED')
  )
    return EMPTY('EMPLOYEE_STOPPED');

  const sources: RightSource[] = [];
  const keys = new Set<string>();
  const held = new Map<string, { id: string; name: string; level: string; jobRole: JobRole | null }>();
  for (const r of rows) {
    if (r.src !== 'ROLE' || !r.role_id) continue;
    if (!held.has(r.role_id))
      held.set(r.role_id, {
        id: r.role_id,
        name: r.role_name ?? '',
        level: r.role_level ?? '',
        jobRole: r.job_role,
      });
    if (!r.key) continue;
    keys.add(r.key);
    sources.push({ key: r.key, from: 'ROLE', roleId: r.role_id, roleName: r.role_name ?? '' });
  }

  const removed: Removal[] = [];
  for (const g of rows) {
    if (g.src === 'REMOVE' && g.key) {
      removed.push({
        key: g.key,
        grantId: g.grant_id!,
        givenById: g.given_by_id!,
        untilAt: g.until_at ? new Date(g.until_at).toISOString() : null,
      });
      continue;
    }
    if (g.src !== 'EXTRA' || !g.key) continue;
    keys.add(g.key);
    sources.push({
      key: g.key,
      from: 'EXTRA',
      grantId: g.grant_id!,
      givenById: g.given_by_id!,
      untilAt: g.until_at ? new Date(g.until_at).toISOString() : null,
      limitAmount: g.limit_amount != null ? new Prisma.Decimal(g.limit_amount).toFixed(2) : null,
      limitPer: g.limit_per ?? null,
      mayPassOn: !!g.may_pass_on,
    });
  }

  if (!opts.noStandIn) {
    const ownJobRoles = [...held.values()]
      .map((r) => r.jobRole)
      .filter((r): r is JobRole => !!r);
    for (const s of rows) {
      if (s.src !== 'COVER' || !s.covered_id) continue;
      const theirs = await rightsHere(db, s.covered_id, ctx, { at, noStandIn: true });
      const leftOut = s.left_out ?? [];
      for (const k of theirs.permissions) {
        if (!standInMayCarryFor(k, ownJobRoles) || leftOut.includes(k)) continue;
        keys.add(k);
        sources.push({
          key: k,
          from: 'STAND_IN',
          standInId: s.grant_id!,
          standInForId: s.covered_id,
          untilAt: new Date(s.until_at!).toISOString(),
        });
      }
    }
  }

  for (const r of removed) keys.delete(r.key);
  const permissions = [...keys].sort();
  const kept = sources.filter((s) => keys.has(s.key));
  const roles = [...held.values()];
  const jobRoles = [...new Set(roles.map((r) => r.jobRole).filter((r): r is JobRole => !!r))];
  return { permissions, jobRoles, roles, sources: kept, removed };
}
