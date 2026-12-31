# T17 report: measures, jobs and mail

Branch `t17/measures`, base `b6d05834`. Prompt `docs/prompts/T17-measures-jobs-and-mail.md`. Model: Opus 5.5.

Skills loaded first: build-start, data-money, slow-qa, pipeline.

Decisions: T17-D1 to T17-D35, in `reports/T17_PROGRESS.md`. Connections: `reports/T17_CONNECTIONS.md`. Proofs: `reports/proof/T17/`.

Evidence grades:

- [live]: a command run in this session on a local database.
- [emulation]: driven through the API by an e2e on a local database.
- [code]: read in the code or proved by a unit test.

No screen was changed. Every address and shape stays the same; the one addition is `GET /api/dash/owner?day=`.

## Verdict

⟨pending⟩

## Done when, line by line

**1. The real case passes as one end-to-end test, three runs in a row.** [emulation]

The test is `apps/api/test/t17-real-case.e2e-spec.ts`. Its proof, with one block per run, is `proof/T17/done1_real_case.md`.

The night, driven through the API on Tapas Downtown:

- Saturday 26 December 2026, trading until 01:30, with four bills.
- A bill printed, then a paella taken off after the print (made, GUEST_COMPLAINT).
- A bill with four covers, and three bills with none.
- A mobile money payment the cashier did not see: COMPLETED, `UNVERIFIED`.
- On Sunday, a juice given back. The refund is on Sunday, and Saturday's refunds stay 0.

It checks, to the shilling:

- The owner's home for the day (`?day=2026-12-26`) agrees with the sales-by-item total, with that report's CSV summed row by row, and with the kept totals after the close: before VAT 117,797.
- Its gross agrees with sales by waiter (139,000), and its cash, card and mobile money agree with report 1 (44,000, 83,000, 12,000).
- The void is one line of 45,000, marked made. The covers are 4, and the register says "3 bills with no covers, left out and counted here".

Then a raw SQL change to a Saturday payment.

At 02:00 on Monday, server A, a second process running the whole API, claims the nightly comparison and is killed by its own pid in the middle of the run. Server B takes it over after A's lease (1,800 s). The run then exists once:

- DONE, tries 2, claimed by B, business day Sunday.
- Its checks are written once, for the closed Saturday: 37 checks, 6 that differ.
- `MEASURES_DIFFER` for `money.collected@2026-12-26` is told once, and a later beat tells it no second time.

Runs: ⟨pending⟩.

Bills are moved to their days in SQL before the close, because the API stamps the database clock (T17-D33).

**2. `figureOf` = the sum of `rowsFor` under five filter sets, on the demo venue's whole night, with the table.** [emulation]

- The demo night: `proof/T17/done2_demo_night.md`.
  - Tapas Downtown on the demo copy (loaded by `demo-venue/run.sh` at the base, before any change), the night of 30 December 2026: 4 closed bills, the whole night.
  - The five filter sets: the night, the 7 nights to it, its busiest section, its busiest person and its busiest hour.
  - **173 comparisons, 107 of them not zero, every one equal.** The figure was compared with the rows' own sum, and again in Decimal over every row.
  - Measures that cannot be split by a filter say `not-by-filter`, and those with no data source yet say `not-set-up`. Neither ever shows a zero.
  - Run #24678.
- On a fresh venue with two sections, two waiters and two hours: `proof/T17/part4_figure_equals_rows.md`, for both the open day and the kept totals of a closed day (`t17-register.e2e-spec.ts`, 11 tests).

**3. Two servers, one killed in the middle of a run: the job ran once to its end. Three missed nights are caught up. Seen red without the lease.** [emulation]

The test is `t17-clock.e2e-spec.ts` (5 tests, #24579):

- Server A is SIGKILLed by its pid, and B finishes the run once (tries 2, token 2).
- A slow server that wakes after its lease was taken keeps nothing.
- The same due time, planned by two servers at once, gives one run.
- The nights of the 6th, 7th and 8th are each caught up for their own business day at the venue's 02:00.
- Three tries, then the job gives up and says so.

Red: with the fence off (`T17_NO_LEASE=1`), the slow-server test fails (`proof/T17/part1_red_no_lease.txt`, #24583). The real case repeats the kill on the real `measures.compare` job.

**4. Outbox.** [emulation]

The test is `t17-outbox.e2e-spec.ts` (5 tests, #24579), against a local sender on 127.0.0.1:

- With no key set, a message waits, says "No sender is set", and is never marked sent.
- Ten calls with one key give one message, sent once, with the provider's id kept.
- Three failures, then FAILED and listed, then sent again by hand (`POST /api/outbox-messages/:id/retry`).
- A message holds no amount and no long number.

**5. A manager cannot get an accountant's or an owner's account: five tests, each seen red.** [emulation]

The test is `t17-account-doors.e2e-spec.ts` (#24579). The doors are inviting, sending again, resetting, changing the address, and a reset within the 24-hour address hold.

Red:

- Doors 1 and 2 were red before part 3 (`proof/T17/part0_breaks_first.txt`, #24549).
- Doors 3 to 5 were red with the check taken out by hand (`proof/T17/part3_doors_red.txt`, #24581).

**6. A line changed in SQL is found by the next comparison and told, with its measure and day.** [emulation]

- `t17-register.e2e-spec.ts`, "part 5 and 7".
- The real case: a raw `UPDATE payments` gives `MEASURES_DIFFER` for `money.collected@2026-12-26`, once.
- T17-D24: the late fact is found in `change_log`, which the database writes for every change, through the API or not.

**7. `git grep`: no timer that does work outside the runner, and no sum of money for a page outside the register.** [live]

The proof is `proof/T17/done7_git_grep.md`.

- **Timers.** Six timers are left, each named with its reason in `tools/check-register.mjs`:
  - the clock's own beat;
  - the 5-second undo of a fire;
  - the pause between start-up tries;
  - the time limit of one mail call;
  - the wait for an idempotency key;
  - the owner's live stream (rxjs `interval(15000)`), which reads the register for one open connection and writes nothing.
- **Sums.** `pnpm check:register` is part of `pnpm verify`.
  - It checks the five page files line by line: 21 lines are exempt, each with its reason.
  - It checks every other API file: 21 files aggregate, each named in `OUTSIDE` with why it is not a page, or with the run that moves it (T17-D34). The group pages move to T51; the rest are write rules, the books, or counts.
- **Seen red six ways** (`proof/T17/part6_check_register_red.md`):
  - a page sum;
  - a timer;
  - a stale timer entry;
  - a new file that sums;
  - an rxjs timer;
  - a stale `OUTSIDE` entry.

**8. The owner's home in under 300 ms on a venue with 400 days of 600 bills, saying on what load.** [emulation]

⟨pending⟩ (`proof/T17/done8_owner_home.md`).

**9. The four repairs of part 0, each red first.** [emulation]

- Red: `proof/T17/part0_red.txt` (#24502): a, b, c and d each fail.
- Green: `proof/T17/part0_green.txt`.

L1's five places, three tests each: see "Part 0" below.

**10. New migrations only, on an empty database and on a copy of the demo venue made before this run.** [live]

- `git diff --diff-filter=MDR b6d05834 -- packages/db/prisma/migrations` is empty. Eleven migrations were added.
- All 100 were applied on the empty `nimbus_event_t17_empty`, and on `nimbus_event_t17_democopy`, which was loaded at the base before any change. On both, 0 are unfinished and both new indexes are present.
- The proof is `proof/T17/done10_migrations.md` (#24662, #24663).

**11. API e2e in both orders 0 failed; the browser run 137 of 137 or better; `pnpm verify` and `verify:web` green.**

⟨pending⟩

**12. `reports/T17_CONNECTIONS.md`.** [code]

- It has a row for each new record (9 tables and columns, the trail view, 2 indexes), each of the 8 jobs, each of the 6 kinds of message, and the 4 new alert kinds.
- **W1 and W2 are closed.** `BOOKS_WAITS_FOR_YES` and `BOOKS_SECOND_PERSON` are raised on the wait and cleared on the answer, seen in "needs you". Proof: `t17-part0.e2e-spec.ts`, repair d.

## Figures that are not a sum

These are ratios and medians. Their figure is not the sum of their rows; `rowsFor` gives the rows of their parts:

- `sales.avg_bill`, `guests.spend` and the margin percentages: ratios of two summed measures, each of which passes line 2;
- ticket-time medians.

The register marks each one by its kind (`ratio` or `own`).

## Part 8: the C-28-EXEMPT places

The part 8 survey counted 73 places. Seven now carry the branch they were acted from or belong to (T17-D35):

- the four fiscal-period lines: created, opened, closed, locked;
- the two alert-delivery lines: retried, retry exhausted, which take their rule's branch;
- the sync-conflict line, which takes its sync job's branch.

66 are left, by reason:

| Count | Reason |
|---|---|
| 29 | Company-wide records with no branch column: organisation settings, subscriptions and SaaS payments, plan limits, usage meters, webhooks, support sessions, storage, alert channels, digest subscriptions, merchant payment set-up, exchange rates |
| 17 | Sign-in, session and password: no branch is chosen yet |
| 7 | `FlagAudit`: its own table, not the trail's |
| 4 | Onboarding before a branch exists |
| 4 | Group runs over many branches. The per-branch rows they write are placed by T16A's trigger |
| 2 | A payment webhook received before its order is known, and a sync replay whose batch spans branches |
| 3 | Nimbus's own platform records |

The sort is reproducible with `git grep -h "C-28-EXEMPT: [A-Z]" -- apps/api/src`, leaving out the guard spec's own text.

## Part 6: what moved

Old, new and why: `proof/T17/part6_old_new.md`. Of the 62 answers compared, 49 are unchanged, and 361 values moved in the others.

- The dashboards now count closed bills by business day, where before they counted every bill made since the server's midnight.
- `subtotalSales` is now before VAT, and the average bill is net.
- Payments are counted as taken on the business day.
- Report 1's tills are the closed ones.
- Sales by item and by hour now cover closed bills, without VAT.

Unchanged on the demo venue: payments by method, voids, discounts, refunds, day-tax and day close.

## Gates

⟨pending⟩

## Part 0

The four repairs (a to d) were red first, then green. A fifth repair was added: the owner's "no", and the `/post` route that went round the yes (T17-D13).

L1's five places got three break tests each, 15 in all (`proof/T17/part0_breaks_first.txt`, #24549). 12 held. 3 broke first and were repaired:

- **1c, the swallowed COMMIT (T17-F1).** Prisma 5.22 tells the caller the work was kept when Postgres refused the COMMIT. G-1 is checked at COMMIT, so the door and the runner now end each transaction with `SET CONSTRAINTS ALL IMMEDIATE`. The probe is `part0_commit_probe.txt`.
- **3a and 3c, the invitation hole.** A mailed link has no till, so a manager could invite an accountant to the manager's own address. Closed in part 3: the check now runs when an invitation is made and when it is sent again.

Place 4: an entry on a pay account shows no amounts to a reader without the pay right (T17-D14).

## Not done, and why

⟨pending⟩
