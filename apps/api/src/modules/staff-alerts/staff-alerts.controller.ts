import { Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JobRole } from '@prisma/client';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, RequireBranchContext } from '../../common/decorators';
import { StaffAlertsService } from './staff-alerts.service';

type Me = { id: string; roles?: ({ jobRole?: JobRole | null } | null)[] };
const rolesOf = (u: Me) =>
  (u.roles ?? []).map((r) => r?.jobRole).filter((r): r is JobRole => !!r);

/**
 * T9 phase 2 — alerts read per person (04-alerts.md). Anyone signed in reads the alerts told to
 * their own roles; no key is needed because the audience is the role itself.
 */
@Controller('alerts')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class StaffAlertsController {
  constructor(private readonly alerts: StaffAlertsService) {}

  @Get('mine')
  mine(@CurrentUser() u: Me, @Req() req: Request) {
    return this.alerts.mine((req as any).branchContext, { id: u.id, roles: rolesOf(u) });
  }

  @Get('needs-you')
  needsYou(@CurrentUser() u: Me, @Req() req: Request) {
    return this.alerts.needsYou((req as any).branchContext, { id: u.id, roles: rolesOf(u) });
  }

  @Get('counts')
  counts(@CurrentUser() u: Me, @Req() req: Request) {
    return this.alerts.counts((req as any).branchContext, { id: u.id, roles: rolesOf(u) });
  }

  @Get('kinds')
  kinds() {
    return { kinds: this.alerts.kinds() };
  }

  @Post(':id/seen')
  @HttpCode(200)
  seen(@Param('id') id: string, @CurrentUser() u: Me, @Req() req: Request) {
    return this.alerts.seen((req as any).branchContext, { id: u.id, roles: rolesOf(u) }, id);
  }
}
