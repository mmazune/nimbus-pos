# L1 read-back: the floor of the books

Model: Opus 5.5 (claude-opus-5-5). Branch `l1/books-floor`, cut from `rebuild/main` at `dca8f0d9` (T16A merged). Ports API 4900, web 3900. Databases `nimbus_event_l1_*` (L1-D1).

## What I am asked to build, in my words

A ledger that cannot be wrong, before anything posts into it. For every company (`legal_entities`, made by T16A):

1. **Chart.** The 222 accounts of `books/chart_of_accounts.csv` plus 6325 "Kitchen and bar supplies used", with type, normal side, sub-ledger, who may write by hand, tax code and the statement lines. Every new company gets it when it is made. An account is renamed or rested, never deleted; its type is frozen once it has a line. The old accounts of the seeded organisation are mapped onto the new chart, and the report lists the map.
2. **Years and months.** A year of the company's own (July to June by default), twelve months that cannot overlap (G-6). The date of an entry picks its month; nobody names it. A month is open or locked; reopening needs two different people and a reason that stays (`period_events`, append-only).
3. **The database refuses** (new migrations only): an unbalanced entry (G-1), a posted line or entry changed or removed (G-2), a date in a locked month (G-3), a hand on a control account or any line on a rested account (G-4), shillings with cents and a zero or negative line (G-5), overlapping months (G-6), the same person as maker and approver (G-10), unique keys with an empty column (G-12, NULLS NOT DISTINCT), a party that is a member of staff or a staff name on a line (G-13). Each is tried in raw SQL in a test and was seen red without its guard.
4. **One door.** One function, `postJournal(tx, input)`, writes every journal inside the caller's transaction: date, company, branch, words, paper, lines with section, party and tax code, an idempotency key, and the rule or the person. Numbers run without a gap per company and year, also under twenty concurrent writers. Turning back writes a second entry pointing at the first; the first never changes. The supplier payment, the customer receipt and hand entries go through it; `git grep` finds no other creator. A document whose posting is refused is not marked posted.
5. **Reading.** One account between two dates (brought forward, lines, running balance, carried forward) by branch and section; all entries with a search by sum, word and number; the trial balance on any day; balances kept in a table (`account_balances`) so a year of 300,000 lines answers in under 300 ms; a nightly check that adds the lines up again and tells when the two differ.
6. **The first day.** Opening balances as one entry on the day before the first day, checked (both sides; each list against its control account), accepted by a second person. Typed, or read from a CSV with a line-by-line preview.
7. **Who may.** Accountant reads everything and writes by hand; a hand entry above UGX 5,000,000 needs the owner's yes. Owner reads (and gives that yes). Manager reads accounts and statements with pay as one sum and never writes. Auditor reads. Nobody else holds a books key.
0. **Before all that**: a second reading of T16A's day tax (`money-capture.service.ts`: refunds by rate, bills kept from before, the cut-off hour) and of the change-log trigger (a new table, a bulk change, a rollback), three tests each that try to break them, and a repair with its red test where one breaks.

## What I found before writing code

- The ledger (`ledger.service.ts`) creates journals in three places; the seed in two more (`seed.ts:5600`, `:5646`, fiction: a 2024 "opening" and a 0.01-style demo run). The allocator numbers per organisation outside any transaction and allows gaps. Reversal flips the original's status in place.
- Payables and receivables post **after** their own transaction, in a try/catch; receivables marks the receipt `POSTED` with no journal when no accounts are given (the planner's finding stands). Bank-rec creates no journal at all (its manual bank entries are a side list); I will say so and invent no caller.
- The demo copy (`nimbus_event_l1_democopy`): Tapas Downtown has a company and **no** accounts, journals or periods. The seed's own organisation ("Nimbus Restaurant Group") has 13 accounts, 2 journals and one quarter, and **no company** (`ensureCompany` makes one lazily). Old code 1010 is "Bank Account"; in the new chart 1010 is "Till 1, cash", so the old `(org_id, code)` unique cannot stay.
- Every right on the books today is `Ow Ma Ac`; `t6-rights-matrix:122` pins R14 (the manager holds every right but `pos:hr:compensation:read`). There is no Auditor role (doc 13 puts it in T42).
- The chart closes the bank (1210) and VAT on purchases (1510) to hands ("system only"). The real case's bill as written (Dr 6440 350,000 · Dr 1510 63,000 · Cr 1210 413,000, typed by hand) is exactly what G-4 refuses.

## Decisions taken before code (numbered; settled under rule 21 where two lines conflict)

- **L1-D1** names (see progress). **L1-D2** paths under `/api/accounting/…`. **L1-D3** demo copy and its clones.
- **L1-D4 The real case and G-4.** The chart and G-4 win, because the other way fakes a guard. In the end-to-end test, the accountant first types the bill by hand (`POST /api/accounting/journals`); it is **refused**, naming 1210 and 1510. She then posts the same bill as its paper through the one door, as rule P-55 paid at once (Dr 6440 · Dr 1510 · Cr 1210), with herself as maker and `byHand` false. No L1 route posts a supplier's bill (that is L3), so the test calls the door directly inside the Nest app. "Writes it right" on 7 November: October's internet was in the opening balances as "Bills we expect" (2030, 350,000; the books open on 31 October). The right entry pays that accrual: Dr 2030 350,000 · Dr 1510 63,000 · Cr 1210 413,000 (P-58b's shape), also through the door. The wrong one is turned back by `POST /api/accounting/journals/:id/reverse`.
- **L1-D5 Years are made when needed.** A posting dated where the company has no year makes that year (its twelve months, open) in the same transaction. Old tests and automatic postings date "today" for bare organisations, and an automatic posting must never fail for want of a calendar. Locking, not existence, is the guard.
- **L1-D6 Companies get their chart from the database.** An `AFTER INSERT` trigger on `legal_entities` copies the chart from a template table, so every way a company is made gets it: the migration's backfill, `ensureCompany`, the demo loader, a raw insert. The migration also makes a company for every organisation that has accounts or journals and none of its own (the seed's organisation), by `ensureCompany`'s rule.
- **L1-D7 Old accounts are kept and mapped.** Each old account keeps its rows and lines. It gets `merged_into_id` set to the chart account of the same meaning, and is rested (`archived_at`). The trial balance reads a merged account's lines under the account it was merged into, so its balance is not moved by an invented entry. Uniqueness becomes `(legal_entity_id, code)`; an old account with no company keeps `(org_id, code)` unique among old ones only.
- **L1-D8 Old periods stay old.** Quarters made by the old `/accounting/periods` route have no company and no year. They govern nothing the door posts, and the old routes refuse to touch a company's month. The new months are made per year (part 2), and their locks are what G-3 reads.
- **L1-D9 The seed's two fictional journals go.** The seed no longer writes journals. It keeps its posting-error example, which needs none. `git grep` must find one creator, and those two entries were never books.
- **L1-D10 Payables and receivables post in a second transaction with their status.** The document is written in its own transaction as today. Then the door posts the journal, and the document's `POSTED` and `journalEntryId` are written **in that same transaction**. A refused posting leaves the document `PENDING` with the reason in the audit line. A receipt with no accounts named now takes the company's own accounts (customers who pay later, and the bank or cash account by method) instead of standing `POSTED` with nothing behind it.
- **L1-D11 Rights (part 7 against R14).** Part 7 is this run's written rule for the books, and it is newer than R14 (21 Aug 2026). It wins for the **books keys only**: the manager reads accounts, sections, months, the trial balance and one account (pay masked as one sum), and holds no key that writes a journal, an opening, a month's lock or an account. Every other key keeps R14 as it is. `t6-rights-matrix`'s R14 test is changed to name that exception list by its rulings in `rights.ts` (rule 23). This overrides a rule the project calls unbending, so it is in the closing "You need to" for Moses to confirm or turn back (one line per key in `rights.ts`).
- **L1-D12 An Auditor role** is added as T16A added roles (seed role, job role, rights code `Au`), read-only, no PIN.
- **L1-D13 G-13** is two things in the database: the party list on a line has no staff word, and a trigger refuses a line or entry whose words contain the full name of a member of staff of that organisation (first and last name together, each at least two letters). The cost is measured in the 300,000-line timing.
- **L1-D14 Draft numbers.** A draft carries no number from the run: its `journal_number` is `DRAFT-<id>`. A number is taken only when the entry is posted, inside the posting transaction, so a refused or rolled-back post leaves no gap.

## Acts of `actions.json` with run L1 (20) and where each goes

| Act | Path here | Plan |
|---|---|---|
| B-COA-001 chart with balances | `GET /api/accounting/accounts` (existing, extended) | part 1/5 |
| B-COA-002 ready chart | `POST /api/accounting/accounts/ready-list` | part 1 (idempotent) |
| B-COA-003 add an account | `POST /api/accounting/accounts` (existing) | part 1 |
| B-COA-004 rename or move | `PATCH /api/accounting/accounts/:id` | part 1 |
| B-COA-005 put away | `POST /api/accounting/accounts/:id/put-away` | part 1 |
| B-COA-006 merge | `POST /api/accounting/accounts/:id/merge` | part 1, one entry through the door |
| B-COA-007/008 sections | `GET/POST /api/accounting/cost-centers` (existing) | kept |
| B-OPN-002 opening from a file | `POST /api/accounting/opening-balances/import` | part 6 |
| B-JRN-001/002 journals | `GET /api/accounting/journals`, `/:id` (existing, search added) | part 5 |
| B-JRN-003/004 write and post by hand | `POST /api/accounting/journals`, `/:id/post` | part 4 |
| B-JRN-005 owner's yes | `POST /api/accounting/journals/:id/approve` | part 7 |
| B-JRN-006 reverse | `POST /api/accounting/journals/:id/reverse` (existing, rewritten) | part 4 |
| B-JRN-007 copy as draft | `POST /api/accounting/journals/:id/copy` | part 4 |
| B-JRN-008 turning back on the 1st | `POST /api/accounting/journals/turning-back` | part 4 |
| B-JRN-015 recode | `POST /api/accounting/journals/recode` | built if time allows, else Left out |
| B-JRN-016 journals from a file | `POST /api/accounting/journals/import` | built if time allows, else Left out |
| C-GAP-009 company owners | `PUT /api/accounting/companies/:id/owners` | built if time allows, else Left out |

Acts the parts need that are not L1 rows (years, months, lock, reopen, trial balance, one account, opening typed and accepted, the nightly check) are listed in `reports/L1_CONNECTIONS.md`.

## What I will not touch

Existing migrations, `docs/direction/v3/**`, `docs/prompts/**`, `design/**`, the look of any screen. In `apps/web`, only calls and types a changed answer needs.
