import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { AcceptInvitationDto } from './dto';
import { assertActorCoversTarget } from '../../common/auth/covers-target';

/**
 * BG1 — Invitation lifecycle (accept-side).
 * Resend / revoke live in ClientOnboardingService alongside the create path.
 *
 * Token model: caller passes plaintext `inv_<hex>` token; we SHA-256 it and
 * look it up by token_hash. Tokens are single-use and 14d default expiry.
 */
@Injectable()
export class InvitationLifecycleService {
  private readonly SALT_ROUNDS = 12;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  static hashToken(plaintext: string): string {
    return crypto.createHash('sha256').update(plaintext).digest('hex');
  }

  /**
   * POST /api/auth/invitations/accept
   * Public endpoint — caller proves possession of the invitation token.
   * Sets the user's password and marks the invitation ACCEPTED.
   * Returns the user record + first-login hint (call /api/auth/login next).
   */
  async accept(dto: AcceptInvitationDto, meta: { ipAddress?: string; userAgent?: string } = {}) {
    const tokenHash = InvitationLifecycleService.hashToken(dto.invitationToken);
    const invitation = await this.prisma.invitation.findUnique({ where: { tokenHash } });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    return this.acceptRecord(invitation, dto, meta, {});
  }

  /**
   * T15 2b(c): POST /api/onboarding/invitations/:id/accept-on-till. Until a mailer exists no
   * answer carries an invitation token, so the invitation is accepted on a venue till: a manager
   * of the inviting organisation opens it there, and the invited person types their own password.
   * The same rules as accept(); audited with who opened it on which till.
   */
  async acceptOnTill(
    invitationId: string,
    actor: { id: string; organizationId: string },
    dto: { newPassword: string; firstName?: string; lastName?: string },
    meta: { ipAddress?: string; userAgent?: string; deviceSessionId?: string | null } = {},
  ) {
    const invitation = await this.prisma.invitation.findFirst({
      where: { id: invitationId, organizationId: actor.organizationId },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    // The one opening it on the till holds every right the invited account will have.
    const target =
      invitation.userId ??
      (await this.prisma.user.findUnique({ where: { email: invitation.email } }))?.id;
    if (!target) throw new NotFoundException('User attached to invitation no longer exists');
    await assertActorCoversTarget(
      this.prisma,
      actor.id,
      target,
      { organizationId: invitation.organizationId, branchId: invitation.branchId },
      [invitation.roleId],
    );
    return this.acceptRecord(invitation, dto, meta, {
      onTill: true,
      openedBy: actor.id,
      deviceSessionId: meta.deviceSessionId ?? null,
    });
  }

  private async acceptRecord(
    invitation: NonNullable<Awaited<ReturnType<PrismaService['invitation']['findUnique']>>>,
    dto: { newPassword: string; firstName?: string; lastName?: string },
    meta: { ipAddress?: string; userAgent?: string },
    extra: Record<string, unknown>,
  ) {

    if (invitation.status === 'ACCEPTED') {
      throw new ConflictException('Invitation already accepted');
    }
    if (invitation.status === 'REVOKED') {
      throw new ConflictException('Invitation has been revoked');
    }
    if (invitation.expiresAt < new Date() || invitation.status === 'EXPIRED') {
      // Mark expired if not already
      if (invitation.status !== 'EXPIRED') {
        await this.prisma.invitation.update({
          where: { id: invitation.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw new ConflictException('Invitation has expired');
    }

    // Resolve target user — invitation either pre-bound a user, or matches by email
    const user = invitation.userId
      ? await this.prisma.user.findUnique({ where: { id: invitation.userId } })
      : await this.prisma.user.findUnique({ where: { email: invitation.email } });

    if (!user) {
      throw new NotFoundException('User attached to invitation no longer exists');
    }

    // RT6 R23: an invitation sets a password only for an account it made itself that has
    // never been signed in to. An existing person invited by email keeps their own password
    // (the inviter holds the token, so the token must never be able to change it).
    const wasNewUser =
      (invitation.metadata as { wasNewUser?: boolean } | null)?.wasNewUser === true;
    const signedInBefore = (await this.prisma.session.count({ where: { userId: user.id } })) > 0;
    // T9 self-review: a person re-invited before ever signing in still sets their password —
    // any invitation that made this account counts, not only this one.
    const madeByAnInvitation =
      wasNewUser ||
      (await this.prisma.invitation.count({
        // T13 (RT9 F2): only an invitation of THIS organisation that made the account; another
        // organisation's invitation to it must never set its password (the R23 takeover).
        where: {
          userId: user.id,
          organizationId: invitation.organizationId,
          metadata: { path: ['wasNewUser'], equals: true },
        },
      })) > 0;
    const setsPassword = madeByAnInvitation && !signedInBefore;
    const passwordHash = setsPassword
      ? await bcrypt.hash(dto.newPassword, this.SALT_ROUNDS)
      : undefined;

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      // T15: accepted once, even from two places at the same moment.
      const taken = await tx.invitation.updateMany({
        where: { id: invitation.id, status: { notIn: ['ACCEPTED', 'REVOKED', 'EXPIRED'] } },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date(),
          acceptedById: user.id,
        },
      });
      if (taken.count !== 1) throw new ConflictException('Invitation already accepted');
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(passwordHash
            ? {
                passwordHash,
                mustChangePassword: false,
                isActive: true,
                ...(dto.firstName ? { firstName: dto.firstName } : {}),
                ...(dto.lastName ? { lastName: dto.lastName } : {}),
              }
            : {}),
        },
      });
      // Invalidate any outstanding INVITATION_FIRST_LOGIN tokens for this user
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          purpose: 'INVITATION_FIRST_LOGIN',
          consumedAt: null,
          invalidatedAt: null,
        },
        data: { invalidatedAt: new Date() },
      });
      return u;
    });

    await this.audit.log({
      actorUserId: user.id,
      action: 'INVITATION_ACCEPTED',
      entityType: 'Invitation',
      entityId: invitation.id,
      metadata: {
        email: invitation.email,
        organizationId: invitation.organizationId,
        branchId: invitation.branchId,
        ...extra,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ok: true,
      invitationId: invitation.id,
      userId: updatedUser.id,
      email: updatedUser.email,
      organizationId: invitation.organizationId,
      branchId: invitation.branchId,
      nextStep: 'login',
      passwordSet: setsPassword,
      loginHint:
        'Call POST /api/auth/login with email + new password. Then GET /api/auth/me resolves your active membership context.',
    };
  }
}
