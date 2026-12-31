# L1 connections: every new record and act

Model: Opus 5.5 (claude-opus-5-5). Built by the connected-systems skill (docs/skills/connected-systems/SKILL.md), one row per new record and per new act. For each: what it changes, who is told, where they see it, which report it lands in, or the run that brings what is missing. "Screen" means where a person sees it today; the books' own screens are S5's (15_ACCOUNTING.md, "What the code needs"), and until then the API answer is the only place. The old accounting pages stay behind their flag.

Proof marks: **P2** a test named here passes; **P1** designed, not yet seen working; **fence** kept apart on purpose, with its test.

## Records

| Record | Changes, in the same transaction | Who is told | Where it shows | Report it lands in | Proof |
|---|---|---|---|---|---|
| `chart_template` (223 rows) | nothing; read by the company trigger | nobody (a migration changes it) | no screen; the chart it makes shows at `GET /api/accounting/accounts` | none | P2 `l1-chart` |
| `accounts` of a company (223 per company) | made with the company (trigger `legal_entities_get_the_chart`); old accounts of the organisation mapped and rested | nobody; an audit line for each rename, put-away, bring-back, merge | `GET /api/accounting/accounts` (with `?asAt=` balances); the old chart page | trial balance; L5's statements read its statement lines | P2 `l1-chart`, `l1-reading` |
| `fiscal_years` + 12 months (`fiscal_periods` with a company) | made by `l1_year_for` when a day needs them | audit `FISCAL_YEAR_MADE` when made by the route | `GET /api/accounting/years` | the month a posting falls in (G-3) | P2 `l1-years` |
| `period_events` (append-only) | written with each lock, ask and reopen | the asker and the second person by audit lines; no message yet (Needs you is S4/T19) | `GET /api/accounting/months/:id/events` | L5's month close | P2 `l1-years` |
| `journal_entries` / `journal_lines` written by the door | the kept balances (`account_balances`) and the year's counter, in the same transaction; the paper's `POSTED` (supplier payment, customer receipt) in the same transaction | audit `JOURNAL_CREATED/POSTED/ASKED/APPROVED/REVERSED/COPIED/TURNING_BACK`, `AP_PAYMENT_*`, `AR_RECEIPT_*`; a refused posting writes `*_GL_POSTING_FAILED` with the database's reason | `GET /api/accounting/journals` (search by sum, word, number), `/journals/:id` (with `reversedBy`); one account; the old journals page | trial balance, one account; L5 statements | P2 `l1-door`, `l1-guards`, `l1-real-case`, `l1-thousand`, `l1-examples` |
| a hand entry above UGX 5,000,000, waiting | a draft with `asked_at`; no number until posted | **wall W1**: the owner is not told; he sees it only if he lists drafts. The question record ("Needs you") is T19/S4 | `GET /api/accounting/journals?status=DRAFT` | none until posted | P2 `l1-door`; W1 open |
| `account_balances` | kept by the door per account, day, branch, section | the nightly check (02:00 Kampala) tells the accountant and the owner by a `BOOKS_DIFFER` staff alert when they differ from the lines | the alert in the staff-alerts list of those roles; `GET /api/accounting/balances/check` | trial balance, one account, chart with balances | P2 `l1-reading` (a planted difference found and told) |
| `journal_counters` | taken inside the posting transaction | nobody | the entry's number | none | P2 `l1-door`, `l1-thousand` |
| `move_ins` / `move_in_rows` (the first day) | accepting posts one OPENING entry and sets the company's first day | audit `OPENING_DRAFTED/ACCEPTED/DROPPED`; **wall W2**: the second person is not told a draft waits (Needs you, T19/S4) | `GET /api/accounting/opening-balances/:id` (preview line by line) | the opening entry is in the trial balance of its day | P2 `l1-opening`, `l1-real-case` |
| `staff_alerts` kind `BOOKS_DIFFER` | raised once per company while open | accountant, owner (ALERT_KINDS row) | staff alerts of those roles (section Today) | none | P2 `l1-reading` |
| `refunds.completed_at` | written by the database when a refund completes | nobody | the refund | the day's tax (`GET /api/money/day-tax`) gives back on that day | P2 `l1-part0` |
| `change_log` line `T` (TRUNCATE) and keyed record ids | one line per TRUNCATE; `number_counters`' record named by its key | nobody | change log readers (T16A) | none | P2 `l1-part0` |

## Acts

| Act | Route (right) | Changes | Told | Shows | Proof |
|---|---|---|---|---|---|
| B-COA-001 chart with balances | `GET /api/accounting/accounts?asAt=` (`pos:accounting:accounts:read`) | reads | — | the answer | P2 `l1-reading` |
| B-COA-002 ready chart | `POST /api/accounting/accounts/ready-list` (`pos:accounting:accounts:create`) | adds what is missing | audit | chart | P2 `l1-chart` |
| B-COA-003 add an account | `POST /api/accounting/accounts` (`pos:accounting:accounts:create`) | an account in the company | audit | chart | P2 `accounting` e2e |
| B-COA-004 rename, move | `PATCH /api/accounting/accounts/:id` (`accounting:accounts:edit`) | name, formal name, parent; type only while it has no line | audit with before and after | chart | P2 `l1-chart` |
| B-COA-005 put away / bring back | `POST .../accounts/:id/put-away`, `/bring-back` (`accounting:accounts:edit`) | `archived_at` | audit with reason | chart | P2 `l1-chart` |
| B-COA-006 merge | `POST .../accounts/:id/merge` (`accounting:accounts:edit`) | one entry moving the balance; old account points to the new and is rested | audit | chart, journals | P1 (route built; no test of its own; Left out of proof, see report) |
| B-COA-007/008 sections | `GET/POST /api/accounting/cost-centers` (unchanged) | — | — | — | P2 `accounting` e2e |
| years, months, lock, ask, reopen | `GET/POST /api/accounting/years`, `POST /months/:id/lock`, `/reopen-requests`, `/reopen`, `GET /months/:id/events` | months and events | audit | answers | P2 `l1-years` |
| B-JRN-001/002 journals | `GET /api/accounting/journals`, `/:id` (`pos:accounting:journals:read`) | reads; pay lines masked without the pay right | — | answers, old page | P2 `l1-reading`, `ledger` |
| B-JRN-003/004 write and post by hand | `POST /api/accounting/journals`, `/journals/:id/post` (`pos:accounting:journals:create`) | an entry through the door | audit | journals | P2 `l1-door`, `ledger` |
| B-JRN-005 owner's yes | `POST /journals/:id/approve` (`accounting:journals:approve`) | posts the asked draft | audit | journals | P2 `l1-door` |
| B-JRN-006 reverse | `POST /journals/:id/reverse` (`pos:accounting:journals:reverse`) | a second entry pointing back | audit | journals (`reversedBy`) | P2 `l1-door`, `l1-real-case` |
| B-JRN-007 copy | `POST /journals/:id/copy` (`pos:accounting:journals:create`) | a draft | audit | journals | P2 `l1-door` |
| B-JRN-008 turning back on the 1st | `POST /journals/turning-back` (`pos:accounting:journals:create`) | two entries, the second dated the 1st | audit | journals | P2 `l1-door` |
| one account | `GET /api/accounting/accounts/:id/ledger` (`accounting:ledger:read`) | reads | — | answer | P2 `l1-reading`, `l1-perf` |
| trial balance | `GET /api/accounting/trial-balance` (`accounting:ledger:read`) | reads | — | answer | P2 `l1-reading`, `l1-real-case`, `l1-perf` |
| nightly comparison | `GET /api/accounting/balances/check` (`accounting:ledger:read`); the 02:00 timer | the timer raises `BOOKS_DIFFER` | accountant, owner | staff alerts | P2 `l1-reading` |
| opening typed | `POST /api/accounting/opening-balances` (`accounting:opening:write`) | a draft with its rows | audit | preview | P2 `l1-opening` |
| B-OPN-002 opening from a file | `POST /api/accounting/opening-balances/import` (`accounting:opening:write`) | a draft with each line's problem | audit | preview | P2 `l1-opening` |
| opening accepted | `POST /opening-balances/:id/accept` (`accounting:opening:accept`) | one OPENING entry, the company's first day | audit | journals, trial balance | P2 `l1-opening`, `l1-real-case` |
| opening dropped | `POST /opening-balances/:id/drop` (`accounting:opening:write`) | state DROPPED with reason | audit | preview | P2 `l1-opening` |
| supplier payment posts | `POST /api/accounting/ap/payments` (unchanged right) | the journal through the door, `POSTED` with it | audit | journals | P2 `accounts-payable` e2e |
| customer receipt posts | `POST /api/accounting/ar/receipts` (unchanged right) | the same; refused → stays PENDING | audit with the reason | journals | P2 `l1-door` |

## Walls left open (each with the run that closes it)

| # | Kind | Severity | What | Closed by |
|---|---|---|---|---|
| W1 | 6 stored, nobody told | money | A hand entry waiting for the owner's yes, and a month waiting for a second person to open it again, tell nobody. Only a list shows them | T19 (rights, stand-ins, questions) / S4 Needs you |
| W2 | 6 stored, nobody told | service | A first day waiting to be accepted tells the second person nothing | the same |
| W3 | 1 written, never shown | service | No screen shows the new books (chart with balances, one account, trial balance, years, opening) | S5 her books |
| W4 | 3 the event does not start the next thing | money | Sales, stock, tills and pay post nothing yet | L2 the poster |
| W5 | 9 failed quietly across a boundary | money | A supplier payment or receipt in another currency stays PENDING with only an audit line | L4 money places (rates) |

## Score

Connected 81 % (13 of 16 record and act groups with every cell at P2) · walls open 5 (2 money, 3 service) · read from the code and the e2e tests named; no screen opened (S5 brings the screens). Scored by the session that built it: a fresh reader should score it again (rule of the skill).
