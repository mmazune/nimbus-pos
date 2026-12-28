**Verdict (v3, 26 Dec 2026 22:00 EAT): blockers. Four blockers are shown red by kept probes [live]:**
- B1: a mobile-money callback puts money on a voided bill;
- B2: a seating move followed by a "not made" void gives back stock that was served;
- B3: a booking cancelled twice at once sends the event's sold count to −2;
- B4: a fully refunded cash sale leaves the drawer 30,000 short of the float.

**Ten should-fix findings are also [live], and two more are [emulation] in the browser (S11 and S23). Every probe ran three times. Decisions 32 and 35 each have a cause, shown in the browser.**

# RF — the second reader: money, rights and stock before merge

Reviewer: track RF (`rf/final-review`). RF built none of T9, T11, T12 or T13. The tree under review is
`t13/engines-4` + `t11/touch-2` + `t12/back-office-2` + `rebuild/main`, merged at `a19bc170`, so the code is
read as it will be merged.

Grades:
- **[live]**: run here and seen.
- **[emulation]**: a state written by SQL, with the real code run on it.
- **[code]**: read, not run.
- **[asserted]**: someone's word.

A finding marked **[live]** was shown red by its probe in `apps/api/test/rf-*.e2e-spec.ts`. Run 1's output is
kept in `reports/proof/RF/probes_run1_kept.txt`; runs 2 and 3 go to `probes_run2.txt` and `probes_run3.txt`. A
finding with no probe stays **[code]**. Each probe states the correct behaviour, so it stays red until T15/T14
fix the code (decision RF-D4).

For T14 (`apps/web`) and T15 (`apps/api`, `packages/db`): every finding names its owner. Read this file
before each of your phases; it is updated after each RF step.

## Blockers

| # | owner | where | what goes wrong | probe | smallest fix |
|---|---|---|---|---|---|
| B1 | T15 | `apps/api/src/modules/payments/payments.controller.ts:206-224`, `payments.service.ts:642-813` | The MTN/Airtel callback has no sign-in and no signature check. It runs with no order lock and no order-status check. It does not cap the amount at the balance. It takes the amount from the body (`confirmedAmount = payload.amount`). It turns a CANCELLED intent into SUCCEEDED. It dedupes by find-then-create with no unique index. **[live]**:
- a callback after the bill was voided wrote a COMPLETED 20,000 MOMO payment on the VOIDED bill (red in 3 runs of 3);
- an intent of 50,000 on a 20,000 bill was accepted (201, not 409; red in 3 of 3);
- four identical deliveries at once wrote **3 payments in run 2 and 2 in run 3** (one in run 1): the find-then-create race is real, red in 2 runs of 3.

**Withdrawn after the probe:** a callback claiming 2,000,000 recorded no more than the intent's 20,000 (green in 3 of 3).

What stands: anyone holding an intent's `externalId` can close that bill as paid, with no sign-in, and one delivery repeated by the provider can pay the bill two or three times. | `rf-momo` (3 red, 1 green) | Verify the provider's signature, or fetch the status server to server (data-money rule 5). Process under the order lock: refuse VOIDED/CLOSED, cap at the intent's own amount, accept the change only from REQUIRES_ACTION/PENDING. Add a unique partial index on MOMO `(order_id, transaction_id)`. Cap `createPaymentIntent` at the balance. |
| B2 | T15 | `apps/api/src/modules/seating/seating.service.ts:808` (`moveLine`) | A part-move of a sent line copies `line.metadata` as it is, not `partMetadata(line)`, so the copy is outside the stock lineage (F9's fix `7305607` touched only `pos-handoff`). Voiding the rest "not made" then gives back the whole sale, including the portion still served on the other table. | `rf-stock`: 3 sent, 1 moved, 2 voided not made. The shelf should read 850 g and read **1,000 g [live]** | `metadata: partMetadata(line)` at `seating.service.ts:808` |
| B3 | T15 | `apps/api/src/modules/events/events.service.ts:575-616` (`cancelBooking`), `:671` (`issueTickets`) | `cancelBooking` reads the status outside its transaction and decrements `soldCount` with no guard. Two cancels at once free the seats twice, and the event can then over-sell (F22's guarded UPDATE is defeated). Separately, `issueTickets` checks CONFIRMED before its lock and never re-reads it, so tickets can be issued on a booking cancelled meanwhile. | `rf-stock` "one booking cancelled twice at once": `soldCount` **−2 [live]**, expected 0 | Cancel in one transaction: `FOR UPDATE`, then `updateMany where status = CONFIRMED`, then decrement only if one row changed. Re-read the status in `issueTickets` after the lock. |
| B4 | T15 | `apps/api/src/modules/tills/tills.service.ts:505-512, 564-588` (`computeExpectedCash`); `shifts.service.ts:293-362` repeats it | Expected cash subtracts every COMPLETED refund in the branch during the till's window, whatever its method and whichever till took the sale. It also counts only COMPLETED cash payments, so a cash payment refunded in full (now REFUNDED) leaves the sales and its refund is still subtracted: counted twice. A MoMo or card refund takes cash out of the drawer that never left it. The cashier's count then shows a shortage that does not exist. | `rf-money`, a full cash refund: float 50,000, then a 30,000 sale refunded in full. Expected cash should be 50,000 and reads **20,000 [live]**. A card refund: a 20,000 card sale refunded takes cash out of the drawer, expected cash should stay 80,000 and reads **60,000 [live]** (runs 2 and 3; run 1 failed in its own set-up, because a MOMO close needs an intent, so the probe uses a card). | Sum CASH payments COMPLETED or REFUNDED; subtract only refunds whose payment is CASH on this till. Do the same in the shift summary. |

### Rights read as blockers, not yet probed [code]

These two need a person with roles in two branches, or in two organisations, set up by SQL. Their probes are
listed for T15 to write before the fix. RF grades them [code] and does not count them in the verdict line.

| # | owner | where | what | probe to write | smallest fix |
|---|---|---|---|---|---|
| R1 | T15 | `auth/jwt.strategy.ts:99-107`, `common/auth/waiter-scope.ts:25-28` | The token's permissions are the union of every role the person holds, in every branch, and `PermissionGuard` and `isWaiterOnly` read that union. So someone who is a Waiter in branch A and a Supervisor in branch B can, in branch A, void any table's lines and pass `void-request`, `discount-request` and `bill/print` without the own-table rule. This is F27, answered but not changed. | A waiter, plus a Supervisor role in a second branch [emulation by SQL]. In branch A, a void of another waiter's line should get 403 | Resolve permissions per request with `rightsHere` for the `X-Branch-Id` branch; `isWaiterOnly` reads that branch's roles |
| R2 | T15 | `auth/quick-pin.service.ts:585-588` (`6c7107fe`), `:359` (`b2d1c9e`) | The owner test is `role.name = 'Owner'` with no organisation scope. An owner of organisation B who is a member of A gets A's organisation-wide PIN settings, and can issue or reset PIN setup tokens for people in their A branch, so they could sign in as them. | Owner of venue B invited into venue A as a Waiter; `reset-quick-pin` for an A supervisor should get 403 or 404 | Scope `role` by the target's organisation, add `status: ACTIVE`, check `identity:user:write` with `rightsHere` |

## Should-fix

| # | owner | where | what | probe | smallest fix |
|---|---|---|---|---|---|
| S1 | T15 | `orders.service.ts:1726-1743` (line void), `money-exceptions.service.ts:136` (`lockOpen`), discounts | Lowering the bill's total ignores PENDING payments. A pending 20,000 on a bill voided down to 10,000 can never be confirmed (409 `BILL_ALREADY_PAID`), changed, voided or walked out, and the day can never close. No route cancels a pending payment. | `rf-money`, a pending payment's way out. A pending 20,000 was asked, the line void went through, and then confirm-pending answered **409 [live]**: the payment is stuck | Refuse total-lowering writes while a payment is PENDING (`assertNoPendingPayment`); add a manager cancel-pending route |
| S2 | T15 | `refunds.service.ts:358`, `report-book.service.ts:1217-1232` | A post-close void sets payments to REFUNDED but writes no Refund row and logs `ORDER_POST_CLOSE_VOIDED`, not `ORDER_VOIDED`. The day's `paidTotal` keeps it, while `refunded` and `voidValue` miss it, so the day overstates takings. | `rf-money`, a post-close void in the day. A 10,000 bill was voided after it was paid; the day's taken − refunded − voided should be 0 for it and is **10,000 [live]** | Write one COMPLETED Refund row per payment in the same transaction |
| S3 | T15 | `report-book.service.ts:415-460` vs `:462-485`, `:1215-1240` | Three meanings of "paid". The day's `paidTotal` and payments-by-method's `taken` count COMPLETED + REFUNDED. Sales-by-waiter counts COMPLETED payments on CLOSED bills only, so a fully refunded bill drops out while a part-refunded one counts in full. F18 is only partly closed. | `rf-money`, one figure, one meaning. Two 20,000 cash bills, one refunded 5,000 and one refunded in full: taken is 40,000 and net is 15,000, but sales-by-waiter reads **20,000 [live]**, a third number | One shared "taken" predicate for all three, and a net column where refunds matter |
| S4 | T15 | `stock/stores.service.ts:829-851` (`openCount`) | Two open counts of one item in one store each post their own adjustment: 1,000 g counted at 900 twice ends at 800. | `rf-stock`, two open counts: the shelf reads **800 g [live]** | Refuse an item already on an OPEN count in that store |
| S5 | T15 | `stock/stores.service.ts:653` (`receiveDelivery`), `stores.controller.ts:324` | A delivery against a purchase order never checks whether the order was already received, and the route has no Idempotency-Key. A double tap doubles the stock and moves the average cost twice. | `rf-stock`, one purchase order received twice: **10,000 g on hand from one 5,000 g order [live]** | `keyed()` on the route; refuse a PO already RECEIVED unless the request is a partial |
| S6 | T15 | `stock/stores.service.ts:989-1065` (count close) | The variance limit and manager-note check read the lines before the lock; the adjustment applies the lines read under it. A line saved in between posts with no note and no limit. | not yet (a race; needs a timing harness) | Run the limit loop over `freshLines` after the lock |
| S7 | T15 | `printing/printing.service.ts:470-540` | `printed` and `failed` accept QUEUED jobs (no taker), so any `pos:orders:read` holder (a waiter) can mark the cashier's bill job PRINTED. The taker check is not in the `updateMany` where clause, and a job whose taker died stays PRINTING for ever. | `rf-rights`: a chef marked a queued bill job PRINTED, **200 [live]** | `printed`/`failed` only from PRINTING with `claimedById: actor.id` in the where clause; a lease or a manager release |
| S8 | T15 | `printing/printing.service.ts:380-400` | A receipt for a fully refunded bill prints "Still to pay UGX <total>". A part-refunded bill prints as paid in full with no refund line. | to write | Print the refund rows per payment |
| S9 | T15 | `orders.service.ts:1239-1250`, `stock/stock.service.ts:188-213` | F23 is not closed. A send locks only the BLOCK lines' levels and then writes all levels unsorted, so two sends can deadlock. The savepoint swallows the fault, and the SALE rows are written later outside the BLOCK check, so a BLOCK level can go below zero. | not yet (a race) | Lock every level the send touches, sorted, before any write; refuse the BLOCK line on a fault |
| S10 | T14 | `apps/web/src/screens/order/data/order.ts:305-522`, `screens/order/data/exceptions.ts:11-47`, `lib/api/client.ts` | The touch screens send no Idempotency-Key on any write: open, add, send, line void, pay and close, order void, split, tip, pending, confirm-pending, change-method, reference payment. T13 phase 3's replay store is never used by the real flow; after the client's 30 s timeout, a retry writes twice. | [code], no probe (RF-D8) | One key per user action in the API client (`lib/pos-shell/idempotency.ts` exists), passed on every write |
| S11 | T14 | `apps/web/src/components/supervisor/floor/SupervisorFloorScreen.tsx:100-127, 178-180, 224` | Decision 32's cause (see below): the supervisor's order screen mounts twice when opened with `?orderId=`, and the second mount drops an open Refund sheet. | `e2e/rf/decision32.spec.ts`: two mounts in 80 of 80, the tap lost in 1 of 80 **[emulation]** | Key the screen on `requestedOrderId ?? selectedTable.id`; do not unmount while an `orderId` is shown |
| S12 | T14 | `apps/web/src/components/touch/TouchShell.tsx:119`, `lib/alerts/alerts.ts:83` | The supervisor's Approvals badge counts one discount request twice: once as the PENDING discount, once as its `APPROVAL_WAITING` alert. | [code], no probe (RF-D8) | Count one source for Approvals |
| S13 | T14 | `apps/web/src/screens/order/data/order.ts:457`, all screens | The screens do not use T13's routes (`void-request`, `bill/print`, `receipt/print`, `print-jobs`, `takenAt`; the touch Discount button uses the older `/discounts`). No screen names T13's refusals (`DAY_CLOSED`, `REQUEST_STALE`, `OVER_BALANCE`, `REFERENCE_USED`, `BILL_ALREADY_PAID`, `ALREADY_GIVEN`, `NO_TIP_ON_THIS_BILL`, `REFUNDS_EXIST`, `PAYMENT_NOT_REFUNDABLE`, `TILL_COUNTED`, …). | [code], no probe (RF-D8) | Map each code to a sentence and a way forward |
| S14 | T14 | `apps/web/src/screens/order/data/order.ts:409`; no caller of `…/void-request` in `apps/web/src` | A waiter cannot void a sent line from the screen. The screen posts the direct void, `POST /api/orders/:id/items/:itemId/void`, which needs `pos:order:item:void` and answers a waiter 403. T13's `void-request` (ask, then a PIN on the device or a supervisor's answer) has no caller. The waiter's only way out is to fetch a supervisor to their own device. | walk, act 1; RF checked the route's guard (`orders.controller.ts:275-278`) | Map `REQUEST_VOID_LINE` from `allowedActions` to the VoidSheet, post `void-request`, then the PinSheet |
| S15 | T15 | `stock/stock.service.ts:217-224`, `orders.service.ts:1826` | The "not made" give-back runs after commit, in an event whose error is only logged. A failure there loses the give-back without anyone knowing. | — | Call `reverseIfNotMade` inside `voidOrderItemInTx` |
| S16 | T15 | `refunds/refunds.service.ts:142-192` | A mobile-money refund is marked COMPLETED with no send to the phone, no queued send and no reference. No cash refund writes the `REFUND_PAYOUT` row that the till and report read. | — | Hold a MoMo refund PENDING until a reference is entered; write the cash movement tied to the till |
| S17 | T14 | `apps/web/src/screens/receipts/ReceiptsScreen.tsx:169-173, 238` | On a full refund, "Kept after refunds" goes negative: paid already leaves out the refunded payment, and the refund is subtracted again. | — | Base it on COMPLETED + REFUNDED payments |
| S19 | T15 | `discounts/discounts.controller.ts:56-84`, `discounts.service.ts:141` | A discount asked on the device is still a PENDING `Discount` that the old `POST /pos/discounts/:id/approve` applies. That route has no stale check, no own-request check and no payment check, so the "bill changed, the request goes stale" fix (`68ca8f56`) can be gone round. | `rf-rights`: 50% asked on a 10,000 bill, the bill grew to 60,000, the old route approved it, and the bill's discount is **30,000 [live]** | Refuse `askedOnDevice` discounts on the old route (409 `ANSWER_THE_REQUEST`), or route them through `ApprovalRequestsService.answer`; leave them out of `/discounts/pending` |
| S20 | T15 | `reliability/idempotency.service.ts:113-139, 223-270`, `bg3-reliability.service.ts:203-207` | A key whose first request ended in an unknown error is never re-run, which is correct. But the answer is a bare 409 with no code, so a device cannot tell it from any other refusal. T13's report tells the screens to "send a new key", which adds a line twice. A key left in flight past its expiry did answer with a code (green). | `rf-rights` [emulation: FAILED 500 set by SQL]: `body.code` **undefined [live]** | Give the 5xx case a code (`IDEMPOTENCY_OUTCOME_UNKNOWN`, with the order id); change the advice to "read again, then decide" |
| S21 | T15 | `printing/printing.service.ts:573-600` (`again`) | "Print again" of a BILL job copies its `documentId`, so the guest gets the old version after the bill changed, with no new version and no warning. | `rf-rights`: bill v1 printed at 10,000, a line added (20,000), "again" printed **"Bill … v1 … UGX 10,000" [live]** | For BILL jobs call `printBill`, which makes a new version when the bill changed |
| S22 | T15 | `docs/direction/rights-matrix.json` (no row), `packages/db/prisma/seed.ts:156, 705, 981, 1360, 1585, 1672`, `menu/menu-availability.controller.ts:67-87` | `pos:menu:availability:write` is seeded to Owner, Manager, Supervisor, Bartender and Chef and guards four routes, but the matrix file has no row for it, on any of the four branches. T6's rights walk therefore expects every role refused and is red on the merged tree: 20 mismatches. Its sibling check, "the seed matches the matrix", stays green because it walks only the keys the file lists, so a key missing from the file is never compared. | the full API e2e on `a19bc170`+RF: `t6-rights-matrix` "the permission guard refuses exactly…" **red, 20 mismatches [live]** (`reports/proof/RF/baseline_api_e2e.txt`); the only red test outside RF's probes | Add the key to `rights-matrix.json` with the holders the drawings mean; make the seed check also walk every seeded key that is missing from the file |
| S23 | T14 | `apps/web/e2e/t5/menu.spec.ts:24-60` (test only) | The menu case leaves terminal A's order open, so a second run on the same database finds the old order and counts more than one round. The same open order can also break later suites that pick that table. | `rf-browser` `menu.spec.ts --repeat-each=10`: **4 passed, 38 failed, 38 not run; rounds 3 → 40 [emulation]** | Void the case's order in an `afterEach`, as `e2e/rf/decision35.spec.ts` does |
| S18 | T15 | `stock/stores.service.ts:539-553`, `report-book.service.ts:1057` | Stock lost between stores writes no movement. Waste, used-against-sold and the day never see it, and a later count shows no difference because the kitchen's book never held the goods. | — | A `TRANSIT_LOSS` movement, or the shortfall booked as waste |

## Notes

- N1 (T15): tips sit apart from expected cash (D12). A cash tip left in the drawer therefore shows as an overage, the till report has no tips column, and no tip pay-out exists. `tip()` takes no day lock and no order lock.
- N2 (T15): a refund approved on a later day is bucketed by `createdAt`, so it lands in no kept day report. A PENDING refund is not a loose end of the day.
- N3 (T15): `assertReferenceFree` checks only `externalTransactionId`. The close route stores references in `transactionId` and never calls the guard.
- N4 (T15): the discounts report recomputes `amount` from the current subtotal for every row, rejected ones included.
- N5 (T14): `ReceiptsScreen.tsx:478` sends the refund amount as a JS number (every other money write sends a string). `PayPane.tsx:268` handles only the first pending payment.
- N6 (T15): the "not made" give-back runs after commit with no lineage lock, and rounds down (1 g of 1,000 g left behind over three parts).
- N7 (T15): the day report's `wasteValue` leaves out the made voids that the waste report counts (`report-book.service.ts:1177`).
- N8 (T15): refunds, voids and stock issues skip the closed-day check (D1, by design). The post-close void checks the caller's own PIN with no try limit, and times its 15 minutes from `updatedAt`. One person may issue and receive the same store request.
- Fine on reading: the allocator (two first calls, rollback, no collision); order numbers; HTML/PDF escaping; `next` with SKIP LOCKED; refund and void ordering (`13cc0fb7`); two refunds at once (`9e3e659a`); the till row lock (`dcf2ae3`).

## Three acts walked (connected-systems), full tables in `reports/RF_WALKS.md`

- **A void** reaches the line, audit, kitchen ticket, stock, voids, waste and approvals reports. It fails in four places:
  - the waiter has no way to ask on the screen (S14, no exit);
  - the asker is never told the answer;
  - the supervisor's badge counts no void request;
  - the day's `wasteValue` differs from the waste report (N7).
- **A refund** reaches its row, audit and the refunds report. It is wrong or missing in five places:
  - the drawer and the shift (B4);
  - the receipt (S8) and the Receipts screen (S17);
  - no money goes back to a phone (S16);
  - the post-close void is missing from voids and the day (S2), and a later-day approval is dated the day it was asked (N2).
- **A stock issue** reaches movements, on hand, the requests report and the day close. A loss on the way reaches no stock figure at all (S18).

## Decisions 32 and 35 (step 4), causes read and shown in the browser

- **35, the menu case fails 2 runs in 10 (Grill button missing):** `apps/web/e2e/t1/approvals.spec.ts:30-31` opens an order on a random Terrace table (`terrace[Date.now() % terrace.length]`) and leaves it open. T5's case later opens T03 on terminal B as another waiter. When the random pick was T03 (1 in 16), the screen shows "This is Sanyu's table" and no group tiles, so Grill is never there. At 1/16 a run, two or more failures in ten runs happen about 13% of the time. T8 fixed the same pattern in two other specs (`24978dc4`). **Shown in the browser [emulation: local production build on :3200, demo venue], `e2e/rf/decision35.spec.ts`, ten runs at four viewports, 40 of 40 passed (26 Dec 20:47, `reports/proof/RF/d35_2.txt`):** each run logs "T1 picks from 16 Terrace tables; T03 is index 2". The control (T03 free) shows Grill; with T03 held by waiter1, terminal B shows the other-waiter card and no Grill. The cause is reproduced every time it is set up. Ruled out: parallel workers (`workers: 1`), demo bookings on T5's tables, V06 in the chains, the shift, the Food tab role. Owner: T14, test-only (exclude `T5_TABLES` as T8 did).
- **32, a lost Refund tap under load:** S11 above. The Refund tap sets local state only; a remount between the card's showing and the tap throws it away. **Shown in the browser [emulation: local production build on :3200], `e2e/rf/decision32.spec.ts`, two variants × ten runs × four viewports (26 Dec 21:06, `reports/proof/RF/d32_2.txt`):**
  - `[data-order-screen]` mounted **twice in 80 of 80** runs, opened with `?orderId=`: the double mount is always there;
  - the tap was **lost once in 80**: the first test of the run, on the server just rebuilt (`opened=false stillOpenAfter4s=false orderScreenMounts=2`). Four seconds later there was still no sheet, so the tap was lost, not slow to show. The other 79 opened and stayed open;
  - with the floor's data slowed by 3 s ("slow floor"), 0 of 40 were lost. Slow data is therefore not the trigger: the card shows only after the data, by which time both mounts are done.

  What is left is the remount's timing on a cold page, when the second mount lands after the card is already tappable. That is the "under load" in decision 32.

  Grades: the double mount [emulation], 80 of 80; the lost tap [emulation], 1 of 80. The link between the two is **[code]**: the screen keeps the sheet as local state, and the 79 runs that passed had two mounts as well. No run caught the second mount landing after the tap. The screenshot of the lost run was cleared by the next suite's run; the console line above is the record.

  Ruled out: the sheet returning null, a double-tap guard, an idempotency replay or a 409 (no request is sent on the tap), pointer interception, slow API data.
- **T5's menu spec run ten times on one database (rule 26):** 80 tests (2 tests × 10 runs × 4 viewports). 4 passed, 38 failed, 38 did not run (`reports/proof/RF/t5menu_2.txt`). The spec is `serial`, so when its first test fails its second is not run.
  - The first two runs at 1024 passed. From the third run on, the first test failed every time, at every viewport.
  - This is not decision 35: Grill was never missing.
  - Each run leaves its order open on terminal A's table, and the next run's Send adds a round to it. `[data-order-round]` therefore counted 3, 4 … 40 where the case expects 1. The case cannot be repeated on one stack (S23).
  - Decision 35's "2 in 10" cannot come from this. On one database it fails every run from the third on, not 2 in 10. The T03 mechanism above accounts for it.

## Probes (step 3): three runs on `nimbus_event_rf_b`, 26 Dec 18:22, 19:14 and 19:32 [live]

20 tests a run. Run 1: 15 red, 5 green (the card-refund probe broke in its own set-up and was fixed before run 2).
Runs 2 and 3: 16 red, 4 green each, the same tests. Each green probe has an in-test control, so it is known to have
reached the path it checks. Output: `reports/proof/RF/probes_run1_kept.txt`, `probes_run2.txt`, `probes_run3.txt`.

| spec | test | run 1 | runs 2, 3 | finding |
|---|---|---|---|---|
| `rf-momo` | a callback claiming 2,000,000 | green | green, green | withdrawn from B1 |
| `rf-momo` | four identical callbacks at once | green (1 payment) | **red (3), red (2)** | B1: a race, 2 runs in 3 |
| `rf-momo` | a callback on a bill voided meanwhile | red: a COMPLETED payment on a VOIDED bill | red, red | B1 |
| `rf-momo` | an intent above the balance | red: 201 | red, red | B1 |
| `rf-money` | one figure, one meaning (sales-by-waiter) | red: 20,000 against 40,000 / 15,000 | red, red | S3 |
| `rf-money` | a card refund and expected cash | set-up error (a MOMO close needs an intent) | red: 60,000, expected 80,000 | B4 (method part) |
| `rf-money` | a full cash refund and expected cash | red: 20,000, expected 50,000 | red, red | B4 |
| `rf-money` | a pending payment's way out | red: confirm 409 after the void | red, red | S1 |
| `rf-money` | a post-close void in the day | red: 10,000 left over | red, red | S2 |
| `rf-rights` | a chef marks a queued job PRINTED | red: 200 | red, red | S7 |
| `rf-rights` | "again" on an old bill version | red: v1 at 10,000 printed | red, red | S21 |
| `rf-rights` | 30 bills opened and 10 bills printed at once | green: every number once | green, green | allocator fine |
| `rf-rights` | a key left in flight past expiry [emulation] | green: 409 with a code, nothing added | green, green | — |
| `rf-rights` | a key that ended in a 5xx [emulation] | red: no code | red, red | S20 |
| `rf-rights` | an old-route approval of a device discount | red: discount 30,000 applied | red, red | S19 |
| `rf-rights` | a void request on a line moved away | green: 409 and closed | green, green | R-A4 of the read pass withdrawn |
| `rf-stock` | seating move, then not made | red: 1,000 g | red, red | B2 |
| `rf-stock` | two open counts | red: 800 g | red, red | S4 |
| `rf-stock` | one PO received twice | red: 10,000 g | red, red | S5 |
| `rf-stock` | one booking cancelled twice at once | red: sold −2 | red, red | B3 |

Only one probe changed colour between runs: the four callbacks at once, the only one whose result depends on timing.

### The rest of the tree, on `nimbus_event_rf_a` (26 Dec 19:33–20:20) [live]

| check | result |
|---|---|
| `api-typecheck`, `web-typecheck` | exit 0 |
| `check-event`, `check-ui`, `check-repo` | exit 0 |
| `api-build` | exit 0 |
| `api-unit` | 1,340 passed of 1,340 |
| `db-seed` | exit 0 |
| `api-e2e`, every spec | 1,454 passed, 6 skipped, 17 failed: the 16 red RF probes, plus T6's rights walk (S22) |

## Fix commits of T9 and T13 checked against what they claim to close (step 2)

| commit | claims | verdict | why |
|---|---|---|---|
| `9e3e659a` rt6f | R1, R4 | closed | Two refunds serialise on the payment lock. This is also what makes B4 bite. |
| `4036d3dc` rt6f | R9, R12 | closed | Put-away takes the same `tables:<branch>` lock as bulk add; a hand-over locks its tables first. |
| `11217e14` rt6f | R5, R6, R8, R10 | closed | `OWN_TILL` is refused in the effect; PIN tries are taken atomically (they are also used up on a correct PIN, a note). |
| `b727b148` rt6f | R23 | closed, with `db82e22e` | |
| `f167cc5e` rt6f | R24 | partly | An existing frontline person of another branch is re-onboarded, and their PIN hash replaced (F27). |
| `b2d1c9eb` rt6f | R25, R26 | partly | The membership is checked, but the right comes from the token union (R2). |
| `590e71ca` rt6f | R13–R22 | partly | Count close: S4 [live] and S6 [code]. |
| `13cc0fb7` rt9f | F3 | closed | |
| `db82e22e` rt9f | F2 | closed | |
| `7305607c` rt9f | F4, F9 | partly | The seating `moveLine` was not touched: B2 [live]. |
| `594b61eb` rt9f | F1, F6, F7, F9, F14, F24 | partly | Lineage correct on pos-handoff; the seating route escapes it (B2); give-back rounds down (N6). |
| `99f57965` rt9f | F7, F8, F10–F15 | partly | Open intents are not counted in the pending cap (B1: an intent above the balance [live]). |
| `d0aa9366` rt9f | F5, F7, F19, F20, F26 | partly | The day lock holds on every sale path except the callback (B1). |
| `6c7107fe` rt9f | F16, F17, F28 | partly | F16's owner test has no organisation scope (R2); F17 closed. |
| `dcf2ae31` rt9f | F21 | closed | |
| `55734576` rt9f | F25, F30, F15 | closed for answering | F14 (refusals counted on the approval PIN path) is still open: a colleague's PIN gives a 403, never recorded. |
| `8b87dc77` rt9f | F18 | partly | S3 [live]. |
| `b760a711` rt9f | F5/D1, F6, F8 | partly | One reference per branch holds on confirm, change-method and manual reference only (N3); confirm's "already paid" check makes S1's dead end [live]. |
| `a27f7c74` rt9f | F12, F18 | partly | Tips are on the day report but not the till report (N1); discount amounts are recomputed (N4). |
| `6952b425` rt9f | F22 | partly | The booking is a guarded UPDATE, but cancel is not: B3 [live]. |
| `68ca8f56` t13-review | phases 1–4 review | partly | A 5xx or in-flight key is never re-run: true [live, green], but the 5xx answer has no code (S20). Stale discount: the old route goes round it (S19 [live]). Taken job answered only by its taker: a QUEUED job by anyone (S7 [live]). Receipt counts only completed payments: true, but refunds then mislead (S8). |

## T13's new routes against `docs/direction/rights-matrix.json` [code]

| route | guard | matrix | verdict |
|---|---|---|---|
| `void-request`, `discount-request` | `pos:orders:write`, own order | O, M, S, C, W | matches; the own-order rule is broken by R1 |
| `approval-requests` (list, decide, pin) | gated in the service on `pos:approvals:answer` and `-manager` | the keys are **absent** from the matrix file; `rights-rulings.ts:39-46` gives O, M, S and O, M | rights correct; the matrix file is incomplete (T15, note) |
| `bill/print`, `receipt/print`, `print-jobs/:id/again` | `pos:orders:write`, own table | receipt:reprint is O, M, C, W | Supervisor allowed beyond the matrix (minor) |
| `GET print/bills/:id`, `print/receipts/:orderId`, `print-jobs` | `pos:orders:read`, no ownership check | receipt:read is O, M, C, W | **mismatch**: Chef, Bartender and Supervisor are allowed too |
| `print-jobs/next`, `printed`, `failed`, `retry` | `pos:orders:read` | no key | too wide: S7 [live] |
| `shifts/on-now` | `pos:shift:read` | everyone | matches |

## Steps

| step | state |
|---|---|
| merge, clean-up, `check:repo` | done: 2,871 files, green [live] |
| 2. second read of T9 and T13 | done: five read passes (money, rights, stock and printing, T11 screens, the three walks); 22 fix commits checked (table above) |
| 3. probes | done: three runs, 15/16/16 red [live]; the whole tree beside them |
| 4. the screens' money work, decisions 32 and 35 | done: both shown in the browser [emulation] (35: 40 of 40; 32: two mounts 80 of 80, a lost tap 1 of 80); T5's case ten times (S23). T11's sheets and badges were read, not driven [code] (S10, S12–S14, S17; RF-D8) |
