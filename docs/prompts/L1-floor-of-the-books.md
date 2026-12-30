# L1: the floor of the books

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/L1_GAPS.md` before the first code).
Model: Opus. Size: 3 to 4 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-l1`, branch `l1/books-floor`, cut from `rebuild/main` after T16A was merged.
Ports: API 4900, web 3900. Databases: `l1_…`. Redis: 6309, container `redis-l1`, only if something needs one.
Ship policy: commit after every part, push only `l1/books-floor`. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/api/**`, `packages/**`, `docs/MODULES.md`, and your own files in `reports/**`. In `apps/web` only the calls and types that a changed answer needs.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`, the look of any screen.

**Before anything else:** `test -f reports/T16A_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database. Where this prompt names an old path, T16A's report wins.

## Why

- "Let's add a very premium, detailed, full accounting suite… different ledgers… It's the heart and soul." (Moses, 28 Dec 2026)
- A ledger exists in the code and has never kept books. Before anything may post into it, it must be a ledger that cannot be wrong: this run makes the floor, L2 makes the sales, the stock and the tills post into it.

The real case: Tapas Downtown Ltd opens its books on 31 October 2026 with its opening balances. On 5 November the accountant writes by hand the internet bill: UGX 350,000 and VAT 63,000, paid from the bank, 413,000. On 7 November she sees it was October's cost and turns it back; she writes it right. November is locked on 9 December. On 10 December somebody tries to write into November, to change the old entry, and to delete a line in SQL. All three are refused, the trial balance is level on every one of those days, and the entry numbers have no gap. Make this the first end-to-end test.

## Read

`docs/direction/v3/15_ACCOUNTING.md` (the twelve laws), then in `docs/direction/v3/books/`: `data_model.prisma` (its head explains it; the pieces marked **B1** are yours, B2 and B3 are L2's), its rules G-1 to G-15 at the end, `chart_of_accounts.csv`, `posting_rules.json` (P-90 by hand, the opening and the year), and in `actions.json` every row whose `run` is `L1`: that is the list of endpoints, with their paths, rights and who undoes what.

## What the planner saw (28 Dec 2026, on K5's tree; T16A changed only the replay route, so check each)

- `accounting`, `ledger`, `accounts-payable`, `accounts-receivable` and `bank-rec` hold about 77 routes. Only a supplier's payment and a customer's receipt post by themselves.
- The lock of a month is asked only when the caller names a month; the automatic postings never name one.
- A journal that is turned back is changed in place. Numbers can have gaps. Nothing in the database stops an entry that does not balance.
- A `POSTED` receipt can stand with no journal behind it.
- One person can add a supplier, write his invoice, approve it and pay it. (Yours only where it touches the ledger; the rest is L3.)
- There is no trial balance, no general ledger and no opening balance anywhere. The accountant's role cannot read the accounting pages.
- T16A made `LegalEntity`, `TaxCode`, `TaxRate`, and extended `CostCenter` as the section. Use them.

## Parts

**0. The second reading of T16A.** You built none of it. The planner read `bill.ts`, `digits.ts` and the close door and found no fault. Read the two places left: the day's tax in `money-capture.service.ts` (refunds by rate, bills kept from before, the cut-off hour) and the trigger that writes the change log (a new table without it, a bulk change, a rollback). Write three tests that try to break each. Repair what you find, with the test that was red. Say in the report what held.

**1. The chart.** 222 accounts and 6325 (salt, oil, napkins: "Kitchen and bar supplies used") for each company, from the CSV, with type, normal side, sub-ledger, who may write by hand, tax code and the lines of the three statements. A new company gets it when it is made. An account in use can be renamed or rested, never deleted; its type cannot change once it has a line. Old accounts of the demo venue are mapped, and the report lists how.

**2. Years and months.** A year of the company's own (July to June unless it says otherwise), twelve months that cannot overlap (G-6). The entry's date decides its month, always; nobody names it. Open, locked, and opened again by two different people with a reason that stays.

**3. The database refuses.** G-1 to G-6, G-10, G-12 and G-13 as real constraints and triggers, in new migrations: an entry that does not balance, a posted line changed or removed, a date in a locked month, a hand on a control account, shillings with cents, the same person twice, the name of a member of staff on a line. Each is tried in raw SQL in a test, seen red without the guard.

**4. One door.** One function writes journals, inside the caller's transaction: date, company, branch, words, paper, lines with section, party and tax code, a key that makes a second call harmless, the rule or the person that made it. Numbers run without a gap for each company and year, also when twenty write at once. Turning back writes a second entry that points to the first; the first does not change. The present callers (supplier payment, customer receipt, bank, hand entries) go through this door, and `git grep` finds no other place that creates a journal. A document whose posting is refused is not marked as posted.

**5. Reading.** One account with what was brought forward, its lines, a running balance and what is carried forward, for any two dates, branch and section. All entries, with a search by sum, word and number. The trial balance on any day. Balances kept in a table so that a year of 300,000 lines answers in under 300 ms, and a nightly comparison that adds the lines up again and tells when the two differ.

**6. The first day.** Opening balances written as one entry on a day before the first, checked (both sides, and each list against its account), locked by two people. Written by hand or read from a CSV file with a preview that says what is wrong line by line.

**7. Who may.** The accountant reads all of it and writes by hand; an entry by hand of more than UGX 5,000,000 needs the owner's yes. The owner reads. The manager reads accounts and statements with pay as one sum (no line that shows the pay of fewer than three people) and never writes. The auditor reads. Nobody else has a key. `rights.ts` gets one line a key, and the before and after lists go into the report.

## Not in it

Sales, stock, tills, waste, deposits posting by themselves (L2). Suppliers' invoices and payment runs (L3). Banks and matching (L4). Profit and loss, balance sheet, cash flow, the month's checklist (L5). Screens (S5). The old accounting pages stay as they are, behind their flag.

## Done when

1. The real case passes as one end-to-end test, three runs in a row, and its trial balance is printed in the report on 31 Oct, 5, 7 and 30 Nov.
2. Each guard of part 3 is tried in raw SQL and refused; each was seen red without it.
3. Twenty entries written at the same moment get twenty numbers with no gap and no double; the same key twice makes one entry.
4. 1,000 random entries, a third of them turned back: the trial balance is level after each hundred, and the kept balances equal the lines added up.
5. The 184 worked examples in `posting_rules.json` post through the one door and balance, each in its own rolled-back transaction.
6. `git grep` finds one place that creates a journal entry.
7. A year of 300,000 lines: one account and the trial balance in under 300 ms (say on what load).
8. Every act of `actions.json` with run `L1` has its route, its right and a test, or is named under "Left out" with the reason.
9. New migrations only, on an empty database and on a copy of the demo venue made before this run.
10. API e2e in both orders 0 failed; the browser run 137 of 137 or better; `pnpm verify` and `verify:web` green.
11. `reports/L1_CONNECTIONS.md`: one row for each new record and act: what it changes, who is told, where they see it, which report it lands in, or the run that brings it.

## Report

`reports/L1_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
