import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { branchOrOrgScope } from '../../common/scope';
import { clampTake } from '../../common/pagination';
import { Prisma, PostingErrorStatus } from '@prisma/client';
import { withReversal } from '../books/books-journals.service';
import { maskPay, PAY_ACCOUNT_WHERE } from '../books/books-read.service';

/**
 * Reading the journal, and the posting runs and errors.
 *
 * L1 part 4: this service no longer writes journals. Every entry is written by the one door
 * (`modules/books/journal-door.ts`): hand entries and their turning-back through
 * `BooksJournalsService`, supplier payments and customer receipts by their own modules inside
 * their own transaction. The old writer, the old reversal that changed the first entry in place,
 * and the replay engine that wrote UGX 0.01 are gone.
 */
@Injectable()
export class LedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── List Journals ──

  async listJournals(params: {
    orgId: string;
    branchId?: string;
    status?: string;
    sourceKey?: string;
    from?: string;
    to?: string;
    /** L1 part 5: a word of its description or reference, its number, or its sum. */
    q?: string;
    number?: string;
    amount?: string;
    /** L1 part 7: false hides the amount of every line on a pay account (pay as one sum). */
    canSeePay?: boolean;
    skip?: number;
    take?: number;
  }) {
    const { orgId, branchId, status, sourceKey, from, to, skip = 0 } = params;
    const take = clampTake(params.take, 50);

    // BGB3-L3 / PC-03: was strict `where.branchId = branchId` on a NULLABLE column,
    // which hid every unattributed org-level journal from every branch at once —
    // the same defect class already fixed on listPostingErrors.
    const and: Prisma.JournalEntryWhereInput[] = [{ orgId, ...branchOrOrgScope(branchId, 'journal entry') }];
    // L1: "reversed" is read from the entry that points back; the first never changes.
    if (status === 'REVERSED') and.push({ reversalEntry: { is: { status: 'POSTED' } } });
    else if (status === 'POSTED') and.push({ status: 'POSTED', OR: [{ reversalEntry: { is: null } }, { reversalEntry: { is: { status: { not: 'POSTED' } } } }] });
    else if (status) and.push({ status: status as any });
    if (sourceKey) and.push({ sourceKey });
    if (from || to) {
      const d: Prisma.DateTimeFilter = {};
      if (from) d.gte = new Date(from);
      if (to) d.lte = new Date(to);
      and.push({ journalDate: d });
    }
    if (params.q?.trim()) {
      const q = params.q.trim();
      and.push({
        OR: [
          { description: { contains: q, mode: 'insensitive' } },
          { reference: { contains: q, mode: 'insensitive' } },
          { journalNumber: { contains: q, mode: 'insensitive' } },
          { lines: { some: { description: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }
    if (params.number?.trim()) and.push({ journalNumber: { contains: params.number.trim(), mode: 'insensitive' } });
    if (params.amount?.trim() && /^\d+(\.\d{1,2})?$/.test(params.amount.trim())) {
      const a = new Prisma.Decimal(params.amount.trim());
      and.push({ OR: [{ totalDebit: a }, { lines: { some: { amount: a } } }] });
      // T17-D14: without the pay right, a search by sum never finds an entry that touches pay
      // (it would say "this person was paid this much" by finding it).
      if (params.canSeePay === false) and.push({ lines: { none: { account: PAY_ACCOUNT_WHERE } } });
    }
    const where: Prisma.JournalEntryWhereInput = { AND: and };

    const [data, total] = await Promise.all([
      this.prisma.journalEntry.findMany({
        where,
        include: {
          lines: {
            orderBy: { lineNo: 'asc' },
            include: {
              account: {
                select: { id: true, code: true, name: true, accountType: true, subtype: true, subLedger: true },
              },
              costCenter: { select: { id: true, code: true, name: true } },
            },
          },
          reversalEntry: { select: { id: true, journalNumber: true, status: true } },
        },
        orderBy: [{ journalDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      this.prisma.journalEntry.count({ where }),
    ]);

    const pay = params.canSeePay !== false;
    return { data: data.map((e) => maskPay(withReversal(e), pay)), total, skip, take };
  }

  // ── Get Journal By ID ──

  async getJournal(params: { orgId: string; branchId?: string; journalId: string; canSeePay?: boolean }) {
    // This used to resolve by `{id, orgId}` alone with NO branch predicate at
    // all — a journal id from one branch's list stayed readable by the same id under
    // a different branch's header. Now uses the same nullable-column scope as
    // listJournals/getPostingError.
    const journal = await this.prisma.journalEntry.findFirst({
      where: {
        id: params.journalId,
        orgId: params.orgId,
        ...branchOrOrgScope(params.branchId, 'journal entry'),
      },
      include: {
        lines: {
          orderBy: { lineNo: 'asc' },
          include: {
            account: {
              select: { id: true, code: true, name: true, accountType: true, subtype: true, subLedger: true },
            },
            costCenter: { select: { id: true, code: true, name: true } },
          },
        },
        reversedFrom: { select: { id: true, journalNumber: true } },
        reversalEntry: { select: { id: true, journalNumber: true, status: true } },
        postedBy: { select: { id: true, firstName: true, lastName: true } },
        fiscalPeriod: { select: { id: true, name: true, status: true } },
      },
    });

    if (!journal) {
      throw new NotFoundException('Journal entry not found');
    }

    return maskPay(withReversal(journal), params.canSeePay !== false);
  }

  // ── List Posting Runs ──

  async listPostingRuns(params: {
    orgId: string;
    branchId?: string;
    skip?: number;
    take?: number;
  }) {
    const { orgId, branchId, skip = 0 } = params;
    const take = clampTake(params.take, 50);

    // BGB3-L3 / PC-03: was strict `where.branchId = branchId` on a NULLABLE column —
    // the same defect class already fixed on listPostingErrors.
    const where: Prisma.PostingRunWhereInput = {
      orgId,
      ...branchOrOrgScope(branchId, 'posting run'),
    };

    const [data, total] = await Promise.all([
      this.prisma.postingRun.findMany({
        where,
        include: {
          journalEntry: { select: { id: true, journalNumber: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.postingRun.count({ where }),
    ]);

    return { data, total, skip, take };
  }

  // ── List Posting Errors ──

  async listPostingErrors(params: {
    orgId: string;
    branchId?: string;
    status?: PostingErrorStatus;
    skip?: number;
    take?: number;
  }) {
    const { orgId, branchId, status, skip = 0 } = params;
    const take = clampTake(params.take, 50);

    // PC-03: was strict `where.branchId = branchId` on a NULLABLE column, which
    // hid every unattributed org-level posting error from every branch at once.
    const where: Prisma.PostingErrorWhereInput = {
      orgId,
      ...branchOrOrgScope(branchId, 'posting error'),
    };
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.postingError.findMany({
        where,
        include: {
          postingRun: { select: { id: true, sourceKey: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.postingError.count({ where }),
    ]);

    return { data, total, skip, take };
  }

  // ── Get Posting Error ──

  // PC-03: this detail resolved by `orgId` alone while its list was
  // branch-filtered — the exact MP0-12 shape, and the one item of PC-03
  // could only verify statically (the dataset held 0 posting errors). Both
  // sides now apply the identical predicate.
  async getPostingError(params: { orgId: string; branchId?: string; errorId: string }) {
    const error = await this.prisma.postingError.findFirst({
      where: {
        id: params.errorId,
        orgId: params.orgId,
        ...branchOrOrgScope(params.branchId, 'posting error'),
      },
      include: {
        postingRun: {
          select: {
            id: true,
            sourceKey: true,
            sourceDocumentId: true,
            status: true,
            runKey: true,
          },
        },
      },
    });

    if (!error) {
      throw new NotFoundException('Posting error not found');
    }

    return error;
  }

  // ── Resolve / Dismiss Posting Error (B5.4-D1, backend gap batch 4) ──

  private async transitionPostingError(params: {
    orgId: string;
    branchId?: string;
    errorId: string;
    userId: string;
    resolutionNotes?: string;
    targetStatus: PostingErrorStatus;
    auditAction: 'POSTING_ERROR_RESOLVED' | 'POSTING_ERROR_DISMISSED';
  }) {
    const { orgId, branchId, errorId, userId, resolutionNotes, targetStatus, auditAction } = params;

    const error = await this.prisma.postingError.findFirst({
      where: {
        id: errorId,
        orgId,
        ...branchOrOrgScope(branchId, 'posting error'),
      },
    });

    if (!error) {
      throw new NotFoundException('Posting error not found');
    }

    if (error.status !== PostingErrorStatus.OPEN) {
      throw new ConflictException(
        `Posting error is already ${error.status.toLowerCase()} — only an OPEN posting error can be resolved or dismissed`,
      );
    }

    const updated = await this.prisma.postingError.update({
      where: { id: errorId },
      data: {
        status: targetStatus,
        resolvedById: userId,
        resolvedAt: new Date(),
        resolutionNotes: resolutionNotes || null,
      },
    });

    await this.audit.log({
      action: auditAction,
      actorUserId: userId,
      entityType: 'PostingError',
      entityId: errorId,
      metadata: {
        orgId,
        // Same fix applied to the two new audit events this batch adds.
        branchId: error.branchId,
        oldStatus: error.status,
        newStatus: targetStatus,
        resolutionNotes: resolutionNotes || null,
      },
    });

    return updated;
  }

  async resolvePostingError(params: {
    orgId: string;
    branchId?: string;
    errorId: string;
    userId: string;
    resolutionNotes?: string;
  }) {
    return this.transitionPostingError({
      ...params,
      targetStatus: PostingErrorStatus.RESOLVED,
      auditAction: 'POSTING_ERROR_RESOLVED',
    });
  }

  async dismissPostingError(params: {
    orgId: string;
    branchId?: string;
    errorId: string;
    userId: string;
    resolutionNotes?: string;
  }) {
    return this.transitionPostingError({
      ...params,
      targetStatus: PostingErrorStatus.DISMISSED,
      auditAction: 'POSTING_ERROR_DISMISSED',
    });
  }
}
