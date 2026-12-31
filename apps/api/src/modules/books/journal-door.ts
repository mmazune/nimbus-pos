import { randomUUID } from 'crypto';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { JournalKind, PartyType, Prisma } from '@prisma/client';
import { asRefusal } from './refusal';

type Db = Prisma.TransactionClient;
const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;

/**
 * L1 part 4: THE ONE DOOR. Every journal entry of the books is written here, and only here
 * (`insertEntry` below is the one place that creates a journal_entries row; Done-when 6).
 *
 * It runs inside the caller's transaction, so a document and its posting are written together or
 * not at all. It numbers without a gap per company and year: the counter row is taken inside the
 * same transaction and stays locked until it commits, so a refused or rolled-back post gives its
 * number back, and twenty writers at once take twenty numbers in order. The same `eventKey` twice
 * returns the first entry and writes nothing. The database checks the rest (G-1 to G-13,
 * migrations 2026123011… to 2026123013…), and a refusal comes back as a 409 in its own words.
 */

export interface DoorLine {
  accountId: string;
  direction: 'DEBIT' | 'CREDIT';
  amount: Decimal | string | number;
  /** The section (cost_centers). */
  costCenterId?: string | null;
  branchId?: string | null;
  partyType?: PartyType | null;
  partyId?: string | null;
  taxCodeId?: string | null;
  taxBase?: Decimal | string | number | null;
  subjectType?: string | null;
  subjectId?: string | null;
  eventId?: string | null;
  description?: string | null;
}

export interface DoorInput {
  orgId: string;
  legalEntityId: string;
  branchId?: string | null;
  /** The entry's date, "2026-11-05". It decides the month (G-3); nobody names the month. */
  date: string;
  /** What it is, in words. */
  words: string;
  reference?: string | null;
  /** The paper behind it: its kind and id (a supplier payment, a receipt …). */
  paper?: { type: string; id?: string | null } | null;
  lines: DoorLine[];
  /** A second call with the same key returns the first entry and writes nothing. */
  eventKey?: string | null;
  /** The rule that made it (P-55 …), or null when a person typed every line. */
  ruleKey?: string | null;
  /** Typed by a person (P-90): G-4 closes the control accounts to it. */
  byHand?: boolean;
  /** Who wrote it (the person, or null for a rule acting alone). */
  makerId: string | null;
  approvedById?: string | null;
  kind?: JournalKind | null;
  businessDay?: string | null;
  /** This entry turns that one back. */
  reversedFromId?: string | null;
  /** 'DRAFT' writes it without a number (it is posted later by postDraft). Default 'POSTED'. */
  status?: 'POSTED' | 'DRAFT';
  /** A draft that waits for a yes (a hand entry above the limit). */
  asked?: boolean;
  currencyCode?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const toDec = (v: Decimal | string | number) => new Decimal(v as any);

/** The lines checked as the database will check them, so the person gets the reason at once. */
function checkLines(input: DoorInput) {
  if (!DAY.test(input.date))
    throw new BadRequestException('The date of an entry is written 2026-11-05');
  if (!input.words?.trim()) throw new BadRequestException('An entry says what it is');
  if (!Array.isArray(input.lines) || input.lines.length < 2) {
    throw new BadRequestException('An entry has at least two lines');
  }
  const currency = input.currencyCode ?? 'UGX';
  let debit = new Decimal(0);
  let credit = new Decimal(0);
  for (const l of input.lines) {
    const a = toDec(l.amount);
    if (!a.isFinite() || a.lte(0)) throw new BadRequestException('Every line is above zero');
    if (currency === 'UGX' && !a.isInteger()) {
      throw new BadRequestException('Shillings are whole: no line carries cents');
    }
    if (l.direction === 'DEBIT') debit = debit.add(a);
    else if (l.direction === 'CREDIT') credit = credit.add(a);
    else throw new BadRequestException('A line is a debit or a credit');
  }
  if (!debit.equals(credit)) {
    throw new BadRequestException(
      `An entry balances: debits ${debit.toFixed(0)}, credits ${credit.toFixed(0)}`,
    );
  }
  return { debit, credit, currency };
}

const include = {
  lines: {
    orderBy: { lineNo: 'asc' as const },
    include: { account: { select: { id: true, code: true, name: true } } },
  },
};

/** THE place that creates a journal entry. Private to this file. */
async function insertEntry(
  tx: Db,
  input: DoorInput,
  totals: { debit: Decimal; credit: Decimal; currency: string },
) {
  return tx.journalEntry.create({
    data: {
      orgId: input.orgId,
      legalEntityId: input.legalEntityId,
      branchId: input.branchId ?? null,
      // A draft carries no number from the run (L1-D14); postDraft gives it one.
      journalNumber: `DRAFT-${randomUUID()}`,
      journalDate: new Date(`${input.date}T00:00:00Z`),
      status: 'DRAFT',
      sourceKey: input.paper?.type ?? null,
      sourceDocumentId: input.paper?.id ?? null,
      reference: input.reference ?? null,
      description: input.words.trim(),
      reversedFromId: input.reversedFromId ?? null,
      totalDebit: totals.debit,
      totalCredit: totals.credit,
      currencyCode: totals.currency,
      eventKey: input.eventKey ?? null,
      ruleKey: input.ruleKey ?? null,
      byHand: !!input.byHand,
      makerId: input.makerId,
      approvedById: input.approvedById ?? null,
      approvedAt: input.approvedById ? new Date() : null,
      askedAt: input.asked ? new Date() : null,
      kind: input.kind ?? null,
      businessDay: input.businessDay ?? null,
      lines: {
        create: input.lines.map((l, i) => ({
          orgId: input.orgId,
          lineNo: i + 1,
          accountId: l.accountId,
          direction: l.direction,
          amount: toDec(l.amount),
          currencyCode: totals.currency,
          costCenterId: l.costCenterId ?? null,
          branchId: l.branchId ?? input.branchId ?? null,
          partyType: l.partyType ?? null,
          partyId: l.partyId ?? null,
          taxCodeId: l.taxCodeId ?? null,
          taxBase: l.taxBase === undefined || l.taxBase === null ? null : toDec(l.taxBase),
          subjectType: l.subjectType ?? null,
          subjectId: l.subjectId ?? null,
          eventId: l.eventId ?? null,
          description: l.description ?? null,
        })),
      },
    },
  });
}

/** The next number of a company's year, inside the caller's transaction (locked until it ends). */
async function nextNumber(tx: Db, legalEntityId: string, day: string) {
  // Two statements: a year made by l1_year_for is not seen by the statement that made it.
  const made = await tx.$queryRaw<
    { id: string }[]
  >`SELECT l1_year_for(${legalEntityId}, ${day}::date) AS id`;
  const y = await tx.$queryRaw<{ id: string; name: string }[]>`
    SELECT y.id, y.name FROM fiscal_years y WHERE y.id = ${made[0].id}`;
  const r = await tx.$queryRaw<{ last: number }[]>`
    INSERT INTO journal_counters (legal_entity_id, year_id, last) VALUES (${legalEntityId}, ${y[0].id}, 1)
    ON CONFLICT (legal_entity_id, year_id) DO UPDATE SET last = journal_counters.last + 1
    RETURNING last`;
  return { yearId: y[0].id, number: `JE-${y[0].name}-${String(r[0].last).padStart(6, '0')}` };
}

/** The balances kept beside the lines, in one fixed order so two writers never wait on each other. */
async function keepBalances(tx: Db, entryId: string) {
  await tx.$executeRaw`
    INSERT INTO account_balances (id, legal_entity_id, account_id, day, branch_id, cost_center_id, debit, credit, lines)
    SELECT 'ab' || substr(md5(e.legal_entity_id || l.account_id || e.journal_date::text || COALESCE(l.branch_id, '') || '|' || COALESCE(l.cost_center_id, '')), 1, 23),
           e.legal_entity_id, l.account_id, e.journal_date, l.branch_id, l.cost_center_id,
           COALESCE(sum(l.amount) FILTER (WHERE l.direction = 'DEBIT'), 0),
           COALESCE(sum(l.amount) FILTER (WHERE l.direction = 'CREDIT'), 0),
           count(*)
      FROM journal_lines l JOIN journal_entries e ON e.id = l.journal_entry_id
     WHERE e.id = ${entryId}
     GROUP BY e.legal_entity_id, l.account_id, e.journal_date, l.branch_id, l.cost_center_id
     ORDER BY l.account_id, l.branch_id NULLS FIRST, l.cost_center_id NULLS FIRST
    ON CONFLICT (legal_entity_id, account_id, day, branch_id, cost_center_id)
    DO UPDATE SET debit = account_balances.debit + EXCLUDED.debit,
                  credit = account_balances.credit + EXCLUDED.credit,
                  lines = account_balances.lines + EXCLUDED.lines`;
}

/**
 * Posts a draft: takes the next number of its year, marks it posted (the database checks the
 * month, the hand and the balance) and keeps the balances, all in the caller's transaction.
 */
export async function postDraft(
  tx: Db,
  entryId: string,
  opts: { postedById: string | null; approvedById?: string | null },
) {
  await tx.$queryRaw`SELECT id FROM journal_entries WHERE id = ${entryId} FOR UPDATE`;
  const e = await tx.journalEntry.findUnique({ where: { id: entryId } });
  if (!e) throw new NotFoundException('No such entry');
  if (e.status !== 'DRAFT') throw new ConflictException('This entry is already posted');
  if (!e.legalEntityId)
    throw new ConflictException('An entry is written in the books of a company');
  const day = e.journalDate.toISOString().slice(0, 10);
  try {
    const n = await nextNumber(tx, e.legalEntityId, day);
    await tx.journalEntry.update({
      where: { id: entryId },
      data: {
        status: 'POSTED',
        journalNumber: n.number,
        yearId: n.yearId,
        postedAt: new Date(),
        postedById: opts.postedById,
        ...(opts.approvedById ? { approvedById: opts.approvedById, approvedAt: new Date() } : {}),
      },
    });
    await keepBalances(tx, entryId);
    // T17 part 0 (L1 place 1, try c): G-1 is a deferred constraint, checked at COMMIT, and
    // Prisma 5's interactive transaction resolves even when Postgres refuses the COMMIT (the
    // entry is gone, the caller is told it posted; reports/proof/T17/part0_commit_probe.txt).
    // So the door checks every deferred guard here, inside the transaction, where a refusal
    // is thrown to the caller.
    await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
  } catch (err) {
    asRefusal(err);
  }
  return tx.journalEntry.findUniqueOrThrow({ where: { id: entryId }, include });
}

/**
 * Writes an entry, and posts it unless it is asked for as a draft. Returns `again: true` with the
 * first entry when its key was used before.
 */
export async function postJournal(tx: Db, input: DoorInput) {
  if (input.eventKey) {
    // One key, one entry: the second caller waits here for the first, then finds it.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${input.eventKey}, 0))`;
    const first = await tx.journalEntry.findUnique({
      where: { eventKey: input.eventKey },
      include,
    });
    if (first) return { entry: first, again: true };
  }
  const totals = checkLines(input);
  let id: string;
  try {
    id = (await insertEntry(tx, input, totals)).id;
  } catch (err) {
    return asRefusal(err);
  }
  if (input.status === 'DRAFT') {
    return {
      entry: await tx.journalEntry.findUniqueOrThrow({ where: { id }, include }),
      again: false,
    };
  }
  const entry = await postDraft(tx, id, { postedById: input.makerId });
  return { entry, again: false };
}

/**
 * Turns an entry back: a second entry, every line the other way round, dated on an open day,
 * pointing at the first. The first never changes (G-2). Only once (reversed_from_id is unique).
 */
export async function reverseJournal(
  tx: Db,
  originalId: string,
  opts: {
    date: string;
    makerId: string | null;
    reason?: string | null;
    eventKey?: string | null;
    /** T17 part 0 (a): above the limit the mirror is written as a draft that waits for a yes. */
    status?: 'POSTED' | 'DRAFT';
    asked?: boolean;
  },
) {
  const o = await tx.journalEntry.findUnique({
    where: { id: originalId },
    include: { lines: { orderBy: { lineNo: 'asc' } } },
  });
  if (!o) throw new NotFoundException('No such entry');
  if (o.status !== 'POSTED') throw new ConflictException('Only a posted entry is turned back');
  if (!o.legalEntityId)
    throw new ConflictException('An entry outside the books of a company is not turned back here');
  const already = await tx.journalEntry.findFirst({ where: { reversedFromId: originalId } });
  if (already && already.status === 'DRAFT')
    throw new ConflictException("Turning this entry back waits for the owner's yes already");
  if (already)
    throw new ConflictException(`This entry was turned back already, by ${already.journalNumber}`);
  return postJournal(tx, {
    orgId: o.orgId,
    legalEntityId: o.legalEntityId,
    branchId: o.branchId,
    date: opts.date,
    words: `Turns back ${o.journalNumber}${opts.reason?.trim() ? `: ${opts.reason.trim()}` : ''}`,
    reference: o.reference,
    paper: { type: 'REVERSAL', id: o.id },
    reversedFromId: o.id,
    // The mirror of a hand entry is a hand entry; the mirror of a rule's entry is not typed by anyone.
    byHand: o.byHand,
    ruleKey: o.byHand ? null : o.ruleKey ? `${o.ruleKey}:undone` : 'REVERSAL',
    makerId: opts.makerId,
    kind: o.kind,
    businessDay: o.businessDay,
    eventKey: opts.eventKey ?? `REVERSE:${o.id}`,
    currencyCode: o.currencyCode,
    status: opts.status ?? 'POSTED',
    asked: opts.asked ?? false,
    lines: o.lines.map((l) => ({
      accountId: l.accountId,
      direction: l.direction === 'DEBIT' ? ('CREDIT' as const) : ('DEBIT' as const),
      amount: l.amount,
      costCenterId: l.costCenterId,
      branchId: l.branchId,
      partyType: l.partyType,
      partyId: l.partyId,
      taxCodeId: l.taxCodeId,
      taxBase: l.taxBase,
      subjectType: l.subjectType,
      subjectId: l.subjectId,
      eventId: l.eventId,
      description: l.description,
    })),
  });
}
