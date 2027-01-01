import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { clock } from '../../common/clock';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { GrantsService, Refused } from './grants.service';
import { RightsLog } from './rights-log';

type Ctx = { organizationId: string; branchId: string };
type Tx = Prisma.TransactionClient;

export const STOP_KEY = 'pos:people:stop';

/**
 * T19 part 7 (S-36, S-47): a person stopped, let go, a role ended or a right taken back. The
 * rights are read live on every request (rights-here), so the next press is refused; stopping or
 * letting go also ends every open sign-in at once. What they held tonight goes to the supervisor
 * on shift (else a manager on shift, else the one who stopped them), who is told.
 */
@Injectable()
export class PeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly grants: GrantsService,
    private readonly log: RightsLog,
  ) {}

  /** Who takes over tonight: the supervisor on shift, else a manager on shift, else the actor. */
  async takerOver(db: Tx | PrismaService, ctx: Ctx, exceptId: string, actorId: string) {
    const shifts = await (db as Tx).shift.findMany({
      where: { branchId: ctx.branchId, status: 'OPEN', NOT: { openedById: exceptId } },
      select: { openedById: true },
      orderBy: { openedAt: 'asc' },
    });
    let manager: string | null = null;
    for (const s of shifts) {
      const r = await rightsHere(db, s.openedById, ctx);
      if (r.jobRoles.includes('SUPERVISOR')) return s.openedById;
      if (!manager && r.jobRoles.includes('MANAGER')) manager = s.openedById;
    }
    return manager ?? actorId;
  }

  async stop(
    ctx: Ctx,
    actorId: string,
    userId: string,
    dto: { kind: 'STOP' | 'LET_GO'; why: string },
  ) {
    if (!dto.why?.trim()) throw new BadRequestException({ code: 'WHY', message: 'Say why' });
    if (actorId === userId) throw new Refused('TO_ONESELF', 'Nobody stops themselves');
    const [a, p] = await Promise.all([
      rightsHere(this.prisma, actorId, ctx),
      rightsHere(this.prisma, userId, ctx),
    ]);
    if (!a.permissions.includes(STOP_KEY)) throw new Refused('MAY_NOT', 'You may not stop people');
    if (!(bestLevel(a.jobRoles) < bestLevel(p.jobRoles)))
      throw new Refused('LEVEL', 'You stop only people below your own level (RS12)');
    await this.grants.assertNotLastOwner(this.prisma, ctx, userId);
    const member = await this.prisma.membership.findFirst({
      where: { userId, organizationId: ctx.organizationId },
    });
    if (!member) throw new NotFoundException('Not a person of this business');
    const at = clock.now();
    const status = dto.kind === 'LET_GO' ? 'TERMINATED' : 'SUSPENDED';
    const handed = await this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.findUnique({ where: { userId } });
      if (emp && emp.orgId === ctx.organizationId)
        await tx.employee.update({ where: { id: emp.id }, data: { status } });
      await tx.membership.updateMany({
        where: { userId, organizationId: ctx.organizationId, status: 'ACTIVE' },
        data: { status: 'SUSPENDED' },
      });
      // Every open sign-in ends now, on every device.
      const sessions = await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: {
          revokedAt: at,
          revokedById: actorId,
          revokedReason: dto.kind === 'LET_GO' ? 'let go' : 'stopped',
        },
      });
      const h = await this.handOver(tx, ctx, userId, actorId);
      await this.log.write(tx, ctx, {
        what: dto.kind === 'LET_GO' ? 'PERSON_LET_GO' : 'PERSON_STOPPED',
        actorId,
        forUserId: userId,
        after: {
          sessionsEnded: sessions.count,
          handedTo: h.to,
          bills: h.bills,
          asks: h.asks,
          tills: h.tills,
        },
        why: dto.why.trim(),
      });
      return { ...h, sessionsEnded: sessions.count };
    });
    await this.audit.log({
      actorUserId: actorId,
      action: dto.kind === 'LET_GO' ? 'PERSON_LET_GO' : 'PERSON_STOPPED',
      entityType: 'User',
      entityId: userId,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, handedTo: handed.to },
    });
    return handed;
  }

  /** Ends one role of a person now (a role changed): the next press reads without it. */
  async endRole(ctx: Ctx, actorId: string, userRoleId: string, why: string) {
    const ur = await this.prisma.userRole.findFirst({
      where: { id: userRoleId, OR: [{ orgId: ctx.organizationId }, { orgId: null }] },
      include: { role: true },
    });
    if (!ur) throw new NotFoundException('Not found');
    // T19-D18: an owner may step down from her own Owner role (RS27: never the last one);
    // every other change to one's own roles is refused (RS15).
    const stepsDown = ur.userId === actorId && ur.role.jobRole === 'OWNER';
    if (ur.userId === actorId && !stepsDown)
      throw new Refused('TO_ONESELF', 'Nobody changes their own roles (RS15)');
    const [a, p] = await Promise.all([
      rightsHere(this.prisma, actorId, ctx),
      rightsHere(this.prisma, ur.userId, ctx),
    ]);
    if (!a.permissions.includes('pos:perm:roles:assign'))
      throw new Refused('MAY_NOT', 'You may not change roles');
    if (!stepsDown && !(bestLevel(a.jobRoles) < bestLevel(p.jobRoles)))
      throw new Refused('LEVEL', 'Only below your own level (RS12)');
    if (ur.role.jobRole === 'OWNER')
      await this.grants.assertNotLastOwner(this.prisma, ctx, ur.userId);
    const at = clock.now();
    return this.prisma.$transaction(async (tx) => {
      await tx.userRole.update({ where: { id: ur.id }, data: { validTo: at } });
      const h = await this.handOver(tx, ctx, ur.userId, actorId, { onlyIfLosesTill: true });
      await this.log.write(tx, ctx, {
        what: 'ROLE_ENDED',
        actorId,
        forUserId: ur.userId,
        roleId: ur.roleId,
        before: { role: ur.role.name, validTo: ur.validTo?.toISOString() ?? null },
        after: { validTo: at.toISOString(), handedTo: h.to },
        why,
      });
      return { ended: ur.id, ...h };
    });
  }

  /** Tables, asks and till of tonight to the one who takes over; she is told. */
  async handOver(
    tx: Tx,
    ctx: Ctx,
    userId: string,
    actorId: string,
    o: { onlyIfLosesTill?: boolean } = {},
  ) {
    const to = await this.takerOver(tx, ctx, userId, actorId);
    const bills = await tx.order.findMany({
      where: { branchId: ctx.branchId, userId, status: { notIn: ['CLOSED', 'VOIDED'] } },
      select: { id: true, orderNumber: true },
    });
    if (!o.onlyIfLosesTill && bills.length)
      await tx.order.updateMany({
        where: { id: { in: bills.map((b) => b.id) } },
        data: { userId: to },
      });
    // Asks they made, and asks that climbed to them, are now the one's who takes over.
    const asks = await tx.approvalRequest.findMany({
      where: {
        branchId: ctx.branchId,
        status: 'PENDING',
        OR: [{ requestedById: userId }, { climbedToId: userId }],
      },
      select: { id: true, requestedById: true, payload: true },
    });
    for (const r of asks) {
      if (r.requestedById === userId) {
        const payload = { ...((r.payload as object) ?? {}), handedToId: to, handedFromId: userId };
        await tx.approvalRequest.update({ where: { id: r.id }, data: { payload } });
      } else await tx.approvalRequest.update({ where: { id: r.id }, data: { climbedToId: to } });
    }
    const tills = await tx.tillSession.findMany({
      where: { branchId: ctx.branchId, operatorUserId: userId, status: 'OPEN' },
      select: { id: true, tillCode: true, metadata: true },
    });
    for (const t of tills) {
      const metadata = {
        ...((t.metadata as object) ?? {}),
        handedToId: to,
        handedAt: clock.now().toISOString(),
      };
      await tx.tillSession.update({ where: { id: t.id }, data: { metadata } });
    }
    const n = bills.length + asks.length + tills.length;
    if (n > 0 && !o.onlyIfLosesTill) {
      await this.alerts.raise(tx, ctx, {
        kind: 'HANDED_TO_YOU',
        subjectType: 'User',
        subjectId: userId,
        summary: `Handed to you: ${bills.length} bills, ${asks.length} asks, ${tills.length} tills (count the till to take it over)`,
        payload: {
          to,
          from: userId,
          bills: bills.map((b) => b.id),
          asks: asks.map((a) => a.id),
          tills: tills.map((t) => t.id),
        },
      });
    }
    return { to, bills: bills.length, asks: asks.length, tills: tills.map((t) => t.id) };
  }
}
