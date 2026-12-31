Skills loaded first: build-start, data-money, slow-qa, pipeline (house standards, loaded with the Skill tool before any code was opened). Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/dashboard-craft/SKILL.md (its rules on content, numbers, honesty and performance; the file has no blocks lettered A, D, G, J, so the four rule blocks that bind a number were read: Content D1–D10, Numbers D23–D35, Honesty D42–D103, Performance and export D86–D90), docs/skills/anticipate-gaps/SKILL.md (small mode). Not listed here: none missing. Model: Opus 5.5 (claude-opus-5-5).

# T17 progress: measures, jobs and mail

Folder `~/Code/nimbus-t17`, branch `t17/measures`, base `b6d05834` (rebuild/main after L1). Ports API 5000, web 4000. Databases `nimbus_event_t17_*`.

## Where it is

| Part | State | Last commit |
|---|---|---|
| Preflight | API e2e on the base `b6d05834`, fresh `nimbus_event_t17_pre2`: 123 suites passed, 3 skipped; 1,665 tests passed, 9 skipped, 0 failed (#24507, `reports/proof/T17/pre_e2e.txt`). The first try (47 suites failed) was this session's own edit landing mid-run; repeated on a clean tree | – |
| Demo copy | `nimbus_event_t17_democopy` loaded by `demo-venue/run.sh` at `b6d05834` before any change; baseline answers of every figure page in `reports/proof/T17/baseline/base-b6d05834.json` (66 answers, on clone `nimbus_event_t17_base1`) | – |
| 0 Second reading of L1, four repairs | repairs a–d red first, then green, plus e (the owner's no, the /post route round the yes); break-tests of L1's five places: 15 tests, 3 red first (1c the swallowed COMMIT, 3a and 3c the invitation hole), all green after the repairs (`part0_breaks_first.txt`) | d5f90c64, then this commit |
| 1 Clock | runner, catch-up, lease and fence, one row per beat (D16), who is told (D15), run-now scoped (D17); 6 clock tests green (#24579), the slow-server test red without the lease (#24583, `part1_red_no_lease.txt`) | this commit |
| 2 What moves onto it | every timer that did work is on the clock (`pnpm check:register`: 5 timers left, each with its reason, none that does work by itself); the KPI snapshot writes in the run's transaction (T17-D22 amended); handlers registered: alerts.climb, books.nightly-check, digests.due, kpi.snapshots, measures.compare, outbox.send, payments.waiting, totals.refresh | this commit |
| 3 Messages that leave | outbox, Resend sender, invitation and reset mails with links made at send time, the address change and its 24-hour hold; outbox 5 tests and doors 5 tests green (#24579); doors 3–5 red with the check taken out (#24581, `part3_doors_red.txt`); the alert mail names the figure and the day (T17-D29) | a8958914 |
| 4 Register of measures | 52 measures of 02 §2 (9 "not set up"), each figure the sum of its rows under five filters (`part4_figure_equals_rows.md`); the parts pages need (T17-D30) | a8958914, this commit |
| 5 Kept totals | built at close in the close's transaction; late facts from `change_log`, rebuilt and told (T17-D24); `no_cost` kept; register e2e 11/11 (#24648) | a8958914, this commit |
| 6 Everybody reads the register | the dashboards, KPI snapshots, report 1, day close and the sales, payment, void, refund, till and count reports read the register; old, new and why in `part6_old_new.md`; `pnpm check:register` in `verify`, seen red three ways (`part6_check_register_red.md`) | this commit |
| 7 Nightly comparison | figure, rows, kept total and day-tax compared for 35 days; a raw SQL change found and told once (register e2e) | a8958914 |
| 8 One trail | `the_trail` view, filtered, exported, pay masked, whole company only for owner and accountant (T17-D27); 73 C-28-EXEMPT places counted in the report | a8958914, this commit |
| 9 What runs, what went wrong | `GET /api/jobs`, `POST /api/jobs/:code/runs` (`climb` = `alerts.climb`, T17-D32); the registers of what went wrong and what is broken (T17-D28) | a8958914, this commit |
| Final runs | real case green three in a row on the final code (#24748, #24769, #24783); unit 1,303/1,303 (#24753); API e2e 0 failed in both orders (#24783 default, #24769 jest order); browser 137 passed, 0 failed (#24728); owner home p95 90 ms (#24725); verify:web (#24694) | 437f5873 |
| Report | `reports/T17_REPORT.md`: done | this commit |

## Next

Read-back and gaps written; then part 0.

## Decisions taken

See `reports/T17_READ_BACK.md` (T17-D1 to D9). Taken since:

- **T17-D10** A merge that moves more than UGX 5,000,000 needs the owner's own hand (T17-G3). A merge has no draft (the account is put away in the same act), so above the limit it is refused to anyone without `accounting:journals:approve`, and the owner's merge is marked "owner acted alone".
- **T17-D11** The token a message's link carries is derived from the message's own outbox key with the server secret (HMAC, `LINK_SECRET`, else the token signing key `JWT_SIGNING_KEY`, the same on every server; outside production with neither, one made for the process, as the token keys do; the code has no `JWT_SECRET`); the record keeps only its hash, the outbox keeps `{{link}}`. Each try of a message sends the same words, so the provider's idempotency key replays instead of sending twice. A resend of an invitation is a new message with a new key (it includes the resend count), so a new link.
- **T17-D12** The job rights are `jobs:read` and `jobs:run` (Owner, Manager), not `ops:jobs:read` as actions.json names it: `ops:*` is Nimbus's own operator portal (K4 D5, no venue role may hold one).
- **T17-D13** The owner's "no" to an entry that waits for a yes (`POST /api/accounting/journals/:id/decline`, `accounting:journals:approve`, a reason). The draft stays (nothing is removed), records who, when and why, and never posts; a declined turning back lets go of the entry it pointed at. SQL: a declined entry stays a draft; never declined by its maker (G-10's twin).
- **T17-D14** (part 0, place 4) An entry that touches a pay account is read by someone without the pay right with no amount on any line and no totals, and a search by sum does not find it by the pay in it. The account ledger of the bank still shows the bank's movement (it is on the bank's own statement); a pay account itself stays one sum.

- **T17-D15** A job that gives up after its last try is said on the trail (`JOB_GAVE_UP`) and raised as the `JOB_GAVE_UP` alert (manager first, the owner after an hour): a venue's run to that venue, a company's run (the nightly check of the books) to every branch of the company, a run for the whole system to every venue.
- **T17-D16** A job that beats every few minutes (`ONCE` with `every_minutes`) keeps one row per venue in `job_runs`, put back to due for each beat once the last one is over; a daily job keeps one row per day (catch-up needs them). Without it the every-minute jobs would write over a million rows a year.
- **T17-D17** "Run it again" (`POST /api/jobs/:code/runs`) takes only the run it asked for. A job for the whole system asked from one venue carries that venue on its run, and its handler keeps to it: one venue's manager never runs another venue's mail or climb.
- **T17-F1** (found by L1 place 1, try c) Prisma 5.22's interactive transaction resolves when Postgres refuses the COMMIT: the work is gone and the caller is told it was kept (`reports/proof/T17/part0_commit_probe.txt`). G-1 is checked at COMMIT. The door and the runner now end every transaction with `SET CONSTRAINTS ALL IMMEDIATE`, so a refusal is thrown inside it. G-1 is the only deferred check in the schema (`git grep DEFERRABLE` over the migrations: the two triggers of `20261230130000`), and only the door writes journal lines, so the door's fix covers every writer.
- **T17-D18** No route changed a person's sign-in address before T17 (`PATCH /api/hr/employees/:id` changes the employee's contact address, not the account's). The address now changes at `POST /api/hr/employees/:id/email` only (`auth:credential-reset:write`, covers-target). The account keeps when, by whom and the address before (SQL: the three go together); the address before is told by mail; for 24 hours a reset is mailed to neither address unless the person changed it themselves (forgot-password: no token is made at all; a reset opened by the owner: the till can still spend it, nothing is mailed).
- **T17-D19** A reset opened by a manager or owner for a person (`POST /api/hr/employees/:id/credential-reset`) now mails its link to the person's own address, under the same 24-hour hold. Covers-target was checked only when the till spent the token; it is now checked when the reset is opened too (a mailed link never passes the till).
- **T17-D20** An invitation's mail and a reset's mail are written in the same transaction as the invitation or the token. Each send has its own key (`invitation:<id>:<send count>`, `reset:<token id>`); sending an invitation again makes a new token, so the mail before, if it still waits, is dropped when its turn comes ("its link is no longer live"), never sent with a dead link. Revoking an invitation drops its waiting mail at once.

- **T17-D21** (part 4, dating; the code wins over 02's OM-2 where they differ) A line, a bill and a void are dated by the business day stamped on their bill (`orders.trading_day`); a payment by its own stamped day; a refund by the business day it was completed on, as `GET /money/day-tax` dates it. Sales count the lines of CLOSED bills, as day-tax does; open bills are `sales.open_tabs`. Kampala time (UTC+3) with the venue's cut-off hour.
- **T17-D22** (part 2, the fence) A job's handler writes in the run's own transaction (`c.tx`), which the runner commits only while it still holds the lease; where a handler must write outside it (a mail handed to the outbox, a snapshot kept by its place), every effect has a key, so a second server that took the lease over writes nothing twice. The nightly check of the books, `payments.waiting`, `totals.refresh` and `measures.compare` write in `c.tx`; the climb, the digests and the KPI snapshots are keyed (alert id and step, delivery id and try, the snapshot's place).
- **T17-D23** (part 4) VAT is taken out of a discount or an on-the-house line at the line's own rate, to the whole shilling, as the bill's tax is kept (610 on 4,000 at 18 %); a line with no rate (exempt, zero-rated, voided before tax) is taken as it is. Gross is net plus what was given away, so a day with no discount has gross = net to the shilling (it was 37 cents apart before this decision, from rounding to the cent).
- **T17-D24** (part 5) A late fact is found in `change_log`, which the database writes for every change, through the API or in raw SQL (`updated_at` is not enough: the API writes some rows in raw SQL without it). A closed day with a late fact is built again (LATE), and never in silence: its figures are read before and after, each figure that moved raises one MEASURES_DIFFER notice to the owner and the accountant ("changed after the day was closed", before and after, the records that changed), and one line goes on the trail (`MEASURES_CHANGED_AFTER_CLOSE`). A raw SQL change is therefore told by the clock when it sees it first, or by the nightly comparison when that comes first; it is never folded into the kept totals unsaid. A rebuild writes only the rows that changed and zeroes, never deletes, a row the day no longer has. A day is built at close, in the close's own transaction; days never built, of any age, are built ten a beat.
- **T17-D25** (part 4) One right reads the whole register, `measures:read` (Owner, Manager, Accountant). A figure that shows pay also needs `pos:hr:compensation:read`, else it answers "not shown"; the only such figure, `profit.per_1000`, is not set up yet, so today the pay rule is proved on the trail (part 8).
- **T17-D26** (OM-7) Day flags are set and put away by the owner or the manager (`day-flags:write`), each on the trail. The national calendar (Uganda's 2027 public holidays and their eves, Eid days marked as expected) belongs to no organisation; a branch that puts a national flag away keeps its own put-away row for that branch, so another branch of the same company still has it.
- **T17-D27** (part 8) The trail of the whole company (`?branch=all`, and a record's own trail) is read only by whoever sees the whole company, the owner and the accountant; anyone else reads the trail of the branch they are in. Pay is masked for anyone without the pay right: pay records, pay actions, and a journal entry that touches a pay account (T17-D14).
- **T17-D28** (part 9) The registers of what went wrong and what is broken are read with `registers:read` (Owner, Manager, Accountant) and are filled only from records that exist today: tills over or short, a void after the bill was printed, a bill let go without full payment, mobile money not confirmed after 10 minutes, a job that gave up; a device not seen for 15 minutes, a print that failed, a message that never arrived, a job that gave up. What a person saw and hands in (a fault, an incident) comes with T21; the answer says so.
- **T17-D29** (part 7, mail) An alert's mail says which figure and which day for MEASURES_DIFFER, never the amounts: the outbox refuses money in a message (part 3), and a summary with amounts would have failed the whole climb.
- **T17-D22, amended** (part 2) The KPI snapshot the clock keeps is now written in the run's own transaction (`refreshKpi(..., c.tx)`, its figures read in the same transaction), not "keyed by its place": `kpi_snapshots` has no unique index on its place, so a key would not have held. Unit-tested: written in the tx, kept once a day, not audited.
- **T17-D30** (part 6, one definition) The dashboards, the KPI snapshots, report 1 and day close take every money figure from the register by business day (OM-1), not the server's calendar day from midnight:
  - grossSales = `sales.charged` (the lines of closed bills, VAT in, less refunds); netSales = `sales.net`; taxTotal = `tax.day`, so gross = net + tax by the register's own working (T17-D23);
  - subtotalSales = `sales.gross`; discountTotal = `loss.discounts`; refundsTotal = `loss.refunds`; payments `money.taken_*`, taken = completed or refunded since; avgOrderValue = `sales.avg_bill` (net per closed bill);
  - a void is every sent line taken off, one by one or with its whole bill (the bill's ORDER_VOIDED trail line dates and names it); waste is thrown away, made again or lost between stores (`stock.waste_day`); a till's difference belongs to the day it closed.
  - Every figure this moves is listed old, new and why in the report, from the baseline answers of the demo venue.
- **T17-D31** (part 6, what still adds up outside the register; each line carries `register-exempt:` with its reason, and `pnpm check:register` lists them):
  - one till's own paid-in, paid-out and drops on its own row, since no measure keeps a single till;
  - refunds on a waiter's own bills in sales by waiter, since the register keeps a refund by who gave it, not by whose bill;
  - the buying list, staff meals and stock requests, which are lists at cost and no page's figure;
  - events, reservations and their deposits, which are not among the pages of part 6;
  - head counts (capacity, sold, guests), which are not money;
  - one bill's own payments, read in day close to write its walk-out value.
  - Sales by waiter is now by the person who sent the lines (`sales.lines_charged` by person), and its bills are the closed bills they opened.
- **T17-D32** (part 9) A-MSG-003's `POST /v1/jobs/climb/runs` is `POST /api/jobs/climb/runs`. The house prefix is `/api`; there is no `/v1`. `climb` is a short name for the job `alerts.climb`, and the long name works too.
- **T17-D37** (Done-when 11, found by the full e2e) A refund with no lines was missing from the register's REFUND source. That covers a refund of an amount and a post-close void, which writes one COMPLETED refund per payment. The source read only `refund_lines`, so since part 6 `rf-money`'s day `refunded` read 0 for them. They are now one row each, at their amount, with no VAT going back. That is what `GET /api/money/day-tax` already gave, since it reads only refund lines. k4-keys-guard counts T17's six new rights.
- **T17-D36** (Done-when 11) The browser run serves the API on 5100, not on the prompt's 5000. On this Mac, port 5000 is held by macOS's own AirPlay receiver (`ControlCenter`, `lsof -iTCP:5000`). The web stays on 4000.
- **T17-D35** (part 8, C-28) The branch is written on the trail line, and in its `metadata` where the timeline reads it, wherever a branch is in reach:
  - the four fiscal-period lines take the branch the person acted from (the controller's `ctx.branchId`, passed in `meta`, the house's `actingBranchId` pattern);
  - the two alert-delivery lines take their rule's branch (null for a rule of the whole company);
  - the sync-conflict line takes its sync job's branch.
  - 73 places are reduced to 66; each of those left is a record with no branch at all, sorted in the report.
- **T17-D34** (Done-when 7) "A file outside the register adds up money for a page" is checked in every API file, not only the five page files.
  - The page files are checked line by line: each sum needs `register-exempt:` with its reason.
  - Every other file that aggregates (`_sum`, `_avg`, `SUM(`, `AVG(`) is named once in `OUTSIDE`, with its reason. The reasons are of four kinds:
    - a write rule: a bill closes when it is paid, a payment never takes more than its bill;
    - the books: their own register, checked each night;
    - counts of stock or seats;
    - a page that part 6 does not list, named with the run that moves it: the group pages go to T51, and the hotel feed moves when the HMS link is rebuilt.
  - A new file that aggregates fails the check, and so does a named file that no longer aggregates.
  - rxjs `interval(n)` and `timer(n)` count as timers too. The one in use, the owner's live stream, reads the register for an open connection and writes nothing.
  - The check was seen red six ways (`part6_check_register_red.md`).
- **T17-D33** (Done-when 1) The API takes its times from the database's clock: an order's business day comes from its `created_at`, and a refund's `completed_at` is set by a trigger. A test therefore cannot make a Saturday by setting a clock.
  - The real case is driven through the API on a fresh venue named Tapas Downtown.
  - Before each day closes, its bills, payments and the Sunday refund are moved to their days in SQL, as the house tests do (`t6-approvals`).
  - `sent_at` is written once, so the hours stay those of the run.
  - The owner's home takes `?day=YYYY-MM-DD`. This is additive: the same address and the same shape.

Gaps found while building: **T17-G7** no web page opens an invitation or a reset link yet (`/accept-invite`, `/reset-password`); the API's routes take the token. Left to the screen run that builds sign-in (S-run).

## Left out, and why

(none yet)
