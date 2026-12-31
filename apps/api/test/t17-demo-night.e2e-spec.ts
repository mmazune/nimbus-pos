import * as fs from 'fs';
import * as path from 'path';
import { Test } from '@nestjs/testing';
import { Decimal } from '@prisma/client/runtime/library';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma';
import { MeasuresService } from '../src/measures/measures.service';
import { SUMMED } from '../src/measures/register';
import { MeasureFilters } from '../src/measures/filters';
import { assertDisposableEventDb } from './support/event-db-guard';

/**
 * T17 Done-when 2 on the demo venue: for each summed measure, on Tapas Downtown's whole night
 * (the demo copy loaded by `demo-venue/run.sh` before this run), the figure equals the sum of its
 * rows under five sets of filters: the night, the seven nights to it, its busiest section, its
 * busiest person and its busiest hour. Read only. Run on the demo copy with `T17_DEMO=1`.
 */
jest.setTimeout(600000);
const run = process.env.T17_DEMO === '1' ? describe : describe.skip;

run('T17 Done-when 2 on the demo venue: figureOf = sum of rowsFor, five filter sets', () => {
  it('every summed measure, the whole night', async () => {
    assertDisposableEventDb();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = mod.createNestApplication();
    await app.init();
    try {
      const prisma = app.get(PrismaService);
      const measures = app.get(MeasuresService);
      const [b] = await prisma.$queryRaw<{ id: string; org: string; name: string }[]>`
        SELECT id, organization_id AS org, name FROM branches WHERE name ILIKE 'Tapas Downtown%' ORDER BY created_at LIMIT 1`;
      expect(b).toBeDefined();
      const [n] = await prisma.$queryRaw<{ day: string; bills: bigint }[]>`
        SELECT trading_day AS day, count(*) AS bills FROM orders
         WHERE branch_id = ${b.id} AND status = 'CLOSED' AND trading_day IS NOT NULL
         GROUP BY trading_day ORDER BY count(*) DESC, trading_day DESC LIMIT 1`;
      const day = n.day;
      const ctx = { organizationId: b.org, branchId: b.id, roles: ['OWNER'] } as any;
      const night: MeasureFilters = { from: day, to: day, branchIds: [b.id] };
      // The busiest section, person and hour of the night, from the rows themselves.
      const net = await measures.rowsFor(ctx, 'sales.net', night, { limit: 5000 });
      const top = (k: 'sectionId' | 'personId' | 'hour') => {
        const by = new Map<string, Decimal>();
        for (const r of net.rows) {
          const key = String((r as any)[k] ?? '');
          if (key) by.set(key, (by.get(key) ?? new Decimal(0)).add(new Decimal(String(r.value))));
        }
        return [...by.entries()].sort((x, y) => y[1].cmp(x[1]))[0]?.[0];
      };
      const seven = new Date(`${day}T00:00:00Z`);
      seven.setUTCDate(seven.getUTCDate() - 6);
      const sets: [string, MeasureFilters][] = [
        ['the night', night],
        ['the 7 nights to it', { ...night, from: seven.toISOString().slice(0, 10) }],
        [`busiest section`, { ...night, sectionId: top('sectionId') }],
        [`busiest person`, { ...night, personId: top('personId') }],
        [`busiest hour (${top('hour')}:00)`, { ...night, hour: Number(top('hour')) }],
      ];
      const lines = [
        '# T17 Done-when 2 on the demo venue: figureOf = sum of rowsFor, five filter sets',
        '',
        `${b.name}, the night of ${day} (${n.bills} closed bills), on the demo copy loaded before this run; written by test/t17-demo-night.e2e-spec.ts.`,
        '',
        '| measure | ' + sets.map(([s]) => s).join(' | ') + ' |',
        '|---|' + sets.map(() => '---|').join(''),
      ];
      let compared = 0;
      let nonZero = 0;
      for (const m of SUMMED) {
        const cells: string[] = [];
        for (const [, f] of sets) {
          const a = await measures.figureOf(ctx, m.id, f);
          const r = await measures.rowsFor(ctx, m.id, f, { limit: 5000 });
          expect(r.status).toBe(a.status);
          if (a.status !== 'ok') {
            cells.push(a.status);
            continue;
          }
          expect([m.id, f, r.sum]).toEqual([m.id, f, a.value]);
          if (r.count <= 5000) {
            const own = r.rows.reduce(
              (s, x) => s.add(new Decimal(String(x.value))),
              new Decimal(0),
            );
            expect([m.id, f, own.toFixed(2)]).toEqual([
              m.id,
              f,
              new Decimal(a.value ?? 0).toFixed(2),
            ]);
          }
          compared++;
          if (!new Decimal(a.value ?? 0).isZero()) nonZero++;
          cells.push(`${a.value} = ${r.sum} (${r.count} rows)`);
        }
        lines.push(`| ${m.id} | ${cells.join(' | ')} |`);
      }
      lines.push('', `${compared} comparisons, ${nonZero} of them not zero; every one equal.`);
      expect(nonZero).toBeGreaterThan(20);
      const dir = path.join(__dirname, '../../../reports/proof/T17');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'done2_demo_night.md'), lines.join('\n') + '\n');
    } finally {
      await app.close();
    }
  });
});
