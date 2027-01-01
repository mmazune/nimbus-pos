# T21A connections: every new record and act

Model: Opus 5.5 (claude-opus-5-5). One row per new record and per new act:
- what it changes in the same transaction;
- who is told;
- where they see it;
- which list or report it lands in;
- its proof.

T21A adds API answers only; the screens come with the drawings (S3, T22, T21's own page). Where no screen is built yet, the API answer is the only place a person sees it, and the row says so.

Proof marks:
- **P2**: a test named in the row passes.
- **P1**: built, but no test has yet seen it working.
- **open**: not built; the row names the run that brings it.

The tests named are in `apps/api/test/`.

## Records

| Record | Changes, in the same transaction | Who is told | Where it shows | List or report it lands in | Proof |
|---|---|---|---|---|---|
| `business_days` with a life: `status` OPEN, CLOSING, CLOSED, SIGNED; `number`, `opened_at`, `opened_how`, `closer_id`, `closed_how`, `report_version`, `late_count`, `signed_*` | opened by the first act, the cut-off, a shift open or by hand (`openDay` in `common/day/day-here.ts`). Its number is given at the open. It takes no act after the close except part 6 (D16). | `BUSINESS_DAY_OPENED`, `_CLOSED`, `_SIGNED`, `_REOPENED` on the trail; `DAY_CLOSED` notice | `GET /api/days`, `GET /api/days/:day`, `GET /api/days/month/:month` | the month's answer; L1's period lock reads CLOSED or SIGNED | P2 `t21a-real-case` (×3), `t21a-days` (the week), `t21a-after` (month) |
| `day_report_versions` (day, version, why, the report, late count) | version 1 is written at the close. A late, back-dated or adjustment entry writes the next version after the day's T17 totals are built again (D30). A trigger refuses any change to a version (law 2). | `MEASURES_DIFFER` to the owner and the accountant when a figure moved (T17-D24) | `GET /api/days/:day/report` ("as closed, now, N late") | the day's report; the register (T17) | P2 `t21a-days` Done-when 9 (v1 byte-identical after 3 late entries; law 2 refused in SQL) |
| `day_signatures` (SIGNED or REOPENED, who, second person, why, ticks, the figures signed) | the day goes to SIGNED, or back to CLOSED; a trigger refuses any change (law 2) | `BUSINESS_DAY_SIGNED` / `_REOPENED` on the trail | `GET /api/days/:day` | the one record L2 posts from (nothing is posted in T21A) | P2 `t21a-after` (closer does not sign; reopen: why, second person, days back), `t21a-days` law 2 |
| `house_reads` (source MTN, AIRTEL or CARD, amount, who, when) | one read per source per day, taken blind | `HOUSE_READ` on the trail | `POST /api/days/:day/reads` answers with no expected figure; after the close, the difference goes to whoever may see it | the day report's reads; T23 builds the map on them (D19) | P2 `t21a-real-case` |
| `past_day_entries` (LATE, BACKDATED, ADJUSTMENT; reason, words, three clocks, who entered it, second person, state, `posted_day`, what it points at) | waits for its second person. Let in: a late sale is rung into its own day (`lateInto`); any kind makes a new version of the report. On a signed day it is posted today and points back. | `LATE_ENTRY_WAITING` until decided; `PAST_DAY_ENTERED`, `PAST_DAY_LET_IN` on the trail | `GET /api/days/:day/entries` | the day's next version; the register's rebuilt day | P2 `t21a-days` (late ×3, the thousand writes), `t21a-after` (back-dated never a sale, reasons, second person, adjustment) |
| `handed_in` (DC, SR, DR, IN; state DRAFT, SENT, BACK, ACCEPTED, SETTLED; figures, answers, the private box, `to_level`, `climbs_at`, `back_count`, `accepted_how`) | the house fills the figures from the register. What has nothing wrong in it is accepted by the system (`accepted_how` SYSTEM). It is sent back once. Laws 1 to 4 are held by the API and by triggers. | `PAPER_TO_CHECK` to the level above; `PAPER_BACK` to the writer; `PAPER_CLIMBED` to the next one up (12 h, or 1 h for money and safety) | `GET /api/handed-in`, `GET /api/handed-in/:id` (what each role sees: `sightOf`, the table in the report) | the day's list: PAPER_NOT_IN, PAPER_NOT_CHECKED | P2 `t21a-real-case`, `t21a-read-table` (17 roles, 4 forms, 5 states, 0 mismatches), `t21a-days` laws 1, 3, 4 |
| `handed_in_events` (what, who, words, to level, at) | one line per step (SENT, BACK, ANSWERED, ACCEPTED, SETTLED, CLIMBED); never changed (trigger) | part of the paper | on the paper, in order | the paper's trail | P2 `t21a-real-case` (CLIMBED seen by the manager and the owner) |
| `confirmations` (R-3, R-5: the second person's own answer to "will you count again with …") | written when a count is sent back with a second person | the second person | on the paper | the paper's trail | P1 (written on the DC send-back path; no test reads the row) |
| `follow_ups` (from a close with things left, or a paper accepted with something to do: who, what, by when, OPEN or DONE) | one per line left at a manager's close (the "to see" lines) or a forced close (every line) | the person named; `FOLLOW_UP_LATE` when by-when passes | `GET /api/days/:day` | the day's follow-ups | P2 `t21a-days` (forced close: 14 left, 14 follow-ups); the late notice is P1 |
| `person_pins` (person, branch, lookup, how set) | one PIN per person, found at every branch they work at; a clash inside one branch is refused without saying whose | nobody (a PIN is set or seen only by its owner) | sign-in, answers, take-over: every lookup goes through `pinOwner` | none | P2 `t21a-pin` (two houses; clash; a demo-style PIN from before still signs in and is carried) |
| `business_day` on refunds, till sessions, cash movements, money counts, attendance, stock movements, counts, adjustments, deliveries | refunds and tills ask `dayHere`. The other seven are stamped by the database on insert (the till's day, or the branch's open day) (D28). Rows of old closed days get their day from their moment. | none | the rows themselves | the register reads facts by stored day | P2 `t21a-stamps`, `t21a-days` (the week) |
| `t16a` change lines on the nine new tables | every change is written to `change_log` by the database | none | the trail (L1 and T16A read it) | the late rebuild's "records that changed" | P2 `l1-part0`, `t16a-records` (their table lists include the new tables) |

## Acts

| Act | Changes | Who is told | Where it shows | List or report | Proof |
|---|---|---|---|---|---|
| Any write asks `dayHere` (bills, payments, quick sale, reservations, limits, digits, refunds, shifts, tills, waiting list, sold-out marks) | the act lands on the day the house is in; a closed day refuses it (409 DAY_CLOSED) unless it is a late entry | — | the answer carries the day | the register by day | P2 `t21a-days` (the thousand writes: 308 landed before the close, 692 refused, 0 elsewhere); `check:register` fails code that works a day out from the clock (red on a plant) |
| Name who closes tonight (`POST /api/days/:day/closer`) | `closer_id` | `DAY_CLOSER_NAMED` to that person | `GET /api/days/:day` | — | P2 `t21a-after` |
| Carry every tab to tomorrow (`POST /api/days/:day/carry-all`) | each open bill gets `carriedOver` (one batch) and leaves the list | `ORDERS_CARRIED_OVER` on the trail | the list | tomorrow's open bills | P2 `t21a-after` |
| What is left (`whatIsLeft`, one function for the close and for "tonight") | nothing (a read) | — | `GET /api/days/:day` (`left`), `GET /api/open-tonight`, `GET /api/day-close` (`looseEnds`, the five money kinds, D17) | — | P2 `t21a-days` Done-when 7 (each of 11 kinds seen, with person, page and ways out) |
| Close by itself (the clock's `days.tick`) | only when nothing is left (the ruling: V3-66 over RS36) | `DAY_CLOSED` | the day | version 1 | P2 `t21a-days` Done-when 6 (by itself while the manager presses: one result, ×3) |
| Close by the manager | the money lines block; each "to see" line left becomes a follow-up in his name | `DAY_CLOSED` | the day | version 1 | P2 `t21a-real-case`, `t21a-days` |
| Forced close (a second name by PIN, a reason) | every line kept as it was; each becomes a follow-up | `DAY_CLOSED` | the day | version 1 | P2 `t21a-days` (the supervisor seconds by PIN, D18) |
| Two closes, or a close and a payment, at once | the day lock lets one through; the other is told (409) | — | the answer | — | P2 `t21a-days` Done-when 6, three runs each; `rt9-day-close` |
| Hand in, send, accept, send back, answer, settle a paper | the paper's state and its events | the notices above | `/api/handed-in…` | the day's list | P2 `t21a-real-case`, `t21a-read-table`, `t21a-days` laws |
| A paper climbs (`days.tick`) | `to_level` goes up and `climbs_at` moves | `PAPER_CLIMBED`; both levels see it | the paper | — | P2 `t21a-real-case` (00:45: the incident climbed to the owner) |
| Days not signed after 3 days (`days.tick`) | one notice a day; yesterday's is cleared | the owner: `DAYS_NOT_SIGNED` | notices | — | P2 `t21a-after` |
| A follow-up past its time (`days.tick`) | — | `FOLLOW_UP_LATE` to its person | notices | — | P1 |
| Sign, reopen, the month | see `day_signatures`; the reopen limits are 1 day for the manager and 3 for the accountant (the owner has none) | trail | `/api/days…` | the month's answer | P2 `t21a-after` |
| Read MTN, Airtel and the card machine | `house_reads` | trail | the answer says nothing of what should be there | the day report | P2 `t21a-real-case` |
| Late entry, back-dated entry, adjustment, and the second person's decision | see `past_day_entries` | `LATE_ENTRY_WAITING` | `/api/days/:day/entries` | a new version | P2 `t21a-days`, `t21a-after` |
| Stand-in carry (0a), covers-target (0b), a grant's limit (0c), evening limit and drawer rule (0d), manager's stand-in (0e), take back and stop (0f), take-over inside its lock (0g) | see the report's part 0 | the rights log, as T19 | `GET /api/rights/me` and the answers | the rights log | P2 `t21a-part0` (14/14; 12 red at the base), `t21a-attacks` (15 held) |
| Rights read in one question (0i) | `rightsHere` reads in one query | — | — | — | P2 `t21a-perf` (p95 of `/api/rights/me` from 857 ms to 14.2 ms) |

## Left for other runs

- The screens of the day, the papers and the signature: S3, T22, and T21's own page.
- The other 23 forms: T28R.
- Posting from the signature: L2.
- Statements of MTN and Airtel: L4.
- The map from the house reads: T23.
- A tablet that works alone: T18B. Its late bill is sent through the route in the tests.
