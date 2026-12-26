import {
    Controller,
    Get,
    Post,
    Patch,
    Body,
    Param,
    Req,
    UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard, PermissionGuard } from '../../common/guards';
import { InvitationLifecycleService } from '../auth/invitation-lifecycle.service';

/** T15 2b(c): what the invited person types on the till. */
class AcceptOnTillDto {
    @IsString()
    @MinLength(8)
    @MaxLength(128)
    newPassword!: string;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    firstName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    lastName?: string;
}
import { Permissions, CurrentUser } from '../../common/decorators';
import { ClientOnboardingService } from './client-onboarding.service';
import {
    CreateOnboardingOrgDto,
    CreateOnboardingBranchDto,
    UpdateBusinessProfileDto,
    UpdateOnboardingSettingsDto,
    CreateOnboardingInvitationsDto,
    RevokeInvitationDto,
} from './dto';

@Controller('onboarding')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class ClientOnboardingController {
    constructor(
        private readonly onboardingService: ClientOnboardingService,
        private readonly invitations: InvitationLifecycleService,
    ) { }

    @Get('status')
    @Permissions('onboarding:read')
    async getStatus(@CurrentUser() user: { id: string }) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.getOnboardingStatus(ctx.organizationId);
    }

    @Post('organization')
    @Permissions('onboarding:write')
    async createOrganization(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateOnboardingOrgDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.createOrganization(ctx.organizationId, dto, user.id);
    }

    @Post('branches')
    @Permissions('onboarding:write')
    async createBranch(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateOnboardingBranchDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.createBranch(ctx.organizationId, dto, user.id);
    }

    @Patch('business-profile')
    @Permissions('onboarding:write')
    async updateBusinessProfile(
        @CurrentUser() user: { id: string },
        @Body() dto: UpdateBusinessProfileDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.updateBusinessProfile(ctx.organizationId, dto, user.id);
    }

    @Patch('settings')
    @Permissions('onboarding:write')
    async updateSettings(
        @CurrentUser() user: { id: string },
        @Body() dto: UpdateOnboardingSettingsDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.updateSettings(ctx.organizationId, dto, user.id);
    }

    @Post('invitations')
    @Permissions('onboarding:write')
    async createInvitations(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateOnboardingInvitationsDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.createInvitations(ctx.organizationId, dto, user.id);
    }

    // ── BG1: Resend / Revoke ──

    // B6 — read-only list, org-scoped, gated on the same permission as
    // resend/revoke (no new permission string). See client-onboarding.service.ts
    // listInvitations() docblock for why this was added.
    @Get('invitations')
    @Permissions('onboarding:invitation:write')
    async listInvitations(@CurrentUser() user: { id: string }) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.listInvitations(ctx.organizationId);
    }

    @Post('invitations/:id/resend')
    @Permissions('onboarding:invitation:write')
    async resendInvitation(
        @Param('id') invitationId: string,
        @CurrentUser() user: { id: string },
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.resendInvitation(
            ctx.organizationId,
            invitationId,
            user.id,
        );
    }

    /**
     * T15 2b(c): the invitation accepted on a venue till, with the invited person there typing
     * their own password. No answer of this API carries an invitation token until a mailer exists.
     */
    @Post('invitations/:id/accept-on-till')
    @Permissions('onboarding:invitation:write')
    async acceptOnTill(
        @Param('id') invitationId: string,
        @CurrentUser() user: { id: string },
        @Body() dto: AcceptOnTillDto,
        @Req() req: Request,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.invitations.acceptOnTill(
            invitationId,
            { id: user.id, organizationId: ctx.organizationId },
            dto,
            {
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'] as string | undefined,
                deviceSessionId: (req.headers['x-device-session-id'] as string | undefined) ?? null,
            },
        );
    }

    @Patch('invitations/:id/revoke')
    @Permissions('onboarding:invitation:write')
    async revokeInvitation(
        @Param('id') invitationId: string,
        @CurrentUser() user: { id: string },
        @Body() dto: RevokeInvitationDto,
    ) {
        const ctx = await this.onboardingService.resolveOrgContext(user.id);
        return this.onboardingService.revokeInvitation(
            ctx.organizationId,
            invitationId,
            user.id,
            dto.reason,
        );
    }
}
