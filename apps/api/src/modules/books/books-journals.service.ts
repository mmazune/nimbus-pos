import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { BooksCtx, companyOf } from './company';
import { DoorLine, postDraft, postJournal, reverseJournal } from './journal-door';
import { kampalaToday } from './books-periods.service';
import { refused } from './refusal';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';

type Db = Prisma.TransactionClient;
const Decimal = Prisma.Decimal;

/**
 * A hand entry above this needs the owner's yes before it posts (L1 prompt, part 7; law 11 of
 * docs/direction/v3/15_ACCOUNTING.md: "Up to UGX 5,000,000 the manager says yes, above it the
 * owner"). In the books the accountant writes and the owner says yes.
 */
export const HAND_LIMIT = new Decimal(5_000_000);

/** Papers whose own record says POSTED: their journal is turned back only by undoing the paper. */
export const DOCUMENT_PAPERS = ['AP_PAYMENT', 'AR_RECEIPT', 'MOVE_IN'];

export interface HandLine {
  accountId: string;
  direction: 'DEBIT' | 'CREDIT';
  amount: string;
  costCenterId?: string;
  partyType?: DoorLine['partyType'];
  partyId?: string;
  taxCodeId?: string;
  description?: string;
}

export interface HandEntry {
  journalDate: string;
  description?: string;
  reference?: string;
  /** Kept for the old pages; the door ignores it: the date decides the month (G-3). */
  fiscalPeriodId?: string;
  sourceKey?: string;
  sourceDocumentId?: string;
  lines: HandLine[];
  /** Write it and leave it as a draft (B-JRN-003); default: post it at once (B-JRN-004). */
  draft?: boolean;
  /** A second press with the same key returns the first entry. */
  key?: string;
}

const total = (lines: { direction: string; amount: any }[]) =>
  lines
    .filter((l) => l.direction === 'DEBIT')
    .reduce((s, l) => s.add(new Decimal(l.amount)), new Decimal(0));

/**
 * How an entry reads back: its stored status, and "reversed" read from the entry that points back.
 * T17 part 0 (a): only a POSTED entry that points back turns it back; one waiting for the owner's
 * yes is shown as `reversalWaits`, and the first entry still reads POSTED.
 */
export function withReversal<
  T extends {
    status: string;
    reversalEntry?: { id: string; journalNumber: string; status?: string } | null;
  },
>(e: T) {
  const r = e.reversalEntry ?? null;
  const done = !!r && (r.status === undefined || r.status === 'POSTED');
  return {
    ...e,
    storedStatus: e.status,
    status: done ? 'REVERSED' : e.status,
    reversedBy: done ? r : null,
    reversalWaits: r && !done ? { id: r.id } : null,
  };
}

/** Who is acting, as the books need it (T17 part 0). */
export interface Who {
  /** Holds the owner's yes (`accounting:journals:approve`): above the limit they act alone. */
  canApprove: boolean;
}
export const NOBODY_SPECIAL: Who = { canApprove: false };
const APPROVE_RIGHT = 'accounting:journals:approve';
export const whoOf = (user: { permissions?: string[] }): Who => ({
  canApprove: (user.permissions ?? []).includes(APPROVE_RIGHT),
});

@Injectable()
export class BooksJournalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private async log(
    userId: string,
    ctx: BooksCtx,
    action: string,
    entry: any,
    extra: Record<string, unknown> = {},
  ) {
    await this.audit.log({
      action,
      actorUserId: userId,
      entityType: 'JournalEntry',
      entityId: entry.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: entry.branchId ?? ctx.branchId,
        journalNumber: entry.journalNumber,
        totalDebit: new Decimal(entry.totalDebit).toFixed(2),
        totalCredit: new Decimal(entry.totalCredit).toFixed(2),
        lineCount: entry.lines?.length,
        ...extra,
      },
    });
  }

  private async entryOf(tx: Db, ctx: BooksCtx, id: string) {
    const le = await companyOf(tx, ctx);
    const e = await tx.journalEntry.findFirst({
      where: { id, orgId: ctx.organizationId, legalEntityId: le },
      include: {
        lines: { orderBy: { lineNo: 'asc' } },
        reversalEntry: { select: { id: true, journalNumber: true, status: true } },
      },
    });
    if (!e) throw new NotFoundException('Journal entry not found');
    return e;
  }

  /** T17 part 0 (d): an entry waiting for the owner's yes is told to those who may give it. */
  private async tellWaits(db: Db | PrismaService, ctx: BooksCtx, e: { id: string; totalDebit: any; reversedFromId?: string | null }) {
    await this.alerts.raise(db as any, ctx, {
      kind: 'BOOKS_WAITS_FOR_YES' as any,
      subjectType: 'JournalEntry',
      subjectId: e.id,
      summary: e.reversedFromId
        ? "An entry turned back above the limit waits for the owner's yes"
        : "A hand entry above the limit waits for the owner's yes",
      payload: { journalEntryId: e.id },
    });
  }

  /** B-JRN-003 and B-JRN-004: write by hand, and post it unless it is a draft or above the limit. */
  async write(userId: string, ctx: BooksCtx, dto: HandEntry, who: Who = NOBODY_SPECIAL) {
    // T17 part 0 (b): a hand entry names no paper of ours. A paper (a sale, a payment, a receipt)
    // writes its own entry through its own rule; a hand that named one would make an entry the
    // paper's undo then turns back, or a second entry for a paper that has one.
    if (dto.sourceKey || dto.sourceDocumentId) {
      throw new BadRequestException({
        code: 'HAND_NAMES_NO_PAPER',
        message: 'A hand entry names no paper of ours: a paper writes its own entry',
      });
    }
    const sum = total(dto.lines ?? []);
    const above = sum.gt(HAND_LIMIT);
    // T17 part 0 (c): the one who holds the owner's yes, writing above the limit, has nobody to
    // ask: it posts, and the trail says the owner acted alone. G-10 stays: no approver is written.
    const alone = above && !dto.draft && who.canApprove;
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const le = await companyOf(tx, ctx);
        const r = await postJournal(tx, {
          orgId: ctx.organizationId,
          legalEntityId: le,
          branchId: ctx.branchId,
          date: dto.journalDate?.slice(0, 10),
          words: dto.description?.trim() || dto.reference?.trim() || 'Entry by hand',
          reference: dto.reference ?? null,
          paper: null,
          lines: (dto.lines ?? []).map((l) => ({ ...l })),
          eventKey: dto.key ? `HAND:${ctx.organizationId}:${dto.key}` : null,
          byHand: true,
          ruleKey: null,
          makerId: userId,
          kind: 'ADJUSTING',
          status: dto.draft || (above && !alone) ? 'DRAFT' : 'POSTED',
          asked: !dto.draft && above && !alone,
        });
        if (!r.again && r.entry.askedAt && r.entry.status === 'DRAFT') await this.tellWaits(tx, ctx, r.entry);
        return r;
      }),
    );
    if (!out.again) {
      await this.log(
        userId,
        ctx,
        out.entry.status === 'POSTED' ? 'JOURNAL_CREATED' : 'JOURNAL_DRAFTED',
        out.entry,
        {
          waitsForYes: !!out.entry.askedAt,
          ...(alone ? { ownerActedAlone: true } : {}),
        },
      );
    }
    return {
      ...out.entry,
      again: out.again,
      waitsForYes: !!out.entry.askedAt && out.entry.status === 'DRAFT',
      ownerActedAlone: alone && out.entry.status === 'POSTED',
    };
  }

  /** B-JRN-004: post a draft. Above the limit it is asked of the owner instead. */
  async post(userId: string, ctx: BooksCtx, id: string, who: Who = NOBODY_SPECIAL) {
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const e = await this.entryOf(tx, ctx, id);
        if (e.status !== 'DRAFT') throw new ConflictException('This entry is already posted');
        if (e.declinedAt)
          throw new ConflictException({
            code: 'DECLINED',
            message: `The owner said no to this entry: ${e.declinedWhy}`,
          });
        // A hand entry above the limit, a turning back above it (of any entry, hand or rule) and
        // any draft already asked all need the owner's yes; /post never stands in for it.
        const above = new Decimal(e.totalDebit).gt(HAND_LIMIT);
        if (e.askedAt || (above && (e.byHand || !!e.reversedFromId))) {
          if (who.canApprove && (!e.askedAt || e.makerId === userId)) {
            // The owner posting their own entry above the limit: alone, and said so.
            const entry = await postDraft(tx, id, { postedById: userId });
            await this.alerts.clear(tx as any, ctx, 'BOOKS_WAITS_FOR_YES' as any, 'JournalEntry', id, 'posted by the owner');
            return { entry, asked: false, alone: true };
          }
          if (e.askedAt) throw new ConflictException("This entry waits for the owner's yes");
          await tx.journalEntry.update({ where: { id }, data: { askedAt: new Date() } });
          const entry = await tx.journalEntry.findUniqueOrThrow({
            where: { id },
            include: { lines: true },
          });
          await this.tellWaits(tx, ctx, entry);
          return { entry, asked: true, alone: false };
        }
        return { entry: await postDraft(tx, id, { postedById: userId }), asked: false, alone: false };
      }),
    );
    await this.log(
      userId,
      ctx,
      out.asked ? 'JOURNAL_ASKED' : 'JOURNAL_POSTED',
      out.entry,
      out.alone ? { ownerActedAlone: true } : {},
    );
    return { ...out.entry, waitsForYes: out.asked, ownerActedAlone: out.alone };
  }

  /** B-JRN-005: the owner's yes to a hand entry above the limit. Never the one who wrote it (G-10). */
  async approve(userId: string, ctx: BooksCtx, id: string) {
    const entry = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const e = await this.entryOf(tx, ctx, id);
        if (e.status !== 'DRAFT' || !e.askedAt)
          throw new ConflictException('This entry does not wait for a yes');
        if (e.makerId === userId)
          throw new ForbiddenException({
            code: 'SAME_PERSON',
            message: 'The one who wrote an entry does not say yes to it',
          });
        const posted = await postDraft(tx, id, { postedById: userId, approvedById: userId });
        await this.alerts.clear(tx as any, ctx, 'BOOKS_WAITS_FOR_YES' as any, 'JournalEntry', id, 'answered');
        return posted;
      }),
    );
    await this.log(
      userId,
      ctx,
      entry.reversedFromId ? 'JOURNAL_REVERSAL_APPROVED' : 'JOURNAL_APPROVED',
      entry,
      { makerId: entry.makerId, ...(entry.reversedFromId ? { originalJournalId: entry.reversedFromId } : {}) },
    );
    return entry;
  }

  /**
   * T17-D13: the owner's "no" to an entry that waits for a yes. The draft stays (nothing is
   * removed), says who said no and why, and never posts; a declined turning back lets go of the
   * entry it pointed at. Never the one who wrote it, as for the yes.
   */
  async decline(userId: string, ctx: BooksCtx, id: string, why: string) {
    if (!why?.trim()) throw new BadRequestException('Say why the answer is no');
    const entry = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const e = await this.entryOf(tx, ctx, id);
        if (e.status !== 'DRAFT' || !e.askedAt || e.declinedAt)
          throw new ConflictException('This entry does not wait for a yes');
        if (e.makerId === userId)
          throw new ForbiddenException({
            code: 'SAME_PERSON',
            message: 'The one who wrote an entry does not answer it',
          });
        const d = await tx.journalEntry.update({
          where: { id },
          data: {
            askedAt: null,
            declinedAt: new Date(),
            declinedById: userId,
            declinedWhy: why.trim(),
            reversedFromId: null,
            eventKey: null,
          },
          include: { lines: true },
        });
        await this.alerts.clear(tx as any, ctx, 'BOOKS_WAITS_FOR_YES' as any, 'JournalEntry', id, 'answered no');
        return { ...d, wasTurningBackOf: e.reversedFromId };
      }),
    );
    await this.log(userId, ctx, 'JOURNAL_DECLINED', entry, {
      makerId: entry.makerId,
      why: why.trim(),
      ...(entry.wasTurningBackOf ? { originalJournalId: entry.wasTurningBackOf } : {}),
    });
    return entry;
  }

  /**
   * B-JRN-006: turn an entry back, dated on an open day (today when not named).
   * T17 part 0 (a): above the limit, turning back needs the owner's yes like writing does: the
   * mirror is written as a draft that waits (the first entry stays POSTED until the yes), unless
   * the one turning it back holds the yes themselves (then it posts, "owner acted alone").
   */
  async reverse(
    userId: string,
    ctx: BooksCtx,
    id: string,
    dto: { reason?: string; date?: string },
    who: Who = NOBODY_SPECIAL,
  ) {
    const date = dto.date ?? kampalaToday();
    let alone = false;
    let waits = false;
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const e = await this.entryOf(tx, ctx, id);
        // A journal that a document stands behind (a supplier payment, a customer receipt, the
        // first day) is turned back by that document's own undo, never here: otherwise the
        // document would stay POSTED behind a journal that was turned back.
        if (e.sourceKey && DOCUMENT_PAPERS.includes(e.sourceKey)) {
          throw new ConflictException({
            code: 'TURNED_BACK_BY_ITS_PAPER',
            message: `This entry stands behind a ${e.sourceKey.toLowerCase().replace(/_/g, ' ')}; it is turned back by undoing that paper`,
          });
        }
        const above = new Decimal(e.totalDebit).gt(HAND_LIMIT);
        alone = above && who.canApprove;
        waits = above && !who.canApprove;
        const r = await reverseJournal(tx, id, {
          date,
          makerId: userId,
          reason: dto.reason ?? null,
          ...(waits ? { status: 'DRAFT' as const, asked: true } : {}),
        });
        if (waits && !r.again) await this.tellWaits(tx, ctx, r.entry);
        return r;
      }),
    );
    await this.log(userId, ctx, waits ? 'JOURNAL_REVERSAL_ASKED' : 'JOURNAL_REVERSED', out.entry, {
      originalJournalId: id,
      reason: dto.reason ?? null,
      ...(waits ? { waitsForYes: true } : {}),
      ...(alone ? { ownerActedAlone: true } : {}),
    });
    return { ...out.entry, waitsForYes: waits, ownerActedAlone: alone };
  }

  /** B-JRN-007: copy an entry as a new draft, dated today. */
  async copy(userId: string, ctx: BooksCtx, id: string) {
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const e = await this.entryOf(tx, ctx, id);
        return postJournal(tx, {
          orgId: e.orgId,
          legalEntityId: e.legalEntityId!,
          branchId: e.branchId,
          date: kampalaToday(),
          words: e.description ?? 'Copy',
          reference: e.reference,
          byHand: true,
          makerId: userId,
          kind: 'ADJUSTING',
          status: 'DRAFT',
          lines: e.lines.map((l) => ({
            accountId: l.accountId,
            direction: l.direction,
            amount: l.amount,
            costCenterId: l.costCenterId,
            partyType: l.partyType,
            partyId: l.partyId,
            taxCodeId: l.taxCodeId,
            description: l.description,
          })),
        });
      }),
    );
    await this.log(userId, ctx, 'JOURNAL_COPIED', out.entry, { from: id });
    return out.entry;
  }

  /**
   * B-JRN-008 (P-58): an estimate written on a day and turned back by itself on the first of the
   * next month. Both entries are written now; the second is dated the 1st. Under the limit only:
   * above it, the owner's yes comes first (write it, have it approved, then turn it back).
   */
  async turningBack(userId: string, ctx: BooksCtx, dto: HandEntry, who: Who = NOBODY_SPECIAL) {
    if (dto.sourceKey || dto.sourceDocumentId) {
      throw new BadRequestException({
        code: 'HAND_NAMES_NO_PAPER',
        message: 'A hand entry names no paper of ours: a paper writes its own entry',
      });
    }
    const sum = total(dto.lines ?? []);
    const alone = sum.gt(HAND_LIMIT) && who.canApprove;
    if (sum.gt(HAND_LIMIT) && !alone) {
      throw new ConflictException(
        "Above UGX 5,000,000 an estimate needs the owner's yes first: write it, have it approved, then turn it back",
      );
    }
    const day = dto.journalDate?.slice(0, 10);
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day))
      throw new BadRequestException('The date of an entry is written 2026-11-30');
    const [y, m] = day.split('-').map(Number);
    const first = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const le = await companyOf(tx, ctx);
        const a = await postJournal(tx, {
          orgId: ctx.organizationId,
          legalEntityId: le,
          branchId: ctx.branchId,
          date: day,
          words: dto.description?.trim() || 'Estimate, turned back on the 1st',
          reference: dto.reference ?? null,
          lines: dto.lines.map((l) => ({ ...l })),
          byHand: true,
          ruleKey: null,
          makerId: userId,
          kind: 'MONTH',
          eventKey: dto.key ? `TURN:${ctx.organizationId}:${dto.key}` : null,
        });
        if (a.again) {
          const b = await tx.journalEntry.findFirst({ where: { reversedFromId: a.entry.id } });
          return { first: a.entry, back: b, again: true };
        }
        const b = await reverseJournal(tx, a.entry.id, {
          date: first,
          makerId: userId,
          reason: 'the estimate turns back on the 1st',
        });
        return { first: a.entry, back: b.entry, again: false };
      }),
    );
    if (!out.again)
      await this.log(userId, ctx, 'JOURNAL_TURNING_BACK', out.first, {
        turnsBackOn: first,
        ...(alone ? { ownerActedAlone: true } : {}),
      });
    return { ...out, ownerActedAlone: alone };
  }

  /**
   * B-COA-006: merge two accounts that mean the same. One entry moves the old one's balance to the
   * new one (its old lines stay where they are); then the old one points at the new one and is put
   * away. Same company, same type. Asked twice in the body (`sure: true`), because it has no undo.
   */
  async merge(
    userId: string,
    ctx: BooksCtx,
    accountId: string,
    dto: { intoId: string; sure?: boolean },
    who: Who = NOBODY_SPECIAL,
  ) {
    if (!dto.sure)
      throw new BadRequestException('A merge has no undo: send it again with sure: true');
    let alone = false;
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const le = await companyOf(tx, ctx);
        const [from, into] = await Promise.all([
          tx.account.findFirst({ where: { id: accountId, legalEntityId: le } }),
          tx.account.findFirst({ where: { id: dto.intoId, legalEntityId: le } }),
        ]);
        if (!from || !into)
          throw new NotFoundException('Both accounts are in the books of this company');
        if (from.id === into.id)
          throw new BadRequestException('An account is not merged into itself');
        if (from.accountType !== into.accountType)
          throw new BadRequestException('Two accounts merge only when they are of one type');
        if (from.archivedAt || into.archivedAt)
          throw new ConflictException('A put-away account takes no merge');
        // A merge moves the balance by a hand entry (P-90): an account its own ledger writes
        // (closed to hands, G-4) is not merged by a person.
        if (!from.allowManualPosting || !into.allowManualPosting) {
          throw new ConflictException(
            `Account ${!from.allowManualPosting ? from.code : into.code} is written by its own ledger; it is not merged by hand`,
          );
        }
        const b = await tx.$queryRaw<{ d: string; c: string }[]>`
          SELECT COALESCE(sum(debit), 0)::text AS d, COALESCE(sum(credit), 0)::text AS c
            FROM account_balances WHERE legal_entity_id = ${le} AND account_id = ${from.id}`;
        const net = new Decimal(b[0].d).sub(new Decimal(b[0].c));
        let entry = null;
        if (!net.isZero()) {
          const amt = net.abs();
          // T17 part 0 / T17-G3 (T17-D10): a merge moves its balance by a hand entry, so above
          // the limit it needs the owner's yes like any hand entry. A merge has no draft (the
          // account is put away in the same act), so above the limit only the owner merges.
          if (amt.gt(HAND_LIMIT)) {
            if (!who.canApprove)
              throw new ForbiddenException({
                code: 'MERGE_NEEDS_THE_OWNER',
                message: "This merge moves more than UGX 5,000,000: it needs the owner's own hand",
              });
            alone = true;
          }
          const r = await postJournal(tx, {
            orgId: ctx.organizationId,
            legalEntityId: le,
            branchId: ctx.branchId,
            date: kampalaToday(),
            words: `Merge ${from.code} ${from.name} into ${into.code} ${into.name}`,
            byHand: true,
            ruleKey: null,
            makerId: userId,
            kind: 'ADJUSTING',
            eventKey: `MERGE:${from.id}`,
            lines: net.gt(0)
              ? [
                  { accountId: into.id, direction: 'DEBIT', amount: amt },
                  { accountId: from.id, direction: 'CREDIT', amount: amt },
                ]
              : [
                  { accountId: from.id, direction: 'DEBIT', amount: amt },
                  { accountId: into.id, direction: 'CREDIT', amount: amt },
                ],
          });
          entry = r.entry;
        }
        const merged = await tx.account.update({
          where: { id: from.id },
          data: { mergedIntoId: into.id, archivedAt: new Date() },
        });
        return { merged, into, entry, moved: net.toFixed(2) };
      }),
    );
    await this.audit.log({
      action: 'ACCOUNT_MERGED',
      actorUserId: userId,
      entityType: 'Account',
      entityId: accountId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        intoId: dto.intoId,
        moved: out.moved,
        journalEntryId: out.entry?.id ?? null,
        ...(alone ? { ownerActedAlone: true } : {}),
      },
    });
    return { ...out, ownerActedAlone: alone };
  }
}
