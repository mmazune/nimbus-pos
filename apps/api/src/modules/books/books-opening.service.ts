import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MoveInRowKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { BooksCtx, companyOf } from './company';
import { postJournal } from './journal-door';
import { refused } from './refusal';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';

type Db = Prisma.TransactionClient;
const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** One line of the first day as a person types it or a file gives it. */
export interface OpeningRowIn {
  kind?: 'BALANCE' | 'OPEN_SUPPLIER_INVOICE' | 'OPEN_CUSTOMER_INVOICE';
  /** The account's number in the chart (1210), or its id. */
  account?: string;
  side?: string;
  amount?: string;
  party?: string;
  reference?: string;
}

/** The control account each list must add up to (X4 3.4): suppliers we owe, customers who owe us. */
const LISTS: Record<string, { code: string; side: 'DEBIT' | 'CREDIT'; words: string }> = {
  OPEN_SUPPLIER_INVOICE: { code: '2010', side: 'CREDIT', words: 'suppliers we owe' },
  OPEN_CUSTOMER_INVOICE: { code: '1310', side: 'DEBIT', words: 'customers who owe us' },
};

const dayBefore = (d: string) =>
  new Date(Date.parse(`${d}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10);
const dayAfter = (d: string) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);

/** A CSV line split on commas, with "quoted, fields" kept whole. */
function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/**
 * L1 part 6: the first day. Opening balances are written as one draft (typed or read from a CSV
 * file), checked line by line, and accepted by a second person: accepting posts ONE opening
 * entry (P-82, kind OPENING) on the day before the first day of the books, through the one door,
 * and the books' first day is set. Both sides must be equal, and each list (open supplier and
 * customer invoices) must add up to its control account. Nothing touches the books before it is
 * accepted; once accepted or dropped it never changes.
 */
@Injectable()
export class BooksOpeningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private db() {
    return this.prisma as unknown as Db;
  }

  /** Checks every line and the whole; returns the rows with their problem, and what is wrong overall. */
  private async check(tx: Db, le: string, asAt: string, rows: OpeningRowIn[]) {
    const accounts = await tx.account.findMany({ where: { legalEntityId: le } });
    const byCode = new Map(accounts.map((a) => [a.code, a]));
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const out = rows.map((r, i) => {
      const problems: string[] = [];
      const kind = (r.kind ?? 'BALANCE').toUpperCase() as MoveInRowKind;
      if (!['BALANCE', 'OPEN_SUPPLIER_INVOICE', 'OPEN_CUSTOMER_INVOICE'].includes(kind)) {
        problems.push(
          `"${r.kind}" is not a kind of line (BALANCE, OPEN_SUPPLIER_INVOICE, OPEN_CUSTOMER_INVOICE)`,
        );
      }
      const list = LISTS[kind];
      const a = list
        ? byCode.get(list.code)
        : (byCode.get(String(r.account ?? '').trim()) ?? byId.get(String(r.account ?? '').trim()));
      if (!list && !a)
        problems.push(`no account "${r.account ?? ''}" in the chart of this company`);
      if (a?.archivedAt) problems.push(`account ${a.code} is put away`);
      const side = list
        ? list.side
        : String(r.side ?? '')
            .trim()
            .toUpperCase();
      if (!list && side !== 'DEBIT' && side !== 'CREDIT')
        problems.push(`side "${r.side ?? ''}" is DEBIT or CREDIT`);
      let amount: Decimal | null = null;
      const text = String(r.amount ?? '').replace(/[ ,]/g, '');
      if (!/^\d+(\.\d+)?$/.test(text)) problems.push(`amount "${r.amount ?? ''}" is not a number`);
      else {
        amount = new Decimal(text);
        if (amount.lte(0)) problems.push('an amount is above zero');
        if (!amount.isInteger()) problems.push('shillings are whole: no cents');
      }
      if (list && !r.party?.trim())
        problems.push(`an open invoice names whose it is (${list.words})`);
      return {
        lineNo: i + 1,
        kind,
        raw: r as any,
        accountId: a?.id ?? null,
        accountCode: a?.code ?? null,
        side: (side === 'DEBIT' || side === 'CREDIT' ? side : null) as 'DEBIT' | 'CREDIT' | null,
        amount,
        party: r.party?.trim() || null,
        reference: r.reference?.trim() || null,
        problem: problems.length ? problems.join('; ') : null,
      };
    });
    const whole: string[] = [];
    if (!DAY.test(asAt)) whole.push('the day is written 2026-10-31');
    const le0 = await tx.legalEntity.findUniqueOrThrow({ where: { id: le } });
    if (le0.booksStartOn && DAY.test(asAt)) {
      const first = le0.booksStartOn.toISOString().slice(0, 10);
      if (asAt !== dayBefore(first))
        whole.push(
          `the books of this company start on ${first}: their opening stands on ${dayBefore(first)}`,
        );
    }
    const balances = out.filter((r) => r.kind === 'BALANCE' && r.amount && r.side);
    const debit = balances
      .filter((r) => r.side === 'DEBIT')
      .reduce((s, r) => s.add(r.amount!), new Decimal(0));
    const credit = balances
      .filter((r) => r.side === 'CREDIT')
      .reduce((s, r) => s.add(r.amount!), new Decimal(0));
    if (!balances.length) whole.push('there are no balances');
    if (!debit.equals(credit))
      whole.push(`both sides are equal: debits ${debit.toFixed(0)}, credits ${credit.toFixed(0)}`);
    const lists = Object.entries(LISTS).map(([kind, l]) => {
      const listSum = out
        .filter((r) => r.kind === kind && r.amount)
        .reduce((s, r) => s.add(r.amount!), new Decimal(0));
      const acct = byCode.get(l.code);
      const accountSum = balances
        .filter((r) => r.accountId === acct?.id)
        .reduce((s, r) => s.add(r.side === l.side ? r.amount! : r.amount!.neg()), new Decimal(0));
      const agree = listSum.equals(accountSum);
      if (!agree) {
        whole.push(
          `the list of ${l.words} (${listSum.toFixed(0)}) does not equal account ${l.code} (${accountSum.toFixed(0)})`,
        );
      }
      return {
        list: kind,
        account: l.code,
        listSum: listSum.toFixed(2),
        accountSum: accountSum.toFixed(2),
        agree,
      };
    });
    const accepted = await tx.moveIn.findFirst({ where: { legalEntityId: le, state: 'ACCEPTED' } });
    if (accepted) whole.push('this company already has its accepted opening');
    const lineProblems = out.filter((r) => r.problem).length;
    return {
      rows: out,
      debit: debit.toFixed(2),
      credit: credit.toFixed(2),
      lists,
      wrong: whole,
      lineProblems,
      ready: whole.length === 0 && lineProblems === 0,
    };
  }

  private view(m: any, checked: Awaited<ReturnType<BooksOpeningService['check']>>) {
    return {
      id: m.id,
      state: m.state,
      source: m.source,
      asAt: m.asAt.toISOString().slice(0, 10),
      makerId: m.makerId,
      acceptedById: m.acceptedById,
      journalEntryId: m.journalEntryId,
      ready: checked.ready,
      wrong: checked.wrong,
      lineProblems: checked.lineProblems,
      debit: checked.debit,
      credit: checked.credit,
      lists: checked.lists,
      rows: checked.rows.map((r) => ({
        lineNo: r.lineNo,
        kind: r.kind,
        account: r.accountCode,
        side: r.side,
        amount: r.amount?.toFixed(2) ?? null,
        party: r.party,
        reference: r.reference,
        problem: r.problem,
      })),
    };
  }

  /** Writes a draft first day (typed, or from a file) and answers with its check. */
  async draft(
    userId: string,
    ctx: BooksCtx,
    dto: { asAt: string; rows: OpeningRowIn[]; source?: 'TYPED' | 'FILE'; fileName?: string },
  ) {
    if (!Array.isArray(dto.rows) || dto.rows.length === 0)
      throw new BadRequestException('A first day has its lines');
    if (!DAY.test(dto.asAt ?? '')) throw new BadRequestException('The day is written 2026-10-31');
    const out = await this.prisma.$transaction(async (tx) => {
      const le = await companyOf(tx, ctx);
      const checked = await this.check(tx, le, dto.asAt, dto.rows);
      const m = await tx.moveIn.create({
        data: {
          orgId: ctx.organizationId,
          legalEntityId: le,
          source: dto.source ?? 'TYPED',
          asAt: new Date(`${dto.asAt}T00:00:00Z`),
          makerId: userId,
          fileName: dto.fileName ?? null,
          rows: {
            create: checked.rows.map((r) => ({
              lineNo: r.lineNo,
              kind: r.kind,
              raw: r.raw,
              accountId: r.accountId,
              side: r.side,
              amount: r.amount,
              party: r.party,
              reference: r.reference,
              problem: r.problem,
            })),
          },
        },
      });
      // T17 part 0 (d): the first day is accepted by a second person; those who may are told.
      await this.alerts.raise(tx as any, ctx, {
        kind: 'BOOKS_SECOND_PERSON' as any,
        subjectType: 'MoveIn',
        subjectId: m.id,
        summary: 'A first day of the books waits to be accepted by a second person',
        payload: { moveInId: m.id },
      });
      return this.view(m, checked);
    });
    await this.audit.log({
      action: 'OPENING_DRAFTED',
      actorUserId: userId,
      entityType: 'MoveIn',
      entityId: out.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        source: out.source,
        lines: out.rows.length,
        ready: out.ready,
      },
    });
    return out;
  }

  /** B-OPN-002: a CSV file (kind,account,side,amount,party,reference), with a preview line by line. */
  async importCsv(
    userId: string,
    ctx: BooksCtx,
    dto: { asAt: string; csv: string; fileName?: string },
  ) {
    const text = String(dto.csv ?? '').replace(/\r/g, '');
    const lines = text.split('\n').filter((l) => l.trim());
    if (lines.length < 2)
      throw new BadRequestException('The file has a head line and at least one line');
    const head = splitCsv(lines[0]).map((h) => h.toLowerCase());
    for (const need of ['kind', 'account', 'side', 'amount']) {
      if (!head.includes(need))
        throw new BadRequestException(`The head line names the column "${need}"`);
    }
    const rows: OpeningRowIn[] = lines.slice(1).map((l) => {
      const cells = splitCsv(l);
      const get = (k: string) => (head.indexOf(k) >= 0 ? cells[head.indexOf(k)] : undefined);
      return {
        kind: (get('kind') || 'BALANCE') as any,
        account: get('account'),
        side: get('side'),
        amount: get('amount'),
        party: get('party'),
        reference: get('reference'),
      };
    });
    return this.draft(userId, ctx, {
      asAt: dto.asAt,
      rows,
      source: 'FILE',
      fileName: dto.fileName,
    });
  }

  private async moveIn(tx: Db, ctx: BooksCtx, id: string) {
    const le = await companyOf(tx, ctx);
    await tx.$queryRaw`SELECT id FROM move_ins WHERE id = ${id} FOR UPDATE`;
    const m = await tx.moveIn.findFirst({
      where: { id, legalEntityId: le },
      include: { rows: { orderBy: { lineNo: 'asc' } } },
    });
    if (!m) throw new NotFoundException('No such first day in the books of this company');
    return { m, le };
  }

  private rowsIn(m: { rows: any[] }): OpeningRowIn[] {
    return m.rows.map((r) => r.raw as OpeningRowIn);
  }

  async preview(ctx: BooksCtx, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const { m, le } = await this.moveIn(tx, ctx, id);
      return this.view(
        m,
        await this.check(tx, le, m.asAt.toISOString().slice(0, 10), this.rowsIn(m)),
      );
    });
  }

  /**
   * The second person accepts: one opening entry is posted through the door on the day before the
   * first day, the books' first day is set, and the first day is frozen.
   */
  async accept(userId: string, ctx: BooksCtx, id: string) {
    const out = await refused(() =>
      this.prisma.$transaction(async (tx) => {
        const { m, le } = await this.moveIn(tx, ctx, id);
        if (m.state !== 'DRAFT')
          throw new ConflictException(`This first day is already ${m.state.toLowerCase()}`);
        if (m.makerId === userId) {
          throw new ForbiddenException({
            code: 'SAME_PERSON',
            message: 'The first day is accepted by a second person, not by the one who wrote it',
          });
        }
        const asAt = m.asAt.toISOString().slice(0, 10);
        const checked = await this.check(tx, le, asAt, this.rowsIn(m));
        if (!checked.ready) {
          throw new ConflictException({
            code: 'OPENING_NOT_READY',
            message: 'The first day is not right yet',
            wrong: checked.wrong,
            lineProblems: checked.lineProblems,
          });
        }
        const company = await tx.legalEntity.findUniqueOrThrow({ where: { id: le } });
        if (!company.booksStartOn) {
          await tx.legalEntity.update({
            where: { id: le },
            data: { booksStartOn: new Date(`${dayAfter(asAt)}T00:00:00Z`) },
          });
        }
        const branch = await tx.branch.findFirst({
          where: { legalEntityId: le },
          select: { id: true },
        });
        const { entry } = await postJournal(tx, {
          orgId: ctx.organizationId,
          legalEntityId: le,
          branchId: ctx.branchId ?? branch?.id ?? null,
          date: asAt,
          words: `Opening balances on ${asAt}`,
          paper: { type: 'MOVE_IN', id: m.id },
          ruleKey: 'P-82',
          kind: 'OPENING',
          byHand: false,
          makerId: m.makerId,
          approvedById: userId,
          eventKey: `OPENING:${le}`,
          lines: checked.rows
            .filter((r) => r.kind === 'BALANCE')
            .map((r) => ({
              accountId: r.accountId!,
              direction: r.side!,
              amount: r.amount!,
              description: r.reference ?? null,
            })),
        });
        const accepted = await tx.moveIn.update({
          where: { id: m.id },
          data: {
            state: 'ACCEPTED',
            acceptedById: userId,
            acceptedAt: new Date(),
            journalEntryId: entry.id,
          },
        });
        await this.alerts.clear(tx as any, ctx, 'BOOKS_SECOND_PERSON' as any, 'MoveIn', m.id, 'answered');
        return { moveIn: accepted, entry };
      }),
    );
    await this.audit.log({
      action: 'OPENING_ACCEPTED',
      actorUserId: userId,
      entityType: 'MoveIn',
      entityId: id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        journalEntryId: out.entry.id,
        journalNumber: out.entry.journalNumber,
      },
    });
    return out;
  }

  /** Throw a draft away, with a reason; it stays, dropped. */
  async drop(userId: string, ctx: BooksCtx, id: string, why: string) {
    if (!why?.trim()) throw new BadRequestException('Say why it is dropped');
    const out = await this.prisma.$transaction(async (tx) => {
      const { m } = await this.moveIn(tx, ctx, id);
      if (m.state !== 'DRAFT')
        throw new ConflictException(`This first day is already ${m.state.toLowerCase()}`);
      const dropped = await tx.moveIn.update({
        where: { id },
        data: { state: 'DROPPED', droppedWhy: why.trim() },
      });
      await this.alerts.clear(tx as any, ctx, 'BOOKS_SECOND_PERSON' as any, 'MoveIn', id, 'dropped');
      return dropped;
    });
    await this.audit.log({
      action: 'OPENING_DROPPED',
      actorUserId: userId,
      entityType: 'MoveIn',
      entityId: id,
      metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, why: why.trim() },
    });
    return out;
  }
}
