import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma';
import { keyForHeader, tokenKeys } from './token-keys';
import { rightsHere } from '../../common/auth/rights-here';

/** The token's header, read without trusting it (only to pick the key that checks it). */
function decodeHeader(raw: string): { kid?: unknown; alg?: unknown } | null {
  try {
    const part = raw.split('.')[0];
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export interface JwtPayload {
  sub: string;
  email: string;
  jti: string;
  roles?: {
    id: string;
    name: string;
    level: string;
    jobRole: string | null;
  }[];
  permissions?: string[];
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    _configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // T15 2b(a): only the key pairs' algorithms; the key is the one the token's kid names, and
      // a retired, unknown or missing kid (or an algorithm that is not that key's) is refused.
      algorithms: ['ES256', 'RS256'],
      // Validate reads the request, for the branch it names.
      passReqToCallback: true,
      secretOrKeyProvider: (
        _req: unknown,
        rawJwtToken: string,
        done: (err: unknown, key?: unknown) => void,
      ) => {
        const header = decodeHeader(rawJwtToken);
        const k = keyForHeader(tokenKeys(), header);
        if ('refused' in k) return done(new UnauthorizedException(k.refused));
        return done(null, k.key);
      },
    } as any);
  }

  /** A branch's organisation never changes, so it is remembered once read. */
  private readonly branchOrg = new Map<string, string | null>();

  private async orgOfBranch(branchId: string): Promise<string | null> {
    if (this.branchOrg.has(branchId)) return this.branchOrg.get(branchId)!;
    const b = await this.prisma.branch.findUnique({
      where: { id: branchId },
      select: { organizationId: true },
    });
    const org = b?.organizationId ?? null;
    if (org) this.branchOrg.set(branchId, org);
    return org;
  }

  async validate(req: { headers?: Record<string, unknown> }, payload: JwtPayload) {
    const session = await this.prisma.session.findUnique({
      where: { jti: payload.jti },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            displayName: true,
            isActive: true,
          },
        },
      },
    });

    if (!session || session.revokedAt) {
      throw new UnauthorizedException('Session revoked or expired');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session expired');
    }

    if (!session.user?.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const now = new Date();
    if (now.getTime() - session.lastActivityAt.getTime() > 60_000) {
      void this.prisma.session
        .update({
          where: { id: session.id },
          data: { lastActivityAt: now },
        })
        .catch(() => undefined);
    }

    let roles = payload.roles ?? [];
    let permissions = payload.permissions ?? [];

    // A request for a branch carries the rights held in that branch, not the union
    // of every branch in the token. A role with no organisation or branch applies everywhere, as
    // before; one scoped to another branch or organisation does not apply here. So a
    // Waiter in branch A who is a Supervisor in branch B is a Waiter in A, for the permission
    // guard and for the waiter-only rules alike. An unknown branch keeps the token's list: the
    // branch guard refuses it.
    const rawBranch = req?.headers?.['x-branch-id'];
    const branchId = typeof rawBranch === 'string' && rawBranch ? rawBranch : null;
    const orgId = branchId ? await this.orgOfBranch(branchId) : null;
    const scoped = !!(branchId && orgId);

    if (scoped) {
      // T19-D3: a request for a branch carries what the one resolver says is held there now:
      // roles inside their dates, extras, a stand-in's yes, removals, and nothing at all for a
      // person stopped or let go. Read on every request, so a change counts at the next press.
      const here = await rightsHere(this.prisma, payload.sub, {
        organizationId: orgId!,
        branchId: branchId!,
      });
      if (here.stopped === 'INACTIVE') throw new UnauthorizedException('User not found or inactive');
      roles = here.roles.map((r) => ({ id: r.id, name: r.name, level: r.level, jobRole: r.jobRole }));
      permissions = here.permissions;
    } else {
      // T19-D15: a request that names no branch is read live too, never from the token: the
      // roles held now (inside their dates, not put away), and nothing for a person let go or
      // stopped. Removals are per branch: the session's own branch's removals come off.
      const at = new Date();
      const emp = await this.prisma.employee.findUnique({
        where: { userId: payload.sub },
        select: { status: true },
      });
      const stopped = emp?.status === 'SUSPENDED' || emp?.status === 'TERMINATED';
      const authzUser = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          userRoles: {
            where: {
              AND: [
                { OR: [{ validFrom: null }, { validFrom: { lte: at } }] },
                { OR: [{ validTo: null }, { validTo: { gt: at } }] },
              ],
              role: { putAwayAt: null },
            },
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!authzUser || !authzUser.isActive) {
        throw new UnauthorizedException('User not found or inactive');
      }

      roles = authzUser.userRoles.map((ur) => ({
        id: ur.role.id,
        name: ur.role.name,
        level: ur.role.level,
        jobRole: ur.role.jobRole,
      }));
      permissions = [
        ...new Set(
          authzUser.userRoles.flatMap((ur) =>
            ur.role.rolePermissions.map((rp) => rp.permission.action),
          ),
        ),
      ];
      if (session.branchId) {
        const off = await this.prisma.personGrant.findMany({
          where: {
            userId: payload.sub,
            branchId: session.branchId,
            effect: 'REMOVE',
            status: 'ACTIVE',
            fromAt: { lte: at },
            OR: [{ untilAt: null }, { untilAt: { gt: at } }],
          },
          select: { key: true },
        });
        const gone = new Set(off.map((g) => g.key));
        permissions = permissions.filter((k) => !gone.has(k));
      }
      if (stopped) {
        roles = [];
        permissions = [];
      }
    }

    // Derive effective role level (highest)
    const roleLevelOrder = ['L1', 'L2', 'L3', 'L4', 'L5'];
    const highestRole = roles.reduce(
      (highest, role) => {
        const currentIndex = roleLevelOrder.indexOf(role.level);
        const highestIndex = roleLevelOrder.indexOf(highest.level);
        return currentIndex > highestIndex ? role : highest;
      },
      roles[0] || { level: 'L1' as const },
    );

    return {
      id: session.user.id,
      email: session.user.email,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
      displayName: session.user.displayName,
      isActive: session.user.isActive,
      roleLevel: highestRole.level,
      roles,
      permissions,
      sessionId: session.id,
      jti: payload.jti,
      sessionOrgId: session.orgId,
      sessionBranchId: session.branchId,
      session: {
        id: session.id,
        platform: session.platform,
        source: session.source,
        lastActivityAt: session.lastActivityAt,
        createdAt: session.createdAt,
      },
    };
  }
}
