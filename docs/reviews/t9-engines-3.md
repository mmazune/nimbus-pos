# Review of T9 (`t9/engines-3`), by T13

Reviewer: track T13 (`t13/engines-4`), which built none of T9. Read: `reports/T9_REPORT.md` and the
whole diff `git diff origin/t6/engines-2...t9/engines-3` (83 files, +13,129 / −430; 46 product files
in `apps/api/src`). Three read-only subagents read the diff in parallel (the `fix(rt6f)` commits;
phases 1–2; phases 4–5); every finding below that is graded **[live]** was then probed by T13 in
`apps/api/test/rt9-*.e2e-spec.ts` and seen red on T9's code. **[code]** means read, not run.
1 Dec 2026, on the owner's Mac, throwaway Postgres `nimbus_event_t13_*`.

**⚠ The same session (T13) wrote this review and will fix its findings.** The fixes need a second
reader before merge, as T9's did.

## Verdict

**Blockers: T9 must not merge as it stands.** Eight blockers, all seen red on T9's code:

- the R14 fix gives stock back twice (a "not made" void after a part-void adds stock that never existed);
- R23 is reopened across organisations by `c5c154d`: a second organisation's invitation sets the
  password of an account another organisation made, and signs in with its rights;
- a refund racing a post-close void hands back 80,000 on a 50,000 payment (R1 not closed);
- split-items and move-items make portions from nothing (the same line twice; two moves at once);
- a closed day keeps taking sales, and a sale or table landing during the close is missed by it;
- editing an unsent line undoes a supervisor-approved price change;
- money can be taken on a walked-out (voided) bill;
- two pending mobile-money payments for the whole bill are both accepted, and one reference
  confirms two payments: the bill is paid twice.

Plus 22 should-fix findings (11 seen red) and 14 notes. T9's own gates re-run green at its head
(below): its real cases pass; these faults are in paths its cases never took.

## Gates re-run at T9's head (`3cf8f80`)

| gate | result |
|---|---|
| Default e2e, T4 order, fresh DB | 1,366 passed, 1 failed, 6 skipped — the failure an `ECONNRESET` in `shifts-tills` (shared Mac); passes alone (25/25 with the numbering probe) [live] — `reports/proof/T13/phase0_baseline_default_e2e_t4_order.txt` |
| Typecheck, build, unit, `check:event`, Jest-order e2e | see `reports/proof/T13/phase0_baseline_*.txt` (filled in below when the runs end) |
| T9's seven self-review faults (`t9-self-review.e2e-spec.ts`) | all pass inside the default run [live] |
| T9's 37 RT6 probes | all pass inside the default run [live]; but see F1–F4: three of the fixes they prove are incomplete |

## Probes that passed (T9 holds here) [live]

- Order numbers: 50 tables opened at once on one branch → 50 × 201, 50 distinct consecutive numbers;
  50 splits at once while 20 more tables open → no clash, every split `-S1`; two splits of one bill
  at once → `-S1` and `-S2` (`rt9-numbers`).
- BLOCK mode: six sends at once for two servings → two go, four refused, stock never below zero,
  one ITEM_SOLD_OUT alert (`rt9-stock-alerts`).
- "We have it" twice at once → one override; twenty pairs in a row → never two open count tasks
  (`rt9-stock`; the find-then-create race was not reproduced, kept as note N2).
- An alert raised by two sends at once → one open row; an alert cleared while it climbs
  [emulation: climb time moved back by SQL] → stays cleared, never resurrected.
- A waiter settling a pending payment: refused by every route that writes a payment
  (`change-method`, `confirm-pending` need `pos:payment:create`; T9 self-review probe passes) [live].
- Two day closes at once → one 200, one 409, one row (T9 probe) [live].

## Findings

Severity: **blocker** (money, stock or rights wrong today) · **should-fix** · **note**.
Line numbers are at `3cf8f80`.

### Blockers

| id | where | what is wrong | probe (red on T9) | fix |
|---|---|---|---|---|
| F1 | `stock/stock.service.ts:230-258` `reverseIfNotMade` | R14's fix reverses a line's own SALE rows in full, so after a part was voided off it (and given back its share), the rest voided "not made" gives the whole line back again | `rt9-stock` "3 sent, 1 voided not made, then the other 2": level 1,150 g, should be 1,000 [live] | give back the line's share of the whole lineage's SALE rows, less what the lineage has already had back (REV rows), never more than was taken |
| F2 | `auth/invitation-lifecycle.service.ts:74-81` (`c5c154d`) | `madeByAnInvitation` counts an invitation of any organisation, so a second organisation's invitation to an account another made (never signed in) sets its password | `rt9-rights` R23 across organisations: the chosen password signs in (201) [live] | set a password only from an invitation of the same organisation as the one that made the account |
| F3 | `refunds/refunds.service.ts:145-162, 285-325` | a refund re-sums under the payment lock but never re-reads the payment's status; `postCloseVoid` takes no lock and ignores refunds already given | `rt9-rights` R1 with a post-close void: 80,000 back on 50,000 [live] | both lock the order's payments in id order; refund re-reads `COMPLETED`; the post-close void refuses (409) once any refund exists |
| F4 | `pos-handoff/pos-handoff.service.ts:357-378, 410-421, 907-960` | split-items accepts the same line twice (each checked alone against the line's quantity); move-items reads quantities outside any lock | `rt9-stock`: a line of 3 split as 2 + 2 → 5 portions; two moves of 2 off 3 at once → 5 portions [live] | refuse a repeated line (400); move-items locks both orders (sorted) and re-reads the lines inside |
| F5 | `day-close/day-close.service.ts:199-238` | a closed day keeps taking new tables, lines, sends and payments into its window; loose ends and figures are read before, and outside, the close transaction | `rt9-day-close`: a table after the close → 201; the close racing a new table → closed with an open table in 10 of 10 venues; the close racing a payment → kept report 0.00, paid 6,000 in 10 of 10 [live] | the close takes an exclusive per-branch day lock and re-reads loose ends and figures inside its transaction; order create, line add, send and payment take the same lock shared and refuse a closed day (409 `DAY_CLOSED`) — decision D1 |
| F6 | `orders/orders.service.ts:736-757` `updateOrderItem` | an edit re-prices the line from the menu and lets `dto.metadata` replace its metadata, so a supervisor-PIN price change, an on-the-house or staff-meal line, or an open item loses its price | `rt9-money`: price changed to 5,000 by PIN, then a notes edit → 10,000 [live] | keep the line's price when it carries `priceChange`, `given` or `openItem` (re-price only by quantity), and keep those keys in its metadata |
| F7 | `day-close/day-close.service.ts:368-402`, `money-exceptions.service.ts:448-473`, `orders.service.ts:1516` | walk-out and order void check only COMPLETED payments; `confirmPending` never looks at the order | `rt9-money`: pending 10,000, walk-out (200), confirm → 200 on a VOIDED order [live] | walk-out and void refuse while a payment is PENDING (409 `PAYMENT_PENDING`); confirm and change-method lock the order and refuse a voided one |
| F8 | `money-exceptions.service.ts:392-437` | a pending payment has no cap at the balance left and no reference check | `rt9-money`: two pending payments for the whole bill both 201; one reference confirms two payments (200, 200) [live] | cap a pending payment at the balance left after completed and pending payments (409 `OVER_BALANCE`); a reference confirms one payment per branch (409 `REFERENCE_USED`) |

### Should-fix

| id | where | what is wrong | probe / grade | fix |
|---|---|---|---|---|
| F9 | `stock.service.ts:230-258` + `pos-handoff.service.ts:461-518` | a part split or moved to another bill is a new line with no SALE rows and no lineage: voided "not made" it gives back nothing, and the line it came from then gives back too much | `rt9-stock` split then void: 600 g, should be 800 [live] | the copied line names the line it came from (`metadata.splitFrom`); give-back works over the whole lineage (F1) |
| F10 | `money-exceptions.service.ts:197` | the open-item cap is tested on the unit price, so 99 × 20,000 needs no PIN | `rt9-money` → 201, should be 403 [live] | test price × quantity |
| F11 | `money-exceptions.service.ts:496-497` | a pending payment changed to card or bank needs no reference and is marked VERIFIED | `rt9-money` → 200, should be 400 [live] | a reference is required for non-cash methods |
| F12 | `money-exceptions.service.ts:360-389` | a tip is taken on a voided bill; tips appear in no report and cash tips not in the till's expected cash | `rt9-money` tip on a voided bill → 201 [live]; the rest [code] | refuse a tip on a voided or never-sent bill; tips on the day report and the till report |
| F13 | `money-exceptions.service.ts:302-357` | a second give-away on a line overwrites the first (value 0.00, a second log row) | `rt9-money` second give → 200 [live] | 409 `ALREADY_GIVEN` |
| F14 | `money-exceptions.service.ts:51-87`, `stock.service.ts:359,368`, `stores.service.ts:426` | a colleague's valid PIN that is not a supervisor's answers 403 and is not counted as a try: a free test of whose PIN is whose | `rt9-money`: six colleague PINs, then the right one → 200, should be 429 [live] | count every refusal (401 or 403) as a try; the answers keep their codes (additive) |
| F15 | `common/pin/pin-on-device.ts:16-46` | the try limit counts, then acts: PINs sent at once all pass the count | `rt9-money`: 12 wrong PINs at once → 12 refusals recorded, limit 5 [live] | take the try under a per-caller advisory lock (count and insert in one transaction); `answerWithPin` also checks the device limit (R5 per person) |
| F16 | `auth/quick-pin.service.ts:569-590` (`9e24d93`) | R26 narrowed to the organisation: a manager of one branch changes the PIN settings of someone only in another branch | `rt9-rights` → 200, should be 403/404 [live] | the target must hold an ACTIVE membership in the caller's branch |
| F17 | `tills/tills.service.ts:65` | R6 guards approve only: the till's operator declines their own shortage, which wipes the count | `rt9-rights` → 200, should be 403 [live] | the same `OWN_TILL` guard on decline |
| F18 | `stock/report-book.service.ts:413-418, 210-216, 468-497, 517, 1095, 964-969, 827` | sales-by-waiter counts the whole bill in every range holding one of its payments; purchases shows cost to the stock keeper; a whole-bill void's lines are missing from the voids report and the day; a percentage discount prints as money; the day's `paidTotal` counts REFUNDED payments where payments-by-method does not; not-made reversals show a false gap in used-against-sold; staff meals given on a bill never reach report 19 | `rt9-reports`: 40,000 for a 20,000 bill; `costPerBase`, `value` shown; voids `[]` [live]; the other four [code] | each report sums the events in its range (payments per waiter; masked columns; voided orders' lines; the discount's shillings; one definition of paid; reversals netted; given lines) |
| F19 | `day-close.service.ts:260-289` | closing a past day resets today's sold-out marks | `rt9-day-close` → AVAILABLE, should stay SOLD_OUT [live] | reset only marks set before the closed day's end |
| F20 | `day-close.service.ts:329` | carry-over stamps `fromDay` with today, so after the hour turns yesterday's bill cannot be carried | [code] | stamp the earliest unclosed business day the order belongs to |
| F21 | `money-exceptions.service.ts:489-577` | a method change on a taken payment checks the till count, then writes, outside one transaction; a pending payment turned cash skips the till rule | [code] | one transaction with the till session locked |
| F22 | `common/numbering/next-number.ts`, `events/events.service.ts:484-530, 663-700` | `nextNumber` takes no lock and retries five times (10 bookings at once can still 500); with the retry, booking capacity and ticket issue (read outside any lock) now over-sell instead of failing | [code] | answered in phase 2: every number from one locked allocator; capacity by a guarded update; tickets under the booking lock |
| F23 | `orders/orders.service.ts:1155-1164`, `stock-availability.service.ts:231-240` | in BLOCK, a stock fault swallowed by the savepoint lets the next send over-sell; WARN lines and alert rows lock in a different order from the sorted BLOCK locks (deadlock risk) | [code] | lock every store level the send will touch, sorted, before any write; a BLOCK line whose stock write fails is refused, not sent |
| F24 | `stock-availability.service.ts:69-74` vs `stock.service.ts:108-118` | availability reads a station's linked store even when it is put away; the sale falls back to the main store | [code] | one store resolver for both |
| F25 | `common/auth` (JWT user), used by money-exceptions, day-close, alerts, we-have-it | a person's permissions are the union of all their roles, though frontline onboarding writes branch-scoped roles (`frontline-staff-onboarding.service.ts:229`): a supervisor in branch A is a supervisor in branch B | [code] | the answer-level checks T9 added use roles that apply in the request's branch (`rolesHere`) |
| F26 | `reservations/reservations.service.ts:252-279` | seating with `createOrder` commits the order before the guarded transition: two seats at once leave two orders | [code] | one transaction |
| F27 | `auth/quick-pin.service.ts:236-250`, `hr/frontline-staff-onboarding.service.ts` | R24's second half: a PIN session carries every role; onboarding takes an existing frontline person of another branch | [code] | PIN-session rights from PIN-eligible roles of the branch only; refuse a person whose memberships are all elsewhere |
| F28 | `floor/floor.service.ts:124-165`, `seating.service.ts:437` | R9's lock is missed by `createTable` (no active-area check) and `openTab` (another lock key) | [code] | take the `tables:` lock and require an active area |
| F29 | `stock-availability.service.ts:401-429` | an alert can be raised or cleared from a snapshot an in-flight move has already changed | [code] | re-evaluate after commit |
| F30 | `staff-alerts.controller.ts:9`, `stock-availability.controller.ts:38,85` | alert audience and "We have it" use every role the person holds, not those of this branch (as F25) | [code] | as F25 |

### Notes

| id | note |
|---|---|
| N1 | After a test app closes, the after-send stock listener logs "Transaction not found" (it is an idempotent retry of rows the send already wrote; nothing is lost) [live, in the baseline log]. |
| N2 | Count tasks are found-then-created with no unique index; not reproduced in 20 pairs [live]; a partial unique index would make it certain. |
| N3 | `sweepClimbs` writes on every read of mine, needs-you and counts. |
| N4 | The menu workspace runs the stock answer per tracked item on the waiter's hottest read. |
| N5 | `PUT /menu/items/:id/stock-mode` writes no audit row. |
| N6 | Quick sale applies neither BLOCK nor SALE stock rows to tracked items (H1 behaviour). |
| N7 | Give-back rounds per part, so many part-voids can round up (closed by F1's cap). |
| N8 | Migration `t9_phase1` puts away duplicate MAIN stores; their stock then reads nowhere. |
| N9 | Service charge rounds to 2 decimals, not whole shillings, and follows the current setting on every recalc. |
| N10 | Reports bucket payments by `createdAt`, not when they completed; a method corrected after the count is in metadata only. |
| N11 | Happy hour has no end route and no check that its price is below the normal price. |
| N12 | No-sale works on any open till in the branch. |
| N13 | An open alert's summary never refreshes ("5 left" when 1 is left). |
| N14 | R28 (two password resets at once) is unchanged since T6; `order-number.ts`'s docstring still says "event quick sales only". |

### RT6 findings against the T9 commits that claim them

| RT6 | T9 commit | now |
|---|---|---|
| R1 | `9e3e659` | partly: refunds race each other safely; a refund with a post-close void does not (F3) |
| R2 | `38f732d` | closed for orders [live, 50 at once]; the class remains elsewhere (F22, phase 2) |
| R3 | `38f732d` | partly: split locks; the same line twice and move-items do not (F4) |
| R4, R8, R12, R13, R15, R16, R18, R20, R22 | various | closed [code; T9 probes pass live] |
| R5, R17 | `11217e1`, `590e71c` | partly: tries per request atomic; per device not (F15), colleague PINs uncounted (F14) |
| R6 | `11217e1` | partly: approve guarded, decline not (F17) |
| R9 | `4036d3d` | partly (F28) |
| R10 | `11217e1` | partly (F25) |
| R14 | `590e71c` | **not closed**: over-returns (F1), loses split parts (F9) |
| R23 | `b727b14`, `c5c154d` | **not closed**: reopened across organisations (F2) |
| R24 | `f167cc5` | partly (F27) |
| R25 | `b2d1c9e` | closed [code] |
| R26 | `b2d1c9e`, `9e24d93` | partly: organisation only (F16) |
| R7, R11, R19, R21, R27, R28 | — | as T9 answered; R19 (remake double tap) is phase 1 of T13; R27 waits for the owner |

## What happens next

Each blocker and should-fix is fixed in its own `fix(rt9f): …` commit with its probe passing, or
answered here with a reason. The answers and fixes are listed in `reports/T13_REPORT.md`.
