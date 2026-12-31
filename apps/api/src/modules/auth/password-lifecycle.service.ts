import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { ForgotPasswordDto, ResetPasswordDto, ForcePasswordChangeDto } from './dto';
import { NewMessage, OutboxService } from '../outbox/outbox.service';
import { linkToken, linkUrl } from '../../common/auth/message-links';

/** T17 part 3: a reset waits this long after an address changed by somebody else. */
export const ADDRESS_HOLD_MS = 24 * 60 * 60 * 1000;
const resetKey = (tokenId: string) => `reset:${tokenId}`;

/**
 * Password lifecycle.
 *  - forgotPassword (public)  → issues a single-use reset token
 *  - resetPassword (public)   → consumes a reset token + sets new password
 *  - forcePasswordChange (auth) → for must_change_password=true users on first login
 *
 * AdminForceReset / getForceResetStatus (auth) → Manager/Owner-triggered
 * credential reset. Design rationale: reuse of PasswordResetToken/FORCE_RESET_BY_ADMIN, the
 * delivery-channel gap, rate limits, session-invalidation timing.
 */
@Injectable()
export class PasswordLifecycleService {
  private readonly SALT_ROUNDS = 12;
  private readonly RESET_TTL_MINUTES = 60;
  private readonly FORCE_RESET_TTL_MINUTES = 30;
  private readonly FORCE_RESET_SUBJECT_LIMIT = 3;
  private readonly FORCE_RESET_SUBJECT_WINDOW_MS = 60 * 60 * 1000;
  private readonly FORCE_RESET_ACTOR_LIMIT = 20;
  private readonly FORCE_RESET_ACTOR_WINDOW_MS = 60 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  /** The reset mail's link, made at send time from the message key; null when the token is spent. */
  onModuleInit() {
    this.outbox.linker('PASSWORD_RESET', async (db, tokenId, key) => {
      const t = await (db as any).passwordResetToken.findUnique({ where: { id: tokenId } });
      if (!t || t.consumedAt || t.invalidatedAt || t.expiresAt < new Date()) return null;
      const token = linkToken('PASSWORD_RESET', key, tokenId);
      return this.hashToken(token) === t.tokenHash ? linkUrl('PASSWORD_RESET', token) : null;
    });
  }

  private hashToken(plaintext: string): string {
    return crypto.createHash('sha256').update(plaintext).digest('hex');
  }

  /** The venue a person's messages belong to: their first membership. */
  private async venueOf(userId: string) {
    const m = await this.prisma.membership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { organizationId: true, branchId: true },
    });
    return { orgId: m?.organizationId ?? null, branchId: m?.branchId ?? null };
  }

  /** The mail that carries a reset link to the account's own address. */
  private async resetMail(user: { id: string; email: string }, tokenId: string, key: string, minutes: number): Promise<NewMessage> {
    return {
      ...(await this.venueOf(user.id)),
      channel: 'EMAIL',
      kind: 'PASSWORD_RESET',
      to: user.email,
      subject: 'Your new Nimbus password',
      body:
        `Somebody asked for a new password for your Nimbus account. To choose one, open {{link}} ` +
        `within ${minutes} minutes. If it was not you, nothing changes and you can leave this mail.`,
      key,
      link: { kind: 'PASSWORD_RESET', subjectId: tokenId },
      source: { type: 'PasswordResetToken', id: tokenId },
    };
  }

  /**
   * T17 part 3: a reset is never mailed to an address changed in the last 24 hours by anyone but
   * its owner (whoever changed it could read the link). The address before is told instead, once
   * per change, and the trail says so. True when the link is held.
   */
  private async holdForNewAddress(
    user: { id: string; emailChangedAt: Date | null; emailChangedById: string | null; previousEmail: string | null },
    meta: { ipAddress?: string; userAgent?: string },
    now = new Date(),
  ): Promise<boolean> {
    if (
      !user.emailChangedAt ||
      user.emailChangedById === user.id ||
      now.getTime() - user.emailChangedAt.getTime() >= ADDRESS_HOLD_MS ||
      !user.previousEmail
    )
      return false;
    await this.outbox.write(this.prisma, {
      ...(await this.venueOf(user.id)),
      channel: 'EMAIL',
      kind: 'NOTICE',
      to: user.previousEmail,
      subject: 'A new password was asked for your Nimbus account',
      body:
        'Somebody asked for a new password for the Nimbus account that used this address. ' +
        'Its address was changed less than a day ago by somebody else, so no link was sent. ' +
        'If you did not ask for the change, tell the owner of your venue.',
      key: `reset-held:${user.id}:${user.emailChangedAt.toISOString()}`,
      source: { type: 'User', id: user.id },
    });
    // C-28-EXEMPT: PASSWORD_RESET_HELD_NEW_ADDRESS — the User model has no branch column.
    await this.audit.log({
      actorUserId: user.id,
      action: 'PASSWORD_RESET_HELD_NEW_ADDRESS',
      entityType: 'User',
      entityId: user.id,
      metadata: { changedAt: user.emailChangedAt.toISOString(), changedById: user.emailChangedById },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return true;
  }

  /**
   * POST /api/auth/forgot-password
   * Always returns 200 with the same shape regardless of whether the email
   * resolves — prevents account enumeration. The reset token is returned
   * inline ONLY in non-production for now (no email transport wired yet),
   * gated by NIMBUS_EXPOSE_RESET_TOKENS=true.
   */
  async forgotPassword(
    dto: ForgotPasswordDto,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Generic response — never disclose user existence
    const generic = {
      ok: true,
      message: 'If an account exists for that email, a password reset link has been issued.',
    };

    if (!user || !user.isActive) {
      // C-28-EXEMPT: PASSWORD_RESET_REQUESTED_UNKNOWN — User model has no branch_id column; no membership loaded.
      await this.audit.log({
        action: 'PASSWORD_RESET_REQUESTED_UNKNOWN',
        entityType: 'auth',
        metadata: { email, reason: 'user_not_found_or_inactive' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return generic;
    }

    // Invalidate any previous unconsumed FORGOT_PASSWORD tokens
    await this.prisma.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        purpose: 'FORGOT_PASSWORD',
        consumedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: new Date() },
    });

    // T17 part 3: a new address, changed by somebody else, gets no link (the old one is told).
    if (await this.holdForNewAddress(user, meta)) return generic;

    // The token is made from the message's own key (T17-D11): each try of the mail sends the same
    // link; only its hash is kept here; the link is filled in at send time and stored nowhere.
    const tokenId = crypto.randomUUID();
    const key = resetKey(tokenId);
    const tokenHash = this.hashToken(linkToken('PASSWORD_RESET', key, tokenId));
    const expiresAt = new Date(Date.now() + this.RESET_TTL_MINUTES * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.create({
        data: {
          id: tokenId,
          userId: user.id,
          tokenHash,
          purpose: 'FORGOT_PASSWORD',
          expiresAt,
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
      await this.outbox.write(tx, await this.resetMail(user, tokenId, key, 60));
    });

    // C-28-EXEMPT: PASSWORD_RESET_REQUESTED — same reason.
    await this.audit.log({
      actorUserId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      metadata: { email },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // T15 2b(c): this answer goes to whoever typed the email, so it never carries the token, on
    // any server, whatever NIMBUS_EXPOSE_RESET_TOKENS says. Until a mailer exists the token is
    // never delivered at all: a manager resets the password on a venue till with the person
    // there (completeOnTill below).
    return generic;
  }

  /**
   * POST /api/auth/reset-password
   * Public — consumes a single-use token issued by forgotPassword OR by an
   * admin via force-reset (purpose=FORCE_RESET_BY_ADMIN).
   */
  async resetPassword(
    dto: ResetPasswordDto,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ) {
    const tokenHash = this.hashToken(dto.resetToken);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record) {
      throw new NotFoundException('Reset token not found');
    }
    if (record.consumedAt) {
      throw new ConflictException('Reset token already used');
    }
    if (record.invalidatedAt) {
      throw new ConflictException('Reset token has been invalidated');
    }
    if (record.expiresAt < new Date()) {
      throw new ConflictException('Reset token has expired');
    }
    return this.spend(record, dto.newPassword, meta, {});
  }

  /** One live token spent: the new password set, the token used once, every session revoked. */
  private async spend(
    record: { id: string; userId: string; purpose: string },
    newPassword: string,
    meta: { ipAddress?: string; userAgent?: string },
    extra: Record<string, unknown>,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: record.userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User inactive or missing');
    }

    const passwordHash = await bcrypt.hash(newPassword, this.SALT_ROUNDS);

    await this.prisma.$transaction(async (tx) => {
      // Spent once even when two tills (or a till and a link) try at the same moment.
      const spent = await tx.passwordResetToken.updateMany({
        where: { id: record.id, consumedAt: null, invalidatedAt: null },
        data: { consumedAt: new Date() },
      });
      if (spent.count !== 1) throw new ConflictException('Reset token already used');
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, mustChangePassword: false },
      });
      // Defensive: revoke all active sessions so old tokens can't survive
      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    // C-28-EXEMPT: PASSWORD_RESET_COMPLETED — same reason.
    await this.audit.log({
      actorUserId: user.id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user.id,
      metadata: { purpose: record.purpose, ...extra },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ok: true,
      userId: user.id,
      email: user.email,
      nextStep: 'login',
    };
  }

  /**
   * POST /api/auth/force-password-change
   * For users flagged mustChangePassword=true (e.g. by an admin) who can
   * still log in but must rotate before continuing.
   */
  async forcePasswordChange(
    userId: string,
    dto: ForcePasswordChangeDto,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User inactive or missing');
    }

    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!ok) {
      // C-28-EXEMPT: FORCE_PASSWORD_CHANGE_FAILED — same reason.
      await this.audit.log({
        actorUserId: user.id,
        action: 'FORCE_PASSWORD_CHANGE_FAILED',
        entityType: 'User',
        entityId: user.id,
        metadata: { reason: 'invalid_current_password' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Current password is invalid');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must differ from current password');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, this.SALT_ROUNDS);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    });

    // C-28-EXEMPT: FORCE_PASSWORD_CHANGE_COMPLETED — same reason.
    await this.audit.log({
      actorUserId: user.id,
      action: 'FORCE_PASSWORD_CHANGE_COMPLETED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { ok: true, userId: user.id, mustChangePassword: false };
  }

  /**
   * Manager/Owner-triggered credential reset (CREDENTIAL_RESET.md).
   *
   * Generates a single-use PasswordResetToken (purpose=FORCE_RESET_BY_ADMIN,
   * 30-minute TTL), invalidates any previous live token for the same subject,
   * immediately revokes the subject's active sessions/refresh tokens (defense
   * against a suspected-compromised live session — consume() revokes them again
   * as defense-in-depth), and rate-limits per subject and per actor.
   *
   * The plaintext token is NEVER included in the return value in production —
   * `_devOnlyDeliveryPreview` exists only when NIMBUS_EXPOSE_RESET_TOKENS=true
   * AND NODE_ENV !== 'production', mirroring forgotPassword()'s own dev-only
   * echo. There is no email/SMS transport in this codebase (disclosed gap,
   * see CREDENTIAL_RESET.md §4) — this is the only place the plaintext can be
   * observed at all, and only for QA tooling, never for the Manager UI.
   */
  async adminForceReset(
    subjectUserId: string,
    actor: { id: string; branchId?: string | null },
    meta: { ipAddress?: string; userAgent?: string; employeeId?: string } = {},
  ): Promise<{
    ok: true;
    userId: string;
    expiresAt: Date;
    _devOnlyDeliveryPreview?: string;
  }> {
    const subject = await this.prisma.user.findUnique({ where: { id: subjectUserId } });
    if (!subject || !subject.isActive) {
      throw new NotFoundException('Staff member not found or inactive');
    }

    const now = new Date();
    const subjectWindowStart = new Date(now.getTime() - this.FORCE_RESET_SUBJECT_WINDOW_MS);
    const actorWindowStart = new Date(now.getTime() - this.FORCE_RESET_ACTOR_WINDOW_MS);

    const subjectCount = await this.prisma.passwordResetToken.count({
      where: {
        userId: subjectUserId,
        purpose: 'FORCE_RESET_BY_ADMIN',
        createdAt: { gte: subjectWindowStart },
      },
    });
    if (subjectCount >= this.FORCE_RESET_SUBJECT_LIMIT) {
      await this.auditRateLimited(actor, subjectUserId, meta, 'subject');
      throw new HttpException(
        'Too many resets requested for this staff member — try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const actorCount = await this.prisma.passwordResetToken.count({
      where: {
        purpose: 'FORCE_RESET_BY_ADMIN',
        createdAt: { gte: actorWindowStart },
        metadata: { path: ['triggeredByUserId'], equals: actor.id },
      },
    });
    if (actorCount >= this.FORCE_RESET_ACTOR_LIMIT) {
      await this.auditRateLimited(actor, subjectUserId, meta, 'actor');
      throw new HttpException(
        'Too many resets triggered by this account — try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Invalidate any previous unconsumed FORCE_RESET_BY_ADMIN token for this subject.
    await this.prisma.passwordResetToken.updateMany({
      where: {
        userId: subjectUserId,
        purpose: 'FORCE_RESET_BY_ADMIN',
        consumedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    // T17 part 3: the token comes from its mail's key, as the forgot-password one does. The link
    // goes to the person's own address, unless that address was changed in the last day by
    // somebody else: then it is spent on a venue till with the person there, as before.
    const tokenId = crypto.randomUUID();
    const key = resetKey(tokenId);
    const tokenHash = this.hashToken(linkToken('PASSWORD_RESET', key, tokenId));
    const expiresAt = new Date(now.getTime() + this.FORCE_RESET_TTL_MINUTES * 60 * 1000);
    const held = await this.holdForNewAddress(subject, meta, now);

    await this.prisma.$transaction(async (tx) => {
     await tx.passwordResetToken.create({
      data: {
        id: tokenId,
        userId: subjectUserId,
        tokenHash,
        purpose: 'FORCE_RESET_BY_ADMIN',
        expiresAt,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        metadata: {
          triggeredByUserId: actor.id,
          triggeredByBranchId: actor.branchId ?? null,
        },
      },
     });
     if (!held) await this.outbox.write(tx, await this.resetMail(subject, tokenId, key, this.FORCE_RESET_TTL_MINUTES));
    });

    // Immediate session kill — defense against a suspected-compromised live
    // session (resetPassword() repeats this at consume time; see
    // CREDENTIAL_RESET.md §6 for the disclosed old-password-still-works caveat).
    await this.prisma.session.updateMany({
      where: { userId: subjectUserId, revokedAt: null },
      data: { revokedAt: now },
    });
    await this.prisma.refreshToken.updateMany({
      where: { userId: subjectUserId, revokedAt: null },
      data: { revokedAt: now },
    });

    await this.audit.log({
      actorUserId: actor.id,
      action: 'CREDENTIAL_RESET_TRIGGERED',
      entityType: 'User',
      entityId: subjectUserId,
      metadata: {
        employeeId: meta.employeeId ?? null,
        branchId: actor.branchId ?? null,
        expiresAt: expiresAt.toISOString(),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // T15 2b(c): the token is never in the answer (it was, behind NIMBUS_EXPOSE_RESET_TOKENS).
    // It is spent on a venue till with the person present: completeOnTill.
    return { ok: true, userId: subjectUserId, expiresAt };
  }

  /**
   * T15 2b(c): the reset finished on a venue till, with the person standing there. The manager
   * (or owner) opens it on the till and the person types the new password themselves; it spends
   * the person's live admin-reset or first-login token, never one a caller presents. Same effects
   * as resetPassword: one use, sessions revoked, audited with who opened it on which till.
   */
  async completeOnTill(
    subjectUserId: string,
    actor: { id: string; branchId?: string | null },
    newPassword: string,
    meta: { ipAddress?: string; userAgent?: string; deviceSessionId?: string | null } = {},
  ) {
    const record = await this.prisma.passwordResetToken.findFirst({
      where: {
        userId: subjectUserId,
        purpose: { in: ['FORCE_RESET_BY_ADMIN', 'INVITATION_FIRST_LOGIN'] },
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) {
      throw new ConflictException({
        code: 'NO_LIVE_RESET',
        message: 'There is no reset waiting for this person: start one first',
      });
    }
    return this.spend(record, newPassword, meta, {
      onTill: true,
      openedBy: actor.id,
      branchId: actor.branchId ?? null,
      deviceSessionId: meta.deviceSessionId ?? null,
    });
  }

  /**
   * GET.../credential-reset status. Never returns a token value (there
   * is none to return — see adminForceReset's docblock).
   */
  async getForceResetStatus(subjectUserId: string) {
    const live = await this.prisma.passwordResetToken.findFirst({
      where: {
        userId: subjectUserId,
        purpose: 'FORCE_RESET_BY_ADMIN',
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: { expiresAt: true, createdAt: true },
    });

    return {
      userId: subjectUserId,
      pending: !!live,
      expiresAt: live?.expiresAt ?? null,
      triggeredAt: live?.createdAt ?? null,
    };
  }

  private async auditRateLimited(
    actor: { id: string; branchId?: string | null },
    subjectUserId: string,
    meta: { ipAddress?: string; userAgent?: string },
    scope: 'subject' | 'actor',
  ) {
    await this.audit.log({
      actorUserId: actor.id,
      action: 'CREDENTIAL_RESET_RATE_LIMITED',
      entityType: 'User',
      entityId: subjectUserId,
      metadata: { branchId: actor.branchId ?? null, scope },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}
