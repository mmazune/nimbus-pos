**Verdict (provisional, v1, 26 Dec 2026 ~17:50 EAT): blockers. Four findings read in the code stop the merge as it stands: B1 the mobile-money callback, B2 stock given back twice after a seating move, B3 an event booking cancelled twice, B4 the till's expected cash. The probes that show them run now and are listed below; v2 replaces this line.**

# RF — the second reader: money, rights and stock before merge

Reviewer: track RF (`rf/final-review`). RF built none of T9, T11, T12 or T13. The tree under review is
`t13/engines-4` + `t11/touch-2` + `t12/back-office-2` + `rebuild/main`, merged at `a19bc170`, so the code is
read as it will be merged.

Grades:
- **[live]**: run here and seen.
- **[emulation]**: a state written by SQL, with the real code run on it.
- **[code]**: read, not run.
- **[asserted]**: someone's word.

In v1, every finding is **[code]**. Its probe is written and queued (`apps/api/test/rf-*.e2e-spec.ts`). A
finding becomes [live] or is withdrawn when its probe has run three times.

For T14 (`apps/web`) and T15 (`apps/api`, `packages/db`): every finding names its owner. Read this file
before each of your phases; it is updated after each RF step.

## Blockers

| # | owner | where | what goes wrong | probe | smallest fix |
|---|---|---|---|---|---|
| B1 | T15 | `apps/api/src/modules/payments/payments.controller.ts:206-224`, `payments.service.ts:642-813` | The MTN/Airtel callback has no sign-in and no signature check. It runs with no order lock and no order-status check. It does not cap the amount at the balance. It takes the amount from the body (`confirmedAmount = payload.amount`). It turns a CANCELLED intent into SUCCEEDED. It dedupes by find-then-create with no unique index. So anyone holding an intent's `externalId` can close a bill as paid, for any amount; a voided bill can get a COMPLETED payment; two deliveries at once write two payments. | `rf-momo`: amount from the body; four deliveries at once; a callback on a voided bill; an intent above the balance | Verify the provider's signature, or fetch the status server to server (data-money rule 5). Process under the order lock: refuse VOIDED/CLOSED, cap at the intent's own amount, accept the change only from REQUIRES_ACTION/PENDING. Add a unique partial index on MOMO `(order_id, transaction_id)`. Cap `createPaymentIntent` at the balance. |
| B2 | T15 | `apps/api/src/modules/seating/seating.service.ts:808` (`moveLine`) | A part-move of a sent line copies `line.metadata` as it is, not `partMetadata(line)`, so the copy is outside the stock lineage (F9's fix `7305607` touched only `pos-handoff`). Voiding the rest "not made" then gives back the whole sale, including the portion still served on the other table. | `rf-stock`: 3 sent, 1 moved, 2 voided not made → expect 850 g on the shelf | `metadata: partMetadata(line)` at `seating.service.ts:808` |
| B3 | T15 | `apps/api/src/modules/events/events.service.ts:575-616` (`cancelBooking`), `:671` (`issueTickets`) | `cancelBooking` reads the status outside its transaction and decrements `soldCount` with no guard. Two cancels at once free the seats twice, and the event can then over-sell (F22's guarded UPDATE is defeated). Separately, `issueTickets` checks CONFIRMED before its lock and never re-reads it, so tickets can be issued on a booking cancelled meanwhile. | `rf-stock` "one booking cancelled twice at once" | Cancel in one transaction: `FOR UPDATE`, then `updateMany where status = CONFIRMED`, then decrement only if one row changed. Re-read the status in `issueTickets` after the lock. |
| B4 | T15 | `apps/api/src/modules/tills/tills.service.ts:505-512, 564-588` (`computeExpectedCash`); `shifts.service.ts:293-362` repeats it | Expected cash subtracts every COMPLETED refund in the branch during the till's window, whatever its method and whichever till took the sale. It also counts only COMPLETED cash payments, so a cash payment refunded in full (now REFUNDED) leaves the sales and its refund is still subtracted: counted twice. A MoMo or card refund takes cash out of the drawer that never left it. The cashier's count then shows a shortage that does not exist. | `rf-money`: a MoMo refund leaves expected cash unchanged; a full cash refund leaves it at the float | Sum CASH payments COMPLETED or REFUNDED; subtract only refunds whose payment is CASH on this till. Do the same in the shift summary. |

## Should-fix

| # | owner | where | what | probe | smallest fix |
|---|---|---|---|---|---|
| S1 | T15 | `orders.service.ts:1726-1743` (line void), `money-exceptions.service.ts:136` (`lockOpen`), discounts | Lowering the bill's total ignores PENDING payments. A pending 20,000 on a bill voided down to 10,000 can never be confirmed (409 `BILL_ALREADY_PAID`), changed, voided or walked out, and the day can never close. No route cancels a pending payment. | `rf-money` "a pending mobile-money payment always has a way out" | Refuse total-lowering writes while a payment is PENDING (`assertNoPendingPayment`); add a manager cancel-pending route |
| S2 | T15 | `refunds.service.ts:358`, `report-book.service.ts:1217-1232` | A post-close void sets payments to REFUNDED but writes no Refund row and logs `ORDER_POST_CLOSE_VOIDED`, not `ORDER_VOIDED`. The day's `paidTotal` keeps it, while `refunded` and `voidValue` miss it, so the day overstates takings. | `rf-money` "a post-close void shows in the day" | Write one COMPLETED Refund row per payment in the same transaction |
| S3 | T15 | `report-book.service.ts:415-460` vs `:462-485`, `:1215-1240` | Three meanings of "paid". The day's `paidTotal` and payments-by-method's `taken` count COMPLETED + REFUNDED. Sales-by-waiter counts COMPLETED payments on CLOSED bills only, so a fully refunded bill drops out while a part-refunded one counts in full. F18 is only partly closed. | `rf-money` "one figure, one meaning" | One shared "taken" predicate for all three, and a net column where refunds matter |
| S4 | T15 | `stock/stores.service.ts:829-851` (`openCount`) | Two open counts of one item in one store each post their own adjustment: 1,000 g counted at 900 twice ends at 800. | `rf-stock` "two open counts" | Refuse an item already on an OPEN count in that store |
| S5 | T15 | `stock/stores.service.ts:653` (`receiveDelivery`), `stores.controller.ts:324` | A delivery against a purchase order never checks whether the order was already received, and the route has no Idempotency-Key. A double tap doubles the stock and moves the average cost twice. | `rf-stock` "one purchase order received twice" | `keyed()` on the route; refuse a PO already RECEIVED unless the request is a partial |
| S6 | T15 | `stock/stores.service.ts:989-1065` (count close) | The variance limit and manager-note check read the lines before the lock; the adjustment applies the lines read under it. A line saved in between posts with no note and no limit. | not yet (a race; needs a timing harness) | Run the limit loop over `freshLines` after the lock |
| S7 | T15 | `printing/printing.service.ts:470-540` | `printed` and `failed` accept QUEUED jobs (no taker), so any `pos:orders:read` holder (a waiter) can mark the cashier's bill job PRINTED. The taker check is not in the `updateMany` where clause, and a job whose taker died stays PRINTING for ever. | to write (`rf-rights`) | `printed`/`failed` only from PRINTING with `claimedById: actor.id` in the where clause; a lease or a manager release |
| S8 | T15 | `printing/printing.service.ts:380-400` | A receipt for a fully refunded bill prints "Still to pay UGX <total>". A part-refunded bill prints as paid in full with no refund line. | to write | Print the refund rows per payment |
| S9 | T15 | `orders.service.ts:1239-1250`, `stock/stock.service.ts:188-213` | F23 is not closed. A send locks only the BLOCK lines' levels and then writes all levels unsorted, so two sends can deadlock. The savepoint swallows the fault, and the SALE rows are written later outside the BLOCK check, so a BLOCK level can go below zero. | not yet (a race) | Lock every level the send touches, sorted, before any write; refuse the BLOCK line on a fault |
| S10 | T14 | `apps/web/src/screens/order/data/order.ts:305-522`, `screens/order/data/exceptions.ts:11-47`, `lib/api/client.ts` | The touch screens send no Idempotency-Key on any write: open, add, send, line void, pay and close, order void, split, tip, pending, confirm-pending, change-method, reference payment. T13 phase 3's replay store is never used by the real flow; after the client's 30 s timeout, a retry writes twice. | `rf-browser` (step 4) | One key per user action in the API client (`lib/pos-shell/idempotency.ts` exists), passed on every write |
| S11 | T14 | `apps/web/src/components/supervisor/floor/SupervisorFloorScreen.tsx:100-127, 178-180, 224` | Decision 32's cause (see below): the supervisor's order screen mounts twice when opened with `?orderId=`, and the second mount drops an open Refund sheet. | `rf-browser` refund case, ten runs | Key the screen on `requestedOrderId ?? selectedTable.id`; do not unmount while an `orderId` is shown |
| S12 | T14 | `apps/web/src/components/touch/TouchShell.tsx:119`, `lib/alerts/alerts.ts:83` | The supervisor's Approvals badge counts one discount request twice: once as the PENDING discount, once as its `APPROVAL_WAITING` alert. | to drive | Count one source for Approvals |
| S13 | T14 | `apps/web/src/screens/order/data/order.ts:457`, all screens | The screens do not use T13's routes (`void-request`, `bill/print`, `receipt/print`, `print-jobs`, `takenAt`; the touch Discount button uses the older `/discounts`). No screen names T13's refusals (`DAY_CLOSED`, `REQUEST_STALE`, `OVER_BALANCE`, `REFERENCE_USED`, `BILL_ALREADY_PAID`, `ALREADY_GIVEN`, `NO_TIP_ON_THIS_BILL`, `REFUNDS_EXIST`, `PAYMENT_NOT_REFUNDABLE`, `TILL_COUNTED`, …). | step 4 | Map each code to a sentence and a way forward |

| S14 | T14 | `apps/web/src/screens/order/data/order.ts:409`; no caller of `…/void-request` in `apps/web/src` | A waiter cannot void a sent line from the screen. The screen posts the direct void, `POST /api/orders/:id/items/:itemId/void`, which needs `pos:order:item:void` and answers a waiter 403. T13's `void-request` (ask, then a PIN on the device or a supervisor's answer) has no caller. The waiter's only way out is to fetch a supervisor to their own device. | walk, act 1; RF checked the route's guard (`orders.controller.ts:275-278`) | Map `REQUEST_VOID_LINE` from `allowedActions` to the VoidSheet, post `void-request`, then the PinSheet |
| S15 | T15 | `stock/stock.service.ts:217-224`, `orders.service.ts:1826` | The "not made" give-back runs after commit, in an event whose error is only logged. A failure there loses the give-back without anyone knowing. | — | Call `reverseIfNotMade` inside `voidOrderItemInTx` |
| S16 | T15 | `refunds/refunds.service.ts:142-192` | A mobile-money refund is marked COMPLETED with no send to the phone, no queued send and no reference. No cash refund writes the `REFUND_PAYOUT` row that the till and report read. | — | Hold a MoMo refund PENDING until a reference is entered; write the cash movement tied to the till |
| S17 | T14 | `apps/web/src/screens/receipts/ReceiptsScreen.tsx:169-173, 238` | On a full refund, "Kept after refunds" goes negative: paid already leaves out the refunded payment, and the refund is subtracted again. | — | Base it on COMPLETED + REFUNDED payments |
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

## Decisions 32 and 35 (step 4), causes read, to be shown in the browser

- **35, the menu case fails 2 runs in 10 (Grill button missing):** `apps/web/e2e/t1/approvals.spec.ts:30-31` opens an order on a random Terrace table (`terrace[Date.now() % terrace.length]`) and leaves it open. T5's case later opens T03 on terminal B as another waiter. When the random pick was T03 (1 in 16), the screen shows "This is Sanyu's table" and no group tiles, so Grill is never there. At 1/16 a run, two or more failures in ten runs happen about 13% of the time. T8 fixed the same pattern in two other specs (`24978dc4`). Ruled out: parallel workers (`workers: 1`), demo bookings on T5's tables, V06 in the chains, the shift, the Food tab role. Owner: T14, test-only (exclude `T5_TABLES` as T8 did).
- **32, a lost Refund tap under load:** S11 above. The Refund tap sets local state only; a remount between the card's showing and the tap throws it away. Ruled out: the sheet returning null, a double-tap guard, an idempotency replay or a 409 (no request is sent on the tap), pointer interception.

## Probes (step 3), queued 17:20, results follow in v2

| spec | what | result |
|---|---|---|
| `rf-money` | MoMo refund vs expected cash; full cash refund vs expected cash; three meanings of paid; pending way out; post-close void in the day | queued |
| `rf-momo` | callback amount; four callbacks at once; callback on a voided bill; intent above the balance | queued |
| `rf-stock` | seating move then "not made"; two counts; PO received twice; booking cancelled twice | queued |

## Steps

| step | state |
|---|---|
| merge, clean-up, `check:repo` | done: 2,871 files, green [live] |
| 2. second read of T9 and T13 | four read passes done (money, stock/printing, T11 screens; rights still running); the fix-commit table follows in v2 |
| 3. probes | written, queued behind the machine's queue |
| 4. the screens' money work, decisions 32 and 35 | causes read; browser runs next |
