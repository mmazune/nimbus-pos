import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { JobsService } from '../jobs/jobs.service';
import { BooksCtx, companyOf } from './company';
import { kampalaToday } from './books-periods.service';

type Db = Prisma.TransactionClient;
const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The right that sees one person's pay (R14). Without it, pay is one sum (L1 part 7, law 12). */
export const PAY_RIGHT = 'pos:hr:compensation:read';

/** Pay accounts: what pay costs (subtype Staff) and what is owed on pay (sub-ledger Payroll). */
export function payGroupOf(a: {
  accountType: string;
  subtype: string | null;
  subLedger: string | null;
}): 'cost' | 'owed' | null {
  if (a.accountType === 'EXPENSE' && a.subtype === 'Staff') return 'cost';
  if (a.subLedger === 'Payroll') return 'owed';
  return null;
}

/**
 * An entry as one who may not see one person's pay reads it: every line on a pay account loses
 * its amount (and its words) and says it is masked; the entry's own total, the run's one sum, stays.
 */
export function maskPay<T extends { lines?: any[] }>(entry: T, canSeePay: boolean): T {
  if (canSeePay || !entry.lines) return entry;
  // T17-D14 (part 0, L1 place 4): an entry that touches pay gives the pay away through its
  // totals and its other side (the bank line of one person's advance is that person's pay). Such
  // an entry is read with no amount on any line and no totals; the pay account stays one sum in
  // the trial balance and the chart.
  if (!entry.lines.some((l) => l.account && payGroupOf(l.account))) return entry;
  return {
    ...entry,
    totalDebit: null,
    totalCredit: null,
    totalsMasked: true,
    lines: entry.lines.map((l) =>
      l.account && payGroupOf(l.account)
        ? { ...l, amount: null, description: null, payMasked: true }
        : { ...l, amount: null, taxBase: null, payMasked: true, payMaskedBecause: 'its entry is pay' },
    ),
  };
}

/** The accounts whose lines are pay (the same two groups as `payGroupOf`), as a Prisma filter. */
export const PAY_ACCOUNT_WHERE = {
  OR: [{ accountType: 'EXPENSE' as const, subtype: 'Staff' }, { subLedger: 'Payroll' }],
};

/** The balance in the account's own sense: debit less credit for a debit account, the other way round else. */
const sensed = (side: string | null, debit: Decimal, credit: Decimal) =>
  side === 'CREDIT' ? credit.sub(debit) : debit.sub(credit);

/**
 * L1 part 5: reading the books. One account between two days (brought forward, its lines with a
 * running balance, carried forward); the trial balance on any day; the chart with balances. All
 * read from account_balances (kept by the door in the posting transaction) except the lines
 * themselves. The nightly check adds the lines up again against the kept balances and raises one
 * alert to the accountant and the owner when they differ.
 */
@Injectable()
export class BooksReadService implements OnModuleInit {
  private readonly log = new Logger('BooksNightlyCheck');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
    private readonly jobs: JobsService,
  ) {}

  private db() {
    return this.prisma as unknown as Db;
  }

  // ── One account ──

  async accountLedger(
    ctx: BooksCtx,
    canSeePay: boolean,
    accountId: string,
    q: {
      from?: string;
      to?: string;
      branchId?: string;
      costCenterId?: string;
      skip?: number;
      take?: number;
    },
  ) {
    const le = await companyOf(this.db(), ctx);
    const a = await this.prisma.account.findFirst({ where: { id: accountId, legalEntityId: le } });
    if (!a) throw new NotFoundException('No such account in the books of this company');
    const from = q.from ?? '1900-01-01';
    const to = q.to ?? kampalaToday();
    if (!DAY.test(from) || !DAY.test(to))
      throw new BadRequestException('Days are written 2026-11-05');
    if (from > to) throw new BadRequestException('The first day comes before the last');
    const take = Math.min(Math.max(Number(q.take ?? 200), 1), 1000);
    const skip = Math.max(Number(q.skip ?? 0), 0);
    const br = q.branchId ?? null;
    const cc = q.costCenterId ?? null;
    const sums = await this.prisma.$queryRaw<
      { bd: string; bc: string; pd: string; pc: string; n: bigint }[]
    >`
      SELECT COALESCE(sum(debit) FILTER (WHERE day < ${from}::date), 0)::text AS bd,
             COALESCE(sum(credit) FILTER (WHERE day < ${from}::date), 0)::text AS bc,
             COALESCE(sum(debit) FILTER (WHERE day >= ${from}::date), 0)::text AS pd,
             COALESCE(sum(credit) FILTER (WHERE day >= ${from}::date), 0)::text AS pc,
             COALESCE(sum(lines) FILTER (WHERE day >= ${from}::date), 0)::bigint AS n
        FROM account_balances
       WHERE legal_entity_id = ${le} AND account_id = ${a.id} AND day <= ${to}::date
         AND (${br}::text IS NULL OR branch_id = ${br}) AND (${cc}::text IS NULL OR cost_center_id = ${cc})`;
    const s = sums[0];
    const broughtForward = sensed(a.normalSide, new Decimal(s.bd), new Decimal(s.bc));
    const debit = new Decimal(s.pd);
    const credit = new Decimal(s.pc);
    const carriedForward = broughtForward.add(sensed(a.normalSide, debit, credit));
    const masked = !canSeePay && payGroupOf(a) !== null;
    // One section's or one branch's pay may be fewer than three people's: no figure at all.
    if (masked && (br || cc)) {
      return {
        account: {
          id: a.id,
          code: a.code,
          name: a.name,
          accountType: a.accountType,
          normalSide: a.normalSide,
        },
        from,
        to,
        branchId: br,
        costCenterId: cc,
        broughtForward: null,
        debit: null,
        credit: null,
        carriedForward: null,
        lineCount: null,
        masked: true,
        maskedWhy:
          'Pay is shown for the whole company only, as one sum, to whoever does not hold the pay right',
        skip,
        take,
        lines: [],
      };
    }
    let lines: unknown[] = [];
    if (!masked) {
      const sign = a.normalSide === 'CREDIT' ? -1 : 1;
      lines = await this.prisma.$queryRaw`
        SELECT * FROM (
          SELECT l.id, l.line_no AS "lineNo", e.id AS "entryId", e.journal_number AS "journalNumber", to_char(e.journal_date, 'YYYY-MM-DD') AS day,
                 e.description AS words, l.description AS "lineWords", l.direction, l.amount::text AS amount,
                 l.branch_id AS "branchId", l.cost_center_id AS "costCenterId", l.party_type AS "partyType", l.party_id AS "partyId",
                 (${broughtForward.toFixed(2)}::numeric + sum(CASE WHEN l.direction = 'DEBIT' THEN l.amount ELSE -l.amount END * ${sign})
                    OVER (ORDER BY e.journal_date, e.journal_number, l.line_no ROWS UNBOUNDED PRECEDING))::text AS "runningBalance"
            FROM journal_lines l JOIN journal_entries e ON e.id = l.journal_entry_id
           WHERE l.account_id = ${a.id} AND e.legal_entity_id = ${le} AND e.status <> 'DRAFT'
             AND e.journal_date >= ${from}::date AND e.journal_date <= ${to}::date
             AND (${br}::text IS NULL OR l.branch_id = ${br}) AND (${cc}::text IS NULL OR l.cost_center_id = ${cc})
        ) x ORDER BY day, "journalNumber", "lineNo"
        OFFSET ${skip} LIMIT ${take}`;
    }
    return {
      account: {
        id: a.id,
        code: a.code,
        name: a.name,
        accountType: a.accountType,
        normalSide: a.normalSide,
      },
      from,
      to,
      branchId: br,
      costCenterId: cc,
      broughtForward: broughtForward.toFixed(2),
      debit: debit.toFixed(2),
      credit: credit.toFixed(2),
      carriedForward: carriedForward.toFixed(2),
      lineCount: Number(s.n),
      masked,
      maskedWhy: masked ? 'Pay is shown as one sum to whoever does not hold the pay right' : null,
      skip,
      take,
      lines,
    };
  }

  // ── The trial balance ──

  async trialBalance(
    ctx: BooksCtx,
    canSeePay: boolean,
    q: { asAt?: string; branchId?: string; costCenterId?: string },
  ) {
    const le = await companyOf(this.db(), ctx);
    return this.trialBalanceOf(le, canSeePay, q);
  }

  async trialBalanceOf(
    le: string,
    canSeePay: boolean,
    q: { asAt?: string; branchId?: string; costCenterId?: string },
  ) {
    const asAt = q.asAt ?? kampalaToday();
    if (!DAY.test(asAt)) throw new BadRequestException('A day is written 2026-11-05');
    const br = q.branchId ?? null;
    const cc = q.costCenterId ?? null;
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        code: string;
        name: string;
        accountType: string;
        normalSide: string | null;
        subtype: string | null;
        subLedger: string | null;
        d: string;
        c: string;
      }[]
    >`
      SELECT a.id, a.code, a.name, a.account_type::text AS "accountType", a.normal_side::text AS "normalSide",
             a.subtype, a.sub_ledger AS "subLedger", sum(b.debit)::text AS d, sum(b.credit)::text AS c
        FROM account_balances b JOIN accounts a ON a.id = b.account_id
       WHERE b.legal_entity_id = ${le} AND b.day <= ${asAt}::date
         AND (${br}::text IS NULL OR b.branch_id = ${br}) AND (${cc}::text IS NULL OR b.cost_center_id = ${cc})
       GROUP BY a.id, a.code, a.name, a.account_type, a.normal_side, a.subtype, a.sub_ledger
       ORDER BY a.code`;
    type Line = {
      accountId: string | null;
      code: string;
      name: string;
      accountType: string;
      debit: string;
      credit: string;
      balance: string;
    };
    const lines: Line[] = [];
    const pay = {
      cost: { d: new Decimal(0), c: new Decimal(0) },
      owed: { d: new Decimal(0), c: new Decimal(0) },
    };
    let totalD = new Decimal(0);
    let totalC = new Decimal(0);
    for (const r of rows) {
      const d = new Decimal(r.d);
      const c = new Decimal(r.c);
      const net = d.sub(c);
      const g = canSeePay ? null : payGroupOf(r);
      // Pay left out of one section's or branch's figures is left out of its totals too, so
      // that the totals do not tell it either.
      if (!(g && !canSeePay && (br || cc))) {
        totalD = totalD.add(net.gt(0) ? net : 0);
        totalC = totalC.add(net.lt(0) ? net.neg() : 0);
      }
      if (g) {
        pay[g].d = pay[g].d.add(d);
        pay[g].c = pay[g].c.add(c);
        continue;
      }
      if (net.isZero()) continue;
      lines.push({
        accountId: r.id,
        code: r.code,
        name: r.name,
        accountType: r.accountType,
        debit: net.gt(0) ? net.toFixed(2) : '0.00',
        credit: net.lt(0) ? net.neg().toFixed(2) : '0.00',
        balance: sensed(r.normalSide, d, c).toFixed(2),
      });
    }
    // A section or a branch may hold fewer than three people: without the pay right, pay is shown
    // for the whole company only, never for one section or one branch (L1 part 7).
    const payLeftOut = !canSeePay && !!(br || cc);
    for (const [g, words] of [
      ['cost', 'Pay, all of it, one sum'],
      ['owed', 'Pay owed, all of it, one sum'],
    ] as const) {
      if (payLeftOut) break;
      const net = pay[g].d.sub(pay[g].c);
      if (net.isZero()) continue;
      lines.push({
        accountId: null,
        code: g === 'cost' ? 'PAY' : 'PAY-OWED',
        name: words,
        accountType: g === 'cost' ? 'EXPENSE' : 'LIABILITY',
        debit: net.gt(0) ? net.toFixed(2) : '0.00',
        credit: net.lt(0) ? net.neg().toFixed(2) : '0.00',
        balance: (g === 'cost' ? net : net.neg()).toFixed(2),
      });
    }
    return {
      legalEntityId: le,
      asAt,
      branchId: br,
      costCenterId: cc,
      lines,
      totalDebit: totalD.toFixed(2),
      totalCredit: totalC.toFixed(2),
      level: totalD.equals(totalC),
      payAsOneSum: !canSeePay,
      payLeftOut,
    };
  }

  /** B-COA-001: the chart with each account's balance on a day. */
  async chartWithBalances(ctx: BooksCtx, canSeePay: boolean, asAt?: string) {
    const le = await companyOf(this.db(), ctx);
    const day = asAt ?? kampalaToday();
    if (!DAY.test(day)) throw new BadRequestException('A day is written 2026-11-05');
    const [accounts, sums] = await Promise.all([
      this.prisma.account.findMany({ where: { legalEntityId: le }, orderBy: { code: 'asc' } }),
      this.prisma.$queryRaw<{ id: string; d: string; c: string }[]>`
        SELECT account_id AS id, sum(debit)::text AS d, sum(credit)::text AS c
          FROM account_balances WHERE legal_entity_id = ${le} AND day <= ${day}::date GROUP BY account_id`,
    ]);
    const by = new Map(sums.map((s) => [s.id, s]));
    return {
      legalEntityId: le,
      asAt: day,
      data: accounts.map((a) => {
        const s = by.get(a.id);
        const masked = !canSeePay && payGroupOf(a) !== null;
        return {
          ...a,
          balance:
            masked || !s
              ? masked
                ? null
                : '0.00'
              : sensed(a.normalSide, new Decimal(s.d), new Decimal(s.c)).toFixed(2),
          balanceMasked: masked,
        };
      }),
    };
  }

  // ── The nightly check: the kept balances against the lines added up again ──

  /**
   * Every (company, account, day, branch, section) where the kept balance and the sum of the
   * posted lines differ. Empty when they agree. `le` limits it to one company.
   */
  async compare(le?: string) {
    const only = le ?? null;
    const diffs = await this.prisma.$queryRaw<
      {
        legalEntityId: string;
        accountId: string;
        day: string;
        branchId: string | null;
        costCenterId: string | null;
        keptDebit: string;
        keptCredit: string;
        linesDebit: string;
        linesCredit: string;
      }[]
    >`
      WITH l AS (
        SELECT e.legal_entity_id, l.account_id, e.journal_date AS day, l.branch_id, l.cost_center_id,
               COALESCE(sum(l.amount) FILTER (WHERE l.direction = 'DEBIT'), 0) AS d,
               COALESCE(sum(l.amount) FILTER (WHERE l.direction = 'CREDIT'), 0) AS c
          FROM journal_lines l JOIN journal_entries e ON e.id = l.journal_entry_id
         WHERE e.legal_entity_id IS NOT NULL AND e.status <> 'DRAFT'
           AND (${only}::text IS NULL OR e.legal_entity_id = ${only})
         GROUP BY 1, 2, 3, 4, 5
      ), b AS (
        SELECT legal_entity_id, account_id, day, branch_id, cost_center_id, debit AS d, credit AS c
          FROM account_balances WHERE (${only}::text IS NULL OR legal_entity_id = ${only})
      )
      SELECT COALESCE(l.legal_entity_id, b.legal_entity_id) AS "legalEntityId", COALESCE(l.account_id, b.account_id) AS "accountId",
             to_char(COALESCE(l.day, b.day), 'YYYY-MM-DD') AS day, COALESCE(l.branch_id, b.branch_id) AS "branchId",
             COALESCE(l.cost_center_id, b.cost_center_id) AS "costCenterId",
             COALESCE(b.d, 0)::text AS "keptDebit", COALESCE(b.c, 0)::text AS "keptCredit",
             COALESCE(l.d, 0)::text AS "linesDebit", COALESCE(l.c, 0)::text AS "linesCredit"
        FROM l FULL OUTER JOIN b
          ON b.legal_entity_id = l.legal_entity_id AND b.account_id = l.account_id AND b.day = l.day
         AND b.branch_id IS NOT DISTINCT FROM l.branch_id AND b.cost_center_id IS NOT DISTINCT FROM l.cost_center_id
       WHERE COALESCE(b.d, 0) <> COALESCE(l.d, 0) OR COALESCE(b.c, 0) <> COALESCE(l.c, 0)
       ORDER BY 1, 2, 3
       LIMIT 500`;
    return diffs;
  }

  /** Runs the check for every company and raises one alert per company that differs. */
  async nightlyCheck(byUserId: string | null = null, orgId: string | null = null, tx: Db | null = null) {
    // T17 part 2: on the clock, the alert and the trail line are written in the run's own
    // transaction (`tx`), so a run whose lease was taken over leaves nothing behind.
    const w = (tx ?? this.db()) as any;
    const companies = await this.prisma.legalEntity.findMany({
      where: orgId ? { orgId } : {},
      select: { id: true, orgId: true },
    });
    const out: { legalEntityId: string; differences: number }[] = [];
    for (const c of companies) {
      try {
        const d = await this.compare(c.id);
        out.push({ legalEntityId: c.id, differences: d.length });
        if (d.length) {
          const branch = await this.prisma.branch.findFirst({
            where: { legalEntityId: c.id },
            select: { id: true },
          });
          if (branch) {
            await this.alerts.raise(
              w,
              { organizationId: c.orgId, branchId: branch.id } as any,
              {
                kind: 'BOOKS_DIFFER',
                subjectType: 'LegalEntity',
                subjectId: c.id,
                summary: `The kept balances and the lines differ in ${d.length} place(s); the books need a look`,
                payload: { first: d.slice(0, 5) },
              } as any,
            );
          }
          await w.auditLog.create({
            data: {
              action: 'BOOKS_BALANCES_DIFFER',
              actorUserId: byUserId,
              entityType: 'LegalEntity',
              entityId: c.id,
              orgId: c.orgId,
              branchId: branch?.id ?? null,
              metadata: JSON.parse(
                JSON.stringify({ orgId: c.orgId, branchId: branch?.id ?? null, differences: d.length, first: d.slice(0, 5) }),
              ),
            },
          });
        }
      } catch (e) {
        // One company's failure never stops the others (data-money, tenancy).
        this.log.error(`check of ${c.id} failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return {
      at: new Date().toISOString(),
      companies: out,
      differ: out.filter((o) => o.differences > 0).length,
    };
  }

  /**
   * T17 part 2: the check is the clock's job `books.nightly-check` (02:00 at each company's venue
   * time, one run per company and night, missed nights caught up), no longer a timer of this
   * process: two servers never both run it, and a night the server was down is run when it is back.
   */
  onModuleInit() {
    this.jobs.register('books.nightly-check', async (c) => {
      const r = await this.nightlyCheck(null, c.run.orgId, c.tx as unknown as Db);
      return { companies: r.companies.length, differ: r.differ };
    });
  }
}
