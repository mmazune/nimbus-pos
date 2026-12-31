import { Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { BranchContextGuard, JwtAuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { OutboxService } from './outbox.service';

const ctxOf = (req: Request) => (req as any).branchContext;

/** T17 part 9: messages that did not arrive (B-ALR-007) and sending one again (B-ALR-008). */
@Controller('outbox-messages')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class OutboxController {
  constructor(private readonly outbox: OutboxService) {}

  @Get('failed')
  @Permissions('alerts:delivery:read')
  failed(@Req() req: Request) {
    return this.outbox.failed(ctxOf(req));
  }

  @Post(':id/retry')
  @HttpCode(200)
  @Permissions('alerts:delivery:retry')
  retry(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.outbox.retry(ctxOf(req), u.id, id);
  }
}
