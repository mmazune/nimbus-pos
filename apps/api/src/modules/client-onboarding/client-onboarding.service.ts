import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { BillingService } from '../billing/billing.service';
import { assertActorCoversTarget } from '../../common/auth/covers-target';
import { linkToken, linkUrl } from '../../common/auth/message-links';
import { NewMessage, OutboxService } from '../outbox/outbox.service';
import {
  CreateOnboardingOrgDto,
  CreateOnboardingBranchDto,
  UpdateBusinessProfileDto,
  UpdateOnboardingSettingsDto,
  CreateOnboardingInvitationsDto,
  OnboardingInvitationDto,
} from './dto';

const INVITATION_TTL_DAYS = 14;
function sha256(s: string): string {
  return crypto.createHash('sha256').update(s).digest('hex');
}

// Roles that the OWNER may invite during onboarding. Broader staff (Cashier,
// Waiter, Chef, etc.) are deliberately added LATER from inside the app /
// POS admin — NOT in this onboarding wizard.
const INVITABLE_ROLES_DURING_ONBOARDING = ['Manager', 'Accountant'];
/** A person with no account yet holds no rights: only the role they are invited to counts. */
const NOBODY = '__nobody__';

/** T17 part 3: each send of an invitation is its own mail, with its own key. */
const invitationKey = (invitationId: string, send: number) => `invitation:${invitationId}:${send}`;
function invitationMail(
  inv: { id: string; organizationId: string; branchId: string; email: string },
  key: string,
  byUserId: string,
): NewMessage {
  return {
    orgId: inv.organizationId,
    branchId: inv.branchId,
    channel: 'EMAIL',
    kind: 'INVITATION',
    to: inv.email,
    subject: 'You are invited to Nimbus',
    body:
      'You are invited to work in Nimbus. To choose your password and come in, open {{link}} ' +
      'within 14 days. If you did not expect this, you can leave this mail.',
    key,
    link: { kind: 'INVITATION', subjectId: inv.id },
    source: { type: 'Invitation', id: inv.id },
    createdById: byUserId,
  };
}

@Injectable()
export class ClientOnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly billing: BillingService,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * The invitation mail's link, made when it leaves from its own key. None when the invitation
   * is no longer waiting, has run out, or was sent again since (its token is not this mail's):
   * that mail is dropped, never sent with a dead or a live-for-someone-else link.
   */
  onModuleInit() {
    this.outbox.linker('INVITATION', async (db, invitationId, key) => {
      const inv = await (db as any).invitation.findUnique({ where: { id: invitationId } });
      if (!inv || inv.status !== 'PENDING' || inv.expiresAt < new Date()) return null;
      const token = linkToken('INVITATION', key, invitationId);
      return sha256(token) === inv.tokenHash ? linkUrl('INVITATION', token) : null;
    });
  }

  async resolveOrgContext(userId: string): Promise<{ organizationId: string }> {
    const membership = await this.prisma.membership.findFirst({
      where: { userId, status: 'ACTIVE' },
    });
    if (!membership) {
      throw new BadRequestException('No active membership found');
    }
    return { organizationId: membership.organizationId };
  }

  async getOnboardingStatus(orgId: string) {
    let progress = await this.prisma.onboardingProgress.findUnique({
      where: { orgId },
    });

    if (!progress) {
      progress = await this.prisma.onboardingProgress.create({
        data: { orgId },
      });
    }

    const steps = [
      { step: 'accountCreated', status: progress.accountCreated },
      { step: 'subscriptionPaid', status: progress.subscriptionPaid },
      { step: 'organizationCreated', status: progress.organizationCreated },
      { step: 'firstBranchCreated', status: progress.firstBranchCreated },
      { step: 'businessProfileDone', status: progress.businessProfileDone },
      { step: 'coreSettingsDone', status: progress.coreSettingsDone },
      { step: 'teamInvited', status: progress.teamInvited },
    ];

    const completedSteps = steps.filter((s) => s.status === 'COMPLETED').length;
    const totalSteps = steps.length;
    const isComplete = progress.completedAt !== null;

    return {
      orgId,
      steps,
      completedSteps,
      totalSteps,
      progressPercent: Math.round((completedSteps / totalSteps) * 100),
      isComplete,
      completedAt: progress.completedAt,
    };
  }

  async createOrganization(orgId: string, dto: CreateOnboardingOrgDto, userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({ where: { orgId } });

    if (progress?.organizationCreated === 'COMPLETED') {
      throw new ConflictException('Organization already created during onboarding');
    }

    // Update the org with provided details
    const org = await this.prisma.organization.update({
      where: { id: orgId },
      data: {
        name: dto.name,
        slug: dto.slug,
        legalName: dto.legalName,
        taxId: dto.taxId,
      },
    });

    await this.prisma.onboardingProgress.upsert({
      where: { orgId },
      update: { organizationCreated: 'COMPLETED' },
      create: { orgId, organizationCreated: 'COMPLETED' },
    });

    // C-28-EXEMPT: ONBOARDING_ORG_CREATED — fires before any branch exists (org creation precedes first branch creation).
    await this.audit.log({
      actorUserId: userId,
      action: 'ONBOARDING_ORG_CREATED',
      entityType: 'Organization',
      entityId: org.id,
      metadata: { slug: dto.slug },
    });

    await this.checkAutoComplete(orgId);

    return { organization: org, step: 'organizationCreated', status: 'COMPLETED' };
  }

  async createBranch(orgId: string, dto: CreateOnboardingBranchDto, userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({ where: { orgId } });

    if (progress?.firstBranchCreated === 'COMPLETED') {
      throw new ConflictException('First branch already created during onboarding');
    }

    // ── PLAN-CATALOG CORRECTION ──
    // Onboarding only ever creates the FIRST branch (Solo allows 1) — but
    // we still defer to the central plan-cap check so the rule lives in
    // exactly one place. If no subscription is attached yet (e.g. before
    // the SaaS PesaPal step), the cap check is skipped.
    const hasSubscription = await this.prisma.subscription.findUnique({ where: { orgId } });
    if (hasSubscription) {
      await this.billing.checkPlanLimit(orgId, 'BRANCH', userId);
    }

    const branch = await this.prisma.branch.create({
      data: {
        organizationId: orgId,
        name: dto.name,
        code: dto.code || dto.name.toUpperCase().replace(/\s+/g, '_').substring(0, 10),
        slug: dto.name.toLowerCase().replace(/\s+/g, '-'),
      },
    });

    await this.prisma.onboardingProgress.upsert({
      where: { orgId },
      update: { firstBranchCreated: 'COMPLETED' },
      create: { orgId, firstBranchCreated: 'COMPLETED' },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'ONBOARDING_BRANCH_CREATED',
      entityType: 'Branch',
      entityId: branch.id,
      metadata: {
        name: dto.name,
        // This used to omit branchId entirely, making the event
        // structurally invisible to the branch-scoped audit-timeline
        // endpoint (which unconditionally ANDs metadata.branchId = X-Branch-Id).
        branchId: branch.id,
      },
    });

    await this.checkAutoComplete(orgId);

    return { branch, step: 'firstBranchCreated', status: 'COMPLETED' };
  }

  async updateBusinessProfile(orgId: string, dto: UpdateBusinessProfileDto, userId: string) {
    await this.prisma.onboardingProgress.upsert({
      where: { orgId },
      update: { businessProfileDone: 'COMPLETED' },
      create: { orgId, businessProfileDone: 'COMPLETED' },
    });

    // C-28-EXEMPT: ONBOARDING_BUSINESS_PROFILE_UPDATED — org-level settings; Organization has no branch_id column.
    await this.audit.log({
      actorUserId: userId,
      action: 'ONBOARDING_BUSINESS_PROFILE_UPDATED',
      entityType: 'Organization',
      entityId: orgId,
      metadata: dto as unknown as Record<string, unknown>,
    });

    await this.checkAutoComplete(orgId);

    return { step: 'businessProfileDone', status: 'COMPLETED' };
  }

  async updateSettings(orgId: string, dto: UpdateOnboardingSettingsDto, userId: string) {
    await this.prisma.onboardingProgress.upsert({
      where: { orgId },
      update: { coreSettingsDone: 'COMPLETED' },
      create: { orgId, coreSettingsDone: 'COMPLETED' },
    });

    // C-28-EXEMPT: ONBOARDING_SETTINGS_UPDATED — same reason as ONBOARDING_BUSINESS_PROFILE_UPDATED above.
    await this.audit.log({
      actorUserId: userId,
      action: 'ONBOARDING_SETTINGS_UPDATED',
      entityType: 'Organization',
      entityId: orgId,
      metadata: dto as unknown as Record<string, unknown>,
    });

    await this.checkAutoComplete(orgId);

    return { step: 'coreSettingsDone', status: 'COMPLETED' };
  }

  async createInvitations(orgId: string, dto: CreateOnboardingInvitationsDto, userId: string) {
    if (!Array.isArray(dto.invitations) || dto.invitations.length === 0) {
      throw new BadRequestException('At least one invitation is required');
    }

    // Owner only invites the CORE TEAM here. Other staff (Cashier,
    // Waiter, Chef, etc.) are added later from inside the app, not as part
    // of onboarding.
    for (const inv of dto.invitations) {
      if (!INVITABLE_ROLES_DURING_ONBOARDING.includes(inv.roleName)) {
        throw new BadRequestException(
          `Role "${inv.roleName}" cannot be invited during onboarding. Allowed: ${INVITABLE_ROLES_DURING_ONBOARDING.join(', ')}. Other staff are added later from inside the app.`,
        );
      }
    }

    // Resolve target branch — onboarding only ever has one branch at this
    // point. We pin invited core-team members to that branch by default.
    const targetBranch = await this.prisma.branch.findFirst({
      where: { organizationId: orgId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
    });
    if (!targetBranch) {
      throw new BadRequestException(
        'Cannot invite team before the first branch is created. Complete the firstBranchCreated step first.',
      );
    }

    const results = [] as Array<{
      email: string;
      roleName: string;
      userId: string;
      membershipId: string;
      branchId: string;
      wasNewUser: boolean;
      invitationId: string;
      acceptOn: 'TILL';
      tempPassword: string | null;
      status: 'INVITED' | 'ALREADY_MEMBER';
      expiresAt: Date;
    }>;

    for (const inv of dto.invitations) {
      const result = await this.inviteOne(orgId, targetBranch.id, inv, userId);
      results.push(result);
    }

    await this.prisma.onboardingProgress.upsert({
      where: { orgId },
      update: { teamInvited: 'COMPLETED' },
      create: { orgId, teamInvited: 'COMPLETED' },
    });

    await this.audit.log({
      actorUserId: userId,
      action: 'ONBOARDING_INVITATIONS_SENT',
      entityType: 'Organization',
      entityId: orgId,
      metadata: {
        invitationCount: dto.invitations.length,
        invitedEmails: dto.invitations.map((i) => i.email),
        // This used to omit branchId entirely, making the event
        // structurally invisible to the branch-scoped audit-timeline
        // endpoint (which unconditionally ANDs metadata.branchId = X-Branch-Id).
        // targetBranch is already resolved above in this same method.
        branchId: targetBranch.id,
      },
    });

    await this.checkAutoComplete(orgId);

    return {
      step: 'teamInvited',
      status: 'COMPLETED',
      invited: results.length,
      invitations: results,
      firstLoginInstructions:
        'Invited users accept with the invitation token at POST /auth/invitations/accept and set their own password there; then they log in at POST /auth/login. GET /auth/me resolves their org/branch context (memberships array).',
    };
  }

  private async inviteOne(
    orgId: string,
    branchId: string,
    inv: OnboardingInvitationDto,
    actorUserId: string,
  ) {
    const role = await this.prisma.role.findFirst({ where: { name: inv.roleName, orgId: null } });
    if (!role) {
      throw new BadRequestException(`Role "${inv.roleName}" not found in system`);
    }

    const email = inv.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });

    // T17 part 3: with a mailer, an invitation is an account handed to whoever reads that
    // mailbox. Making one needs every right the account will have here: the rights it holds
    // already and the role it is invited to (a manager inviting an accountant at his own address
    // would get the pay right he never holds). Checked again when it is sent again.
    await assertActorCoversTarget(
      this.prisma,
      actorUserId,
      existing?.id ?? NOBODY,
      { organizationId: orgId, branchId },
      [role.id],
    );

    let user = existing;
    const tempPassword: string | null = null;
    let wasNewUser = false;

    if (!user) {
      // Nobody sets or sees another person's password. The account starts with a
      // random password nobody knows; the invitee sets their own when they accept the
      // invitation token (POST /api/auth/invitations/accept). tempPassword stays null.
      const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName: inv.firstName ?? '',
          lastName: inv.lastName ?? '',
          isActive: true,
        },
      });
      wasNewUser = true;

      // Bind UserRole so RBAC permissions resolve at first login.
      await this.prisma.userRole.create({
        data: { userId: user.id, roleId: role.id },
      });
    }

    // Idempotent membership upsert — re-invitations don't double-add.
    const existingMembership = await this.prisma.membership.findUnique({
      where: { userId_branchId: { userId: user.id, branchId } },
    });

    let membership = existingMembership;
    let membershipStatus: 'INVITED' | 'ALREADY_MEMBER' = 'INVITED';
    if (!membership) {
      membership = await this.prisma.membership.create({
        data: {
          userId: user.id,
          organizationId: orgId,
          branchId,
          roleId: role.id,
          isDefaultBranch: true,
          status: 'ACTIVE',
        },
      });
    } else {
      membershipStatus = 'ALREADY_MEMBER';
    }

    // Persist a tracked Invitation row so resend/revoke have a target.
    // The plaintext token is returned ONCE; only its SHA-256 hash is stored.
    // T17 part 3: the token is made from the invitation mail's own key (T17-D11); only its hash
    // is kept; the link is filled in when the mail leaves and is stored nowhere.
    const invitationId = crypto.randomUUID();
    const mailKey = invitationKey(invitationId, 0);
    const tokenHash = sha256(linkToken('INVITATION', mailKey, invitationId));
    const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);

    // If the user already had a PENDING invite for this email, mark it
    // EXPIRED so we always have a single live invite.
    await this.prisma.invitation.updateMany({
      where: {
        organizationId: orgId,
        email,
        status: 'PENDING',
      },
      data: { status: 'EXPIRED' },
    });

    const invitation = await this.prisma.$transaction(async (tx) => {
     const made = await tx.invitation.create({
      data: {
        id: invitationId,
        organizationId: orgId,
        branchId,
        roleId: role.id,
        email,
        firstName: inv.firstName ?? null,
        lastName: inv.lastName ?? null,
        tokenHash,
        status: 'PENDING',
        expiresAt,
        invitedById: actorUserId,
        membershipId: membership.id,
        userId: user.id,
        metadata: { roleName: inv.roleName, wasNewUser },
      },
     });
     await this.outbox.write(tx, invitationMail(made, mailKey, actorUserId));
     return made;
    });

    await this.audit.log({
      actorUserId,
      action: 'ONBOARDING_INVITATION_CREATED',
      entityType: 'Invitation',
      entityId: invitation.id,
      metadata: {
        email,
        roleName: inv.roleName,
        branchId,
        wasNewUser,
        membershipStatus,
        membershipId: membership.id,
      },
    });

    return {
      email,
      roleName: inv.roleName,
      userId: user.id,
      membershipId: membership.id,
      branchId,
      wasNewUser,
      invitationId: invitation.id,
      // T15 2b(c): the token is never in an answer (it went to whoever created the invitation,
      // not to the person invited). Until a mailer exists it is accepted on a venue till:
      // POST /api/onboarding/invitations/:id/accept-on-till.
      acceptOn: 'TILL' as const,
      tempPassword,
      status: membershipStatus,
      expiresAt,
    };
  }

  // ── Resend / Revoke ──

  /**
   * POST /api/onboarding/invitations/:id/resend
   * Rotates the invitation token, extends expiry, increments resendCount,
   * keeps the same membership/user. Returns the new plaintext token ONCE.
   */
  async resendInvitation(orgId: string, invitationId: string, actorUserId: string) {
    const inv = await this.prisma.invitation.findUnique({
      where: { id: invitationId },
    });
    if (!inv) throw new NotFoundException('Invitation not found');
    if (inv.organizationId !== orgId) {
      throw new ForbiddenException('Invitation belongs to a different organization');
    }
    if (inv.status === 'ACCEPTED') {
      throw new ConflictException('Invitation already accepted');
    }
    if (inv.status === 'REVOKED') {
      throw new ConflictException('Invitation has been revoked');
    }
    // T17 part 3: sending it again hands the account over again: the same check as making it.
    await assertActorCoversTarget(
      this.prisma,
      actorUserId,
      inv.userId ?? NOBODY,
      { organizationId: orgId, branchId: inv.branchId },
      [inv.roleId],
    );

    // A new mail with its own key (the count of sends in it): a new token, so the old link dies;
    // the mail before, if it still waits, never leaves (its link is no longer live).
    const mailKey = invitationKey(invitationId, inv.resendCount + 1);
    const tokenHash = sha256(linkToken('INVITATION', mailKey, invitationId));
    const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.invitation.update({
        where: { id: invitationId },
        data: {
          tokenHash,
          status: 'PENDING',
          expiresAt,
          resendCount: { increment: 1 },
          lastResentAt: new Date(),
        },
      });
      await this.outbox.write(tx, invitationMail(u, mailKey, actorUserId));
      return u;
    });

    await this.audit.log({
      actorUserId,
      action: 'ONBOARDING_INVITATION_RESENT',
      entityType: 'Invitation',
      entityId: invitationId,
      metadata: {
        email: inv.email,
        resendCount: updated.resendCount,
        // This used to omit branchId entirely, making the event
        // structurally invisible to the branch-scoped audit-timeline
        // endpoint (which unconditionally ANDs metadata.branchId = X-Branch-Id).
        // inv is already loaded above in this same method (Invitation.branchId
        // is a required, non-null column).
        branchId: inv.branchId,
      },
    });

    return {
      ok: true,
      invitationId,
      email: inv.email,
      // T15 2b(c): a new token was made (the old one no longer works), and it is not shown.
      acceptOn: 'TILL' as const,
      expiresAt,
      resendCount: updated.resendCount,
    };
  }

  /**
   * PATCH /api/onboarding/invitations/:id/revoke
   */
  async revokeInvitation(
    orgId: string,
    invitationId: string,
    actorUserId: string,
    reason?: string,
  ) {
    const inv = await this.prisma.invitation.findUnique({
      where: { id: invitationId },
    });
    if (!inv) throw new NotFoundException('Invitation not found');
    if (inv.organizationId !== orgId) {
      throw new ForbiddenException('Invitation belongs to a different organization');
    }
    if (inv.status === 'ACCEPTED') {
      throw new ConflictException('Invitation already accepted — cannot revoke');
    }
    if (inv.status === 'REVOKED') {
      // Idempotent: already revoked
      return {
        ok: true,
        invitationId,
        status: 'REVOKED',
        alreadyRevoked: true,
      };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.invitation.update({
        where: { id: invitationId },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedById: actorUserId,
          revokedReason: reason ?? null,
        },
      });
      // Its mail, if it still waits, never leaves.
      await this.outbox.drop(tx, { kind: 'INVITATION', subjectId: invitationId }, 'the invitation was revoked');
    });

    await this.audit.log({
      actorUserId,
      action: 'ONBOARDING_INVITATION_REVOKED',
      entityType: 'Invitation',
      entityId: invitationId,
      metadata: {
        email: inv.email,
        reason: reason ?? null,
        // This used to omit branchId entirely, making the event
        // structurally invisible to the branch-scoped audit-timeline
        // endpoint (which unconditionally ANDs metadata.branchId = X-Branch-Id).
        // inv is already loaded above in this same method (Invitation.branchId
        // is a required, non-null column).
        branchId: inv.branchId,
      },
    });

    return {
      ok: true,
      invitationId,
      status: 'REVOKED' as const,
    };
  }

  /**
   * GET /api/onboarding/invitations
   *
   * Added because Manager holds `onboarding:invitation:write` (resend/revoke)
   * but had no way to discover an invitation's id: there was no list endpoint, and
   * Manager cannot call `POST /onboarding/invitations` (gated on `onboarding:write`,
   * Owner-only), so it never sees a creation response either. Read-only, org-scoped
   * (Invitation has no detail route, matching the PC-06 bare-array precedent used
   * elsewhere in this codebase for list-only entities) — never returns `tokenHash`.
   */
  async listInvitations(orgId: string) {
    const rows = await this.prisma.invitation.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        organizationId: true,
        branchId: true,
        roleId: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        acceptedById: true,
        revokedAt: true,
        revokedById: true,
        revokedReason: true,
        resendCount: true,
        lastResentAt: true,
        invitedById: true,
        membershipId: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    // Each row names its role, so the invitations screen says "Accountant", not an id.
    const roleIds = [...new Set(rows.map((r) => r.roleId))];
    const roles = roleIds.length
      ? await this.prisma.role.findMany({
          where: { id: { in: roleIds } },
          select: { id: true, name: true },
        })
      : [];
    const roleName = new Map(roles.map((r) => [r.id, r.name]));
    return rows.map((r) => ({ ...r, roleName: roleName.get(r.roleId) ?? null }));
  }

  private async checkAutoComplete(orgId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({ where: { orgId } });
    if (!progress) return;

    const allDone =
      progress.accountCreated === 'COMPLETED' &&
      progress.subscriptionPaid === 'COMPLETED' &&
      progress.organizationCreated === 'COMPLETED' &&
      progress.firstBranchCreated === 'COMPLETED' &&
      progress.businessProfileDone === 'COMPLETED' &&
      progress.coreSettingsDone === 'COMPLETED' &&
      progress.teamInvited === 'COMPLETED';

    if (allDone && !progress.completedAt) {
      await this.prisma.onboardingProgress.update({
        where: { orgId },
        data: { completedAt: new Date() },
      });
    }
  }
}
