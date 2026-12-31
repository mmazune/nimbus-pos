import { BadRequestException, Injectable, PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';

/** Records that hold pay: their lines show who and when, never what (L1 part 7, R14). */
export const PAY_RECORDS = [
  'compensation_profiles',
  'CompensationProfile',
  'pay_components',
  'PayComponent',
  'payroll_adjustments',
  'PayrollAdjustment',
  'pay_runs',
  'PayRun',
  'pay_slips',
  'PaySlip',
];
const PAY_KIND = /COMPENSATION|PAYROLL|PAY_RUN|PAYSLIP|PAY_SLIP|SALARY|WAGE/i;
const PAY_RIGHT = 'pos:hr:compensation:read';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** An export is whole or refused: never cut silently (data-money §7). */
export const TRAIL_EXPORT_MAX = 100_000;

export interface TrailQuery {
  from?: string;
  to?: string;
  personId?: string;
  kind?: string;
  recordType?: string;
  recordId?: string;
  source?: 'audit' | 'change';
  branch?: 'this' | 'all';
  limit?: number;
  offset?: number;
}

export interface TrailCtx {
  organizationId: string;
  branchId: string;
  /** The owner and the accountant see the whole company; everyone else their branch. */
  wholeCompany: boolean;
}

export interface TrailLine {
  source: string;
  id: string;
  at: string;
  branchId: string | null;
  personId: string | null;
  person: string | null;
  kind: string;
  recordType: string | null;
  recordId: string | null;
  address: string | null;
  device: string | null;
  why: string | null;
  detail: unknown;
  masked: boolean;
}

/**
 * T17 part 8: one trail. One read over `audit_logs` (who did what, and why) and `change_log`
 * (every row any write touched, T16A), through the view `the_trail`: who, when, where (branch),
 * on which machine (address and device), what it was and what it became (the audit line's detail;
 * the change line names the columns), and why. Filter by person, day, kind and record; every
 * record's own page asks for its own lines. Pay records are masked for whoever lacks the pay
 * right. Neither table can be changed or emptied, also not in raw SQL (migration 20261231140000).
 */
@Injectable()
export class TrailService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * T17-D27: the whole company's trail is read only by whoever sees the whole company (the owner and
   * the accountant). Anyone else reads the trail of the branch they are in, whatever they ask for.
   */
  private where(ctx: TrailCtx, q: TrailQuery): Prisma.Sql {
    const w: Prisma.Sql[] = [Prisma.sql`t.org_id = ${ctx.organizationId}`];
    if (q.branch !== 'all' || !ctx.wholeCompany)
      w.push(Prisma.sql`(t.branch_id = ${ctx.branchId} OR t.branch_id IS NULL)`);
    if (q.from) {
      if (!DAY.test(q.from)) throw new BadRequestException('from is written YYYY-MM-DD');
      w.push(Prisma.sql`t.at >= ${new Date(`${q.from}T00:00:00+03:00`)}`);
    }
    if (q.to) {
      if (!DAY.test(q.to)) throw new BadRequestException('to is written YYYY-MM-DD');
      w.push(Prisma.sql`t.at < ${new Date(Date.parse(`${q.to}T00:00:00+03:00`) + 86_400_000)}`);
    }
    if (q.personId) w.push(Prisma.sql`t.person_id = ${q.personId}`);
    if (q.kind) w.push(Prisma.sql`t.kind = ${q.kind}`);
    if (q.recordType) w.push(Prisma.sql`t.record_type = ${q.recordType}`);
    if (q.recordId) w.push(Prisma.sql`t.record_id = ${q.recordId}`);
    if (q.source) w.push(Prisma.sql`t.source = ${q.source}`);
    return Prisma.join(w, ' AND ');
  }

  async read(ctx: TrailCtx, rights: string[], q: TrailQuery) {
    const limit = Math.min(Math.max(Number(q.limit ?? 100), 1), 1000);
    const offset = Math.max(Number(q.offset ?? 0), 0);
    const where = this.where(ctx, q);
    const [{ n }] = await this.prisma.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM the_trail t WHERE ${where}`;
    const rows = await this.lines(where, rights, limit, offset);
    return { count: n, limit, offset, lines: rows };
  }

  private async lines(
    where: Prisma.Sql,
    rights: string[],
    limit: number,
    offset: number,
  ): Promise<TrailLine[]> {
    // A journal entry that touches a pay account is pay too (T17-D14): its lines carry the amounts.
    const rows = await this.prisma.$queryRaw<Record<string, any>[]>`
      SELECT t.*, u.first_name, u.last_name,
             (t.record_type IN ('JournalEntry', 'journal_entries') AND EXISTS (
                SELECT 1 FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id
                 WHERE jl.journal_entry_id = t.record_id
                   AND ((a.account_type::text = 'EXPENSE' AND a.subtype = 'Staff') OR a.sub_ledger = 'Payroll'))) AS pay_entry
        FROM the_trail t LEFT JOIN users u ON u.id = t.person_id
       WHERE ${where} ORDER BY t.at DESC, t.id DESC LIMIT ${limit} OFFSET ${offset}`;
    const pay = rights.includes(PAY_RIGHT);
    return rows.map((r) => {
      const masked =
        !pay &&
        (PAY_RECORDS.includes(r.record_type) ||
          PAY_KIND.test(String(r.kind ?? '')) ||
          r.pay_entry === true);
      return {
        source: r.source,
        id: String(r.id),
        at: new Date(r.at).toISOString(),
        branchId: r.branch_id ?? null,
        personId: r.person_id ?? null,
        person: r.first_name
          ? `${r.first_name} ${String(r.last_name ?? '').slice(0, 1)}.`.trim()
          : null,
        kind: r.kind,
        recordType: r.record_type ?? null,
        recordId: masked ? null : (r.record_id ?? null),
        address: r.address ?? null,
        device: r.device ?? null,
        why: masked ? null : (r.why ?? null),
        detail: masked ? { pay: 'shown only to whoever holds the pay right' } : r.detail,
        masked,
      };
    });
  }

  /** The whole selection as CSV, or a refusal when it is larger than one file may be. */
  async csv(ctx: TrailCtx, rights: string[], q: TrailQuery): Promise<string> {
    const where = this.where(ctx, q);
    const [{ n }] = await this.prisma.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM the_trail t WHERE ${where}`;
    if (n > TRAIL_EXPORT_MAX)
      throw new PayloadTooLargeException(
        `${n} lines: an export holds at most ${TRAIL_EXPORT_MAX}. Choose fewer days.`,
      );
    const rows = await this.lines(where, rights, Math.max(n, 1), 0);
    const cell = (v: unknown) => {
      const s = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = [
      'at',
      'source',
      'kind',
      'person',
      'branchId',
      'recordType',
      'recordId',
      'address',
      'device',
      'why',
      'detail',
    ];
    const body = rows.map((r) =>
      [
        r.at,
        r.source,
        r.kind,
        r.person ?? r.personId,
        r.branchId,
        r.recordType,
        r.recordId,
        r.address,
        r.device,
        r.why,
        r.detail,
      ]
        .map(cell)
        .join(','),
    );
    return [head.join(','), ...body].join('\n') + '\n';
  }
}
