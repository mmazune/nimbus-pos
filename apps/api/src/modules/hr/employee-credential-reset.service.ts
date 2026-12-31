import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../../common/prisma';
import { PasswordLifecycleService } from '../auth/password-lifecycle.service';
import { FrontlineStaffOnboardingService } from './frontline-staff-onboarding.service';
import { assertActorCoversTarget } from '../../common/auth/covers-target';

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Manager-facing credential reset over the employee detail panel.
 *
 * Sits on top of PasswordLifecycleService the same way
 * FrontlineStaffQuickPinService sits on top of QuickPinService: resolves
 * Employee -> User with the B3-F1 branch guard (cross-branch/missing employee
 * -> 404, never a 403 that would confirm the id exists elsewhere), then
 * delegates the actual token/session/audit work.
 *
 * PIN-only staff (no real password login — synthetic email) are rejected with
 * a 400 naming Quick-PIN reset as the correct tool. This feature never touches
 * Quick-PIN.
 */
@Injectable()
export class EmployeeCredentialResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordLifecycle: PasswordLifecycleService,
    private readonly outbox: OutboxService,
  ) {}

  private async loadEmployeeForBranch(
    employeeId: string,
    ctx: { organizationId: string; branchId: string },
  ) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });
    if (
      !employee ||
      employee.orgId !== ctx.organizationId ||
      !employee.branchId ||
      employee.branchId !== ctx.branchId
    ) {
      throw new NotFoundException('Employee not found');
    }
    if (!employee.userId) {
      throw new BadRequestException(
        'Employee has no linked User account; there is no credential to reset',
      );
    }
    return employee;
  }

  private async assertPasswordLoginAccount(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw new NotFoundException('Staff member not found or inactive');
    }
    const hasPasswordLogin = !FrontlineStaffOnboardingService.isSyntheticEmail(user.email);
    if (!hasPasswordLogin) {
      throw new BadRequestException(
        'This staff member has no password login (PIN-only account) — use Quick-PIN reset instead',
      );
    }
    return user;
  }

  async trigger(
    actorUserId: string,
    ctx: { organizationId: string; branchId: string },
    employeeId: string,
    meta: RequestMeta = {},
  ) {
    const employee = await this.loadEmployeeForBranch(employeeId, ctx);
    await this.assertPasswordLoginAccount(employee.userId!);
    // T17 part 3: the reset now mails its link: opening one needs every right the account holds
    // (it was checked only when the till spent it, which a mailed link never passes through).
    await assertActorCoversTarget(this.prisma, actorUserId, employee.userId!, ctx);

    return this.passwordLifecycle.adminForceReset(
      employee.userId!,
      { id: actorUserId, branchId: ctx.branchId },
      { ...meta, employeeId: employee.id },
    );
  }

  /**
   * T15 2b(c): the reset finished on a venue till of this branch, with the person there typing
   * the new password. Spends the person's live reset or first-login token (409 if none).
   */
  async completeOnTill(
    actorUserId: string,
    ctx: { organizationId: string; branchId: string },
    employeeId: string,
    newPassword: string,
    meta: RequestMeta & { deviceSessionId?: string | null } = {},
  ) {
    const employee = await this.loadEmployeeForBranch(employeeId, ctx);
    await this.assertPasswordLoginAccount(employee.userId!);
    await assertActorCoversTarget(this.prisma, actorUserId, employee.userId!, ctx);
    return this.passwordLifecycle.completeOnTill(
      employee.userId!,
      { id: actorUserId, branchId: ctx.branchId },
      newPassword,
      meta,
    );
  }

  /**
   * T17 part 3: the sign-in address of a person changes here only. Whoever changes it holds every
   * right the account holds (a manager who could move an accountant's address to his own mailbox
   * would get the next reset link). The change keeps when, by whom and the address before; the
   * address before is told; a reset in the next 24 hours goes to neither address unless the
   * person changed it themselves (PasswordLifecycleService.holdForNewAddress).
   */
  async changeAddress(
    actorUserId: string,
    ctx: { organizationId: string; branchId: string },
    employeeId: string,
    newEmail: string,
    meta: RequestMeta = {},
  ) {
    const employee = await this.loadEmployeeForBranch(employeeId, ctx);
    const user = await this.assertPasswordLoginAccount(employee.userId!);
    await assertActorCoversTarget(this.prisma, actorUserId, user.id, ctx);
    const email = newEmail.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('That is not an address');
    if (email === user.email) return { ok: true, userId: user.id, changed: false };
    if (await this.prisma.user.findUnique({ where: { email } }))
      throw new ConflictException('Another account signs in with that address');
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { email, emailChangedAt: now, emailChangedById: actorUserId, previousEmail: user.email },
      });
      await tx.employee.update({ where: { id: employee.id }, data: { email } });
      await this.outbox.write(tx, {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        channel: 'EMAIL',
        kind: 'NOTICE',
        to: user.email,
        subject: 'The address of your Nimbus account was changed',
        body:
          'The address you sign in to Nimbus with was changed to another one. ' +
          (actorUserId === user.id
            ? 'You changed it yourself. '
            : 'Somebody at your venue changed it; no new password will be mailed to the new address for a day. ') +
          'If this was not meant, tell the owner of your venue.',
        key: `address-changed:${user.id}:${now.toISOString()}`,
        source: { type: 'User', id: user.id },
        createdById: actorUserId,
      });
      await tx.auditLog.create({
        data: {
          actorUserId,
          action: 'ACCOUNT_ADDRESS_CHANGED',
          entityType: 'User',
          entityId: user.id,
          // The addresses are not on the trail (the old one is told by mail; the new one is the account's).
          metadata: { employeeId: employee.id, branchId: ctx.branchId, byOwnerOfAccount: actorUserId === user.id },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
        },
      });
    });
    return { ok: true, userId: user.id, changed: true, resetMailHeldUntil: actorUserId === user.id ? null : new Date(now.getTime() + 86_400_000) };
  }

  async getStatus(ctx: { organizationId: string; branchId: string }, employeeId: string) {
    const employee = await this.loadEmployeeForBranch(employeeId, ctx);
    await this.assertPasswordLoginAccount(employee.userId!);
    return this.passwordLifecycle.getForceResetStatus(employee.userId!);
  }
}
