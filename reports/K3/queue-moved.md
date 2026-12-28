# K3 part 3: where each job of the old cashier queue lives now

The old `/cashier/queue` screen (54 files, 4,864 lines, at `7f38b66c`) had no link in any bar; it opened only by typing its address. Each job it did, and the screen that does it today. "Call" is the API call; it is the same call on both sides unless said. Read from the code at `7f38b66c` (old) and `HEAD` (new) [code]; the landing of the address itself is proven in a browser by `apps/web/e2e/k3/old-addresses.spec.ts` [emulation].

| Job on the old queue | Old files | Where it is now | Call |
|---|---|---|---|
| A list of today's open bills, searched and filtered by status and service | `queue/CashierQueueScreen`, `CashierOrderList`, `CashierQueueSearch`, `CashierQueueFilterChips`, `CashierQueueToolbar` | The cashier's Floor (`/cashier/floor`): a tile per table with its bill, and **Find bill** (`CashierFindBillDialog`) for any open bill by number, table or takeaway | `GET /api/pos/orders` |
| Closed orders of the day, a receipt | `queue/CashierOrderCard`, `CashierQueueStatusBadge` | **Receipts** (`/cashier/receipts`, `screens/receipts/ReceiptsScreen`) | `GET /api/pos/orders`, receipts read |
| A bill's lines and totals | `queue/CashierCheckoutPreview`, `CashierOrderTotals` | The order screen, opened from the tile or Find bill (`screens/order/OrderScreen`, `parts/OrderPanel`) | `GET /api/pos/orders/:` |
| What was paid so far | `queue/CashierPaymentSummary`, `checkout/CashierPaymentHistory`, `CashierSettlementSummary` | The order screen's pay pane (`parts/PayPane`): paid so far and what is left | `GET /api/pos/orders/:/payments` |
| Take cash and close the bill | `checkout/CashierPaymentPanel`, `CashierCloseOrderPanel`, `CashierPaymentAmountField` | Pay pane, Cash | `POST /api/pos/orders/:/close` |
| Mobile money or card with the network's reference | `checkout/CashierManualReferenceFields`, `CashierPaymentMethodSelector` | Pay pane, Mobile money / Card, with the reference | `POST /api/payments/manual-reference` |
| Refund a closed bill, with the threshold and the reason | `refunds/*` (12 files) | Receipts, **Money to send back** (`screens/receipts/MoneyToSendBack`) | `POST /api/pos/orders/:/refunds` (`lib/cashier/refunds.ts` `createCashierRefund`, kept) |
| Split the bill equally or by amounts | `resolution/CashierSplitBillPanel`, `CashierSplitBillEqualForm`, `CashierSplitBillCustomForm` | Order screen, **Split** sheet (`parts/SplitSheet`): even split, by amount | `POST /api/pos/orders/:/split-bill` |
| Split chosen lines into a second bill | `resolution/CashierSplitItemsPanel`, `CashierSplitItemSelector` | Split sheet, by item | `POST /api/pos/orders/:/split-items` |
| Merge two bills | `resolution/CashierMergeOrdersPanel` | Order screen, table actions, join tables (`POST /api/tables/:/join`), and merge bills (`screens/order/data/order.ts`) | `POST /api/pos/orders/merge` |
| Move lines to another open order | `resolution/CashierMoveItemsPanel` | Order screen, table actions, **Move a line** to another table | was `POST /api/pos/orders/:/move-items`; now `POST /api/pos/orders/:/lines/:/move` |
| Move the bill to another table | `resolution/CashierTransferTablePanel` | Table actions, move table | `POST /api/tables/:/move` (the order screen's move); `POST /api/pos/orders/:/transfer-table` is still in `screens/order/data/order.ts` |
| Give the bill to another waiter | `resolution/CashierTransferServerPanel` | Table actions, change waiter | `POST /api/pos/orders/:/transfer-server` |

Not carried over, and why:

- **The list of provider payment intents on a bill** (`queue/CashierPaymentSummary`, `checkout/CashierPaymentHistory`, read only). No screen ever made an intent: `createCashierPaymentIntent` (`lib/cashier/payments.ts`, `POST /api/payments/intents`) had no caller at `7f38b66c` (`git grep createCashierPaymentIntent 7f38b66c -- apps/web/src` finds only its definition). V3-15's third step, a pay prompt sent from the till, brings intents back with a screen of its own. Listed, not faked (decision D9).
