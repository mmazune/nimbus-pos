Model: Opus 5.5 (claude-opus-5-5).

# T21A read-back: the day, from the first act to the signature

Branch `t21a/days`, cut from `rebuild/main` at `fce0d76a` (T19 merged). Ports API 5300, web 4200. Databases `nimbus_event_t21a_*`. No Redis.

## What I will build, in my own words

- **Part 0.** Nine repairs of T19, each with a test that is red at `fce0d76a` first, then three attacks on each of T19's five places.
- **Part 1.** A PIN belongs to the person, and is looked up per branch (`person_pins`: person, branch, the branch-mixed lookup). One function finds who typed a PIN here; every PIN look-up in the API calls it.
- **Part 2.** `business_days` becomes the life of a day: OPEN, CLOSING, CLOSED, SIGNED (a locked month stays L1's flag). A day gets its row and its number when it opens. One function, `dayHere`, answers "which day is it here, now, for this act", and every writer asks it.
- **Part 3.** One list of what is left (`whatIsLeft`), read by the close and by T19's "open tonight".
- **Part 4.** The close: by itself when the list is empty after the cut-off, by the manager, or forced with two names (each line becomes a follow-up). One close wins.
- **Part 5.** Papers handed in: the drawer count, the shift report, the manager's day report and an incident, with the four laws, system acceptance, send-back once, and the climb (12 h or next opening; money and safety 1 h).
- **Part 6.** After the close: late entries, back-dated entries and adjustments, each its own right, days back, reason, second person and three clocks. Report versions: version 1 never changes.
- **Part 7.** The signature, the reopen, the month's days in one answer, and the owner told about unsigned days.
- **Part 8.** MTN, Airtel and the card machine read once for the house, blind.

## Decisions taken before code (T21A-D1 to D12)

- **T21A-D1. The day's record.** `business_days` keeps its table and gains:
  - `status` (OPEN, CLOSING, CLOSED, SIGNED), `number` (per branch, given at opening), `opened_at`, `opened_by_id`, `opened_how` (FIRST_ACT, CUT_OFF, BY_HAND, BEFORE_T21A);
  - `closed_at`, `closed_by_id` and `report` become nullable (a day is open before it closes); `closed_how` (BY_ITSELF, BY_HAND, FORCED); `closer_id` (named for tonight); `signed_*`.
  - Every existing row stays CLOSED, is numbered in date order, and is marked `BEFORE_T21A`.
  - The old "no row means open" reads become "no row, or a row not CLOSED or SIGNED".
  - Versions of the day report go in `day_report_versions`, append-only. Version 1 is the report made at the close, kept byte for byte.
- **T21A-D2. `dayHere` (one function, `common/day/day-here.ts`).**
  - An act on a bill uses the bill's own day while that day is not closed (OM-2; V3-66 the night belongs to its day).
  - Any other act takes the branch's newest day that is not closed, when the clock is still inside it, or when the person was on that night's shift. The night's shift means a till, shift or clock-in still open that was opened before the cut-off, or a sign-in made before the cut-off that is still live.
  - Past the cut-off, anybody else opens the next day.
  - With no day open, the act opens one, dated `max(clock's day, last closed day + 1)`.
  - Opening is serialised by an advisory lock and the unique (branch, day).
  - `businessDayOf` is then called only inside `common/day/`. A check in `tools/check-register.mjs` fails on a new call anywhere else; each remaining reader carries a `day-from-clock:` reason.
- **T21A-D3.** The cut-off is the venue's `businessDayEndsHour`. The real case sets 4, as Tapas Downtown's is in the prompt.
- **T21A-D4. What is left.**
  - Kinds: open bills, lines not sent, tills not counted or waiting for their difference to be signed, payments and asks that wait, goods on the road, shifts still open, lone acts not checked, papers not handed in (a drawer count for every till of the day; a shift report from every supervisor who held a shift), papers nobody has checked, the phones and the card machine not read.
  - Each line carries its person, its page and its ways out.
  - The manager's day report is made after the close, so it is not on the list.
- **T21A-D5. Closes by itself** when the list is empty and the clock is past the day's cut-off. This is checked right after each drawer count and by a job every 5 minutes. With one line left it never closes by itself (the prompt's ruling on RS36 and V3-66).
- **T21A-D6. Papers** are in `handed_in` (one row per paper; a recount is a new row pointing to the one before), `handed_in_events` (append-only, refused by a trigger on UPDATE and DELETE), `confirmations` (the second person's answer) and `follow_ups`.
  - What is sent is frozen. A trigger refuses any change to `figures`, `answers` or `sent_at` once `sent_at` is set.
- **T21A-D7. Who a paper goes to.**
  - A drawer count goes to the supervisor. More than 5,000 off (R-1, a venue setting) goes to the manager.
  - A shift report goes to the manager, and a day report to the owner.
  - An incident goes to the manager, and the owner and the supervisor are told.
  - The climb is the next person up after 12 hours, or at the next opening if that is sooner. Money (drawer counts) and safety (incidents of hurt, fight, theft, fire, police or food) climb after 1 hour.
  - The system accepts a drawer count within 5,000 and a shift report with nothing wrong, and says so. It never accepts an incident or a day report.
- **T21A-D8. Past-day entries** are in `past_day_entries`: kind LATE, BACKDATED or ADJUSTMENT; the business day; the recorded, device and business clocks; the reason from a list plus words; who entered; the second person; what it points at; the state.
  - A late bill comes through `POST /api/days/:day/late-entries` with its lines and payment.
  - A back-dated entry is never a sale or a payment.
  - A refund on another day is today's money, pointing back.
- **T21A-D9. The signature** writes `day_signatures` (one row per signing, append-only). It holds the version signed, its figures and who signed, and L2 posts from it. A reopen adds a row that undoes the signing; nothing is posted.
- **T21A-D10. The phones and the card machine** are in `house_reads`: day, source (MTN, AIRTEL, CARD), amount, who, when. It holds one read per source per day, and a second is refused (a count is never replaced). The answer never carries what should be there. The difference is in the day's answer after the close, for holders of `pos:reports:day:read`.
- **T21A-D11. New rights** go in `rights.ts`, each classed in `rights-classes.ts`: `pos:day:open`, `pos:day:close`, `pos:day:force-close`, `pos:day:report:sign`, `pos:day:reopen`, `pos:day:reads:write`, `pos:reports:day:read`, `pos:period:closed-day:post`, `pos:period:offline:accept-late`, `pos:period:backdate:stock`, `pos:handin:read`, `pos:handin:write`, `pos:handin:check`.
- **T21A-D12. Routes** go under `/api/days` and `/api/handed-in`. The old `/api/day-close` routes keep working and call the same code.

## Done-when, and how each will be proven

1. `test/t21a-real-case.e2e-spec.ts` runs with the test clock, three runs in a row.
2. `test/t21a-part0.e2e-spec.ts` is run at the base (red) and on the branch (green). The rights of a supervisor before, during and after standing in go in the report.
3. `test/t21a-pin.e2e-spec.ts`, plus the demo venue's PINs on the demo copy after the migrations.
4. `test/t21a-week.e2e-spec.ts`: seven nights from 11:00 to 05:30.
5. `test/t21a-races.e2e-spec.ts`: 1,000 writes from eight workers during the close.
6. The same file: two closes; a close and a payment; a close by itself while the manager presses, three runs.
7. `test/t21a-laws.e2e-spec.ts`, with planted faults, kept as proof.
8. `test/t21a-roles-papers.e2e-spec.ts`, which writes the table.
9. Figures from `registers`/`measures` only (check-register), and version 1 is byte for byte the same after three late entries.
10. The migrations on an empty database, on `nimbus_event_t21a_democopy` (loaded at `fce0d76a` before this run), and on the baseline e2e database, which holds days closed by the base code.
11. Full e2e in both orders, the browser suites, `pnpm verify` and `verify:web`.
12. `reports/T21A_CONNECTIONS.md`.
