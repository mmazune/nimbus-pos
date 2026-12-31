import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { DayFlagKind } from '@prisma/client';
import { BranchContextGuard, JwtAuthGuard, PermissionGuard } from '../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../common/decorators';
import { PrismaService } from '../common/prisma';
import { rightsHere } from '../common/auth/rights-here';
import { filtersFrom } from './filters';
import { MeasuresService } from './measures.service';
import { DayFlagsService } from './day-flags.service';
import { TrailService, TrailQuery } from './trail.service';
import { RegistersService } from './registers.service';

const ctxOf = (req: Request) =>
  (req as any).branchContext as { organizationId: string; branchId: string };

class SetFlagDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  businessDay!: string;

  @IsIn(Object.values(DayFlagKind))
  kind!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;

  @IsOptional()
  @IsBoolean()
  everyBranch?: boolean;
}

/**
 * T17 parts 4, 8 and 9: the register of measures, the day flags, the one trail and the registers
 * of what went wrong and what is broken. Every figure a page shows comes from `GET /measures/:id`
 * (or from MeasuresService inside the API); its rows from `GET /measures/:id/rows`, same filters.
 */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class MeasuresController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly measures: MeasuresService,
    private readonly flags: DayFlagsService,
    private readonly trail: TrailService,
    private readonly registers: RegistersService,
  ) {}

  private async ctx(req: Request, userId: string) {
    const c = ctxOf(req);
    const r = await rightsHere(this.prisma, userId, c);
    const wholeCompany = r.jobRoles.some((j) => j === 'OWNER' || j === 'ACCOUNTANT');
    return { ...c, rights: r.permissions, wholeCompany };
  }

  @Get('measures')
  @Permissions('measures:read')
  list() {
    return { measures: this.measures.list() };
  }

  @Get('measures/:id')
  @Permissions('measures:read')
  async figure(
    @Param('id') id: string,
    @Query() q: Record<string, string>,
    @CurrentUser() u: { id: string },
    @Req() req: Request,
  ) {
    const ctx = await this.ctx(req, u.id);
    const f = filtersFrom(q, {
      branchId: ctx.branchId,
      today: await this.measures.today(ctx.organizationId),
    });
    return this.measures.figureOf(ctx, id, f, {
      compare: q.compare === '1' || q.compare === 'true',
    });
  }

  @Get('measures/:id/rows')
  @Permissions('measures:read')
  async rows(
    @Param('id') id: string,
    @Query() q: Record<string, string>,
    @CurrentUser() u: { id: string },
    @Req() req: Request,
  ) {
    const ctx = await this.ctx(req, u.id);
    const f = filtersFrom(q, {
      branchId: ctx.branchId,
      today: await this.measures.today(ctx.organizationId),
    });
    return this.measures.rowsFor(ctx, id, f, {
      limit: q.limit ? Number(q.limit) : undefined,
      offset: q.offset ? Number(q.offset) : undefined,
    });
  }

  @Get('day-flags')
  @Permissions('measures:read')
  async dayFlags(@Query('from') from: string, @Query('to') to: string, @Req() req: Request) {
    const ctx = ctxOf(req);
    const today = await this.measures.today(ctx.organizationId);
    return { flags: await this.flags.list(ctx, from ?? today, to ?? from ?? today) };
  }

  @Post('day-flags')
  @Permissions('day-flags:write')
  setFlag(@Body() dto: SetFlagDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.flags.set(ctxOf(req), u, dto);
  }

  @Post('day-flags/:id/put-away')
  @HttpCode(200)
  @Permissions('day-flags:write')
  putAway(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.flags.putAway(ctxOf(req), u, id);
  }

  @Get('trail')
  @Permissions('trail:read')
  async readTrail(
    @Query() q: TrailQuery & { format?: string },
    @CurrentUser() u: { id: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ctx = await this.ctx(req, u.id);
    if (q.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="trail.csv"');
      return this.trail.csv(ctx, ctx.rights, q);
    }
    return this.trail.read(ctx, ctx.rights, q);
  }

  /** Every record's own page asks for its own lines. */
  @Get('trail/records/:type/:id')
  @Permissions('trail:read')
  async recordTrail(
    @Param('type') type: string,
    @Param('id') id: string,
    @Query() q: TrailQuery,
    @CurrentUser() u: { id: string },
    @Req() req: Request,
  ) {
    const ctx = await this.ctx(req, u.id);
    return this.trail.read(ctx, ctx.rights, {
      ...q,
      recordType: type,
      recordId: id,
      branch: 'all',
    });
  }

  @Get('registers/went-wrong')
  @Permissions('registers:read')
  wentWrong(@Query('from') from: string, @Query('to') to: string, @Req() req: Request) {
    return this.registers.wentWrong(ctxOf(req), from, to);
  }

  @Get('registers/broken')
  @Header('Cache-Control', 'no-store')
  @Permissions('registers:read')
  broken(@Req() req: Request) {
    return this.registers.broken(ctxOf(req));
  }
}
