import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { ensureCompany } from '../src/common/money/bill-store';
import { postJournal } from '../src/modules/books/journal-door';

/**
 * L1 part 3, Done-when 2: the database refuses. Each guard is tried in raw SQL and refused; then
 * the same SQL is run again inside a transaction that first drops that one guard, and it goes
 * through: the guard, and nothing else, is what refused it. Every try is rolled back.
 */
jest.setTimeout(300000);

let w: T2World;
let orgId: string;
let le: string;
const acct: Record<string, string> = {};
let postedId: string;
let staffUser: string;

type Tx = Prisma.TransactionClient;
const ROLLBACK = 'L1-ROLLBACK-AS-PLANNED';

/** Runs the steps in a transaction that is always rolled back. 'went through', or the refusal. */
async function attempt(steps: (tx: Tx) => Promise<unknown>, dropGuard?: string): Promise<string> {
  try {
    await w.prisma.$transaction(
      async (tx) => {
        for (const s of (dropGuard ?? '')
          .split(';')
          .map((x) => x.trim())
          .filter(Boolean))
          await tx.$executeRawUnsafe(s);
        // G-1 is checked when the transaction commits; here it is checked at once, so that a try
        // can be rolled back after it.
        await tx.$executeRawUnsafe('SET CONSTRAINTS ALL IMMEDIATE');
        await steps(tx);
        throw new Error(ROLLBACK);
      },
      { timeout: 60000 },
    );
    return 'nothing rolled back';
  } catch (e: any) {
    const m = String(e?.message ?? e);
    return m.includes(ROLLBACK) ? 'went through' : m;
  }
}

let seq = 0;
/** A draft entry with its lines, written in raw SQL. */
async function draft(
  tx: Tx,
  o: {
    date?: string;
    byHand?: boolean;
    lines: [string, 'DEBIT' | 'CREDIT', string, string?][];
    maker?: string;
    approver?: string;
    total?: string;
  },
) {
  const id = `jel1g${w.run}${++seq}`;
  const debit =
    o.total ??
    o.lines
      .filter((l) => l[1] === 'DEBIT')
      .reduce((s, l) => s + Number(l[2]), 0)
      .toString();
  await tx.$executeRawUnsafe(
    `INSERT INTO journal_entries (id, org_id, legal_entity_id, journal_number, journal_date, status, total_debit, total_credit,
                                  by_hand, maker_id, approved_by_id, description, updated_at)
     VALUES ($1, $2, $3, $4, $5::date, 'DRAFT', $6::numeric, $6::numeric, $7, $8, $9, 'A test entry', CURRENT_TIMESTAMP)`,
    id,
    orgId,
    le,
    `G-TEST-${id}`,
    o.date ?? '2026-11-05',
    debit,
    !!o.byHand,
    o.maker ?? null,
    o.approver ?? null,
  );
  let n = 0;
  for (const [code, dir, amount, words] of o.lines) {
    await tx.$executeRawUnsafe(
      `INSERT INTO journal_lines (id, org_id, journal_entry_id, account_id, direction, amount, line_no, description, updated_at)
       VALUES ($1, $2, $3, $4, $5::"JournalLineDirection", $6::numeric, $7, $8, CURRENT_TIMESTAMP)`,
      `jl${id}${++n}`,
      orgId,
      id,
      acct[code],
      dir,
      amount,
      n,
      words ?? null,
    );
  }
  return id;
}
const post = (tx: Tx, id: string) =>
  tx.$executeRawUnsafe(`UPDATE journal_entries SET status = 'POSTED' WHERE id = $1`, id);
const fine: [string, 'DEBIT' | 'CREDIT', string][] = [
  ['6830', 'DEBIT', '150000'],
  ['6820', 'CREDIT', '150000'],
];

beforeAll(async () => {
  w = await bootWorld();
  const org = await w.prisma.organization.create({
    data: { name: `L1 Guards ${w.run}`, slug: `l1-guards-${w.run}` } as any,
  });
  orgId = org.id;
  const branch = await w.prisma.branch.create({
    data: { organizationId: orgId, name: `L1 Guards ${w.run}` } as any,
  });
  le = await ensureCompany(w.prisma as any, orgId, branch.id);
  for (const a of await w.prisma.account.findMany({ where: { legalEntityId: le } }))
    acct[a.code] = a.id;
  // A member of staff of this organisation (fictional).
  const u = await w.prisma.user.create({
    data: {
      email: `l1.guards.${w.run}@example.test`,
      passwordHash: 'x',
      firstName: 'Brenda',
      lastName: 'Kirabo',
    },
  });
  staffUser = u.id;
  const role = await w.prisma.role.findFirstOrThrow({ where: { name: 'Waiter', orgId: null } });
  await w.prisma.membership.create({
    data: { userId: u.id, organizationId: orgId, branchId: branch.id, roleId: role.id },
  });
  // One posted entry, through the one door.
  postedId = await w.prisma.$transaction(async (tx) => {
    const r = await postJournal(tx, {
      orgId,
      legalEntityId: le,
      branchId: branch.id,
      date: '2026-11-20',
      words: 'Generator service, booked as building repairs by mistake',
      lines: [
        { accountId: acct['6830'], direction: 'DEBIT', amount: '150000' },
        { accountId: acct['6820'], direction: 'CREDIT', amount: '150000' },
      ],
      byHand: true,
      makerId: staffUser,
    });
    return r.entry.id;
  });
});

afterAll(async () => {
  await w?.app.close();
});

describe('Done-when 2: each guard refuses in raw SQL, and was seen red without it', () => {
  it('a balanced entry posts (the control: nothing below refuses everything)', async () => {
    expect(await attempt(async (tx) => post(tx, await draft(tx, { lines: fine })))).toBe(
      'went through',
    );
  });

  it('G-1: an entry that does not balance', async () => {
    const unbalanced = async (tx: Tx) =>
      post(
        tx,
        await draft(tx, {
          total: '150000',
          lines: [
            ['6830', 'DEBIT', '150000'],
            ['6820', 'CREDIT', '140000'],
          ],
        }),
      );
    expect(await attempt(unbalanced)).toMatch(/G-1: entry .* does not balance/);
    // One line only.
    expect(
      await attempt(async (tx) =>
        post(tx, await draft(tx, { total: '150000', lines: [['6830', 'DEBIT', '150000']] })),
      ),
    ).toMatch(/G-1/);
    expect(
      await attempt(
        unbalanced,
        'DROP TRIGGER journal_lines_g1_balanced ON journal_lines; DROP TRIGGER journal_entries_g1_balanced ON journal_entries',
      ),
    ).toBe('went through');
  });

  it('G-2: a posted line changed or removed, a line added, the entry changed, removed or emptied', async () => {
    const line = await w.prisma.journalLine.findFirstOrThrow({
      where: { journalEntryId: postedId },
    });
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(`UPDATE journal_lines SET amount = 1 WHERE id = $1`, line.id),
      ),
    ).toMatch(/G-2/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(`DELETE FROM journal_lines WHERE id = $1`, line.id),
      ),
    ).toMatch(/G-2/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(
          `UPDATE journal_entries SET status = 'REVERSED' WHERE id = $1`,
          postedId,
        ),
      ),
    ).toMatch(/G-2/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(
          `UPDATE journal_entries SET description = 'x' WHERE id = $1`,
          postedId,
        ),
      ),
    ).toMatch(/G-2/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(`DELETE FROM journal_entries WHERE id = $1`, postedId),
      ),
    ).toMatch(/G-2/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(
          `INSERT INTO journal_lines (id, org_id, journal_entry_id, account_id, direction, amount, updated_at)
           VALUES ('jlg2add${w.run}', $1, $2, $3, 'DEBIT', 5, CURRENT_TIMESTAMP)`,
          orgId,
          postedId,
          acct['6830'],
        ),
      ),
    ).toMatch(/G-2: no line is added/);
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(`TRUNCATE journal_lines, journal_entries CASCADE`),
      ),
    ).toMatch(/G-2/);
    // Without the guard the same change goes through.
    expect(
      await attempt(
        (tx) =>
          tx.$executeRawUnsafe(
            `UPDATE journal_lines SET description = 'changed' WHERE id = $1`,
            line.id,
          ),
        'DROP TRIGGER journal_lines_g2_append_only ON journal_lines',
      ),
    ).toBe('went through');
    expect(
      await attempt(
        (tx) =>
          tx.$executeRawUnsafe(
            `UPDATE journal_entries SET status = 'REVERSED' WHERE id = $1`,
            postedId,
          ),
        'DROP TRIGGER journal_entries_g2_append_only ON journal_entries',
      ),
    ).toBe('went through');
  });

  it('G-3: a date in a locked month, a company-less entry, a date before the books start', async () => {
    const intoLocked = async (tx: Tx) => {
      await tx.$executeRawUnsafe(`SELECT l1_year_for($1, DATE '2026-11-05')`, le);
      await tx.$executeRawUnsafe(
        `UPDATE fiscal_periods SET status = 'LOCKED' WHERE legal_entity_id = $1 AND starts_on = DATE '2026-11-01'`,
        le,
      );
      return post(tx, await draft(tx, { date: '2026-11-05', lines: fine }));
    };
    expect(await attempt(intoLocked)).toMatch(/G-3: November 2026 is locked/);
    expect(
      await attempt(intoLocked, 'DROP TRIGGER journal_entries_g3_open_month ON journal_entries'),
    ).toBe('went through');
    // The month is the date's, whatever the writer names: a named month is overwritten.
    const named = await attempt(async (tx) => {
      const id = await draft(tx, { date: '2026-12-02', lines: fine });
      const nov = await tx.$queryRawUnsafe<{ id: string }[]>(
        `SELECT id FROM fiscal_periods WHERE legal_entity_id = $1 AND starts_on = DATE '2026-11-01'`,
        le,
      );
      await tx.$executeRawUnsafe(
        `UPDATE journal_entries SET fiscal_period_id = $1, status = 'POSTED' WHERE id = $2`,
        nov[0].id,
        id,
      );
      const got = await tx.$queryRawUnsafe<{ name: string }[]>(
        `SELECT p.name FROM journal_entries e JOIN fiscal_periods p ON p.id = e.fiscal_period_id WHERE e.id = $1`,
        id,
      );
      expect(got[0].name).toBe('December 2026');
    });
    expect(named).toBe('went through');
    // No company: refused.
    expect(
      await attempt((tx) =>
        tx.$executeRawUnsafe(
          `INSERT INTO journal_entries (id, org_id, journal_number, journal_date, status, total_debit, total_credit, updated_at)
           VALUES ('jeg3none${w.run}', $1, 'G3-NONE', DATE '2026-11-05', 'POSTED', 0, 0, CURRENT_TIMESTAMP)`,
          orgId,
        ),
      ),
    ).toMatch(/G-3: an entry is written in the books of a company/);
    // Before the first day of the books: only the opening entry.
    const early = async (tx: Tx) => {
      await tx.$executeRawUnsafe(
        `UPDATE legal_entities SET books_start_on = DATE '2026-11-01' WHERE id = $1`,
        le,
      );
      return post(tx, await draft(tx, { date: '2026-10-15', lines: fine }));
    };
    expect(await attempt(early)).toMatch(/G-3: the books of this company start on 2026-11-01/);
  });

  it('G-4: a hand on a control account, any line on a rested account, an account of another company', async () => {
    const handOnBank = async (tx: Tx) =>
      draft(tx, {
        byHand: true,
        lines: [
          ['6440', 'DEBIT', '413000'],
          ['1210', 'CREDIT', '413000'],
        ],
      });
    expect(await attempt(handOnBank)).toMatch(/G-4: account 1210 is closed to hands/);
    expect(
      await attempt(handOnBank, 'DROP TRIGGER journal_lines_g4_accounts ON journal_lines'),
    ).toBe('went through');
    // The same lines by a rule (not by hand) are fine.
    expect(
      await attempt(async (tx) =>
        post(
          tx,
          await draft(tx, {
            lines: [
              ['6440', 'DEBIT', '413000'],
              ['1210', 'CREDIT', '413000'],
            ],
          }),
        ),
      ),
    ).toBe('went through');
    // A draft turned into a hand entry before posting is checked again when it posts.
    expect(
      await attempt(async (tx) => {
        const id = await draft(tx, {
          lines: [
            ['6440', 'DEBIT', '413000'],
            ['1210', 'CREDIT', '413000'],
          ],
        });
        await tx.$executeRawUnsafe(
          `UPDATE journal_entries SET by_hand = true, status = 'POSTED' WHERE id = $1`,
          id,
        );
      }),
    ).toMatch(/G-4: account .* is closed to hands/);
    expect(
      await attempt(async (tx) => {
        await tx.$executeRawUnsafe(
          `UPDATE accounts SET archived_at = now() WHERE id = $1`,
          acct['6820'],
        );
        return draft(tx, { lines: fine });
      }),
    ).toMatch(/G-4: account 6820 is put away/);
    const other = await w.prisma.account.findFirstOrThrow({
      where: { legalEntityId: { not: le }, code: '6820' },
    });
    expect(
      await attempt(async (tx) => {
        acct['other'] = other.id;
        return draft(tx, {
          lines: [
            ['6830', 'DEBIT', '150000'],
            ['other', 'CREDIT', '150000'],
          ],
        });
      }),
    ).toMatch(/G-4: account 6820 is not in the books of this company/);
  });

  it('G-5: shillings with cents, and a line of zero', async () => {
    const cents = async (tx: Tx) =>
      draft(tx, {
        total: '150000.50',
        lines: [
          ['6830', 'DEBIT', '150000.50'],
          ['6820', 'CREDIT', '150000.50'],
        ],
      });
    expect(await attempt(cents)).toMatch(
      /journal_lines_g5_whole_shillings|journal_entries_g5_whole_shillings/,
    );
    expect(
      await attempt(
        cents,
        'ALTER TABLE journal_lines DROP CONSTRAINT journal_lines_g5_whole_shillings; ALTER TABLE journal_entries DROP CONSTRAINT journal_entries_g5_whole_shillings',
      ),
    ).toBe('went through');
    const zero = async (tx: Tx) =>
      draft(tx, {
        total: '0',
        lines: [
          ['6830', 'DEBIT', '0'],
          ['6820', 'CREDIT', '0'],
        ],
      });
    expect(await attempt(zero)).toMatch(/journal_lines_g5_above_zero/);
    expect(
      await attempt(zero, 'ALTER TABLE journal_lines DROP CONSTRAINT journal_lines_g5_above_zero'),
    ).toBe('went through');
  });

  it('G-6: two months of one company that overlap', async () => {
    // The company's year 2026-27 holds November. A second month "15 November to 14 December",
    // hung on a year of its own (2031, so no year overlaps and no (year, number) clashes): only
    // G-6 stands between the two months.
    const overlap = async (tx: Tx) => {
      await tx.$executeRawUnsafe(`SELECT l1_year_for($1, DATE '2026-11-05')`, le);
      await tx.$executeRawUnsafe(
        `INSERT INTO fiscal_years (id, org_id, legal_entity_id, name, starts_on, ends_on)
         VALUES ($1, $2, $3, '2031', DATE '2031-01-01', DATE '2031-12-31')`,
        `fyg6${w.run}`,
        orgId,
        le,
      );
      return tx.$executeRawUnsafe(
        `INSERT INTO fiscal_periods (id, org_id, name, starts_at, ends_at, legal_entity_id, year_id, number, starts_on, ends_on, updated_at)
         VALUES ($1, $2, 'Mid-November', now(), now(), $3, $4, 1, DATE '2026-11-15', DATE '2026-12-14', CURRENT_TIMESTAMP)`,
        `fpg6${w.run}`,
        orgId,
        le,
        `fyg6${w.run}`,
      );
    };
    expect(await attempt(overlap)).toMatch(/fiscal_periods_g6_no_overlap/);
    expect(
      await attempt(
        overlap,
        'ALTER TABLE fiscal_periods DROP CONSTRAINT fiscal_periods_g6_no_overlap',
      ),
    ).toBe('went through');
  });

  it('G-10: the same person as the one who wrote and the one who said yes', async () => {
    const same = async (tx: Tx) =>
      draft(tx, { lines: fine, maker: staffUser, approver: staffUser });
    expect(await attempt(same)).toMatch(/journal_entries_g10_two_people/);
    expect(
      await attempt(
        same,
        'ALTER TABLE journal_entries DROP CONSTRAINT journal_entries_g10_two_people',
      ),
    ).toBe('went through');
    // And a month opened again by the one who asked.
    const m = await w.prisma.$queryRawUnsafe<{ id: string }[]>(
      `SELECT l1_month_for($1, DATE '2026-11-05') AS id`,
      le,
    );
    const reopenSelf = (tx: Tx) =>
      tx.$executeRawUnsafe(
        `INSERT INTO period_events (id, org_id, period_id, kind, reason, by_id, approved_by_id) VALUES ($1, $2, $3, 'LOCKED', 'x', $4, $4)`,
        `peg10${w.run}`,
        orgId,
        m[0].id,
        staffUser,
      );
    expect(await attempt(reopenSelf)).toMatch(/period_events_g10_two_people/);
    expect(
      await attempt(
        reopenSelf,
        'ALTER TABLE period_events DROP CONSTRAINT period_events_g10_two_people',
      ),
    ).toBe('went through');
  });

  it('G-12: one key with an empty branch or section is still one key (NULLS NOT DISTINCT)', async () => {
    const twice = async (tx: Tx) => {
      for (const id of ['a', 'b']) {
        await tx.$executeRawUnsafe(
          `INSERT INTO account_balances (id, legal_entity_id, account_id, day, branch_id, cost_center_id, debit, credit, lines)
           VALUES ($1, $2, $3, DATE '2027-01-03', NULL, NULL, 1000, 0, 1)`,
          `abg12${id}${w.run}`,
          le,
          acct['6830'],
        );
      }
    };
    expect(await attempt(twice)).toMatch(
      /23505.*\(legal_entity_id, account_id, day, branch_id, cost_center_id\).*null, null\) already exists/,
    );
    expect(
      await attempt(
        twice,
        'DROP INDEX account_balances_legal_entity_id_account_id_day_branch_id_cost_center_id_key',
      ),
    ).toBe('went through');
  });

  it('G-13: the name of a member of staff on a line or an entry; staff is not a party', async () => {
    const named = async (tx: Tx) =>
      draft(tx, {
        lines: [
          ['6830', 'DEBIT', '150000', 'Advance to Brenda Kirabo'],
          ['6820', 'CREDIT', '150000'],
        ],
      });
    expect(await attempt(named)).toMatch(
      /G-13: a line may not carry the name of a member of staff/,
    );
    expect(await attempt(named, 'DROP TRIGGER journal_lines_g13_no_staff ON journal_lines')).toBe(
      'went through',
    );
    // In capitals, in the entry's words: the same.
    const inEntry = (tx: Tx) =>
      tx.$executeRawUnsafe(
        `INSERT INTO journal_entries (id, org_id, legal_entity_id, journal_number, journal_date, status, total_debit, total_credit, description, updated_at)
         VALUES ('jeg13${w.run}', $1, $2, 'G13', DATE '2026-11-05', 'DRAFT', 0, 0, 'Wages of BRENDA KIRABO', CURRENT_TIMESTAMP)`,
        orgId,
        le,
      );
    expect(await attempt(inEntry)).toMatch(/G-13: an entry may not carry the name/);
    expect(
      await attempt(inEntry, 'DROP TRIGGER journal_entries_g13_no_staff ON journal_entries'),
    ).toBe('went through');
    // A first name alone is a word, not a person: it goes through.
    expect(
      await attempt(async (tx) =>
        draft(tx, {
          lines: [
            ['6830', 'DEBIT', '150000', 'Brenda Road generator'],
            ['6820', 'CREDIT', '150000'],
          ],
        }),
      ),
    ).toBe('went through');
    // Staff is not in the list of parties.
    expect(
      await attempt(async (tx) => {
        const id = await draft(tx, { lines: fine });
        await tx.$executeRawUnsafe(
          `UPDATE journal_lines SET party_type = 'STAFF' WHERE journal_entry_id = $1`,
          id,
        );
      }),
    ).toMatch(/invalid input value for enum "PartyType": "STAFF"/);
  });
});
