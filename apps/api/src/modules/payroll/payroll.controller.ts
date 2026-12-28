import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { Request } from 'express';
import { PayrollService } from './payroll.service';
import {
  CreatePayComponentDto,
  CreatePayrollAdjustmentDto,
  BuildPayRunDto,
  ApprovePayRunDto,
  PayPayRunDto,
  ListPayRunsQueryDto,
} from './dto';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { WriteGuardService, WRITE_CATEGORY } from '../write-guard';
import { withholdPay } from './pay-privacy';

@Controller('payroll')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class PayrollController {
  constructor(
    private readonly payrollService: PayrollService,
    private readonly writeGuard: WriteGuardService,
  ) {}

  // ── Pay Components ──

  @Post('components')
  @Permissions('pos:payroll:components:create')
  async createPayComponent(
    @Body() dto: CreatePayComponentDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.payrollService.createPayComponent(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('components')
  @Permissions('pos:payroll:components:read')
  async listPayComponents(@Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.payrollService.listPayComponents(ctx);
  }

  // ── Payroll Adjustments ──

  @Post('adjustments')
  @Permissions('pos:payroll:adjustments:create')
  async createPayrollAdjustment(
    @Body() dto: CreatePayrollAdjustmentDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.payrollService.createPayrollAdjustment(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('adjustments')
  @Permissions('pos:payroll:adjustments:read')
  async listPayrollAdjustments(
    @Query('employeeId') employeeId: string,
    @Query('skip') skip: string,
    @Query('take') take: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const list = await this.payrollService.listPayrollAdjustments(ctx, {
      employeeId,
      skip: skip ? Number(skip) : undefined,
      take: take ? Number(take) : undefined,
    });
    // R29: who had an adjustment and of what kind, yes; how much, only with the payroll right.
    return withholdPay(list, 'adjustment', await this.payrollService.seesPay(ctx, user.id));
  }

  // ── Pay Runs ──

  @Post('runs/build')
  @Permissions('pos:payroll:runs:build')
  async buildPayRun(
    @Body() dto: BuildPayRunDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const run = await this.payrollService.buildPayRun(user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return withholdPay(run, 'run', await this.payrollService.seesPay(ctx, user.id));
  }

  @Patch('runs/:id/approve')
  @Permissions('pos:payroll:runs:approve')
  async approvePayRun(
    @Param('id') id: string,
    @Body() dto: ApprovePayRunDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const run = await this.payrollService.approvePayRun(user.id, ctx, id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return withholdPay(run, 'run', await this.payrollService.seesPay(ctx, user.id));
  }

  @Patch('runs/:id/pay')
  @Permissions('pos:payroll:runs:pay')
  async payPayRun(
    @Param('id') id: string,
    @Body() dto: PayPayRunDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const answer = await this.writeGuard.guard(
      {
        req,
        scope: 'payroll.runs.pay',
        routeMethod: 'PATCH',
        routePath: `/api/payroll/runs/${id}/pay`,
        category: WRITE_CATEGORY.ACCOUNTING,
        idempotencyMode: 'optional',
        fingerprintSource: { id, dto },
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
      },
      () =>
        this.payrollService.payPayRun(user.id, ctx, id, dto, {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        }),
    );
    // R29: withheld on the way out, so a replayed answer is withheld for its reader too.
    return withholdPay(answer, 'run', await this.payrollService.seesPay(ctx, user.id));
  }

  @Get('runs')
  @Permissions('pos:payroll:runs:read')
  async listPayRuns(
    @Query() query: ListPayRunsQueryDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const runs = await this.payrollService.listPayRuns(ctx, query);
    return withholdPay(runs, 'run', await this.payrollService.seesPay(ctx, user.id));
  }

  @Get('runs/:id')
  @Permissions('pos:payroll:runs:read')
  async getPayRun(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const run = await this.payrollService.getPayRun(ctx, id);
    return withholdPay(run, 'run', await this.payrollService.seesPay(ctx, user.id));
  }

  // ── Own pay slips (T6): any signed-in person, own slips only ──

  @Get('my-slips')
  async listOwnPaySlips(
    @Query('skip') skip: string,
    @Query('take') take: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.payrollService.listOwnPaySlips(ctx, user.id, {
      skip: skip ? Number(skip) : undefined,
      take: take ? Number(take) : undefined,
    });
  }

  @Get('my-slips/:id')
  async getOwnPaySlip(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.payrollService.getOwnPaySlip(ctx, user.id, id);
  }

  // ── Pay Slips ──

  @Get('slips')
  @Permissions('pos:payroll:slips:read')
  async listPaySlips(
    @Query('payRunId') payRunId: string,
    @Query('employeeId') employeeId: string,
    @Query('skip') skip: string,
    @Query('take') take: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const slips = await this.payrollService.listPaySlips(ctx, {
      payRunId,
      employeeId,
      skip: skip ? Number(skip) : undefined,
      take: take ? Number(take) : undefined,
    });
    return withholdPay(slips, 'slip', await this.payrollService.seesPay(ctx, user.id));
  }

  @Get('slips/:id')
  @Permissions('pos:payroll:slips:read')
  async getPaySlip(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    const slip = await this.payrollService.getPaySlip(ctx, id);
    return withholdPay(slip, 'slip', await this.payrollService.seesPay(ctx, user.id));
  }

  // ── Pay Slips (ROADMAP M30 canonical path aliases) ──

  @Get('payslips')
  @Permissions('pos:payroll:slips:read')
  async listPaySlipsAlias(
    @Query('payRunId') payRunId: string,
    @Query('employeeId') employeeId: string,
    @Query('skip') skip: string,
    @Query('take') take: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.listPaySlips(payRunId, employeeId, skip, take, user, req);
  }

  @Get('payslips/:id')
  @Permissions('pos:payroll:slips:read')
  async getPaySlipAlias(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.getPaySlip(id, user, req);
  }
}
