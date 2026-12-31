import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { BooksReadService, PAY_RIGHT } from './books-read.service';
import { BooksOpeningService } from './books-opening.service';
import { companyOf } from './company';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { BooksChartService } from './books-chart.service';
import { BooksPeriodsService } from './books-periods.service';
import {
  EditAccountDto,
  LedgerQueryDto,
  MakeYearDto,
  MergeDto,
  OpeningCsvDto,
  OpeningDto,
  PutAwayDto,
  ReasonDto,
  TrialBalanceQueryDto,
} from './dto';
import { BooksCtx } from './company';

/** Pay is one sum to whoever does not hold the pay right (L1 part 7, law 12). */
const canSeePay = (u: { permissions?: string[] }) => (u.permissions ?? []).includes(PAY_RIGHT);
import { BooksJournalsService, whoOf } from './books-journals.service';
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
    private readonly read: BooksReadService,
    private readonly prisma: PrismaService,
    private readonly opening: BooksOpeningService,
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
  edit(
    @Param('id') id: string,
    @Body() dto: EditAccountDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.chart.edit(user.id, ctxOf(req), id, dto);
  }

  /** B-COA-005 */
  @Post('accounts/:id/put-away')
  @Permissions('accounting:accounts:edit')
  putAway(
    @Param('id') id: string,
    @Body() dto: PutAwayDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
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
  merge(
    @Param('id') id: string,
    @Body() dto: MergeDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    return this.journals.merge(user.id, ctxOf(req), id, dto, whoOf(user));
  }

  // ── Part 4: entries by hand (writing and turning back: POST journals, journals/:id/reverse) ──

  /** B-JRN-004 */
  @Post('journals/:id/post')
  @Permissions('pos:accounting:journals:create')
  post(@Param('id') id: string, @CurrentUser() user: { id: string; permissions?: string[] }, @Req() req: Request) {
    return this.journals.post(user.id, ctxOf(req), id, whoOf(user));
  }

  /** B-JRN-005 */
  @Post('journals/:id/approve')
  @Permissions('accounting:journals:approve')
  approve(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.journals.approve(user.id, ctxOf(req), id);
  }

  /** T17-D13: the owner's "no", with a reason. The draft stays and never posts. */
  @Post('journals/:id/decline')
  @Permissions('accounting:journals:approve')
  decline(
    @Param('id') id: string,
    @Body() dto: ReasonDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.journals.decline(user.id, ctxOf(req), id, dto.reason ?? '');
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
  turningBack(
    @Body() dto: CreateJournalEntryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    return this.journals.turningBack(user.id, ctxOf(req), dto as any, whoOf(user));
  }

  // ── Part 5: reading ──

  /** One account between two days: brought forward, its lines with a running balance, carried forward. */
  @Get('accounts/:id/ledger')
  @Permissions('accounting:ledger:read')
  accountLedger(
    @Param('id') id: string,
    @Query() q: LedgerQueryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    return this.read.accountLedger(ctxOf(req), canSeePay(user), id, q);
  }

  /** The trial balance on any day, by branch and section. */
  @Get('trial-balance')
  @Permissions('accounting:ledger:read')
  trialBalance(
    @Query() q: TrialBalanceQueryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    return this.read.trialBalance(ctxOf(req), canSeePay(user), q);
  }

  /** The nightly comparison, asked now: every place where the kept balances and the lines differ. */
  @Get('balances/check')
  @Permissions('accounting:ledger:read')
  async checkBalances(@Req() req: Request) {
    const le = await companyOf(this.prisma as any, ctxOf(req));
    const differences = await this.read.compare(le);
    return {
      legalEntityId: le,
      at: new Date().toISOString(),
      agree: differences.length === 0,
      differences,
    };
  }

  // ── Part 6: the first day ──

  /** Opening balances typed: a draft, answered with its check line by line. */
  @Post('opening-balances')
  @Permissions('accounting:opening:write')
  draftOpening(@Body() dto: OpeningDto, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.opening.draft(user.id, ctxOf(req), {
      asAt: dto.asAt,
      rows: dto.rows,
      source: 'TYPED',
    });
  }

  /** B-OPN-002: opening balances from a CSV file, with a preview that says what is wrong line by line. */
  @Post('opening-balances/import')
  @Permissions('accounting:opening:write')
  importOpening(
    @Body() dto: OpeningCsvDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.opening.importCsv(user.id, ctxOf(req), dto);
  }

  @Get('opening-balances/:id')
  @Permissions('accounting:ledger:read')
  previewOpening(@Param('id') id: string, @Req() req: Request) {
    return this.opening.preview(ctxOf(req), id);
  }

  /** A second person accepts: one opening entry on the day before the first day. */
  @Post('opening-balances/:id/accept')
  @Permissions('accounting:opening:accept')
  acceptOpening(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.opening.accept(user.id, ctxOf(req), id);
  }

  @Post('opening-balances/:id/drop')
  @Permissions('accounting:opening:write')
  dropOpening(
    @Param('id') id: string,
    @Body() dto: PutAwayDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.opening.drop(user.id, ctxOf(req), id, dto.reason);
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
  lockMonth(
    @Param('id') id: string,
    @Body() dto: ReasonDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.periods.lock(user.id, ctxOf(req), id, dto.reason);
  }

  @Post('months/:id/reopen-requests')
  @Permissions('accounting:months:reopen')
  askReopen(
    @Param('id') id: string,
    @Body() dto: PutAwayDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.periods.askReopen(user.id, ctxOf(req), id, dto.reason);
  }

  @Post('months/:id/reopen')
  @Permissions('accounting:months:reopen')
  reopen(@Param('id') id: string, @CurrentUser() user: { id: string }, @Req() req: Request) {
    return this.periods.reopen(user.id, ctxOf(req), id);
  }
}
