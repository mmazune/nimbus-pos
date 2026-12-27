# RF — three acts walked through every place they should show (connected-systems)

All [code] unless marked. Read on `rf/final-review` (the merged tree). States:
- SHOWS: it reaches this place.
- MISSING: it should, and nothing writes or reads it.
- WRONG: it shows, with a wrong figure or meaning.
- no exit: a state with no route out.

The findings these feed are numbered in `docs/reviews/final-review.md`.

## Act 1 — a line void (asked by the waiter and approved, or done by the supervisor), made or not made

| place | state | file:line | note |
|---|---|---|---|
| the line itself | SHOWS | `orders.service.ts:1761, 1780` | who, why, made/not made; a part void splits the line |
| audit | SHOWS | `orders.service.ts:1832` (in the transaction); `order-requests.service.ts:190`; `approval-requests.service.ts:493` | |
| alert "a request waits" | SHOWS | `approval-requests.service.ts:140` | |
| alert to the asker "approved / declined" | MISSING | `staff-alerts/alert-kinds.ts` (no kind) | the waiter is never told |
| approvals inbox | SHOWS | `RequestsCard.tsx:55` | `KIND_WORD` has no `VOID_LINE`, so it reads "Request" |
| supervisor's Approvals badge | WRONG | `SupervisorShell.tsx:24-38`, `approvals-workspace.ts:319` | counts no approval request (and a discount request twice, S12) |
| the waiter's own ask, on the screen | MISSING → **no exit** | no web caller of `…/void-request`; `order.ts:409` posts the direct void, which answers a waiter 403 | S14 |
| kitchen ticket | SHOWS | `orders.service.ts:1762/1812`, `kds.service.ts:298`, `TicketsScreen.tsx:58` | on the next 5 s poll; it reads "do not make" even when the dish was made |
| stock, not made | WRONG | `stock.service.ts:217-224` | given back after commit by an event whose error is only logged (S15); the seating route gives back too much (B2) |
| stock, made | SHOWS | `stock.service.ts:230` | the sale rows stay |
| a bill already printed | WRONG | `orders.service.ts:680` | `BILL_CHANGED` is raised only on a line add |
| the printed bill | SHOWS | `printing.service.ts:106` | |
| till / shift | n/a | | no money moved |
| voids report | SHOWS | `report-book.service.ts:491-550` | `byUserId` is the approver; the asker is only in the audit |
| waste report | SHOWS | `report-book.service.ts:949-965` | VOID_MADE at cost |
| day report and day close | WRONG | `report-book.service.ts:1177-1179, 1233` | `wasteValue` leaves out the made voids the waste report counts (N7) |
| approvals report | SHOWS | `report-book.service.ts:704` | |
| exceptions report | MISSING | `report-book.service.ts:222` | voids are not in its list of actions |
| used-against-sold | SHOWS | `report-book.service.ts:1056-1059` | a made void counts as sold |

## Act 2 — a refund (part, full; cash, mobile money) and the post-close void

| place | state | file:line | note |
|---|---|---|---|
| the refund row | SHOWS | `refunds.service.ts:176` | |
| audit | SHOWS | `refunds.service.ts:212, 366` | after the transaction; an approved refund writes only APPROVAL_GRANTED |
| money back to the phone (MoMo) | MISSING | `refunds.service.ts:142-192` | marked COMPLETED with no send, no queued send and no reference (S16) |
| cash pay-out row | MISSING | no writer of `REFUND_PAYOUT` | read at `tills.service.ts:558` and `report-book.service.ts:349`; nothing writes it |
| alerts | MISSING / WRONG | `refunds.service.ts:209, 389` | a same-day refund tells nobody; `highValueRefund` is set for a later-day refund, not a large one |
| approvals inbox (later-day refund) | SHOWS | `approval-requests.service.ts:140` | the supervisor badge misses it |
| till expected cash | WRONG | `tills.service.ts:564-588` | B4 |
| shift summary | WRONG | `shifts.service.ts:296-330` | the same fault as B4 |
| receipt, part refund | MISSING | `printing.service.ts:384-400` | refund rows never read (S8) |
| receipt, full refund | WRONG | `printing.service.ts:403` | "Still to pay" (S8) |
| receipt, post-close void | WRONG | `printing.service.ts:379` | refused as "not paid yet" |
| Receipts screen | WRONG | `ReceiptsScreen.tsx:169-173, 238`; `receipts.service.ts:367` | on a full refund "Kept after refunds" goes negative (S17) |
| refunds report / day `refunded` | SHOWS | `report-book.service.ts:613, 1232` | the post-close void writes no Refund row (S2) |
| voids report / day `voidValue` | MISSING | `report-book.service.ts:499, 1196` | reads ORDER_VOIDED only, not ORDER_POST_CLOSE_VOIDED (S2) |
| payments-by-method / day `paidTotal` | WRONG | `report-book.service.ts:1217` | a post-close-voided bill counts as taken with nothing given back (S2) |
| sales-by-waiter | WRONG | `report-book.service.ts:419` | S3 |
| day close | MISSING | `day-close.service.ts:72-183` | a pending refund request is not a loose end (N2) |
| refund dated the day asked, not approved | WRONG | `refunds.service.ts:47-49`; readers `report-book.service.ts:615, 1176` | a later-day approval lands in a sealed day (N2) |
| post-close void on a screen | MISSING → no exit on screen | `apps/web/src/lib/supervisor/approvals.ts:212` | listed as unavailable; no screen calls it |

## Act 3 — a stock issue (main store → kitchen), received, short or not arrived

| place | state | file:line | note |
|---|---|---|---|
| the request | SHOWS | `stores.service.ts:325-340` | nothing caps an issue at what was asked |
| movements out / in | SHOWS | `stores.service.ts:346, 485` | ISSUE_OUT / ISSUE_IN with dedupe keys |
| audit | SHOWS | `stores.service.ts:358, 513, 562` | after the transaction |
| alert "request waiting" cleared | SHOWS | `stores.service.ts:357` | |
| alert to the kitchen "it was issued" | MISSING | | |
| alert "short / not arrived" | SHOWS | `stores.service.ts:504, 555` | cleared when a manager opens it (`staff-alerts.service.ts:165`) |
| stock on hand | SHOWS | `stock.service.ts:152`, `report-book.service.ts:829` | |
| loss on the way | MISSING | `stores.service.ts:539-553` | no movement written; seen only as `shortValue` in the requests report (S18) |
| used-against-sold | WRONG | `report-book.service.ts:1057` | leaves out ISSUE_OUT, so the loss is invisible |
| waste report / day report | MISSING | `report-book.service.ts:889, 1177` | the loss is not counted |
| requests report | SHOWS | `report-book.service.ts:976` | |
| day close | SHOWS | `day-close.service.ts:167`, `DayCloseScreen.tsx:172-173` | |
| a count that "closes" the loss | WRONG | `stores.service.ts:1074-1091` | marks the trip resolved, but the kitchen's book never held the goods, so the count shows no difference |
| store keeper and kitchen screens | SHOWS | `RequestsScreen.tsx:132`, `StockSheets.tsx:47` | the same person may issue and receive one request (`stores.service.ts:397`) |
