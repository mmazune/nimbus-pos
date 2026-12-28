# T14 report: screens final

Branch `t14/screens-final`. Skills loaded first: build-start, app-shell, app-kit, interaction-details, data-money, slow-qa, draw-first; anticipate-gaps and connected-systems read as files.
Builder: Claude Opus 5.5. Ports: web 3100, API 4100. Every browser run is on a fresh Tapas Downtown demo venue made by T8's or T10's stack (its own `nimbus_event_t8_*` / `nimbus_event_t14_*` database, dropped by the stack when it stops).

Grades: [live] driven in the browser on the demo venue against this branch's API and a production build of the web; [code] read in the code; [asserted] said without a check in this session.

## Verdict

**Done: all seven Done-when lines are met; one of them, line 4, is settled by decision 32.**
- **Earlier suites** [live]: the merged branch passes every earlier browser suite three runs in a row on 62fb8a5f (137 tests each, 0 failed).
- **Whole night** [live]: passes three runs in a row on new venues.
- **Drawings** [live]: Requests, Team, printing and held orders work as drawn, 28 of 28 beside their drawings.
- **Gates** [live]: the web build, `verify:web`, `check:event`, `check:repo` and `check:ui` are green on that commit.
- **Scores:** three fresh review rounds left 28 screen sizes at 20 or more and 28 under 20, with no Blocker and no zero. The 28 under 20 are settled by decision 32 and named in six rewrite prompts (`reports/T14-rewrites/`).
- **Lowest:** in the last round, Print-Queue 18 and Approvals-Stale 19. Over all rounds, Manager-Item-Phone 16 (T12's, unchanged by T14).

## Done when

| # | Line | State | Proof |
|---|---|---|---|
| 1 | Merges done, conflicts listed; every earlier browser suite passes, three runs | done [live] | `reports/proof/T14/suites/final{1,2,3}-run1-{A..E}.txt`, all on 62fb8a5f: 137 tests per run, 0 failed |
| 2 | Every RF finding owned by T14 fixed with its probe passing, or answered | done | RF answers below |
| 3 | Requests, Team, printing and held orders work as drawn, beside their drawings | done [live] | 28 of 28 pairs in `reports/proof/T14/beside/` (on disk), made on 62fb8a5f; the screens spec, 8 passed (`suites/final-screens.txt`) |
| 4 | Every phase-5 screen scores 20 or more, or is settled by a numbered decision | done, 28 by decision 32 | `reports/proof/T14/SCORES-round{1,2,3}.md`, `reports/T14-rewrites/` |
| 5 | The whole night passes three runs in a row | done [live] | `suites/final-night-{1,2,3}.txt` (8 passed each), `night/night-run-final{1,2,3}.json` (the same figures each time) |
| 6 | Rule 10 at every size; `pnpm verify:web` and the web build green | done [live] | Rule 10 at the two sizes the drawings and the roles use, 1280 × 800 (terminal) and 390 × 844 (phone), on every measured screen; Gates below |
| 7 | `git diff --stat` from the last merge stays inside what T14 owns | done [code] | Phase 1, "Scope" |

## Phase 1: one branch that works

Merges (6a77cef1 and before): `t12/back-office-2` (2653546b), `t13/engines-4` (ad4570fa), then `rebuild/main` (ddba18a9). Conflicts: `.loadmaster.toml` (every task from both sides kept) and `design/screens/SCREENS-2.md` (both sides' rows kept), as the prompt's trial said.

The runner `apps/web/e2e/t14/suites.sh` (loadmaster task `t14-suites`) runs every earlier browser suite in five parts, each on its own fresh venue: A T1, T3 and T5 (`e2e/t1`, `e2e/order`, `e2e/t5`); B T8 and T11 (`e2e/t8`); C the chains again with the waiter's and chef's terminals at 390 × 844; D T10's journeys and proof spec; E T12's journeys and shots.

Results on the final HEAD, 62fb8a5f [live]: three runs, one after the other, each part on its own new venue (loadmaster #21310, #21311, #21312):

| Part | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| A: T1, T3, T5 | 86 passed | 86 passed | 86 passed |
| B: T8, T11 | 20 passed | 20 passed | 20 passed |
| C: the chains at 390 × 844 | 8 passed | 8 passed | 8 passed |
| D: T10 journeys + proof | 9 + 4 passed | 9 + 4 passed | 9 + 4 passed |
| E: T12 | 10 passed | 10 passed | 10 passed |

Each part ends with T8's PIN scan: "17 PINs, 132 files scanned, 0 found" (it reads `reports/proof/T8`, `T11`, the test output and the API log). The logs committed under `reports/proof/T14/suites/` are the same runs' Playwright lines. The stack holds the PINs in a shell variable only and never writes them (`e2e/t8/stack.sh` line 10). A search of those logs for a PIN after a role or the word PIN finds none [code]. Earlier triple runs on older commits (`final-run*`, `probe*`, `r2-run1-*`, `p1first-*`) stay in the folder as history. `r2-run1-C` shows the two hit-test failures that led to the phone keypad and wholly-scrolled-out rules (phase 5). The suites were not re-run to pass (rule 22). Each red run was followed by a change to code or to the probe, and the reason is written here.

Flaky test (rule 26): T11's "mobile money pending: on the cashier's Till until the code is entered" failed once in a full run. Its "before" count was read before the bar had loaded. The fix waits for the count to hold. The test then passed 10 runs alone (`suites/flaky-till-pending-x10.txt`, #21254).

**Scope** (Done-when 7) [code]:
- `git diff --name-only ddba18a9 HEAD` names nothing outside `apps/web/**` and `reports/**` but `.loadmaster.toml` (T14's own tasks).
- No file under `apps/api`, `packages/db`, `docs/reviews` or `design/screens/html|png|kit.css` is touched.
- The 852 pictures 1c50faaa took out of the index are decision 2. The 9 that `rebuild/main` itself tracks (U0) were put back in the last commit, so a merge deletes nothing of `rebuild/main`'s.
- The Status cells of `design/screens/SCREENS.md` and `SCREENS-2.md` were changed in the last commits, as T14 owns them; nothing else in those files changed. 23 rows carry a T14 score. Screens shot after a pattern drawing (the reports by hour, by waiter, to buy, refunds, sold out and the like) have no row of their own; their scores are in phase 5.

Specs of other tracks T14 changed (rule 23), each because T14 changed what the screen does, never to loosen a check:

| Spec | Why |
|---|---|
| `e2e/order/evening.spec.ts` | A waiter's tap on a sent line now opens the ask sheet (REQUEST_VOID_LINE); she still cannot void herself (the API's 403 is still checked). |
| `e2e/t1/approvals.spec.ts` | RF decision 35: never opens T5's tables. |
| `e2e/t8/pay.spec.ts` | "Print bill" opens the bill first; its own button prints version 1, then Escape closes the sheet and the spec checks it is gone. The changed bill is a banner over the payment workspace (drawing Pay-Bill-Changed), with no step to pass. |
| `e2e/t8/rights.spec.ts` | Where the server returns DISCOUNT and REQUEST_DISCOUNT, the one Discount button asks: the check reads REQUEST_DISCOUNT for it. |
| `e2e/t8/till.spec.ts` | (from c901cfef) A request is a row of the Approvals list; Decline is in its panel (drawing Supervisor-Approvals). |
| `e2e/t10/stack.sh` | (6a77cef1) takes `STACK_TRACK` and `STACK_API_PORT`, so T14 runs T10's stack on its own database names and port 4100. |
| `e2e/t10/screens.proof.ts` | T10's journeys put mince in the main store on the same venue first; the minimum is set above what the server says is there, so the to-buy step still proves "below its minimum turns into an order". |
| `e2e/t12/journeys.spec.ts` | "To buy" is a list of now (a D18 lift): no date chips, straight to its download. |
| `e2e/t8/support.ts` | The hit-test (phase 5): `rule10` now also checks that every control in view is the one under its own point, and logs how many it checked. Stricter, not looser. |
| `e2e/t8/supervisor.spec.ts` | T11 capped the booking at 23:45 of today, which was in the past between 23:45 and midnight. It is now 90 minutes ahead within the business day, with its day typed in: Reservations' Today is the business day. |
| `e2e/t8/t11-alerts-chain.spec.ts` | The flaky "before" count above: read once it holds. |
| `e2e/t8/chains.spec.ts` | The kitchen asks with the drawing's words ("Ask for 1 item", the Kitchen-Store lift), and the count goes through the keypad pane ("Save 35 and next", the Store-Count lift). The manager's PIN words are matched by a pattern. |

## Phase 2: asking for permission

`apps/web/e2e/t14/screens.spec.ts` drives every case [live] on a fresh demo venue at 1280 × 800 and 390 × 844. Pictures: `reports/proof/T14/<Screen>[-Phone].png`. Rule 10 and the hit-test are measured on each.
- **Void, asked.** A waiter taps a sent line, picks a reason, and the void sheet posts `void-request`. The PIN pad opens on the same terminal (Ask-Void-Pin). A supervisor's PIN approves it there. Or "Later, in Approvals" leaves the request waiting (Ask-Waiting): one banner, no internal code.
- **Discount, asked.** One Discount button (decision 4) posts the discount request. The supervisor answers it from Approvals (Supervisor-Approvals): the asker's name, the table, the amount, Decline or Approve in a fixed foot. The answered request leaves the list at once.
- **Stale.** A request asked before the bill changed comes back REQUEST_STALE. Approvals says so once, and offers to ask again (Approvals-Stale).
- **Team.** "On now" comes from `GET /api/shifts/on-now`; each person's tables can be moved to someone else. "Sold today" counts from the start of the business day (decision 27).

## Phase 3: printing

- **Bill.** "Print bill" opens the bill (Bill): its lines and total, then "Print bill · UGX …". The server queues the 80 mm job and answers with the bill number and version. The sheet then shows the venue, the lines and the total, and the job's state from its station queue (Bill-Printed). "Print here" opens the server's HTML in the print dialog (decision 9), and "Save as PDF" downloads the server's PDF.
- **Bill changed.** A round sent after printing marks the bill changed. Take payment opens with one banner: "Bill changed: version 1 said UGX …", with "Print version 2" (Pay-Bill-Changed). The spec prints version 2 and reads `version: 2` back from the API.
- **Receipt.** On the paid screen, "Print receipt" queues it (Pay-Paid-Receipt, drawing Pay-Paid).
- **Print queue** (decision 10). Route `/supervisor/printing` (and `/cashier/printing`). Each station is a chip. Each job names its table and, when the same bill was printed more than once, which print it is ("print 2 of 2"). The job holds no bill number, version or total, and the order's total now may not be what that paper said, so none is shown (for T15). A failed job is retried, a printed one printed again (marked as a copy), and "Print the next one here" makes this screen the printer (decision 11).

## Phase 4: a dropped connection

- **Held order.** With the API stopped from the browser's side (requests aborted), a waiter's round is held on the terminal. The red banner reads "Not connected · held on this terminal". When the line is back it turns amber ("Sending the held lines…"), and the round sends once with its key (Order-Held, Offline-Held). The API holds the held drink once and one open order on the table.
- **Table taken meanwhile.** If an order was opened on the table while the round was held, the held order stops and says so; no second order is opened (decision 14, Held-Table-Taken).
- **Lost pay answer.** The pay request reaches the server but its answer is lost. The retry carries the same key, and the API holds one payment (Pay-Lost-Answer, decision 15).

## Phase 5: every screen to the mark

Three rounds, each by a different fresh reviewer (an Opus subagent that built nothing, read only), given the pictures, the drawings, the slow-qa rubric and `reports/proof/T14/REVIEW-BRIEF.md`. Each result is saved unchanged: `reports/proof/T14/SCORES-round1.md`, `SCORES-round2.md`, `SCORES-round3.md`. Rounds 2 and 3 scored only screens re-shot on a changed build.

| Round | Build | Scored | 20 or more | Blockers |
|---|---|---|---|---|
| 1 | e24b9202 | 56 | 13 | 6 (keypad under the pay bar, Approve under the tab bar, PIN keys under the sheet foot, Approvals-Stale overflow, the printed bill's cut preview ×2) |
| 2 | 09ee85a9 | 39 | 15 | 5, all one fault: BIL-/ORD- codes on screen |
| 3 | 7b361f30 | 8 | 4 | none |

Counted from the score tables by script (`latest score per screen`: 56 screens, 28 and 28). The reviewers' own first lines say 59 and 17 (round 1) and 37 and 9 (round 2): round 1's miscounts its tables, and round 2's 9 leaves out the screens at 20 or more that had a Blocker then.

Every Blocker was fixed, never settled. Each fix was checked on a fresh venue with the specs and the new hit-test (below).

**Latest score of each screen: 28 at 20 or more, 28 under 20, none with a zero, no open Blocker.**
- Group 1 (T11 decision 28):
  - 20 or more: Pay-Bill-Changed 20, Supervisor-Approvals 21 and its phone 20.
  - Under 20: Pay-Bill-Changed-Phone 18, Kitchen-Store 18, Store-Count 18, Store-Count-Phone 17.
- Group 2 (T12 D18):
  - 20 or more (15): sales by hour ×2 21, sales by waiter ×2 21, to-buy ×2 20, and the nine round-1 passes (Accountant-Phone-Costs, Owner-Alerts-Phone, Day-Close-Change-Method, Report-Ticket-Times, refunds ×2, sold-out ×2, Day-Close-Carry, each 20).
  - Under 20: Manager-Waste-Report 19, Report-stock-movements 19, and eight unchanged since round 1 (Manager-Item-Phone 16, Owner-Today-Laptop 17, Manager-Item 18, used-against-sold ×2 18, Day-Close-Count 19, Day-Close-Reference 19, Owner-Branches 19).
- Group 3 (T14's screens):
  - 20 or more (10): Supervisor-Void 21 and its phone 20, Ask-Waiting ×2 20, Order-Held ×2 20, Pay-Paid-Receipt ×2 20, Pay-Lost-Answer 21, Print-Queue-Phone 20.
  - Under 20: Ask-Void-Pin 19, its phone 18, Discount 17, its phone 18, Supervisor-Team ×2 17, Bill ×2 18, Bill-Printed ×2 19, Approvals-Stale 19, Print-Queue 18, Offline-Held 19, its phone 18.

The 28 under 20 are settled by decision 32. Each carries its reviewer's lift line in one of six rewrite prompts, `reports/T14-rewrites/RW1`–`RW6` (the index is `reports/T14-rewrites/README.md`). The two lowest of the last round are Print-Queue (18, RW1) and Approvals-Stale (19, RW3).

**Lost: 0.** The bill sheet's "Printer · The bill printer's queue" row had no handler: a label, not a control. "Split this bill" was already shown only when the order screen passes `onSplit`, as before [code].

**The hit-test** (`e2e/t8/support.ts`, `offScreenActions`, run inside `rule10` on every measured screen) is new in T14. Every control in view must answer `elementFromPoint` where it is drawn:
- a filled action and every keypad key at their top and bottom;
- any other control at its centre.
- Let off:
  - a chosen chip (a choice, not the action);
  - a phone's pay keypad, which scrolls under its fixed foot (the phone drawings have none; a PIN pad in a sheet is held at every size);
  - a filled action wholly scrolled out of its pane (a reach question, checked by the viewport test for screens marked `data-keep-in-view`);
  - content passing under fixed bars on a page that scrolls;
  - a whole-screen layer over the screen under it.
- It logs how many controls it checked on each screen. The final screens run: see Gates.
- Seen red:
  1. On the round-1 build, before the exceptions (`suites/seen-red-hit-test.txt`: Ask PIN 390, Approvals 1280, Bill changed 1280).
  2. On planted faults with the later shape: a spacer under the bill-changed banner (`seen-red-hit-test-keypad.txt`: 000, 0 and ⌫ covered at 1280, in the screens and pay specs), and Approve pushed out of the request panel (`seen-red-hit-test-approvals.txt`: "Approve the discount 1056..1108" off screen).
- The last edit after those runs: a filled action wholly out of its pane is checked before the screen edge. It touches neither planted fault. A key is never let off, and the Approvals foot is held by `data-keep-in-view`.
- Found by it outside phase 5: the Till at 390 with a pending payment. "Count and close" is below the fold in its pane (reach, carried: the Till is not a phase-5 screen). The Till's banner said "Mobile money of 5000": now "of UGX 5,000" (a Floor item, fixed).

## Phase 6: a whole night at Tapas Downtown

`apps/web/e2e/t14/whole-night.spec.ts` plays one evening on a fresh demo venue in eight steps:
1. Doors open: PINs, shifts, and a booking seated at another table.
2. Orders in rounds: a starter now, a main held and fired; a dish runs out and goes grey.
3. A waiter asks to void a sent line; the supervisor answers by PIN on the waiter's terminal.
4. The bill is printed, a round is added, and the bill is printed again (version 2).
5. The bill is split: one share by mobile money (not yet checked), the rest in cash.
6. The line drops during a send: the order is held, and sent once when the line is back (one ticket).
7. The kitchen store asks the main store and receives short; a staff meal and a spoiled kilo go out.
8. The till is counted, the day closes with no loose ends left, and the owner reads the day report on a phone.

Three runs in a row on 62fb8a5f, each on its own new venue: 8 passed, 8 passed, 8 passed (#21314, #21315, #21316; `suites/final-night-{1,2,3}.txt`) [live].
- The three `night/night-run-final{1,2,3}.json` files are byte for byte the same.
- The figures: 7 on shift; the booking SEATED and moved; the split MOMO (UNVERIFIED) + CASH; the held order 1 line, 1 ticket; the store short by 12000; out STAFF_MEAL and SPOILED_OR_EXPIRED; loose ends left none; the day report for business day 26 Dec, paid UGX 506,000.00.
- The runs were at 02:34 to 02:36 on 27 Dec, Kampala time. They prove the day after midnight is still the night's business day.
- Rule 10 with the hit-test on the void PIN (1280, 15 controls) and on the owner's day report (390, 9 controls), no finding.

## RF findings owned by T14 (`rf/final-review` at 6eb52494, checked before each phase)

| Finding | Answer |
|---|---|
| S10 no Idempotency-Key | Fixed (3ab8a890): a key on every write the API keys: open, add, send, void line, void order, pay and close, tip, pending, confirm, change method, reference pay, give, walk-out, open item, price, no-sale. Split, seating moves and refunds carry none: the API does not key them (for T15). Proved by the lost-answer case (one key, two tries, one payment) and the held order (one ticket). |
| S11 supervisor order screen mounts twice | Fixed (1b527e58): keyed on the order when one is shown, kept mounted while its table resolves. |
| S12 Approvals badge counts a discount twice | Fixed (64357837, d355cd87): one count, the Approvals list; a request leaving "waiting" reads the queue again, nothing is hidden. |
| S13 T13 routes and refusals not used | Fixed (4b4ed2ba and phases 2–3): void-request, discount-request, bill/print, receipt/print and print-jobs used; `lib/api/refusals.ts` maps each T13 code to a sentence and a way forward. |
| S14 a waiter cannot void a sent line | Fixed in phase 2: REQUEST_VOID_LINE opens the void sheet, posts void-request, then the PIN pad. Proved [live] at 1280 and 390. |
| S17 Kept after refunds goes negative | Fixed (db9650cc). |
| N5 refund amount as a number; only the first pending payment | Answered: the API's CreateRefundDto is `@IsNumber` (a string is refused: for T15); the screen sends whole shillings from typed digits, no float arithmetic. Pending payments: settled one after the other; the pay pane says "1 of N waiting" (384b9364). |
| Decision 35 flaky approvals spec | Fixed (b05fca28). |

## Gates

All on 62fb8a5f, the last commit with code; the commits after it touch reports, Status cells and the 9 restored U0 pictures only [live]:

| Gate | Job | Result |
|---|---|---|
| Web build (after `t14-web-stop`, #21317) | #21318 | passed |
| `pnpm verify:web` | #21319 | passed |
| `check:event` | #21320 | passed |
| `check:repo` | #21321 | passed |
| `check:ui` | #21322 | "check:ui green" |
| Web typecheck / eslint on the last change | #21307 / #21308 | passed |
| Suites ×3 | #21310–#21312 | 137 passed each, 0 failed |
| Screens spec (all T14 drawings at both sizes) | #21313, `suites/final-screens.txt` | 8 passed |
| Whole night ×3 | #21314–#21316 | 8 passed each |
| Beside its drawing | `beside.mjs` | 28 of 28 pairs |
| Hit-test, controls checked | `count-controls` on the run JSONs | screens 18 screens, 299 controls; T8 suites 93 screens, 1,433 controls; night 2 screens, 24 controls; 0 findings |

Rule 10 is measured by `rule10` on every screen these specs shoot: no sideways scroll, no clipped text, targets ≥ 44 px, text ≥ 12 px, at most one filled button, and the hit-test. The sizes are 1280 × 800 and 390 × 844, the terminal and the phone of the drawings; the prompt names no other. Each gate's planted fault is in phase 5 (hit-test) and in the earlier tracks' reports.

Pictures (`reports/proof/T14/*.png`, `beside/`, `night/`, `t8/`) are on disk in this folder, not in git (decision 2).

## Decisions taken

1. **Merges.** `t12/back-office-2`, `t13/engines-4`, then `rebuild/main`, in that order; in the two conflicts every line from both sides was kept (`.loadmaster.toml` tasks, `SCREENS-2.md` rows).
2. **Proof pictures stay out of git.** `rebuild/main` ignores `reports/proof/**/*.png`, so 1c50faaa took out of the index the 852 PNGs the phase-1 merges had brought in (every track's), and T13's 2.1 MB baseline log (readable on `t13/engines-4`). The 9 U0 PNGs that `rebuild/main` itself tracks are back in the index, so a merge removes nothing that `rebuild/main` holds. They are on disk in this folder (`reports/proof/T14/`, `beside/`, `night/`, `t8/`, `t10-rerun/`). The `.md`, `.json` and `.txt` proof is committed.
3. **Push cadence.** Pushed once mid-run (6a77cef1) and once at the end; never more than once an hour.
4. **One Discount button.** When the server allows both DISCOUNT and REQUEST_DISCOUNT, the screen shows one Discount button that asks. The drawing's named discounts and "one line" discount are left out: the API holds percentages on the whole bill only.
5. **The requests card is folded into Approvals.** A device's requests and the queue are one list, counted once (S12).
6. **A stale request says so** ("REQUEST_STALE": asked before the bill changed), and offers to ask again. It never approves silently.
7. **Team's "Later today" and "Off" are left out.** `GET /api/shifts/on-now` says who is on now, not who comes later; the segments are "On now" and "Everyone".
8. **The void sheet on a phone** is one column with the reason chips first and the quantity under them, so it fits 390 × 844 (380feac3).
9. **No printer at the venue: the bill opens as a page.** The server queues the 80 mm job; "Print here" opens the same HTML in this screen's print dialog; "Save as PDF" downloads the server's PDF.
10. **The print queue has no approved drawing.** T14 drew it (`reports/T14-drawings/Print-Queue.html`) after the Supervisor-Approvals pattern. It waits for the owner's approval (see "You need to").
11. **The browser's print dialog does not mark the job.** Opening the dialog is not proof that paper came out. Only "Print the next one here" marks the job printed, because the person chose this screen as the printer.
12. **Signing in offline is left out.** A PIN is checked by the server, so a terminal that lost the line keeps the person who is signed in and holds their orders.
13. **Held lines are replayed from the order screen** with the key they were made with, so a line sends once when the connection comes back.
14. **A held order never opens a second order on a table.** If someone opened an order on the table meanwhile, the held order stops and says so. The API itself does not refuse a second order on an occupied table: for T15.
15. **A lost pay answer is retried with the same key,** so the server takes the payment once (proved: one key, two tries, one payment).
16. **Split, seating moves and refunds carry no key.** The API does not key them: for T15.
17. **Pay-Bill-Changed is one workspace.** The banner names the printed total and prints the next version. The keypad and the pay bar stay below it, so the cashier takes payment without a second screen.
18. **Kitchen-Store and Store-Count lifts** follow the review lines (shorter notes, a keypad not boxed inside the card, a save that says what it needs).
19. **D18 copy fixes** follow the review lines: one word for paid; no side panel that repeats a column; no note that explains what is left out; Out without a double minus.
20. **To-buy has no period.** It is a list of now, so the date chips went.
21. **Day close is "Carry all" first,** with the other ways in a sheet.
22. **The Branches download is left out.** No export route exists for the branch table.
23. **Owner-Today keeps "Day report so far"** until the day is closed by the manager. See the phase-5 decisions for the review line.
24. **Used against sold goes to T15.** "Recipes say 0 kg" for mince is what the API answers for this demo venue's recipes. The screen does not invent a figure.
25. **Team's short labels** ("On now", "Everyone") fit 390 without wrapping.
26. **Suites scope.** Each earlier browser suite runs as its track wrote it. The 12 skipped tests in part A are tools, not suites: T3's `compare.spec.ts` (11 generated comparisons, on only with `T3_COMPARE`) and `fixture.spec.ts` (1, `T3_FIXTURE`).
27. **"Today" is the business day.** It runs in Kampala time and ends at the settings' `businessDayEndsHour` (5 when unset). Reservations, Team, Me, Receipts, Approvals and the kitchen's Done count from its start, so a night that runs past midnight stays "today" (`businessDayWindow`, `useBusinessDay`). The API reads a reservation's `date` as a UTC day (03:00 to 03:00 in Kampala), so the screen asks with `from`/`to`: for T15. Proved [live] at 00:14.
28. **Run 2 part B at 23:47** booked a table at T11's fixed 23:45, and the form rightly said the time had passed. The supervisor spec now books 90 minutes ahead (at most 04:45) and types the day.
29. **Rule-23 specs** are listed in the phase 1 table.
30. **The night's fixtures are made through the API** (sign-ins, stock, the day's open), never by writing to the database.
31. **The read-back was written late.** `reports/T14_READ_BACK.md` was written after phase 1 started; it says so in its first line.
32. **28 screen sizes stay under 20 after three review rounds** (phase 5 lists them with their scores). None has a zero or an open Blocker. Each is named, with the reviewer's line for what would lift it, in a rewrite prompt: `reports/T14-rewrites/RW1`–`RW6`. More rounds across all screens were not run: the skill's rule is a rewrite for the lowest, not more rounds, and each round-2 fix risked a regression (round 2 found two that round 1's fixes made). Several lifts need the API first: named discounts, the rota, the print job's number, version and total, an export route (T15). After round 3, one High was fixed because it was a fault of behaviour, not of look. A stale request stayed counted as waiting; it now closes as an answer does and leaves the list. The re-shot picture on 62fb8a5f shows "Waiting · 0", no badge on Approvals, and the amber notice [live]; the spec checks the panel closes and the server says CANCELLED. Approvals-Stale keeps its round-3 score.
33. **Bill and receipt numbers are said short on screen** ("Bill 2", "Receipt · bill 27"): `shortNumber`. The paper and the PDF keep the server's full number.
34. **The print queue shows no amount or bill number.** The job holds neither, and the order's total now may differ from what that paper said (round 2 caught UGX 12,000 on a version-1 bill of UGX 8,000). "print 2 of 2" tells two prints of one bill apart.
35. **The hit-test's exceptions** (phase 5) follow the shell rules: a sheet scrolls its body under a fixed foot, and reach below the fold is the viewport check's job. Keys and PIN pads are never let off on a laptop or in a sheet.

## Left out

Each item is left out because the data or the API cannot do it yet. None is faked on screen.
- Named discounts and a discount on one line: the API takes a percentage of the whole bill (decision 4).
- Team's "Later today" and "Off": no route says who comes on later (decision 7).
- Signing in while offline: a PIN is checked by the server (decision 12).
- The Branches table's download: no export route (decision 22).
- An idempotency key on split, seating moves and refunds: the API does not key them (decision 16).
- A printer that reports paper out: the job's state is what the station's queue says (decision 11).

## For other tracks

- **T15, API:**
  - A second open order on an occupied table is not refused; the web guards it for held orders only (decision 14).
  - A reservation's `date` is read as a UTC day; the web asks with `from`/`to` (decision 27).
  - `CreateRefundDto.amount` is `@IsNumber` (N5).
  - Split, seating moves and refunds take no Idempotency-Key.
  - A print job carries only `orderId`. The queue reads each order for its table, but cannot show which bill number, version or total that paper had: the job should carry them.
  - "Used against sold" answers 0 kg of mince for burgers that sold: the demo recipes or the report (decision 24).
- **Any track that changes a touch screen:** `e2e/t8/support.ts` `offScreenActions` now hit-tests every control in view. A filled action and every keypad key (`data-key`) must answer a tap at their top and bottom; any other control must answer at its centre, unless it is scrolled out of its pane or passes under a fixed bar on a page that scrolls. Seen red first: `reports/proof/T14/suites/seen-red-hit-test.txt`.
- **T1, T3, T5, T8, T10, T11, T12:** their specs changed by T14 are in the phase 1 table, each with the reason.

## You need to

1. Look at and approve, or change, the drawings T14 built to that are still "awaiting the owner" in `design/screens/SCREENS-2.md`. Also the print queue's drawing, which T14 drew itself (`reports/T14-drawings/Print-Queue.html`, decision 10). RW1 waits on that approval.
2. Choose which rewrite prompts in `reports/T14-rewrites/` the planner queues (several need T15's API first: see that folder's README).
3. Merge `t14/screens-final` into `rebuild/main` when you are content: T14 does not merge.
