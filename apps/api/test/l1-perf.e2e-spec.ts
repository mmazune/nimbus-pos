import * as os from 'os';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, P, Venue } from './support/t13-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * L1 Done-when 7: a year of 300,000 lines; one account and the trial balance each answer in under
 * 300 ms. The year is written through the one door (30,000 entries of 10 lines, every guard and
 * the kept balances on), then each read is asked 7 times over HTTP as the accountant and the
 * median and the slowest are printed with the machine's load. Heavy: it runs only with L1_PERF=1.
 */
const run = process.env.L1_PERF === '1' ? describe : describe.skip;
jest.setTimeout(3_600_000);

let w: T2World;
let v: Venue;
let accountant: P;
let le: string;
const ENTRIES = 30_000;
const LINES = 10;
const BATCH = 250;

run('Done-when 7: a year of 300,000 lines', () => {
  beforeAll(async () => {
    w = await bootWorld();
    v = await freshVenue(w, 'L1-PERF');
    accountant = await v.person('Accountant', 'Irene');
    // A company of its own behind this branch, so the year holds these lines only.
    const id = `lel1perf${w.run}`;
    await w.prisma.$executeRaw`
      INSERT INTO legal_entities (id, org_id, legal_name, updated_at) VALUES (${id}, ${w.orgId}, 'Perf Company Ltd', CURRENT_TIMESTAMP)`;
    await w.prisma.branch.update({ where: { id: v.B }, data: { legalEntityId: id } });
    le = await ensureCompany(w.prisma as any, w.orgId, v.B);
  });

  afterAll(async () => {
    await w?.app.close();
  });

  it('writes 300,000 lines, then times one account and the trial balance', async () => {
    const accts = (
      await w.prisma.account.findMany({
        where: { legalEntityId: le, status: 'ACTIVE' },
        orderBy: { code: 'asc' },
      })
    ).map((a) => a.id);
    const sections: string[] = [];
    for (const [c, k] of [
      ['K', 'KITCHEN'],
      ['B', 'BAR'],
      ['F', 'FLOOR'],
    ]) {
      sections.push(
        (
          await w.prisma.costCenter.create({
            data: {
              orgId: w.orgId,
              branchId: v.B,
              code: `P${c}-${w.run}`,
              name: c,
              kind: k,
            } as any,
          })
        ).id,
      );
    }
    const busy = accts[0];
    const t0 = Date.now();
    for (let b = 0; b < ENTRIES / BATCH; b++) {
      await w.prisma.$transaction(
        async (tx) => {
          for (let i = 0; i < BATCH; i++) {
            const n = b * BATCH + i;
            const day = new Date(Date.UTC(2026, 6, 1) + (n % 365) * 86400_000)
              .toISOString()
              .slice(0, 10);
            const lines = [];
            // Nine debits on varied accounts (the first always the busy one), one credit for the sum.
            let sum = 0;
            for (let j = 0; j < LINES - 1; j++) {
              const amount = 1000 + ((n * 7 + j * 13) % 50) * 1000;
              sum += amount;
              lines.push({
                accountId: j === 0 ? busy : accts[(n + j * 17) % accts.length],
                direction: 'DEBIT' as const,
                amount: String(amount),
                costCenterId: sections[(n + j) % 3],
              });
            }
            lines.push({
              accountId: accts[(n * 31 + 5) % accts.length],
              direction: 'CREDIT' as const,
              amount: String(sum),
            });
            await postJournal(tx, {
              orgId: w.orgId,
              legalEntityId: le,
              branchId: v.B,
              date: day,
              words: `Load ${n}`,
              lines,
              byHand: false,
              ruleKey: 'LOAD',
              makerId: null,
            });
          }
        },
        { timeout: 600_000 },
      );
    }
    const loadSeconds = Math.round((Date.now() - t0) / 1000);
    const lineCount = await w.prisma.journalLine.count({
      where: { journalEntry: { legalEntityId: le } },
    });
    expect(lineCount).toBe(ENTRIES * LINES);
    const busyLines = await w.prisma.journalLine.count({
      where: { accountId: busy, journalEntry: { legalEntityId: le } },
    });
    const balanceRows = await w.prisma.accountBalance.count({ where: { legalEntityId: le } });
    await w.prisma.$executeRawUnsafe('ANALYZE journal_lines');
    await w.prisma.$executeRawUnsafe('ANALYZE journal_entries');
    await w.prisma.$executeRawUnsafe('ANALYZE account_balances');

    const time = async (url: string) => {
      const ms: number[] = [];
      for (let k = 0; k < 7; k++) {
        const s = process.hrtime.bigint();
        const r = await w.http().get(url).set(v.as(accountant.token));
        ms.push(Number(process.hrtime.bigint() - s) / 1e6);
        expect(r.status).toBe(200);
      }
      ms.sort((a, b) => a - b);
      return {
        median: Math.round(ms[3]),
        slowest: Math.round(ms[6]),
        all: ms.map((x) => Math.round(x)),
      };
    };
    const ledger = await time(
      `/api/accounting/accounts/${busy}/ledger?from=2026-07-01&to=2027-06-30&take=200`,
    );
    const ledgerLast = await time(
      `/api/accounting/accounts/${busy}/ledger?from=2026-07-01&to=2027-06-30&take=200&skip=${busyLines - 200}`,
    );
    const tb = await time('/api/accounting/trial-balance?asAt=2027-06-30');
    const tbSection = await time(
      `/api/accounting/trial-balance?asAt=2026-12-31&costCenterId=${sections[0]}`,
    );
    const level = (
      await w
        .http()
        .get('/api/accounting/trial-balance?asAt=2027-06-30')
        .set(v.as(accountant.token))
    ).body.level;
    const report = {
      lines: lineCount,
      entries: ENTRIES,
      busyAccountLines: busyLines,
      keptBalanceRows: balanceRows,
      loadSeconds,
      oneAccountFirstPage: ledger,
      oneAccountLastPage: ledgerLast,
      trialBalance: tb,
      trialBalanceOneSection: tbSection,
      trialBalanceLevel: level,
      machine: {
        cpus: os.cpus().length,
        model: os.cpus()[0]?.model,
        loadavg: os.loadavg().map((x) => x.toFixed(2)),
        freeMemGB: (os.freemem() / 2 ** 30).toFixed(1),
      },
    };
    // eslint-disable-next-line no-console
    console.log(`L1 Done-when 7: ${JSON.stringify(report, null, 2)}`);
    expect(level).toBe(true);
    for (const t of [ledger, ledgerLast, tb, tbSection]) expect(t.median).toBeLessThan(300);
  });
});
