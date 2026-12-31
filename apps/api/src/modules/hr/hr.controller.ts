import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
} from '@nestjs/common';
import { Request } from 'express';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { HrService } from './hr.service';
import { FrontlineStaffOnboardingService } from './frontline-staff-onboarding.service';
import { FrontlineStaffQuickPinService } from './frontline-staff-quick-pin.service';
import { EmployeeCredentialResetService } from './employee-credential-reset.service';
import {
  CreateEmployeeDto,
  UpdateEmployeeDto,
  ListEmployeesQueryDto,
  CreateContractDto,
  ListContractsQueryDto,
  CreatePositionDto,
  CreateCompensationProfileDto,
  FrontlineStaffOnboardDto,
  FrontlineQuickPinResetDto,
} from './dto';
import { resolveEmployeeView } from './employee-projection';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';

/** T15 2b(c): what the person types on the till. Declared before the controller that reads it. */
class CompleteOnTillDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

/** T17 part 3: the new sign-in address. */
class ChangeAddressDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

@Controller('hr')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class HrController {
  constructor(
    private readonly hrService: HrService,
    private readonly frontlineOnboarding: FrontlineStaffOnboardingService,
    private readonly frontlineQuickPin: FrontlineStaffQuickPinService,
    private readonly employeeCredentialReset: EmployeeCredentialResetService,
  ) {}

  // ── Employees ──

  @Post('employees')
  @Permissions('pos:hr:employees:create')
  async createEmployee(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.createEmployee(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // C-02 (NG-02 / MP0-01): both employee reads default to the SAFE projection — no
  // compensation, no date of birth / address / emergency contact / private HR notes.
  // `?view=full` restores the historical payload and is gated by the existing
  // compensation-grade permission (see employee-projection.ts).

  @Get('employees')
  @Permissions('pos:hr:employees:read')
  async listEmployees(
    @Query() query: ListEmployeesQueryDto,
    @CurrentUser() user: { permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const view = resolveEmployeeView(query.view, user?.permissions);
    return this.hrService.listEmployees(ctx, query, view);
  }

  @Get('employees/:id')
  @Permissions('pos:hr:employees:read')
  async getEmployee(
    @Param('id') id: string,
    @Query('view') view: string | undefined,
    @CurrentUser() user: { permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.getEmployee(ctx, id, resolveEmployeeView(view, user?.permissions));
  }

  @Patch('employees/:id')
  @Permissions('pos:hr:employees:update')
  async updateEmployee(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.updateEmployee(user.id, ctx, id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // ── Contracts ──

  @Post('contracts')
  @Permissions('pos:hr:contracts:create')
  async createContract(
    @Body() dto: CreateContractDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.createContract(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('contracts')
  @Permissions('pos:hr:contracts:read')
  async listContracts(
    @Query() query: ListContractsQueryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    // The salary on a contract is compensation; only pos:hr:compensation:read sees it.
    return this.hrService.listContracts(
      ctx,
      query,
      (user.permissions ?? []).includes('pos:hr:compensation:read'),
    );
  }

  // ── Positions ──

  @Post('positions')
  @Permissions('pos:hr:positions:create')
  async createPosition(
    @Body() dto: CreatePositionDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.createPosition(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('positions')
  @Permissions('pos:hr:positions:read')
  async listPositions(@Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.hrService.listPositions(ctx);
  }

  // ── Compensation Profiles ──

  @Post('compensation-profiles')
  @Permissions('pos:hr:compensation:create')
  async createCompensationProfile(
    @Body() dto: CreateCompensationProfileDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.hrService.createCompensationProfile(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('compensation-profiles')
  @Permissions('pos:hr:compensation:read')
  async listCompensationProfiles(@Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.hrService.listCompensationProfiles(ctx);
  }

  // ── Frontline Staff One-Call Onboarding ──

  @Post('frontline-staff/onboard')
  @Permissions('hr:frontline-staff:create')
  @HttpCode(201)
  async onboardFrontlineStaff(
    @Body() dto: FrontlineStaffOnboardDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.frontlineOnboarding.onboard(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // ── Frontline Staff Quick PIN Admin (manager-facing) ──

  @Get('frontline-staff/:id/quick-pin-status')
  @Permissions('auth:quick-pin:read')
  async frontlineQuickPinStatus(
    @Param('id') employeeId: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.frontlineQuickPin.getStatus(user.id, ctx, employeeId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Post('frontline-staff/:id/quick-pin/reset')
  @Permissions('auth:quick-pin:write')
  @HttpCode(200)
  async frontlineQuickPinReset(
    @Param('id') employeeId: string,
    @Body() dto: FrontlineQuickPinResetDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.frontlineQuickPin.reset(user.id, ctx, employeeId, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Patch('frontline-staff/:id/quick-pin/disable')
  @Permissions('auth:quick-pin:write')
  @HttpCode(200)
  async frontlineQuickPinDisable(
    @Param('id') employeeId: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.frontlineQuickPin.disable(user.id, ctx, employeeId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Patch('frontline-staff/:id/quick-pin/enable')
  @Permissions('auth:quick-pin:write')
  @HttpCode(200)
  async frontlineQuickPinEnable(
    @Param('id') employeeId: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.frontlineQuickPin.enable(user.id, ctx, employeeId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // ── Manager-facing credential (password) reset ──
  // Password-login accounts
  // only (Manager/Accountant, or any staff with a real email login) — PIN-only
  // staff are rejected with a 400 pointing at Quick-PIN reset above.

  @Get('employees/:id/credential-reset')
  @Permissions('auth:credential-reset:read')
  async employeeCredentialResetStatus(@Param('id') employeeId: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.employeeCredentialReset.getStatus(ctx, employeeId);
  }

  @Post('employees/:id/credential-reset')
  @Permissions('auth:credential-reset:write')
  @HttpCode(200)
  async employeeCredentialResetTrigger(
    @Param('id') employeeId: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.employeeCredentialReset.trigger(user.id, ctx, employeeId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /** T17 part 3: the sign-in address changes here only (covers-target; the old address is told). */
  @Post('employees/:id/email')
  @Permissions('auth:credential-reset:write')
  @HttpCode(200)
  async employeeChangeAddress(
    @Param('id') employeeId: string,
    @Body() dto: ChangeAddressDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.employeeCredentialReset.changeAddress(user.id, ctx, employeeId, dto.email, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /** T15 2b(c): the reset (or first password) finished on a venue till, the person present. */
  @Post('employees/:id/credential-reset/complete-on-till')
  @Permissions('auth:credential-reset:write')
  @HttpCode(200)
  async employeeCredentialResetOnTill(
    @Param('id') employeeId: string,
    @Body() dto: CompleteOnTillDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.employeeCredentialReset.completeOnTill(user.id, ctx, employeeId, dto.newPassword, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      deviceSessionId: (req.headers['x-device-session-id'] as string | undefined) ?? null,
    });
  }
}
