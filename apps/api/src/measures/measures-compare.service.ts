import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../common/prisma';
import { businessDayOf } from '../modules/approval-requests/business-day';
import { JobsService } from '../modules/jobs/jobs.service';
import { MoneyCaptureService } from '../modules/money-capture/money-capture.service';
import { StaffAlertsService } from '../modules/staff-alerts/staff-alerts.service';
import { dayAdd } from './filters';
import { MeasuresService } from './measures.service';
import { SUMMED, Term } from './register';
import { rowsSql } from './sources';

type Db = Prisma.TransactionClient | PrismaService;

/** The days the nightly comparison reads back. */
export const COMPARE_DAYS = 35;
const CENT = new Decimal('0.005');

export interface CheckLine {
  businessDay: string;
  measureId: string;
  figure: string;
  rowsSum: string;
  kept: string | null;
  dayTax: string | null;
  differs: boolean;
}

/**
 * T17 part 7: each night, for each venue and each of the last 35 days that has kept totals, every
 * summed measure three ways: its figure (`figureOf` read from the rows), the sum of its rows
 * (`rowsFor`), and its kept total (part 5). The register's sales (VAT in) and its tax are also set
 * against `GET /money/day-tax`. They agree to the cent, or ONE alert per measure and day goes to the
 * owner and the accountant (MEASURES_DIFFER), naming the measure and the day. Each comparison is
 * kept in `measure_checks`, which nobody can change.
 */
@Injectable()
export class MeasuresCompareService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly measures: MeasuresService,
    private readonly money: MoneyCaptureService,
    private readonly alerts: StaffAlertsService,
  ) {}

  onModuleInit() {
    this.jobs.register('measures.compare', async (c) => {
      if (!c.run.orgId || !c.run.branchId) return { skipped: 'no venue' };
      const r = await this.compare(
        c.tx as unknown as Db,
        c.run.orgId,
        c.run.branchId,
        c.now,
        c.run.id,
      );
      return {
        days: r.days,
        checked: r.lines.length,
        differ: r.lines.filter((l) => l.differs).length,
      };
    });
  }

  async compare(
    db: Db,
    orgId: string,
    branchId: string,
    now: Date,
    jobRunId: string | null = null,
    days = COMPARE_DAYS,
  ) {
    const E = await this.measures.endsHour(orgId);
    const today = businessDayOf(now, E);
    const window: string[] = [];
    for (let k = 1; k <= days; k++) window.push(dayAdd(today, -k));
    const kept = new Set(await this.measures.keptDays(db, [branchId], window, today));
    const ctx = { organizationId: orgId, branchId };
    const lines: CheckLine[] = [];
    for (const day of window.filter((d) => kept.has(d)).sort()) {
      const f = { from: day, to: day, branchIds: [branchId] };
      const figureOf = new Map<string, Decimal>();
      const rowsOf = new Map<string, Decimal>();
      const keptOf = new Map<string, Decimal>();
      const term = async (t: Term) => {
        const k = `${t.fact}|${t.col}|${(t.method ?? []).join(',')}`;
        if (!figureOf.has(k)) {
          figureOf.set(
            k,
            (await this.measures.sumOf(db, [{ ...t, sign: 1 }], f, E, today, undefined, true))
              .total,
          );
          const meth = t.method?.length
            ? Prisma.sql`AND (${Prisma.join(
                t.method.map((p) => Prisma.sql`x.method LIKE ${p}`),
                ' OR ',
              )})`
            : Prisma.empty;
          // T19 0a/D9: a paid-only term (the day's tax) sums its paid rows only.
          const paid = t.paidOnly ? Prisma.sql`AND x.paid` : Prisma.empty;
          const [r] = await db.$queryRaw<{ s: string }[]>`
            SELECT COALESCE(sum(x.${Prisma.raw(t.col)}), 0)::text AS s FROM (${rowsSql(t.fact, f, E)}) x WHERE true ${meth} ${paid}`;
          rowsOf.set(k, new Decimal(r.s));
          const kmeth = t.method?.length
            ? Prisma.sql`AND (${Prisma.join(
                t.method.map((p) => Prisma.sql`method LIKE ${p}`),
                ' OR ',
              )})`
            : Prisma.empty;
          const [q] = await db.$queryRaw<{ s: string }[]>`
            SELECT COALESCE(sum(${Prisma.raw(t.col)}), 0)::text AS s FROM day_totals
             WHERE branch_id = ${branchId} AND business_day = ${day} AND fact = ${t.fact} ${kmeth}`;
          // A paid-only term is never read from the kept totals (measures.service sumOf): its
          // kept side is its own paid rows, so only the figure, the rows and the day-tax are compared.
          keptOf.set(k, t.paidOnly ? new Decimal(r.s) : new Decimal(q.s));
        }
        return {
          figure: figureOf.get(k)!.mul(t.sign),
          rows: rowsOf.get(k)!.mul(t.sign),
          kept: keptOf.get(k)!.mul(t.sign),
        };
      };
      let dayTax: { sold: Decimal; tax: Decimal } | null = null;
      for (const d of SUMMED) {
        let figure = new Decimal(0);
        let rows = new Decimal(0);
        let keptSum = new Decimal(0);
        for (const t of d.terms!) {
          const v = await term(t);
          figure = figure.add(v.figure);
          rows = rows.add(v.rows);
          keptSum = keptSum.add(v.kept);
        }
        let tax: Decimal | null = null;
        if (d.id === 'sales.charged' || d.id === 'tax.day') {
          if (!dayTax) {
            const t = await this.money.dayTax(ctx, day);
            const back = t.byRate.reduce((a, r) => a.add(r.givenBack), new Decimal(0));
            const taxBack = t.byRate.reduce((a, r) => a.add(r.taxGivenBack), new Decimal(0));
            dayTax = { sold: new Decimal(t.sold).sub(back), tax: new Decimal(t.tax).sub(taxBack) };
          }
          tax = d.id === 'sales.charged' ? dayTax.sold : dayTax.tax;
        }
        // T19 0a/D9: the day-tax counts paid bills only, so a day still open is compared with
        // what of the figure is paid (the figure less "not paid yet").
        const paidPart =
          d.id === 'sales.charged'
            ? figure.sub(await this.measures.notPaidYet(db, d.terms!, f, E))
            : figure;
        const apart = (a: Decimal, b: Decimal | null) => b != null && a.sub(b).abs().gte(CENT);
        const differs = apart(figure, rows) || apart(figure, keptSum) || apart(paidPart, tax);
        lines.push({
          businessDay: day,
          measureId: d.id,
          figure: figure.toFixed(2),
          rowsSum: rows.toFixed(2),
          kept: keptSum.toFixed(2),
          dayTax: tax == null ? null : tax.toFixed(2),
          differs,
        });
      }
    }
    if (lines.length)
      await db.measureCheck.createMany({
        data: lines.map((l) => ({
          orgId,
          branchId,
          businessDay: l.businessDay,
          measureId: l.measureId,
          figure: l.figure,
          rowsSum: l.rowsSum,
          kept: l.kept,
          dayTax: l.dayTax,
          differs: l.differs,
          jobRunId,
        })),
      });
    for (const l of lines.filter((x) => x.differs)) {
      await this.alerts.raise(
        db as any,
        ctx as any,
        {
          kind: 'MEASURES_DIFFER',
          subjectType: 'Measure',
          subjectId: `${l.measureId}@${l.businessDay}`,
          summary: `${l.measureId} on ${l.businessDay}: the figure, its rows${l.dayTax != null ? ', the day-tax' : ''} and the kept total do not agree`,
          payload: {
            measureId: l.measureId,
            businessDay: l.businessDay,
            figure: l.figure,
            rowsSum: l.rowsSum,
            kept: l.kept,
            dayTax: l.dayTax,
          },
        } as any,
      );
    }
    return { days: [...kept].length, lines };
  }
}
