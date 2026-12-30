Skills loaded first: build-start, data-money, slow-qa, pipeline (Skill tool, first turn, before any code was opened). Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md. Not listed here: none missing.

Model: Opus 5.5 (claude-opus-5-5). Branch `l1/books-floor`, base `dca8f0d9` (rebuild/main after T16A was merged).

# L1 progress: the floor of the books

| Part | State | Last commit |
|---|---|---|
| Preflight | T16A report present; baseline e2e on fresh `nimbus_event_l1_p1`: 112 suites passed, 1 skipped; 1608 passed, 7 skipped, 0 failed (#24323) | – |
| 0 Second reading of T16A | done: 3 faults found and repaired (day tax), 1 fault + 1 gap repaired (change log); 6 tests, red then green | part 0 commit |
| 1 The chart | done: template of 223, a trigger gives every new company its chart, old accounts mapped, type and number frozen with a line; `l1-chart` 6 tests | part 1 commit |
| 2 Years and months | done: `fiscal_years`, months with the G-6 exclusion, `period_events` append-only with G-10, `l1_year_for`; lock, ask, second-person reopen; `l1-years` 5 tests | part 2 commit |
| 3 The database refuses | done: G-1 (deferred constraint triggers), G-2, G-3 (fills the month from the date, refuses locked, before the first day, no company), G-4, G-5, G-10, G-12, G-13 in migration 20261230130000; `l1-guards` 12 tests, each guard red when dropped | parts 3+4 commit |
| 4 One door | done: `journal-door.ts` (postJournal, postDraft, reverseJournal); hand entries, owner's yes above 5,000,000, copy, turning back, merge; AP and AR post through it with their POSTED in the same transaction; the seed writes no journal; `l1-door` 7 tests | parts 3+4 commit |
| 5 Reading | done: one account (bf, lines, running balance, cf, branch, section), trial balance, chart with balances, search by sum/word/number, nightly check at 02:00 Kampala raising BOOKS_DIFFER; pay masked for whoever lacks the pay right; Done-when 4 and 5 green; 300k timing next | part 5 commit |
| 6 The first day | done: `move_ins` and `move_in_rows`, typed or from a CSV with a line-by-line preview, both sides and each list against its account, accepted by a second person into one OPENING entry on the day before the first day; `l1-opening` 4 tests; real case three runs green; 300k timing done | part 6 commit |
| 7 Who may | done: Auditor role (Au, no PIN), the books' writes Ac only (Ow for the yes, the reopen and the first day's accept), reads Ow Ma Ac Au, pay as one sum and never by section without the pay right; `l1-rights` 4 tests; before/after in proof/L1/part7_rights_before_after.txt | part 7 commit |
| Report | written: `reports/L1_REPORT.md`, `reports/L1_CONNECTIONS.md`; e2e both orders 0 failed, browser 137/137, migrations on empty and demo copy | final commit |

## Decisions taken

(numbered; the report repeats them)

- L1-D1 Databases are named `nimbus_event_l1_*`, not `l1_*`: the e2e suites (`order-truth`, the t2 and e1 suites, quick-sale) and `demo-venue/run.sh` refuse any other name. The first baseline on `l1_e2e` failed 11 suites on exactly that guard, so it was rerun on `nimbus_event_l1_p1`. T16A took the same decision (its D1).
- L1-D2 Paths: the code has no `/v1/` prefix; every route lives under `/api/` (main.ts `setGlobalPrefix('api')`), and the books under `/api/accounting/…`, as T16A's D18 kept `/api/money/…`. Each act of `actions.json` (run L1) is served at `/api/accounting/<its noun>` and the report maps one to the other.
- L1-D3 The demo copy for Done-when 9 is `nimbus_event_l1_democopy`, loaded by `demo-venue/run.sh` at `dca8f0d9` before any change. Each rehearsal uses a `CREATE DATABASE … TEMPLATE` clone of it, so the copy itself stays as it was made.

- L1-D4 to L1-D14: see `reports/L1_READ_BACK.md` (taken before code).
- L1-D15 Pushes: the router paused agent pushes (Vercel at 80 % of its month). `ccr pushcheck l1/books-floor` says the push is free: no Vercel project is linked, and no workflow starts on it. `gh pr list` shows no open pull request. The owner's own message gave the go-ahead to push this branch, so it is pushed with `CCR_PUSH_OK=1`, for this branch only.
- L1-D16 The seed makes its organisation's company with `ensureCompany`, which gives it the chart. It no longer creates the 13 old accounts, and its old source maps and tax ledger config point at the chart accounts of the same meaning (4010, 1020, 5010, 1610, 2330, 2210, 2110, 1510, 4810). The migration makes the company for any organisation still without one, by T16A's own rule and ids, so the demo copy's 13 old accounts are mapped and rested (`reports/proof/L1/part1_old_accounts_map.txt`).
- L1-D17 The sub-ledger is kept as the CSV's own word (`Till`, `Supplier`, …), not an enum: the CSV has 35 words and the data model's enum has a different list. A tax key links to a company's tax group where one answers it today: OUT18 to OUT-STD, and EXEMPT on income to OUT-EXEMPT (25 accounts). The other keys (IN18, WHT6 …) wait for T43's purchase groups. The statement lines are kept as the CSV's words; StatementLine is L5's.
- L1-D18 The 29 accounts the CSV marks "not active by default" are made `INACTIVE`: switched on when wanted, not put away.
- L1-D19 Two older tests posted hand entries to the old 1000 and 4000 by the removed `(org, code)` key (`accounting-branch-scoping`, `t13-numbers`). They now post to 6830 and 6820, P-90's own example pair, because a hand entry may touch only accounts open to hands (rule 23).

- L1-D20 A month has two states for the books: OPEN, or LOCKED (the old CLOSED is read as locked by G-3). Locking is one accountant's act. Opening again is asked by one person with a reason (`REOPEN_ASKED`) and done by another holder of `accounting:months:reopen` (owner or accountant), which writes `REOPENED` with the asker, the second person and the reason, pointing at the ask. The old `/accounting/periods` routes and the bank-rec close and lock routes keep the old periods (no company) only, and two older tests that took "any open period" now take an old one (rule 23).

- L1-D21 Old entries (made before L1, no company) stay outside the books. Their numbers were never a company's run, and the seed's two were fiction. G-2 protects them like any posted entry, they stay readable in the journal list, and the trial balance and the kept balances count only entries of a company. This replaces the read-back's L1-D7 sentence about reading old lines under the mapped account: the accounts are mapped and rested, and their old lines stay outside the books.
- L1-D22 A reversal is dated on an open day the person names, or today (Kampala). The mirror of a hand entry is a hand entry. The mirror of a rule's entry is not typed by anyone (rule key `<rule>:undone`), so it may touch the accounts closed to hands. A merge moves the balance by one entry, typed by hand only when both accounts are open to hands, otherwise as rule `MERGE`.
- L1-D23 A document in another currency than its company's books (a USD supplier payment) is not posted: no rate is kept yet (L4). It stays PENDING, and its audit line gives the reason.
- L1-D24 Unit tests: the router stopped `api-unit` twice for the Mac's memory and asked for a lighter run, so it now runs with `--maxWorkers=1`, and that is reported to it (`ccr mem changed api-unit`). Unit specs that pinned the old journal writer were removed (they tested code that is gone). Specs that pinned the old query shapes now pin the new ones: listJournals' AND list, `withReversal`, `createAccount` in the company, old periods only. Rule 23.

- L1-D25 The owner covers every account on a till (`assertActorCoversTarget` lets the OWNER job role through). Before L1 he held every right, so the check let him through by his rights. Now the books' writing keys are the accountant's alone, and without this nobody could open or reset an accountant's account: the till is the only path, because the mailer is not built. The rule it guards, that a manager may not type a password for an account that holds more than he does, is unchanged, and T15's tests pass as they were written.
- L1-D26 Fixes after the advisor's review of parts 1 to 7. A merge refuses an account closed to hands, because its entry is a hand entry (P-90). The hand reverse route refuses a journal that a document stands behind (supplier payment, customer receipt, the first day): that document's own undo turns it back, so no document stays POSTED behind a turned-back journal. Without the pay right, pay is never shown for one section or one branch: no figure, and none in the totals. The lines of one account come back in a fixed order (date, number, line).
- L1-D27 `pos:accounting:accounts:create` moves to the accountant (was Ow Ma Ac): adding an account writes the chart. Sections (`cost-centers:create`) stay Ow Ma Ac, because the floor uses them (T16A). The old period keys stay as they were; they guard old periods only (L1-D8).

- L1-D28 Done-when 7 is met by the medians (one account 142 and 228 ms, trial balance 78 ms, one section 49 ms). The slowest of seven went over twice (336 ms and 403 ms), on a shared Mac at load 6.5 with 0.1 GB free. Both are reported as they were measured.

## Left out

- C-GAP-009 company owners (L6), B-JRN-015 recode (L5/S5), B-JRN-016 journals from a file (L7): reasons in the report, Done-when 8.
- Telling the second person that something waits (a hand entry above the limit, a reopen, a first day): T19/S4 "Needs you".
- G-13's cost on words was not measured (the timing's lines carried none).

## Next

Nothing: report written, branch pushed. The owner's items are in the report's closing block.
