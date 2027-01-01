import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobRole, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel, LEVEL, WALLED } from '../../common/auth/levels';
import { isClass } from '../../common/auth/rights-classes';
import { clock } from '../../common/clock';
import { Refused } from './grants.service';
import { RightsLog } from './rights-log';

type Ctx = { organizationId: string; branchId: string };
type Tx = Prisma.TransactionClient;

export const ROLES_KEY = 'pos:perm:roles:manage';
export const ASSIGN_KEY = 'pos:perm:roles:assign';

type RoleWithKeys = Role & { rolePermissions: { permission: { action: string } }[] };
const withKeys = {
  rolePermissions: { include: { permission: { select: { action: true } } } },
} as const;

/**
 * T19 part 1 (RS23, RS24): the roles a business owns. A shipped role is the business's to rename,
 * change or put away: the first change makes the business's own version of it (`replaces_id`),
 * which everyone holding the shipped role in that business holds from then on (T19-D2). A copy is
 * a new role (`made_from_id`). The owner role is never changed (RS10 (6)); a role is put away
 * only when nobody holds it. A role is held at a branch with a first and a last day.
 */
@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly log: RightsLog,
  ) {}

  private shape(r: RoleWithKeys, shippedId?: string) {
    return {
      id: r.id,
      name: r.name,
      level: r.level,
      jobRole: r.jobRole,
      ownedByBusiness: !!r.orgId,
      standsFor: r.replacesId ?? shippedId ?? null,
      madeFrom: r.madeFromId,
      putAwayAt: r.putAwayAt?.toISOString() ?? null,
      keys: r.rolePermissions.map((p) => p.permission.action).sort(),
    };
  }

  /** The roles of this business: each shipped one as the business has it, then its own. */
  async list(ctx: Ctx) {
    const [shipped, own] = await Promise.all([
      this.prisma.role.findMany({
        where: { orgId: null, isActive: true },
        include: withKeys,
        orderBy: { name: 'asc' },
      }),
      this.prisma.role.findMany({
        where: { orgId: ctx.organizationId },
        include: withKeys,
        orderBy: { name: 'asc' },
      }),
    ]);
    const versionOf = new Map(own.filter((r) => r.replacesId).map((r) => [r.replacesId!, r]));
    return [
      ...shipped.map((s) =>
        versionOf.has(s.id) ? this.shape(versionOf.get(s.id)!) : this.shape(s),
      ),
      ...own.filter((r) => !r.replacesId).map((r) => this.shape(r)),
    ];
  }

  private async mayManage(ctx: Ctx, actorId: string, role: Role) {
    const a = await rightsHere(this.prisma, actorId, ctx);
    if (!a.permissions.includes(ROLES_KEY))
      throw new Refused('MAY_NOT', 'You may not change roles');
    if (role.jobRole === 'OWNER')
      throw new Refused('OWNER_ROLE', "The owner role is the owner's own (RS10)");
    if (role.orgId && role.orgId !== ctx.organizationId)
      throw new NotFoundException('Role not found');
    const al = bestLevel(a.jobRoles);
    const rl = role.jobRole ? LEVEL[role.jobRole] : 9;
    if (!(al < rl)) throw new Refused('LEVEL', 'You change only roles below your own level (RS12)');
    return a;
  }

  private async find(
    ctx: Ctx,
    id: string,
    db: Tx | PrismaService = this.prisma,
  ): Promise<RoleWithKeys> {
    const r = await (db as Tx).role.findFirst({
      where: { id, OR: [{ orgId: null }, { orgId: ctx.organizationId }] },
      include: withKeys,
    });
    if (!r) throw new NotFoundException('Role not found');
    if (!r.orgId) {
      const v = await (db as Tx).role.findFirst({
        where: { orgId: ctx.organizationId, replacesId: r.id },
        include: withKeys,
      });
      if (v) return v;
    }
    return r;
  }

  /** The business's own version of a shipped role, made on its first change. */
  private async ownVersion(
    tx: Tx,
    ctx: Ctx,
    actorId: string,
    r: RoleWithKeys,
  ): Promise<RoleWithKeys> {
    if (r.orgId) return r;
    const v = await tx.role.create({
      data: {
        name: r.name,
        description: r.description,
        level: r.level,
        jobRole: r.jobRole,
        orgId: ctx.organizationId,
        replacesId: r.id,
        rolePermissions: {
          create: (
            await tx.rolePermission.findMany({
              where: { roleId: r.id },
              select: { permissionId: true },
            })
          ).map((p) => ({ permissionId: p.permissionId })),
        },
      },
      include: withKeys,
    });
    await this.log.write(tx, ctx, {
      what: 'ROLE_MADE_OWN',
      actorId,
      roleId: v.id,
      after: this.shape(v),
    });
    return v;
  }

  async rename(ctx: Ctx, actorId: string, id: string, name: string) {
    if (!name?.trim()) throw new BadRequestException('Give a name');
    const r = await this.find(ctx, id);
    await this.mayManage(ctx, actorId, r);
    return this.prisma.$transaction(async (tx) => {
      const v = await this.ownVersion(tx, ctx, actorId, r);
      const clash = await tx.role.findFirst({
        where: { orgId: ctx.organizationId, name: name.trim(), NOT: { id: v.id } },
      });
      if (clash) throw new ConflictException('The business has a role by that name');
      const done = await tx.role.update({
        where: { id: v.id },
        data: { name: name.trim() },
        include: withKeys,
      });
      await this.log.write(tx, ctx, {
        what: 'ROLE_RENAMED',
        actorId,
        roleId: v.id,
        before: { name: v.name },
        after: { name: done.name },
      });
      return this.shape(done);
    });
  }

  /** Adds or takes keys off a role. Nobody adds a key they do not hold; the walls hold for roles too. */
  async change(
    ctx: Ctx,
    actorId: string,
    id: string,
    dto: { add?: string[]; remove?: string[]; why?: string },
  ) {
    const r = await this.find(ctx, id);
    const a = await this.mayManage(ctx, actorId, r);
    const add = [...new Set(dto.add ?? [])];
    const remove = [...new Set(dto.remove ?? [])];
    for (const k of add) {
      if (!a.permissions.includes(k))
        throw new Refused('NOT_HELD', `You can only add a right you hold here today: ${k} (RS13)`);
      if (isClass(k, 'owner') || isClass(k, 'nimbus'))
        throw new Refused('OWNER_ONLY', `${k} sits in no role (RS10)`);
      if (
        r.jobRole &&
        WALLED.includes(r.jobRole as JobRole) &&
        (isClass(k, 'buying') || isClass(k, 'ledger'))
      )
        throw new Refused(
          'RS7_WALL',
          `${r.name} never holds buying, supplier, invoice or ledger rights (RS7)`,
        );
      if (isClass(k, 'pay'))
        throw new Refused('PAY_BELOW_OWNER', 'Pay sits only in the owner role (R14)');
    }
    const perms = await this.prisma.permission.findMany({
      where: { action: { in: [...add, ...remove] } },
    });
    if (perms.length !== new Set([...add, ...remove]).size)
      throw new BadRequestException('A key that is not a right');
    const idOf = new Map(perms.map((p) => [p.action, p.id]));
    return this.prisma.$transaction(async (tx) => {
      const v = await this.ownVersion(tx, ctx, actorId, r);
      const before = v.rolePermissions.map((p) => p.permission.action).sort();
      for (const k of add)
        if (!before.includes(k))
          await tx.rolePermission.create({ data: { roleId: v.id, permissionId: idOf.get(k)! } });
      if (remove.length)
        await tx.rolePermission.deleteMany({
          where: { roleId: v.id, permissionId: { in: remove.map((k) => idOf.get(k)!) } },
        });
      const done = await tx.role.findUniqueOrThrow({ where: { id: v.id }, include: withKeys });
      await this.log.write(tx, ctx, {
        what: 'ROLE_CHANGED',
        actorId,
        roleId: v.id,
        before: { keys: before },
        after: { keys: this.shape(done).keys, added: add, removed: remove },
        why: dto.why ?? null,
      });
      return this.shape(done);
    });
  }

  async copy(ctx: Ctx, actorId: string, id: string, name: string) {
    if (!name?.trim()) throw new BadRequestException('Give a name');
    const r = await this.find(ctx, id);
    await this.mayManage(ctx, actorId, r);
    return this.prisma.$transaction(async (tx) => {
      const clash = await tx.role.findFirst({
        where: { orgId: ctx.organizationId, name: name.trim() },
      });
      if (clash) throw new ConflictException('The business has a role by that name');
      const c = await tx.role.create({
        data: {
          name: name.trim(),
          description: r.description,
          level: r.level,
          jobRole: r.jobRole,
          orgId: ctx.organizationId,
          madeFromId: r.id,
          rolePermissions: {
            create: (
              await tx.rolePermission.findMany({
                where: { roleId: r.id },
                select: { permissionId: true },
              })
            ).map((p) => ({ permissionId: p.permissionId })),
          },
        },
        include: withKeys,
      });
      await this.log.write(tx, ctx, {
        what: 'ROLE_COPIED',
        actorId,
        roleId: c.id,
        after: this.shape(c),
        before: { from: r.id },
      });
      return this.shape(c);
    });
  }

  /** RS23: put away, never while anyone holds it. */
  async putAway(ctx: Ctx, actorId: string, id: string) {
    const r = await this.find(ctx, id);
    await this.mayManage(ctx, actorId, r);
    const at = clock.now();
    const ids = [r.id, ...(r.replacesId ? [r.replacesId] : [])];
    const held = await this.prisma.userRole.count({
      where: {
        roleId: { in: ids },
        OR: [{ orgId: ctx.organizationId }, { orgId: null }],
        AND: [{ OR: [{ validTo: null }, { validTo: { gt: at } }] }],
        user: { memberships: { some: { organizationId: ctx.organizationId, status: 'ACTIVE' } } },
      },
    });
    if (held > 0)
      throw new Refused(
        'HELD',
        `${held} people hold this role: it is put away when nobody does (RS23)`,
      );
    return this.prisma.$transaction(async (tx) => {
      const v = await this.ownVersion(tx, ctx, actorId, r);
      const done = await tx.role.update({
        where: { id: v.id },
        data: { putAwayAt: at, putAwayById: actorId },
        include: withKeys,
      });
      await this.log.write(tx, ctx, {
        what: 'ROLE_PUT_AWAY',
        actorId,
        roleId: v.id,
        before: this.shape(v),
      });
      return this.shape(done);
    });
  }

  /** RS24: a role held at a branch (or every branch of the business), with a first and a last day. */
  async assign(
    ctx: Ctx,
    actorId: string,
    userId: string,
    dto: {
      roleId: string;
      everyBranch?: boolean;
      validFrom?: string | null;
      validTo?: string | null;
      why?: string;
    },
  ) {
    if (actorId === userId)
      throw new Refused('TO_ONESELF', 'Nobody changes their own roles (RS15)');
    const r = await this.find(ctx, dto.roleId);
    if (r.putAwayAt) throw new ConflictException('That role is put away');
    if (r.jobRole === 'OWNER')
      throw new Refused('OWNER_ROLE', 'An owner is added by the owner (RS10)');
    const [a, p] = await Promise.all([
      rightsHere(this.prisma, actorId, ctx),
      rightsHere(this.prisma, userId, ctx),
    ]);
    if (!a.permissions.includes(ASSIGN_KEY)) throw new Refused('MAY_NOT', 'You may not give roles');
    const al = bestLevel(a.jobRoles);
    const rl = r.jobRole ? LEVEL[r.jobRole] : 9;
    if (!(al < rl) || !(al < bestLevel(p.jobRoles)))
      throw new Refused('LEVEL', 'You give roles only below your own level (RS12)');
    const from = dto.validFrom ? new Date(dto.validFrom) : null;
    const to = dto.validTo ? new Date(dto.validTo) : null;
    if (from && to && to <= from)
      throw new BadRequestException('The last day comes after the first');
    // The shipped role is held: the business's own version stands for it (rights-here).
    const roleId = r.replacesId ?? r.id;
    const branchId = dto.everyBranch ? null : ctx.branchId;
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userRole.findFirst({
        where: { userId, roleId, orgId: ctx.organizationId, branchId },
      });
      const ur = existing
        ? await tx.userRole.update({
            where: { id: existing.id },
            data: { validFrom: from, validTo: to, givenById: actorId },
          })
        : await tx.userRole.create({
            data: {
              userId,
              roleId,
              orgId: ctx.organizationId,
              branchId,
              validFrom: from,
              validTo: to,
              givenById: actorId,
            },
          });
      await this.log.write(tx, ctx, {
        what: 'ROLE_ASSIGNED',
        actorId,
        forUserId: userId,
        roleId: r.id,
        after: {
          userRoleId: ur.id,
          role: r.name,
          branchId,
          validFrom: from?.toISOString() ?? null,
          validTo: to?.toISOString() ?? null,
        },
        why: dto.why ?? null,
      });
      return {
        id: ur.id,
        roleId: r.id,
        role: r.name,
        branchId,
        validFrom: ur.validFrom,
        validTo: ur.validTo,
      };
    });
  }
}
