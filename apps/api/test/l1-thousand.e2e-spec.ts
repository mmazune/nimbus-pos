import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal, reverseJournal } from '../src/modules/books/journal-door';
import { BooksReadService } from '../src/modules/books/books-read.service';

/**
 * L1 Done-when 4: 1,000 random entries, a third of them turned back. After each hundred the trial
 * balance is level (debits equal credits, from the kept balances), the kept balances equal the
 * lines added up again (the nightly comparison finds nothing), and the trial balance from the kept
 * balances equals the one from the lines. Random, but from a fixed seed, so a red run can be replayed.
 */
jest.setTimeout(900000);

const D = (v: Prisma.Decimal | string | number) => new Prisma.Decimal(v);
let w: T2World;
let orgId: string;
let le: string;
const branches: string[] = [];
const sections: (string | null)[] = [];
let accounts: string[] = [];

/** A small fixed-seed generator (mulberry32), so a failure can be replayed exactly. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: { name: `L1 Thousand ${w.run}`, slug: `l1-thousand-${w.run}` } as any,
  });
  orgId = org.id;
  for (const n of ['A', 'B']) {
    branches.push(
      (
        await w.prisma.branch.create({
          data: { organizationId: orgId, name: `L1 Thousand ${n} ${w.run}` } as any,
        })
      ).id,
    );
  }
  le = await ensureCompany(w.prisma as any, orgId, branches[0]);
  await w.prisma.branch.update({ where: { id: branches[1] }, data: { legalEntityId: le } });
  for (const [code, kind] of [
    ['K', 'KITCHEN'],
    ['B', 'BAR'],
  ]) {
    sections.push(
      (
        await w.prisma.costCenter.create({
          data: { orgId, branchId: branches[0], code: `${code}-${w.run}`, name: code, kind } as any,
        })
      ).id,
    );
  }
  sections.push(null);
  // Thirty accounts of every type, active ones.
  accounts = (
    await w.prisma.account.findMany({
      where: { legalEntityId: le, status: 'ACTIVE' },
      orderBy: { code: 'asc' },
      select: { id: true },
    })
  )
    .filter((_, i) => i % 6 === 0)
    .map((a) => a.id)
    .slice(0, 30);
});

afterAll(async () => {
  await w?.app.close();
});

/** The trial balance worked out from the lines themselves, for a check that does not trust the kept balances. */
async function fromLines(day: string) {
  const r = await w.prisma.$queryRaw<{ id: string; net: string }[]>`
    SELECT l.account_id AS id, sum(CASE WHEN l.direction = 'DEBIT' THEN l.amount ELSE -l.amount END)::text AS net
      FROM journal_lines l JOIN journal_entries e ON e.id = l.journal_entry_id
     WHERE e.legal_entity_id = ${le} AND e.status <> 'DRAFT' AND e.journal_date <= ${day}::date
     GROUP BY 1 HAVING sum(CASE WHEN l.direction = 'DEBIT' THEN l.amount ELSE -l.amount END) <> 0 ORDER BY 1`;
  return r.map((x) => [x.id, D(x.net).toFixed(2)]);
}

describe('Done-when 4: 1,000 random entries, a third turned back', () => {
  it('is level after every hundred, and the kept balances equal the lines', async () => {
    const rand = rng(20261230);
    const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
    const read = w.app.get(BooksReadService);
    const posted: { id: string; date: string }[] = [];
    let reversed = 0;
    const checks: string[] = [];
    for (let i = 1; i <= 1000; i++) {
      const month = 1 + Math.floor(rand() * 12);
      const date = `2027-${String(month).padStart(2, '0')}-${String(1 + Math.floor(rand() * 28)).padStart(2, '0')}`;
      // After each entry, a third of the time: turn back one written before (not yet turned
      // back), on its own day or later in the same year.
      if (posted.length > 3 && rand() < 1 / 3) {
        const k = Math.floor(rand() * posted.length);
        const target = posted.splice(k, 1)[0];
        const day = target.date > date ? target.date : date;
        await w.prisma.$transaction(
          (tx) =>
            reverseJournal(tx, target.id, { date: day, makerId: null, reason: `random ${i}` }),
          { timeout: 60000 },
        );
        reversed++;
      }
      {
        const n = 2 + Math.floor(rand() * 5);
        const lines: any[] = [];
        let debit = D(0);
        for (let j = 0; j < n - 1; j++) {
          const amount = D(1 + Math.floor(rand() * 5_000_000));
          const side = rand() < 0.5 ? 'DEBIT' : 'CREDIT';
          debit = debit.add(side === 'DEBIT' ? amount : amount.neg());
          lines.push({
            accountId: pick(accounts),
            direction: side,
            amount,
            costCenterId: pick(sections),
            branchId: pick(branches),
          });
        }
        if (debit.isZero()) {
          lines.push({
            accountId: pick(accounts),
            direction: 'DEBIT',
            amount: D(1000),
            branchId: pick(branches),
          });
          lines.push({
            accountId: pick(accounts),
            direction: 'CREDIT',
            amount: D(1000),
            branchId: pick(branches),
          });
        } else {
          lines.push({
            accountId: pick(accounts),
            direction: debit.gt(0) ? 'CREDIT' : 'DEBIT',
            amount: debit.abs(),
            costCenterId: pick(sections),
            branchId: pick(branches),
          });
        }
        const r = await w.prisma.$transaction(
          (tx) =>
            postJournal(tx, {
              orgId,
              legalEntityId: le,
              branchId: pick(branches),
              date,
              words: `Random entry ${i}`,
              lines,
              byHand: false,
              ruleKey: 'RANDOM',
              makerId: null,
            }),
          { timeout: 60000 },
        );
        posted.push({ id: r.entry.id, date });
      }
      if (i % 100 === 0) {
        const tb = await read.trialBalanceOf(le, true, { asAt: '2027-12-31' });
        expect({ i, level: tb.level, d: tb.totalDebit, c: tb.totalCredit }).toEqual({
          i,
          level: true,
          d: tb.totalCredit,
          c: tb.totalDebit,
        });
        expect({ i, differences: (await read.compare(le)).length }).toEqual({ i, differences: 0 });
        const kept = tb.lines
          .map((l) => [l.accountId, D(l.debit).sub(D(l.credit)).toFixed(2)])
          .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
        expect({ i, kept }).toEqual({ i, kept: await fromLines('2027-12-31') });
        // And on a day inside the year: the same, from both.
        const mid = await read.trialBalanceOf(le, true, { asAt: '2027-06-15' });
        expect(mid.level).toBe(true);
        checks.push(
          `after ${i}: level, ${tb.totalDebit} = ${tb.totalCredit}; kept = lines; 0 differences`,
        );
      }
    }
    expect(reversed).toBeGreaterThan(280);
    expect(reversed).toBeLessThan(400);
    const entries = await w.prisma.journalEntry.count({ where: { legalEntityId: le } });
    expect(entries).toBe(1000 + reversed);
    expect(
      await w.prisma.journalEntry.count({
        where: { legalEntityId: le, reversedFromId: { not: null } },
      }),
    ).toBe(reversed);
    // 2027 falls in two years of the company (2026-27 and 2027-28): in each, the numbers run from
    // 1 to the last, no gap, no double.
    const all = await w.prisma.journalEntry.findMany({
      where: { legalEntityId: le },
      select: { journalNumber: true, yearId: true },
    });
    const years = new Map<string, number[]>();
    for (const e of all)
      years.set(e.yearId!, [
        ...(years.get(e.yearId!) ?? []),
        Number(e.journalNumber.replace(/^.*-/, '')),
      ]);
    expect(years.size).toBe(2);
    for (const nums of years.values()) {
      nums.sort((a, b) => a - b);
      expect(nums).toEqual(Array.from({ length: nums.length }, (_, k) => k + 1));
    }
    // eslint-disable-next-line no-console
    console.log(
      `L1 Done-when 4: ${entries} entries, ${reversed} of them turning another back.\n${checks.join('\n')}`,
    );
  });
});
