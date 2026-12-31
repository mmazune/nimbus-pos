# T17 Done-when 7: git grep and the check, on the tree after ad439774

## Timers in apps/api/src (not specs)

```
$ git grep -nE "setInterval\(|setTimeout\(|@Cron\(|@Interval\(|@Timeout\(|new CronJob|[^.a-zA-Z_]interval\([0-9]|[^.a-zA-Z_]timer\([0-9]" -- apps/api/src
apps/api/src/common/prisma/prisma.service.ts:17:          await new Promise((r) => setTimeout(r, 3000));
apps/api/src/modules/dashboards/dashboards.controller.ts:157:    return interval(15000).pipe(
apps/api/src/modules/jobs/jobs.service.ts:48:    this.beat = setInterval(() => {
apps/api/src/modules/orders/orders.service.ts:1450:    const timer = setTimeout(() => {
apps/api/src/modules/outbox/mail-sender.ts:55:    const t = setTimeout(() => ctl.abort(), this.timeoutMs);
apps/api/src/modules/reliability/idempotency.service.ts:231:      await new Promise((r) => setTimeout(r, 100));
```

There are six hits. None does work by itself:

- the beat is the clock itself;
- a fire undo (5 seconds);
- a pause between start-up tries;
- the time limit of one mail call;
- a wait for an idempotency key;
- the live stream of one open connection, which only reads.

The check names each one with its reason.

## Sums of money: `pnpm check:register` (in `pnpm verify`)

The check covers the page files line by line, and every other API file one by one (T17-D34).

```
check:register: 5 page files, 21 lines exempt with a reason; 21 other files that aggregate, 21 named with a reason; 606 API files, 6 timers, 6 allowed with a reason
  exempt apps/api/src/modules/day-close/day-close.service.ts:437 one bill's own payments, to write its walk-out value: a write, not a page figure (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:41 the helper itself; every use of it is checked on its own line
  exempt apps/api/src/modules/stock/report-book.service.ts:420 one till's own movements on its own row (T17-D31: no measure keeps one till)
  exempt apps/api/src/modules/stock/report-book.service.ts:424 one till's own movements on its own row (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:432 one till's own movements on its own row (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:519 refunds on a waiter's own bills, a cut the register does not keep (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:992 a buying list for procurement, priced at cost; no page figure (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1090 staff meals at cost, its own list; no register measure yet (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1127 stock requests short at cost, its own list (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1255 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1277 a head count, not money (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1278 a head count, not money (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1284 a head count, not money (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1325 a head count, not money (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1327 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1328 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1389 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1394 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1414 events and reservations are not among the pages of T17 part 6 (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1425 a head count, not money (T17-D31)
  exempt apps/api/src/modules/stock/report-book.service.ts:1427 events and reservations are not among the pages of T17 part 6 (T17-D31)
  outside apps/api/src/modules/franchise-analytics/franchise-analytics.service.ts: the group pages (all branches, compare): not a page of part 6; moved to the register by T51, all branches and one branch
  outside apps/api/src/modules/franchise/franchise.service.ts: the group overview (budgets, stock across branches): T51, as above
  outside apps/api/src/modules/books/books-read.service.ts: the books: balances are sums of posted lines by rule (L1); the ledger is its own register, checked each night by books.nightly-check
  outside apps/api/src/modules/books/journal-door.ts: an entry must balance: debits = credits of one entry before it posts (a write rule)
  outside apps/api/src/modules/books/books-journals.service.ts: an entry must balance before it posts (a write rule)
  outside apps/api/src/common/money/bill.ts: the bill function: adds up one bill as it is written; the register reads what it wrote
  outside apps/api/src/modules/money-capture/money-capture.service.ts: one bill's give-back and reopen: what that bill has paid (a write rule)
  outside apps/api/src/modules/money-exceptions/money-exceptions.service.ts: a waiting payment never takes more than its bill has left (a write rule)
  outside apps/api/src/modules/orders/orders.service.ts: a bill closes itself when what is paid covers it (a write rule)
  outside apps/api/src/modules/receipts/receipts.service.ts: one receipt's VAT by rate, from that bill's own lines (the printed paper)
  outside apps/api/src/modules/accounts-payable/accounts-payable.service.ts: what is owed to suppliers: procurement, not a figure of the evening (L-runs)
  outside apps/api/src/modules/bank-rec/bank-rec.service.ts: a bank statement matched to the books: the books, not the evening
  outside apps/api/src/modules/budget/budget.service.ts: budgets: planned amounts, not facts of the evening
  outside apps/api/src/modules/budget/forecast.service.ts: a forecast from budgets and past months: not a figure of the evening
  outside apps/api/src/modules/stock/stores.service.ts: stock quantities on hand and usage: counts of stock, the stock run owns them
  outside apps/api/src/modules/stock/stock.service.ts: what a sale already put back into stock (a write rule)
  outside apps/api/src/modules/inventory/inventory.service.ts: stock quantities remaining: counts, not money
  outside apps/api/src/modules/alerts/source-signal.service.ts: stock remaining for a low-stock alert: a count, not money
  outside apps/api/src/modules/menu/menu-workspace.service.ts: units sold per item to rank the menu workspace: a count, not money
  outside apps/api/src/modules/events/events.service.ts: seats of an event: a count, not money
  outside apps/api/src/modules/hms-integration/hms-integration.service.ts: a sales feed for the hotel's system, outside the app; moved when the HMS link is rebuilt (not a page of part 6)
exit 0
```

The check has been seen red six ways: `part6_check_register_red.md`.
