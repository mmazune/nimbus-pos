import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { BranchContextGuard, JwtAuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { JobsService } from './jobs.service';

const ctxOf = (req: Request) => (req as any).branchContext;

/** T17 part 9: what runs by itself (C-GAP-025), and running it again (A-MSG-003 for the climb). */
@Controller('jobs')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  /** C-GAP-025: each job, when it last ran and how it ended, when it runs next. */
  @Get()
  @Permissions('jobs:read')
  list(@Req() req: Request) {
    return this.jobs.list(ctxOf(req));
  }

  /** Run it again, now, for this venue. A-MSG-003 is `POST /api/jobs/alerts.climb/runs`. */
  @Post(':code/runs')
  @Permissions('jobs:run')
  run(@Param('code') code: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.jobs.runNow(ctxOf(req), u.id, code);
  }
}
