# T17: one number for each thing, and work that runs by itself

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md`, `docs/skills/dashboard-craft/SKILL.md` (sections A, D, G and J only: no screen is built here) and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/T17_GAPS.md` before the first code).
Model: Opus. Size: 4 to 5 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-t17`, branch `t17/measures`, cut from `rebuild/main` after L1 was merged.
Ports: API 5000, web 4000. Databases: `nimbus_event_t17_…`. Redis: none.
Ship policy: commit after every part, push only `t17/measures`. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/api/**`, `packages/**`, `docs/MODULES.md`, and your own files in `reports/**`. In `apps/web` only the calls and types that a changed answer needs.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`, the look of any screen.
No new package. No real key, no real address, no real message: tests send to a small server you start yourself on 127.0.0.1.

**Before anything else:** `test -f reports/L1_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database.

## Why

- "I told you I do not want no dead ends." (Moses, 28 Dec 2026.) A number is a dead end when it cannot show its rows, or when the next page has another one. Today each page adds the evening up by itself, and nothing makes them agree.
- Nothing in the product wakes on a clock, and nothing it "sends" leaves the machine: an email is one line in a log and is marked SENT.

The real case, your first end-to-end test. Tapas Downtown trades on Saturday 26 December 2026 until 01:30. One bill is voided after it was printed, one dish is refunded on Sunday, one bill has no guest count, and one mobile money payment is not seen. The owner's home, the sales report, its CSV, and the totals table give the same net sales, to the shilling, and each opens the same bills. On Sunday at 02:00 the check runs once, although two servers are up and one is stopped in the middle. Somebody then changes one line in SQL: the next check finds it, tells the owner and the accountant, and names the day.

## Read

`docs/direction/v3/02_OWNER_DASHBOARD_AND_MONEY.md` parts 1, 2, 3, 7 and 8 (skip every EFRIS line, V3-57); `12_REPORTS.md`, "What the code has"; `16_API_AND_ACTIONS.md` and `books/actions.json`, the rows whose run is `T17`; `reports/T16A_CONNECTIONS.md`, `reports/L1_CONNECTIONS.md`.

## What the planner saw (31 Dec 2026, on `d1ff6c94`; check each)

- Sales are added up apart in `dashboards.service.ts`, `reports.service.ts`, `alerts` (`owner/live`), `franchise` and `day-close`.
- `channel-dispatcher.service.ts` sends nothing: `dispatchEmail` logs a line and answers `ok`, also when a mail server is set.
- Staff alerts climb only when somebody reads the list. `digest.service.ts` says "No cron is wired". L1's nightly check runs on a `setTimeout` inside each server, so two servers run it twice.
- An invitation and a password reset wait for a till, because there is no mailer.
- The trail is in three places: `audit_logs`, `change_log`, and `metadata` read by JSON path in `audit-timeline`.

## Parts

**0. The second reading of L1, and four repairs.** You built none of it. The planner read the guards, the door, the journals, the months, the reading and the rights, and found no way past the guards. He found four things in what stands on top of them. Repair each, with a test that was red first:
  a. Turning back an entry above UGX 5,000,000 posts at once, on one person's word, though writing it needed the owner's yes. It needs the same yes.
  b. `POST /accounting/journals` takes `sourceKey` from the caller. A hand entry that says `AP_PAYMENT` can never be turned back. A hand entry names no paper of ours; the field is refused.
  c. A person who holds both Owner and Accountant writes 6,000,000 and nobody may say yes. By V3-31 the owner's own act goes through, marked "owner acted alone" on the trail. The database's guard G-10 stays as it is: no name is written as approver.
  d. An entry, a month or a first day that waits for a second person tells nobody. It raises an alert to those who may answer, and the alert closes itself when it is answered.
  Then read L1's five places yourself (end of its report) and write three tests that try to break each. Say what held.

**1. A clock.** A job runner on the Postgres we have: `jobs` (what, how often, whose clock, on or off) and `job_runs` (due, started, by which server, finished, what went wrong). A run is claimed with `FOR UPDATE SKIP LOCKED` and a lease, so that two servers never do one twice and a dead server's run is taken over. The key is job + venue + due time. It catches up after a power cut: what must run for each day runs for each missed day, what only matters now runs once. Three tries, then it says so. Times are the venue's, with its cut-off hour. A test can move the clock; nothing sleeps in a test.

**2. What moves onto it.** L1's nightly check, the climb of an alert nobody answers, digests, KPI snapshots, payments that wait. `git grep` finds no other timer that does work (the 5-second undo of a fire may stay; say why).

**3. Messages that really leave.** One outbox for messages, `outbox_messages`: written in the same transaction as the act, sent later by the runner. States: waiting, sent, failed, dropped. It is not the accounting outbox (`PostingEvent` is L2's). Mail goes over HTTPS with `fetch` to a provider behind one small interface (Resend first), its key read from the environment by name. With no key the message waits and says "No sender is set": **nothing is ever marked sent that did not leave.** The provider's own id is kept. The same key twice sends once. SMS and Slack wait the same way. Old deliveries marked SENT by the pretend sender are marked as never sent.
  - No amount and no guest's name in any message (`04` part 12): it says what waits and how many.
  - First users: an invitation, a password reset, a digest, an alert that asks for mail.
  - **A hole this opens, close it first.** Today an invitation is accepted on a till, where `assertActorCoversTarget` stops a manager from opening an account that holds more than his own. A mailed link has no till. So the check also runs when an invitation or a reset is **made** and when it is sent again. Without it a manager could invite an accountant at his own address and read everybody's pay. Also: a reset never goes to an address that was changed in the last 24 hours by somebody other than its owner; the old address is told. No link or token in a log, an answer, the trail or `outbox_messages` after it is sent.

**4. The register of measures.** `packages/` or `apps/api/src/measures/`: the 52 of `02` part 2, each with every field named there, one `figureOf` and one `rowsFor`. The two take the same filters: days, branch, section, person, hour. What today's records cannot answer is in the register too, with what it needs and the run that brings it, and answers "not set up", never zero. Time rules OM-1 to OM-10 hold: the usual is the average of four same weekdays without flagged days, to the same clock time, and "no comparison yet" under two. An answer carries its "as at" and what is missing ("2 of 3 tills").
  - Day flags (OM-7): a table, the Ugandan holidays of 2027 loaded as data to be edited, set by the owner or the manager.
  - "Late" has four meanings in four places today. It becomes one function; T16B will give each dish its own minutes.
  - Pay, by the rule of L1 part 7: no measure shows the pay of one person to whoever lacks the pay right.

**5. Totals that are kept.** Daily tables by branch, section, hour, method and person. Refreshed by the runner while a day is open, built again when it closes, and built again for the right day when a late fact lands, with the mark "changed after close". The page never adds up raw lines for more than one day.

**6. Everybody reads the register.** `dash`, `owner/live`, the KPI snapshots, the reports of sales, payments, discounts, voids, refunds, cash, stock and staff, their exports, the digest and the day close. Addresses and shapes stay, so no screen changes; where a figure changes, the report lists the old one, the new one and why. A check in `pnpm verify` fails when a file outside the register adds up money for a page.

**7. The nightly comparison.** For each venue and each day of the last 35: the figure, the sum of its rows, and the kept total. They agree, or one alert goes to the owner and the accountant with the measure and the day. The register's sales and tax also agree with `GET /api/money/day-tax`.

**8. One trail.** One read over `audit_logs` and `change_log`: who, when, where, on which machine, what it was, what it became, and why. By person, day, kind and record; every record's own page can ask for its own lines. Pay fields masked for whoever lacks the pay right. About 60 places are marked `C-28-EXEMPT` because they could not name a branch; T16A's trigger places some of them: count which, and write the branch where it still cannot. It exports. Nobody can change or empty it: try it in raw SQL.

**9. What runs, and what went wrong.** The routes of `actions.json` for T17: what runs by itself with its last and next run, run it again, messages that never arrived, send again. Plus the two registers of `12_REPORTS.md` that today's records can fill: went wrong, broken. "Handed in" comes with T21.

## Not in it

Screens (S3, T26). The morning message's five lines (T27). Sales and stock posting to the books (L2). The first day taken back, and a supplier's payment undone (L2, L3). WhatsApp, push. Choosing or paying a mail provider: the owner does that.

## Done when

1. The real case passes as one end-to-end test, three runs in a row.
2. For each measure that has data: `figureOf` equals the sum of `rowsFor` under five sets of filters, on the demo venue's whole night. The report has the table.
3. Two servers, one killed in the middle of a run: the job ran once to its end. Three missed nights are caught up. Seen red without the lease.
4. A message with no key set is never marked sent. With the local server: sent once for ten calls with one key; three failures, then "failed", then sent again by hand.
5. A manager cannot get an accountant's or an owner's account by inviting, resetting, changing an address or sending again: five tests, each seen red.
6. A line changed in SQL is found by the next comparison and told, with its measure and day.
7. `git grep`: no timer that does work outside the runner; no sum of money for a page outside the register.
8. The owner's home in under 300 ms on a venue with 400 days of 600 bills (say on what load).
9. The four repairs of part 0, each red first.
10. New migrations only, on an empty database and on a copy of the demo venue made before this run.
11. API e2e in both orders 0 failed; the browser run 137 of 137 or better; `pnpm verify` and `verify:web` green.
12. `reports/T17_CONNECTIONS.md`: a row for each new record, job and message: what it changes, who is told, where they see it, which report it lands in, or the run that brings it. L1's walls W1 and W2 are closed in it.

## Report

`reports/T17_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
