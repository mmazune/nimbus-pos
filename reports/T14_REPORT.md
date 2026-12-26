# T14 report: screens final

Branch `t14/screens-final`. Skills loaded first: build-start, app-shell, app-kit, interaction-details, data-money, slow-qa, draw-first; anticipate-gaps and connected-systems read as files.
Builder: Claude Opus 5.5. Ports: web 3100, API 4100. Every browser run is on a fresh Tapas Downtown demo venue made by T8's or T10's stack (its own `nimbus_event_t8_*` / `nimbus_event_t14_*` database, dropped by the stack when it stops).

Grades: [live] driven in the browser on the demo venue against this branch's API and a production build of the web; [code] read in the code; [asserted] said without a check in this session.

## Verdict

(written at the end)

## Done when

| # | Line | State | Proof |
|---|---|---|---|
| 1 | Merges done, conflicts listed; every earlier browser suite passes, three runs | (pending) | `reports/proof/T14/suites/final-run{1,2,3}-{A..E}.txt` |
| 2 | Every RF finding owned by T14 fixed with its probe passing, or answered | done | RF answers below |
| 3 | Requests, Team, printing and held orders work as drawn, beside their drawings | (pending beside) | `reports/proof/T14/*.png`, `reports/proof/T14/beside/` |
| 4 | Every phase-5 screen scores 20 or more, or is settled by a numbered decision | (pending review) | `reports/proof/T14/SCORES*.md` |
| 5 | The whole night passes three runs in a row | (pending) | `reports/proof/T14/night/` |
| 6 | Rule 10 at every size; `pnpm verify:web` and the web build green | (pending) | gates below |
| 7 | `git diff --stat` from the last merge stays inside what T14 owns | (pending) | below |

## Phase 1: one branch that works

Merges (6a77cef1 and before): `t12/back-office-2` (2653546b), `t13/engines-4` (ad4570fa), then `rebuild/main` (ddba18a9). Conflicts: `.loadmaster.toml` (every task from both sides kept) and `design/screens/SCREENS-2.md` (both sides' rows kept), as the prompt's trial said.

The runner `apps/web/e2e/t14/suites.sh` (loadmaster task `t14-suites`) runs every earlier browser suite in five parts, each on its own fresh venue: A T1, T3 and T5 (`e2e/t1`, `e2e/order`, `e2e/t5`); B T8 and T11 (`e2e/t8`); C the chains again with the waiter's and chef's terminals at 390 × 844; D T10's journeys and proof spec; E T12's journeys and shots.

(results pending)

Specs of other tracks T14 changed (rule 23), each because T14 changed what the screen does, never to loosen a check:

| Spec | Why |
|---|---|
| `e2e/order/evening.spec.ts` | A waiter's tap on a sent line now opens the ask sheet (REQUEST_VOID_LINE); she still cannot void herself (the API's 403 is still checked). |
| `e2e/t1/approvals.spec.ts` | RF decision 35: never opens T5's tables. |
| `e2e/t8/pay.spec.ts` | "Print bill" opens the bill first; its own button prints version 1 (then the bill can change). |
| `e2e/t8/rights.spec.ts` | Where the server returns DISCOUNT and REQUEST_DISCOUNT, the one Discount button asks: the check reads REQUEST_DISCOUNT for it. |
| `e2e/t8/till.spec.ts`, `e2e/t8/chains.spec.ts` | (from c901cfef) the till and chain steps follow T14's screens. |
| `e2e/t10/stack.sh` | (6a77cef1) takes `STACK_TRACK` and `STACK_API_PORT`, so T14 runs T10's stack on its own database names and port 4100. |
| `e2e/t10/screens.proof.ts` | T10's journeys put mince in the main store on the same venue first; the minimum is set above what the server says is there, so the to-buy step still proves "below its minimum turns into an order". |
| `e2e/t12/journeys.spec.ts` | "To buy" is a list of now (a D18 lift): no date chips, straight to its download. |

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

(pending)

## Phase 6: a whole night at Tapas Downtown

(pending)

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

(pending)

## Decisions taken

1. **Merges.** `t12/back-office-2`, `t13/engines-4`, then `rebuild/main`, in that order; in the two conflicts every line from both sides was kept (`.loadmaster.toml` tasks, `SCREENS-2.md` rows).
2. **Proof pictures stay out of git.** `rebuild/main` ignores `reports/proof/**/*.png`, so 1c50faaa took T14's PNGs out of the index. They are on disk in this folder (`reports/proof/T14/`, `beside/`, `night/`, `t8/`, `t10-rerun/`). The `.md`, `.json` and `.txt` proof is committed.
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
