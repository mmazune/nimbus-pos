import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * L1 Done-when 5: the worked examples of docs/direction/v3/books/posting_rules.json post through
 * the one door and balance, each in its own transaction, rolled back. 186 events: 184 carry lines;
 * P-09 (a void before the order was sent) and P-79 (the close of the month) post nothing by design.
 */
jest.setTimeout(600000);

type RuleLine = { side: 'debit' | 'credit'; account: string; example: number };
type Rule = { id: string; event: string; lines: RuleLine[] };
const rules: Rule[] = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../../../docs/direction/v3/books/posting_rules.json'),
    'utf8',
  ),
);

let w: T2World;
let orgId: string;
let branchId: string;
let le: string;
const acct: Record<string, string> = {};

beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: { name: `L1 Examples ${w.run}`, slug: `l1-examples-${w.run}` } as any,
  });
  orgId = org.id;
  branchId = (
    await w.prisma.branch.create({
      data: { organizationId: orgId, name: `L1 Examples ${w.run}` } as any,
    })
  ).id;
  le = await ensureCompany(w.prisma as any, orgId, branchId);
  for (const a of await w.prisma.account.findMany({ where: { legalEntityId: le } }))
    acct[a.code] = a.id;
});

afterAll(async () => {
  await w?.app.close();
});

const ROLLBACK = 'L1-EXAMPLE-ROLLED-BACK';

describe('Done-when 5: every worked example posts through the one door and balances', () => {
  it('186 events: 184 post and balance, each rolled back; 2 post nothing', async () => {
    expect(rules).toHaveLength(186);
    const posted: string[] = [];
    const nothing: string[] = [];
    const refused: string[] = [];
    for (const r of rules) {
      if (!r.lines?.length) {
        nothing.push(r.id);
        continue;
      }
      try {
        await w.prisma.$transaction(
          async (tx) => {
            await tx.$executeRawUnsafe('SET CONSTRAINTS ALL IMMEDIATE');
            const { entry } = await postJournal(tx, {
              orgId,
              legalEntityId: le,
              branchId,
              date: '2026-11-15',
              words: `${r.id} ${r.event}`,
              ruleKey: r.id,
              byHand: false,
              makerId: null,
              eventKey: `EXAMPLE:${r.id}:${w.run}`,
              lines: r.lines.map((l) => {
                if (!acct[l.account])
                  throw new Error(`${r.id}: no account ${l.account} in the chart`);
                return {
                  accountId: acct[l.account],
                  direction: l.side === 'debit' ? 'DEBIT' : 'CREDIT',
                  amount: String(l.example),
                };
              }),
            });
            expect(entry.status).toBe('POSTED');
            expect(entry.totalDebit.toFixed(0)).toBe(entry.totalCredit.toFixed(0));
            const kept = await tx.$queryRaw<{ d: string; c: string }[]>`
              SELECT sum(debit)::text AS d, sum(credit)::text AS c FROM account_balances
               WHERE account_id = ANY(${r.lines.map((l) => acct[l.account])}) AND day = DATE '2026-11-15'`;
            expect(kept[0].d).toBe(kept[0].c);
            throw new Error(ROLLBACK);
          },
          { timeout: 60000 },
        );
      } catch (e: any) {
        if (String(e?.message).includes(ROLLBACK)) posted.push(r.id);
        else refused.push(`${r.id}: ${String(e?.message).slice(0, 200)}`);
      }
    }
    expect(refused).toEqual([]);
    expect(nothing).toEqual(['P-09', 'P-79']);
    expect(posted).toHaveLength(184);
    // Nothing stayed behind: every example was rolled back.
    expect(await w.prisma.journalEntry.count({ where: { legalEntityId: le } })).toBe(0);
    expect(await w.prisma.accountBalance.count({ where: { legalEntityId: le } })).toBe(0);
    // eslint-disable-next-line no-console
    console.log(
      `L1 Done-when 5: ${posted.length} examples posted and balanced, each rolled back; posting nothing: ${nothing.join(', ')}`,
    );
  });
});
