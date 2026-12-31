import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  GoneException,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { LedgerService } from './ledger.service';
import { BooksJournalsService, whoOf } from '../books/books-journals.service';
import { PAY_RIGHT } from '../books/books-read.service';
import {
  CreateJournalEntryDto,
  ReverseJournalDto,
  ListJournalsQueryDto,
  ListPostingRunsQueryDto,
  ListPostingErrorsQueryDto,
  ResolvePostingErrorDto,
  DismissPostingErrorDto,
} from './dto';

@Controller('accounting')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class LedgerController {
  constructor(
    private readonly ledgerService: LedgerService,
    private readonly journals: BooksJournalsService,
  ) {}

  // ── Journals ──

  /** B-JRN-003 / B-JRN-004: an entry by hand, through the one door (L1 part 4). */
  @Post('journals')
  @Permissions('pos:accounting:journals:create')
  async createJournal(
    @Body() dto: CreateJournalEntryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.journals.write(user.id, ctx, dto as any, whoOf(user));
  }

  @Get('journals')
  @Permissions('pos:accounting:journals:read')
  async listJournals(
    @Query() query: ListJournalsQueryDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.listJournals({
      canSeePay: (user.permissions ?? []).includes(PAY_RIGHT),
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      status: query.status,
      sourceKey: query.sourceKey,
      from: query.from,
      to: query.to,
      q: query.q,
      number: query.number,
      amount: query.amount,
      skip: query.skip,
      take: query.take,
    });
  }

  @Get('journals/:id')
  @Permissions('pos:accounting:journals:read')
  async getJournal(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.getJournal({
      canSeePay: (user.permissions ?? []).includes(PAY_RIGHT),
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      journalId: id,
    });
  }

  @Post('journals/:id/reverse')
  @Permissions('pos:accounting:journals:reverse')
  async reverseJournal(
    @Param('id') id: string,
    @Body() dto: ReverseJournalDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    // L1 part 4: a second entry that points at the first; the first never changes.
    return this.journals.reverse(user.id, ctx, id, { reason: dto.reason, date: dto.date }, whoOf(user));
  }

  // ── Posting Engine ──

  // T16A part 0: the replay wrote a journal of UGX 0.01 and marked the paper as posted. It is
  // gone: 410 before anything is read or written. The body is not even looked at. The books'
  // poster (B2, docs/direction/v3/15_ACCOUNTING.md) replaces it.
  @Post('posting/replay')
  @Permissions('pos:accounting:posting:replay')
  replayPosting(): never {
    throw new GoneException({
      code: 'POSTING_REPLAY_GONE',
      message:
        'Posting replay is gone: it wrote false journals. Nothing was written. The books will post from the day close.',
    });
  }

  @Get('posting-runs')
  @Permissions('pos:accounting:posting-runs:read')
  async listPostingRuns(@Query() query: ListPostingRunsQueryDto, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.listPostingRuns({
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      skip: query.skip,
      take: query.take,
    });
  }

  @Get('posting-errors')
  @Permissions('pos:accounting:posting-errors:read')
  async listPostingErrors(@Query() query: ListPostingErrorsQueryDto, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.listPostingErrors({
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      status: query.status,
      skip: query.skip,
      take: query.take,
    });
  }

  @Get('posting-errors/:id')
  @Permissions('pos:accounting:posting-errors:read')
  async getPostingError(@Param('id') id: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.getPostingError({
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      errorId: id,
    });
  }

  // D1 (backend gap batch 4): there was previously no resolve/dismiss endpoint
  // for a PostingError anywhere in the API, for any role.
  @Patch('posting-errors/:id/resolve')
  @Permissions('pos:accounting:posting-errors:resolve')
  async resolvePostingError(
    @Param('id') id: string,
    @Body() dto: ResolvePostingErrorDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.resolvePostingError({
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      errorId: id,
      userId: user.id,
      resolutionNotes: dto.resolutionNotes,
    });
  }

  @Patch('posting-errors/:id/dismiss')
  @Permissions('pos:accounting:posting-errors:resolve')
  async dismissPostingError(
    @Param('id') id: string,
    @Body() dto: DismissPostingErrorDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ledgerService.dismissPostingError({
      orgId: ctx.organizationId,
      branchId: ctx.branchId,
      errorId: id,
      userId: user.id,
      resolutionNotes: dto.resolutionNotes,
    });
  }
}
