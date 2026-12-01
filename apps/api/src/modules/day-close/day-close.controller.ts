import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { DayCloseService } from './day-close.service';
import { REPORTS, ReportBookService } from '../stock/report-book.service';

export class CloseDayDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  day?: string;
}
export class ReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
export class WalkOutDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

type Me = { id: string; permissions?: string[] };
const ctx = (req: Request) => (req as any).branchContext;

/** T9 phase 4 — closing the day, its loose ends' ways out, and the report book (05-reports.md). */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class DayCloseController {
  constructor(
    private readonly days: DayCloseService,
    private readonly book: ReportBookService,
  ) {}

  @Get('day-close')
  @Permissions('pos:dash:manager:read')
  status(@Query('day') day: string, @Req() req: Request) {
    return this.days.status(ctx(req), day || undefined);
  }

  @Post('day-close')
  @HttpCode(200)
  @Permissions('pos:dash:manager:read')
  close(@Body() dto: CloseDayDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.days.close(ctx(req), { id: u.id, permissions: u.permissions ?? [] }, dto.day);
  }

  @Get('day-close/report')
  @Permissions('pos:approvals:answer-manager')
  dayReport(@Query('day') day: string, @Req() req: Request) {
    return this.days.report(ctx(req), day);
  }

  @Post('pos/orders/:id/carry-over')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  carryOver(
    @Param('id') id: string,
    @Body() dto: ReasonDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.days.carryOver(
      ctx(req),
      { id: u.id, permissions: u.permissions ?? [] },
      id,
      dto.reason,
    );
  }

  @Post('pos/orders/:id/walk-out')
  @HttpCode(200)
  @Permissions('pos:orders:read')
  walkOut(
    @Param('id') id: string,
    @Body() dto: WalkOutDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.days.walkOut(
      ctx(req),
      { id: u.id, permissions: u.permissions ?? [] },
      id,
      dto.reason,
    );
  }

  /** The 24 reports, each with the right that reads it. */
  @Get('report-book')
  list() {
    return this.book.list();
  }

  /** One report: ?from=YYYY-MM-DD&to=YYYY-MM-DD (business days), &format=csv for a download. */
  @Get('report-book/:key')
  async run(
    @Param('key') key: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('format') format: string,
    @Query('inventoryItemId') inventoryItemId: string,
    @CurrentUser() u: Me,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const meta = REPORTS.find((r) => r.key === key);
    if (meta && !(u.permissions ?? []).includes(meta.key2)) {
      throw new ForbiddenException({ code: 'NO_RIGHT', message: `This report needs ${meta.key2}` });
    }
    const a = await this.book.run(
      ctx(req),
      key,
      {
        from: from || undefined,
        to: to || undefined,
        inventoryItemId: inventoryItemId || undefined,
      },
      u.permissions ?? [],
    );
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${key}_${a.from}_${a.to}.csv"`);
      return this.book.toCsv(a);
    }
    return a;
  }
}
