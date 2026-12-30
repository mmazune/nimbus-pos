import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { BooksChartService } from './books-chart.service';
import { BooksPeriodsService } from './books-periods.service';
import { EditAccountDto, MakeYearDto, MergeDto, PutAwayDto, ReasonDto } from './dto';
import { BooksCtx } from './company';
import { BooksJournalsService } from './books-journals.service';
import { CreateJournalEntryDto } from '../ledger/dto';

const ctxOf = (req: Request): BooksCtx => (req as any).branchContext;

/**
 * L1: the floor of the books. The acts of actions.json with run L1, served under /api/accounting
 * (L1-D2), and the acts the parts need (years, months, reading, the first day).
 */
@Controller('accounting')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class BooksController {
  constructor(
    private readonly chart: BooksChartService,
    private readonly periods: BooksPeriodsService,
    private readonly journals: BooksJournalsService,
  ) {}

  // ── Part 1: the chart ──

  /** B-COA-002 */
  @Post('accounts/ready-list')
  @Permissions('pos:accounting:accounts:create')
  readyList(@CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.chart.readyList(user.id, ctxOf(req));
  }

  /** B-COA-004 */
  @Patch('accounts/:id')
  @Permissions('accounting:accounts:edit')
  edit(@Param('id') id: string, @Body() dto: EditAccountDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.chart.edit(user.id, ctxOf(req), id, dto);
  }

  /** B-COA-005 */
  @Post('accounts/:id/put-away')
  @Permissions('accounting:accounts:edit')
  putAway(@Param('id') id: string, @Body() dto: PutAwayDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.chart.putAway(user.id, ctxOf(req), id, true, dto.reason);
  }

  /** B-COA-005, the other way round */
  @Post('accounts/:id/bring-back')
  @Permissions('accounting:accounts:edit')
  bringBack(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.chart.putAway(user.id, ctxOf(req), id, false);
  }

  /** B-COA-006 */
  @Post('accounts/:id/merge')
  @Permissions('accounting:accounts:edit')
  merge(@Param('id') id: string, @Body() dto: MergeDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.merge(user.id, ctxOf(req), id, dto);
  }

  // ── Part 4: entries by hand (writing and turning back: POST journals, journals/:id/reverse) ──

  /** B-JRN-004 */
  @Post('journals/:id/post')
  @Permissions('pos:accounting:journals:create')
  post(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.post(user.id, ctxOf(req), id);
  }

  /** B-JRN-005 */
  @Post('journals/:id/approve')
  @Permissions('accounting:journals:approve')
  approve(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.approve(user.id, ctxOf(req), id);
  }

  /** B-JRN-007 */
  @Post('journals/:id/copy')
  @Permissions('pos:accounting:journals:create')
  copy(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.copy(user.id, ctxOf(req), id);
  }

  /** B-JRN-008 */
  @Post('journals/turning-back')
  @Permissions('pos:accounting:journals:create')
  turningBack(@Body() dto: CreateJournalEntryDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.turningBack(user.id, ctxOf(req), dto as any);
  }

  // ── Part 2: years and months ──

  @Get('years')
  @Permissions('pos:accounting:periods:read')
  years(@Req() req: Request) {
    return this.periods.years(ctxOf(req));
  }

  @Post('years')
  @Permissions('accounting:years:write')
  makeYear(@Body() dto: MakeYearDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.periods.makeYear(user.id, ctxOf(req), dto.day);
  }

  @Get('months/:id/events')
  @Permissions('pos:accounting:periods:read')
  monthEvents(@Param('id') id: string, @Req() req: Request) {
    return this.periods.events(ctxOf(req), id);
  }

  @Post('months/:id/lock')
  @Permissions('accounting:months:lock')
  lockMonth(@Param('id') id: string, @Body() dto: ReasonDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.periods.lock(user.id, ctxOf(req), id, dto.reason);
  }

  @Post('months/:id/reopen-requests')
  @Permissions('accounting:months:reopen')
  askReopen(@Param('id') id: string, @Body() dto: PutAwayDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.periods.askReopen(user.id, ctxOf(req), id, dto.reason);
  }

  @Post('months/:id/reopen')
  @Permissions('accounting:months:reopen')
  reopen(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.periods.reopen(user.id, ctxOf(req), id);
  }
}
