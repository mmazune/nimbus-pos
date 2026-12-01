import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { IsIn, IsInt, IsOptional, Max, Min, ValidateIf } from 'class-validator';
import { JobRole, StockAvailabilityMode } from '@prisma/client';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { PrismaService } from '../../common/prisma';
import { availabilityView } from '../menu/availability-engine';
import { StockAvailabilityService } from './stock-availability.service';

export class SetStockModeDto {
  /** OFF, WARN or BLOCK for this item; null hands it back to the venue's setting. */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsIn(['OFF', 'WARN', 'BLOCK'])
  mode?: StockAvailabilityMode | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(999)
  lowServings?: number | null;
}

type Me = { id: string; permissions?: string[]; roles?: ({ jobRole?: JobRole | null } | null)[] };
const rolesOf = (u: Me) => (u.roles ?? []).map((r) => r?.jobRole).filter((r): r is JobRole => !!r);

/** T9 phase 2 — sold out from stock: modes, "We have it", the stock answer, count tasks. */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class StockAvailabilityController {
  constructor(
    private readonly availability: StockAvailabilityService,
    private readonly prisma: PrismaService,
  ) {}

  /** Every stock-tracked item: its availability with the stock reason merged in. */
  @Get('menu/availability/stock')
  @Permissions('pos:menu:read')
  async stockAnswers(@Req() req: Request) {
    const ctx = (req as any).branchContext;
    const items = await this.prisma.menuItem.findMany({
      where: { branchId: ctx.branchId, soldAs: { not: 'NOT_TRACKED' } },
      select: { id: true, name: true, station: true, availability: true },
      orderBy: { name: 'asc' },
    });
    const out = [];
    for (const it of items) {
      const s = await this.availability.answer(this.prisma, ctx, it.id);
      out.push({
        menuItemId: it.id,
        name: it.name,
        station: it.station,
        availability: this.availability.merge(availabilityView(it.availability), s),
      });
    }
    return { items: out };
  }

  @Put('menu/items/:id/stock-mode')
  @Permissions('pos:recipe:write')
  setMode(@Param('id') id: string, @Body() dto: SetStockModeDto, @Req() req: Request) {
    return this.availability.setItemMode((req as any).branchContext, id, dto);
  }

  @Post('menu/items/:id/we-have-it')
  @HttpCode(200)
  @Permissions('pos:menu:availability:write')
  weHaveIt(@Param('id') id: string, @CurrentUser() u: Me, @Req() req: Request) {
    return this.availability.weHaveIt(
      (req as any).branchContext,
      { id: u.id, roles: rolesOf(u) },
      id,
    );
  }

  @Get('stock/count-tasks')
  @Permissions('pos:stock:read')
  countTasks(@Query('status') status: string, @Req() req: Request) {
    const s = status === 'OPEN' || status === 'DONE' ? status : undefined;
    return this.availability.countTasks((req as any).branchContext, s);
  }
}
