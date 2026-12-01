import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { Permissions, RequireBranchContext } from '../../common/decorators';
import { CostService } from './cost.service';

/**
 * T9 phase 3 — cost and margin (05 report 22). `pos:cost:read`: Owner, Manager and Accountant
 * only (rights-matrix.json); the accountant sees costs and stock and sells nothing.
 */
@Controller('cost')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class CostController {
  constructor(private readonly cost: CostService) {}

  @Get('items')
  @Permissions('pos:cost:read')
  items(@Req() req: Request) {
    return this.cost.items((req as any).branchContext);
  }

  @Get('items/:id')
  @Permissions('pos:cost:read')
  item(@Param('id') id: string, @Req() req: Request) {
    return this.cost.item((req as any).branchContext, id);
  }

  @Get('no-cost')
  @Permissions('pos:cost:read')
  noCost(@Req() req: Request) {
    return this.cost.noCost((req as any).branchContext);
  }
}
