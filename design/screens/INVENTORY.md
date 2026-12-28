# Inventory: every action a person can take on the web app today

Made by K3 part 4 (28 Dec 2026) on branch `k3/web-clean-up`. Rows come from the code first (every button, link, tab, tile and row with a handler in a file a page reaches, read with the TypeScript parser), then every page was opened once as its person on the demo venue (`apps/web/e2e/k3/inventory.spec.ts`) and what it drew was added. Drawings W1 to W4 are checked against this list: **Lost: 0** means every row here has a place in the new drawings.

How to read a row. **Says**: the words on the control, as seen on screen (or as written in the code, with … where the words come from data). **Does**: what pressing it does: the page it opens, the sheet or step it shows, or the call it sends. **Call**: the API call(s) behind it, read from the code (`:` stands for an id). **Right**: the right the API route asks for (read from the `@Permissions` line of the route in `apps/api`, read only), and the right that makes the screen show the control, where the code checks one. **Test**: a browser spec of the J1 run set that names this control, or "none". **Source**: "seen" rows were on screen when the page opened; "code only" rows sit behind a sheet, a step, a state or a right, and say which.

## Rows by person

| Person | Rows on their pages | Rows on shared screens they reach | Of all their rows, covered by a browser test |
|---|---|---|---|
| Waiter | 99 | 234 | 125 |
| Cashier | 95 | 214 | 124 |
| Supervisor | 143 | 240 | 146 |
| Kitchen (chef) | 27 | 10 | 15 |
| Bar (bartender) | 52 | 0 | 24 |
| Store | 38 | 25 | 28 |
| Accountant | 66 | 20 | 15 |
| Manager | 1275 | 219 | 181 |
| Owner | 72 | 15 | 29 |
| Signed out | 25 | 0 | 8 |
| **All** | **1892** | **284** (each written once) | **412** |

Pages opened as their person by the crawl: 118 of 122 (`_app` is not a page). Not opened by the crawl, rows from the code only: /kit (the kit gallery, a page for builders, not a person); /manager/approvals/[id] (opens only from a pending request on a phone; the venue had none pending when the crawl ran); /waiter/orders/[orderId] (an old address: opened as waiter1 and waiter2 by `e2e/k3/old-addresses.spec.ts`, it lands on the Floor with that order open); /waiter/orders/new (an old address: opened as waiter1 by `e2e/k3/old-addresses.spec.ts`, it lands on the Floor with the table chosen).

## Pages, as each person opened them

| Person | Page | Heading | Controls on screen | API calls while opening |
|---|---|---|---|---|
| Accountant | /accounting/reports/day | This page belongs to another role | 1 | 4 |
| Accountant | /accounting (lands on /accounting/today) | Today | 11 | 6 |
| Accountant | /accounting/today | Today | 11 | 6 |
| Accountant | /accounting/costs | Item costs | 28 | 6 |
| Accountant | /accounting/purchases | Purchases | 7 | 5 |
| Accountant | /accounting/stock-value | Stock value | 10 | 4 |
| Accountant | /accounting/reports | 14 reports | 21 | 3 |
| Accountant | /accounting/more | More | 13 | 2 |
| Bar (bartender) | /kitchen | Bar | 22 | 8 |
| Bar (bartender) | /kitchen/done | Bar | 10 | 4 |
| Bar (bartender) | /kitchen/sold-out | Bar | 8 | 4 |
| Cashier | /cashier (lands on /cashier/floor) | Floor | 22 | 9 |
| Cashier | /cashier/floor | Floor | 22 | 9 |
| Cashier | /cashier/receipts | Receipts | 12 | 4 |
| Cashier | /cashier/till | Till | 9 | 6 |
| Cashier | /cashier/me | Me | 11 | 8 |
| Cashier | /cashier/printing | Print queue | 9 | 3 |
| Cashier | /cashier/queue (lands on /cashier/floor) | Floor | 22 | 9 |
| Cashier | /cashier/floor + a table with an order | — | 84 | 10 |
| Kitchen (chef) | /kitchen | Kitchen | 27 | 8 |
| Kitchen (chef) | /kitchen/done | Kitchen | 10 | 4 |
| Kitchen (chef) | /kitchen/sold-out | Kitchen | 8 | 4 |
| Kitchen (chef) | /kitchen/store | Store | 10 | 6 |
| Manager | /manager/reports/day | Day report | 16 | 12 |
| Manager | /manager/staff/directory/: | Person | 9 | 6 |
| Manager | /manager (lands on /manager/overview) | Today · Mon 28 Dec | 14 | 11 |
| Manager | /manager/overview | Today · Mon 28 Dec | 14 | 11 |
| Manager | /manager/overview/close | Close Mon 28 Dec | 62 | 10 |
| Manager | /manager/operations (lands on /manager/operations/orders) | Orders | 33 | 2 |
| Manager | /manager/operations/floor | Floor | 22 | 9 |
| Manager | /manager/operations/orders | Orders | 33 | 2 |
| Manager | /manager/operations/reservations | Reservations | 14 | 2 |
| Manager | /manager/operations/tables (lands on /manager/operations/floor) | Floor | 22 | 9 |
| Manager | /manager/approvals | Waiting · 0 | 10 | 4 |
| Manager | /manager/menu | All food | 47 | 6 |
| Manager | /manager/stock | Stock on hand | 15 | 6 |
| Manager | /manager/stock/count | Start a count | 11 | 5 |
| Manager | /manager/stock/receive | Receive a delivery | 12 | 5 |
| Manager | /manager/stock/stores | Stores set-up | 17 | 6 |
| Manager | /manager/stock/to-buy | To buy | 10 | 5 |
| Manager | /manager/staff (lands on /manager/staff/directory) | People | 30 | 6 |
| Manager | /manager/staff/directory | People | 30 | 6 |
| Manager | /manager/staff/invitations | Invitations | 10 | 4 |
| Manager | /manager/staff/leave | Leave requests | 11 | 2 |
| Manager | /manager/staff/onboarding (lands on /manager/staff/directory) | People | 30 | 6 |
| Manager | /manager/staff/quick-pin (lands on /manager/staff/directory) | People | 30 | 6 |
| Manager | /manager/staff/shift-swaps | Shift swaps | 11 | 2 |
| Manager | /manager/reports | 24 reports | 33 | 4 |
| Manager | /manager/reports/catalog (lands on /manager/reports) | 24 reports | 33 | 4 |
| Manager | /manager/reports/runs | Report runs | 11 | 2 |
| Manager | /manager/reports/waste | Waste and sold out | 17 | 13 |
| Manager | /manager/settings | Limits | 19 | 9 |
| Manager | /manager/settings/general | Settings | 15 | 2 |
| Manager | /manager/settings/floor | Floor setup | 26 | 4 |
| Manager | /manager/me (lands on /manager/more) | More | 55 | 3 |
| Manager | /manager/more | More | 55 | 3 |
| Manager | /manager/accounting (lands on /manager/accounting/dashboard) | Accounting | 11 | 10 |
| Manager | /manager/accounting/dashboard | Accounting | 11 | 10 |
| Manager | /manager/accounting/journals | Journal entries | 11 | 2 |
| Manager | /manager/accounting/bank/accounts | Bank accounts | 8 | 2 |
| Manager | /manager/accounting/bank/reconciliation | Reconciliation | 9 | 2 |
| Manager | /manager/accounting/bank/statements | Bank statements | 9 | 2 |
| Manager | /manager/accounting/closing/fiscal-periods | Fiscal periods | 9 | 2 |
| Manager | /manager/accounting/closing/period-close-runs | Period close runs | 8 | 2 |
| Manager | /manager/accounting/configuration/chart-of-accounts | Chart of accounts | 9 | 2 |
| Manager | /manager/accounting/configuration/cost-centres | Cost centres | 9 | 2 |
| Manager | /manager/accounting/configuration/posting-source-maps | Posting source maps | 8 | 3 |
| Manager | /manager/accounting/configuration/tax-config | Tax configuration | 9 | 3 |
| Manager | /manager/accounting/customers/accounts | Accounts | 11 | 2 |
| Manager | /manager/accounting/customers/credit-notes | Credit notes | 11 | 2 |
| Manager | /manager/accounting/customers/invoices | Invoices | 11 | 2 |
| Manager | /manager/accounting/reporting/aged-payable | Aged payable | 11 | 2 |
| Manager | /manager/accounting/reporting/aged-receivable | Aged receivable | 12 | 2 |
| Manager | /manager/accounting/reporting/budgets | Budgets vs actuals | 9 | 4 |
| Manager | /manager/accounting/reporting/demand-calendar | Demand calendar | 9 | 2 |
| Manager | /manager/accounting/reporting/forecast | Forecast | 12 | 2 |
| Manager | /manager/accounting/review/audit-trail | Audit trail | 12 | 2 |
| Manager | /manager/accounting/review/posting-errors | Posting errors | 11 | 2 |
| Manager | /manager/accounting/review/posting-runs | Posting runs | 10 | 2 |
| Manager | /manager/accounting/vendors/bills | Bills | 11 | 2 |
| Manager | /manager/accounting/vendors/credit-notes | Credit notes | 11 | 2 |
| Manager | /manager/accounting/vendors/payments | Payments | 11 | 2 |
| Manager | /manager/accounting/vendors/recurring | Recurring profiles | 11 | 2 |
| Manager | /manager/accounting/vendors/reminders | Reminders | 11 | 2 |
| Manager | /manager/accounting/vendors/suppliers | Suppliers | 11 | 2 |
| Manager | /manager/menu/items/: | Marinated olives | 33 | 12 |
| Manager | /manager/operations/floor + a table with an order | — | 81 | 9 |
| Owner | /owner/reports/day | Day report | 16 | 13 |
| Owner | /owner/branches/: | Tapas Downtown | 10 | 11 |
| Owner | /owner (lands on /owner/today) | Today | 10 | 11 |
| Owner | /owner/today | Today | 10 | 11 |
| Owner | /owner/alerts | Alerts | 8 | 12 |
| Owner | /owner/branches | Branches | 9 | 11 |
| Owner | /owner/reports | 24 reports | 32 | 4 |
| Owner | /owner/more | More | 15 | 3 |
| Signed out | /login | Service terminal | 15 | 0 |
| Signed out | /owner/sign-in | Nimbus POS | 3 | 0 |
| Signed out | /owner/forgot-password | Nimbus POS | 2 | 0 |
| Signed out | /accounting/sign-in | Nimbus POS | 3 | 0 |
| Store | /store (lands on /store/requests) | Requests | 7 | 4 |
| Store | /store/stock | Stock | 9 | 4 |
| Store | /store/count | Count | 8 | 4 |
| Store | /store/receive | Receive | 7 | 4 |
| Store | /store/requests | Requests | 7 | 4 |
| Store | /store/to-buy | To buy | 8 | 5 |
| Store | /store/me | Me | 11 | 9 |
| Supervisor | /supervisor/floor | Floor | 23 | 13 |
| Supervisor | /supervisor/reservations | Reservations | 19 | 11 |
| Supervisor | /supervisor/approvals | Approvals | 10 | 9 |
| Supervisor | /supervisor/team | Team | 17 | 11 |
| Supervisor | /supervisor/me | Me | 12 | 11 |
| Supervisor | /supervisor/printing | Print queue | 10 | 8 |
| Supervisor | /supervisor/orders (lands on /supervisor/floor) | Floor | 23 | 13 |
| Supervisor | /supervisor/floor + a table with an order | — | 85 | 8 |
| Waiter | /waiter (lands on /waiter/floor) | Floor | 19 | 11 |
| Waiter | /waiter/floor | Floor | 19 | 11 |
| Waiter | /waiter/reservations | Reservations | 12 | 8 |
| Waiter | /waiter/ready | Ready | 16 | 4 |
| Waiter | /waiter/me | Me | 10 | 9 |
| Waiter | /waiter/orders (lands on /waiter/floor) | Floor | 19 | 11 |
| Waiter | /shift/start | Start of shift | 2 | 1 |
| Waiter | /pin/set | Tapas Downtown | 1 | 1 |
| Waiter | /lock | Tapas Downtown | 15 | 1 |
| Waiter | / (lands on /waiter/floor) | Floor | 19 | 11 |
| Waiter | /waiter/floor + a table with an order | — | 60 | 7 |

## Waiter

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /waiter | (the address itself) | opens /waiter/floor | — | — | e2e/k3/old-addresses.spec.ts | seen: opened as this person |
| /waiter/floor | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| /waiter/floor | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/ready/ReadyScreen.tsx:37 |
| /waiter/floor | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor | My tables · 6 | shows the "My tables · 6" tab | — | — | none | seen; not matched in the code |
| /waiter/floor | each operational table (6 on screen, e.g. M01, Ready, 2 ready · 2 h 11, You, 225,000, M04, Ready, 2 ready · 1 h 58, You, 110,000, M07, Ready, 2 ready · 1 h 04, You, 104,000) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /waiter/floor | Return to login | goes to "/login?reason=waiter_only" | — | — | none | code only, not on screen at load; components/waiter/shell/WaiterSessionGuard.tsx:46 |
| /waiter/floor | Close | runs handleCloseWorkspace (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if selectedTableId && !floorQuery.isLoading && !selectedTable && !floorQuery.isError; components/waiter/floor/WaiterFloorScreen.tsx:204 |
| /waiter/reservations | Arriving · 4 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:431 |
| /waiter/reservations | Seated · 2 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:432 |
| /waiter/reservations | 09:03 L. arrival, party of three 3 guests · V03 Late 35 min | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/reservations | 09:53 W. table request 4 guests · M04 Table still in use | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/reservations | 11:08 T. dinner 6 guests · V01 In 1 h 30 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/reservations | 11:38 T. enquiry 2 guests · T08 Not confirmed | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/reservations | Return to login | goes to "/login?reason=waiter_only" | — | — | none | code only, not on screen at load; components/waiter/shell/WaiterSessionGuard.tsx:46 |
| /waiter/ready | Return to login | goes to "/login?reason=waiter_only" | — | — | none | code only, not on screen at load; components/waiter/shell/WaiterSessionGuard.tsx:46 |
| /waiter/me | Return to login | goes to "/login?reason=waiter_only" | — | — | none | code only, not on screen at load; components/waiter/shell/WaiterSessionGuard.tsx:46 |
| /waiter/orders | (the address itself) | opens /waiter/floor | — | — | e2e/k3/old-addresses.spec.ts | seen: opened as this person |
| /shift/start | Start my shift (in the code: Starting… / Start my shift, the words come from data) | sends it | POST /api/shifts/open | pos:shift:open | none | seen; screens/lock/ShiftStartScreen.tsx:83 |
| /shift/start | Only look for now | runs: window.location.replace(home) | — | — | none | seen; screens/lock/ShiftStartScreen.tsx:86 |
| /pin/set | Back to the lock screen | goes to "/lock" | — | — | none | seen; screens/lock/SetPinScreen.tsx:142 |
| /pin/set | Sign in | goes to "/lock" | — | — | e2e/t8/shift.spec.ts, e2e/t8/t11-bends-chain.spec.ts (+6) | code only, not on screen at load; screens/lock/SetPinScreen.tsx:152 |
| /pin/set | Start over | setStep("first") | — | — | none | code only, not on screen at load; screens/lock/SetPinScreen.tsx:176 |
| /pin/set | Back to the lock screen | goes to "/lock" | — | — | none | code only, not on screen at load; screens/lock/SetPinScreen.tsx:188 |
| /lock | 1 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 2 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 3 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 4 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 5 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 6 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 7 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 8 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | 9 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | Clear the PIN | not read from the code | — | — | e2e/t8/shift.spec.ts | seen; not matched in the code |
| /lock | 0 | not read from the code | — | — | none | seen; not matched in the code |
| /lock | Delete one digit | not read from the code | — | — | none | seen; not matched in the code |
| /lock | Sign in (in the code: Checking… / Sign in, the words come from data) | sends it | GET /api/shifts/active | pos:shift:read | none | seen; screens/lock/LockScreen.tsx:106 |
| /lock | Forgot your PIN? | runs: setForgot(true) | — | — | e2e/k3/reader.spec.ts | seen; screens/lock/LockScreen.tsx:115 |
| /lock | Set your own PIN | goes to "/pin/set" | — | — | none | seen; screens/lock/LockScreen.tsx:118 |
| /lock | Set up this terminal | goes to "/login" | — | — | none | code only, not on screen at load: shown if !branchId; screens/lock/LockScreen.tsx:152 |
| / | (the address itself) | opens /waiter/floor | — | — | none | seen: opened as this person |
| every page with the bar (5 pages) | Nimbus POS, home | opens /waiter/floor | — | — | e2e/t1/floor.spec.ts, e2e/t1/reservations.spec.ts (+6) | seen; components/kit/TouchHeader.tsx:51 |
| /waiter/floor + a table with an order | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| every page with the bar (5 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| /waiter/floor + a table with an order | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/ready/ReadyScreen.tsx:37 |
| /waiter/floor + a table with an order | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | My tables · 6 | shows the "My tables · 6" tab | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Floor | not read from the code (its words are given as data or a prop) | — | — | e2e/order/actions.spec.ts, e2e/order/kept.spec.ts (+7) | seen; words written at screens/floor/FloorScreen.tsx:183 |
| /waiter/floor + a table with an order | Search the whole menu | not read from the code (its words are given as data or a prop) | — | — | e2e/order/evening.spec.ts, e2e/order/phone.spec.ts (+6) | seen; words written at screens/order/OrderScreen.tsx:1114 |
| /waiter/floor + a table with an order | Food | shows the "Food" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+2) | seen; not matched in the code |
| /waiter/floor + a table with an order | Drinks | shows the "Drinks" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+5) | seen; not matched in the code |
| /waiter/floor + a table with an order | 2 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | 3 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | 4 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | 5 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | 6 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Popular | not read from the code | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+3) | seen; not matched in the code |
| /waiter/floor + a table with an order | Tapas | not read from the code | — | — | e2e/t5/chains.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| /waiter/floor + a table with an order | Starters and soups | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Grill | not read from the code (its words are given as data or a prop) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | seen; words written at screens/ready/ReadyScreen.tsx:35 |
| /waiter/floor + a table with an order | Mains | not read from the code | — | — | e2e/order/data.spec.ts | seen; not matched in the code |
| /waiter/floor + a table with an order | Sides | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/kept.spec.ts (+4) | seen; not matched in the code |
| /waiter/floor + a table with an order | Desserts | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/ready/ReadyScreen.tsx:36 |
| /waiter/floor + a table with an order | Breakfast | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Marinated olives, 12,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Garden salad, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Grilled chicken salad, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Whole grilled tilapia, 52,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Fish and chips, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Beef stew with matooke, 38,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Chicken curry with rice, 36,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Goat curry with chapati, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Beef burger, 34,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Lamb burger, 40,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Club sandwich, 30,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Chocolate lava cake, 22,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Hummus with flatbread, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Garlic prawns, 32,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Patatas bravas, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Chicken wings with smoked paprika, 24,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Fried calamari, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Ham croquetas, 18,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Sirloin steak 300 g, 68,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | Fillet steak 250 g, 85,000 | not read from the code | — | — | none | seen; not matched in the code |
| /waiter/floor + a table with an order | 2 Cola, 8,000, not sent (in the code: …, …, …, the words come from data) | runs: onPick?.(m.key) | — | — | none | seen; components/kit/MeasureRow.tsx:36 |
| /waiter/floor + a table with an order | 1 Marinated olives, 12,000, not sent (in the code: …, …, …, the words come from data) | runs: onPick?.(m.key) | — | — | none | seen; components/kit/MeasureRow.tsx:36 |
| every page with the bar (5 pages) | Floor | opens /waiter/floor | — | — | e2e/t1/floor.spec.ts, e2e/t1/reservations.spec.ts (+12) | seen; words written at screens/floor/FloorScreen.tsx:183 |
| every page with the bar (5 pages) | Reservations | opens /waiter/reservations | — | — | e2e/t1/reservations.spec.ts, e2e/t1/sweep.spec.ts | seen; not matched in the code |
| every page with the bar (5 pages) | Ready, 10 | opens /waiter/ready | — | — | e2e/t1/sweep.spec.ts, e2e/t5/chains.spec.ts (+2) | seen; not matched in the code |
| every page with the bar (5 pages) | Me | opens /waiter/me | — | — | e2e/t1/me.spec.ts, e2e/t1/sweep.spec.ts (+2) | seen; not matched in the code |
| /waiter/floor + a table with an order | each operational table (6 on screen, e.g. M01, Ready, 2 ready · 2 h 11, You, 225,000, M04, Ready, 2 ready · 1 h 58, You, 110,000, M07, Ready, 2 ready · 1 h 04, You, 104,000) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /waiter/orders/[orderId] | Return to login | goes to "/login?reason=waiter_only" | — | — | none | code only, page not opened: components/waiter/shell/WaiterSessionGuard.tsx:46 |
| /waiter/orders/[orderId] | Go to Floor | goes to "/waiter/floor" | — | — | e2e/k3/old-addresses.spec.ts | code only, page not opened: components/waiter/orders/WaiterLegacyOrderRedirect.tsx:45 |
| /waiter/orders/[orderId] | Go to Floor | goes to "/waiter/floor" | — | — | e2e/k3/old-addresses.spec.ts | code only, page not opened: components/waiter/orders/WaiterLegacyOrderRedirect.tsx:57 |
| /waiter/orders/[orderId] | Go to Floor | goes to "/waiter/floor" | — | — | e2e/k3/old-addresses.spec.ts | code only, page not opened: components/waiter/orders/WaiterLegacyOrderRedirect.tsx:70 |

## Cashier

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /cashier | (the address itself) | opens /cashier/floor | — | — | e2e/t8/t11-bends-chain.spec.ts, e2e/k3/old-addresses.spec.ts | seen: opened as this person |
| /cashier/floor | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| /cashier/floor | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /cashier/floor | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor | Find bill | not read from the code (its words are given as data or a prop) | — | — | e2e/order/actions.spec.ts | seen; words written at components/cashier/floor/CashierFloorScreen.tsx:219 |
| /cashier/floor | each operational table (10 on screen, e.g. B01, Free, 2 seats, B02, Free, 2 seats, B03, Open, 12 min, Brian O., 75,000) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /cashier/floor | Return to login | goes to "/login?reason=cashier_only" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:46 |
| /cashier/floor | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:69 |
| /cashier/floor | Close | runs handleCloseWorkspace (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if invalidSelectedTable && !requestedOrderId; components/cashier/floor/CashierFloorScreen.tsx:200 |
| /cashier/floor | Close find bill | runs onClose (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/cashier/floor/CashierFindBillDialog.tsx:161 |
| /cashier/floor | Retry | runs: void listQuery.refetch() | — | — | none | code only, not on screen at load: shown if listQuery.isError; components/cashier/floor/CashierFindBillDialog.tsx:214 |
| /cashier/floor | … Takeaway … Opened … | runs: handleSelect(order) | — | — | none | code only, not on screen at load: shown if !resultList.length === 0 and !listQuery.isLoading and !listQuery.isError; components/cashier/floor/CashierFindBillDialog.tsx:246 |
| /cashier/receipts | Today · 4 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/receipts/ReceiptsScreen.tsx:304 |
| /cashier/receipts | Earlier | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts | seen; words written at screens/receipts/ReceiptsScreen.tsx:305 |
| /cashier/receipts | Bill 000004, M10, UGX 77,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/receipts | Bill 000003, B01, UGX 88,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/receipts | Bill 000002, T01, UGX 72,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/receipts | Bill 000001, M03, UGX 165,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/receipts | Return to login | goes to "/login?reason=cashier_only" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:46 |
| /cashier/receipts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:69 |
| /cashier/till | Drop to the safe | runs: { setFailure(null); setPending("safeDrop"); } | — | — | e2e/t1/receipts-till.spec.ts | seen; screens/till/TillScreen.tsx:283 |
| /cashier/till | Open the drawer | runs: { setFailure(null); setNoSaleWhy(""); setPending("noSale"); } | — | — | e2e/t8/t11-bends-chain.spec.ts, e2e/k3/reader.spec.ts | seen; screens/till/TillScreen.tsx:287 |
| /cashier/till | Count and close | runs: { setTried(true); if (!reconcile.canSubmit // !reconcile.value // !til | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/till.spec.ts (+2) | seen; screens/till/TillScreen.tsx:385 |
| /cashier/till | A supervisor signs here | runs: { setSignOff({ requestId: waitingReq.id, state: "waiting", limit: null | — | — | e2e/t8/till.spec.ts | code only, not on screen at load; screens/till/TillScreen.tsx:208 |
| /cashier/till | Cancel | runs: setPending(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if pending === "noSale" && tillId; screens/till/TillScreen.tsx:309 |
| /cashier/till | Saving… / Open the drawer | sends it | POST /api/tills/:/no-sale | pos:till:open | none | code only, not on screen at load: shown if pending === "noSale" && tillId; screens/till/TillScreen.tsx:311 |
| /cashier/till | A supervisor signs here | runs: setPinOpen(true) | — | — | e2e/t8/till.spec.ts | code only, not on screen at load: shown if signOff?.state === "waiting" && signOff.requestId and closed // !isOpen; screens/till/TillScreen.tsx:346 |
| /cashier/till | Open a new till | runs: { setSignOff(null); setClosed(null); setCounted(""); setVarianceReason | — | — | e2e/t1/receipts-till.spec.ts | code only, not on screen at load: shown if closed // !isOpen; screens/till/TillScreen.tsx:350 |
| /cashier/till | Keep it open | runs: setPending(null) | — | — | e2e/t1/receipts-till.spec.ts | code only, not on screen at load: shown if pending === "close" && tillId && reconcile.value; screens/till/TillScreen.tsx:421 |
| /cashier/till | Close the till | sends it | POST /api/tills/:/reconcile | pos:till:reconcile | e2e/t1/receipts-till.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if pending === "close" && tillId && reconcile.value; screens/till/TillScreen.tsx:424 |
| /cashier/till | Opening… / Open the till | sends it | POST /api/tills/open | pos:till:open | none | code only, not on screen at load; screens/till/TillScreen.tsx:559 |
| /cashier/till | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/till/TillScreen.tsx:587 |
| /cashier/till | Record the drop | sends it | POST /api/tills/:/safe-drop | pos:till:safe-drop | e2e/t1/receipts-till.spec.ts | code only, not on screen at load; screens/till/TillScreen.tsx:590 |
| /cashier/till | Return to login | goes to "/login?reason=cashier_only" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:46 |
| /cashier/till | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:69 |
| /cashier/me | Return to login | goes to "/login?reason=cashier_only" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:46 |
| /cashier/me | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:69 |
| /cashier/printing | Bills | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/printing/PrintQueueScreen.tsx:34 |
| /cashier/printing | Receipts | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/printing/PrintQueueScreen.tsx:34 |
| /cashier/printing | Return to login | goes to "/login?reason=cashier_only" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:46 |
| /cashier/printing | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/cashier/shell/CashierSessionGuard.tsx:69 |
| /cashier/queue | (the address itself) | opens /cashier/floor | — | — | e2e/k3/old-addresses.spec.ts | seen: opened as this person |
| every page with the bar (6 pages) | Nimbus POS, home | opens /cashier/floor | — | — | e2e/t1/sweep.spec.ts, e2e/order/actions.spec.ts (+4) | seen; components/kit/TouchHeader.tsx:51 |
| /cashier/floor + a table with an order | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| every page with the bar (6 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| /cashier/floor + a table with an order | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /cashier/floor + a table with an order | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Find bill | not read from the code (its words are given as data or a prop) | — | — | e2e/order/actions.spec.ts | seen; words written at components/cashier/floor/CashierFloorScreen.tsx:219 |
| /cashier/floor + a table with an order | Floor | not read from the code (its words are given as data or a prop) | — | — | e2e/order/actions.spec.ts, e2e/order/kept.spec.ts (+7) | seen; words written at screens/order/OrderScreen.tsx:1081 |
| /cashier/floor + a table with an order | Search the whole menu | not read from the code (its words are given as data or a prop) | — | — | e2e/order/evening.spec.ts, e2e/order/phone.spec.ts (+6) | seen; words written at screens/order/OrderScreen.tsx:1114 |
| /cashier/floor + a table with an order | Food | shows the "Food" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+2) | seen; not matched in the code |
| /cashier/floor + a table with an order | Drinks | shows the "Drinks" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+5) | seen; not matched in the code |
| /cashier/floor + a table with an order | 2 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | 3 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | 4 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | 5 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | 6 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Popular | not read from the code | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+3) | seen; not matched in the code |
| /cashier/floor + a table with an order | Tapas | not read from the code | — | — | e2e/t5/chains.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| /cashier/floor + a table with an order | Starters and soups | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Grill | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | seen; not matched in the code |
| /cashier/floor + a table with an order | Mains | not read from the code | — | — | e2e/order/data.spec.ts | seen; not matched in the code |
| /cashier/floor + a table with an order | Sides | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/kept.spec.ts (+4) | seen; not matched in the code |
| /cashier/floor + a table with an order | Desserts | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Breakfast | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Marinated olives, 12,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Garden salad, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Grilled chicken salad, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Whole grilled tilapia, 52,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Fish and chips, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Beef stew with matooke, 38,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Chicken curry with rice, 36,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Goat curry with chapati, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Beef burger, 34,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Lamb burger, 40,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Club sandwich, 30,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Chocolate lava cake, 22,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Hummus with flatbread, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Garlic prawns, 32,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Patatas bravas, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Chicken wings with smoked paprika, 24,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Fried calamari, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Ham croquetas, 18,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Sirloin steak 300 g, 68,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | Fillet steak 250 g, 85,000 | not read from the code | — | — | none | seen; not matched in the code |
| /cashier/floor + a table with an order | 4 House lager, Bottle 500 ml, 28,000, not sent (in the code: …, …, …, the words come from data) | runs: onPick?.(m.key) | — | — | none | seen; components/kit/MeasureRow.tsx:36 |
| every page with the bar (6 pages) | Floor | opens /cashier/floor | — | — | e2e/t1/sweep.spec.ts, e2e/order/actions.spec.ts (+10) | seen; words written at screens/order/OrderScreen.tsx:1081 |
| every page with the bar (6 pages) | Receipts | opens /cashier/receipts | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/sweep.spec.ts (+1) | seen; words written at screens/receipts/ReceiptsScreen.tsx:160 |
| every page with the bar (6 pages) | Till | opens /cashier/till | — | — | e2e/t1/left-out.spec.ts, e2e/t1/receipts-till.spec.ts (+6) | seen; not matched in the code |
| every page with the bar (6 pages) | Me | opens /cashier/me | — | — | e2e/t1/sweep.spec.ts | seen; not matched in the code |
| /cashier/floor + a table with an order | each operational table (32 on screen, e.g. M01, Ready, 2 ready · 2 h 11, Sanyu A., 225,000, M02, Free, 4 seats, M03, Free, 4 seats) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |

## Supervisor

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /supervisor/floor | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| /supervisor/floor | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /supervisor/floor | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor | Find order | not read from the code (its words are given as data or a prop) | — | — | e2e/order/kept.spec.ts | seen; words written at components/supervisor/floor/SupervisorFloorScreen.tsx:210 |
| /supervisor/floor | each operational table (10 on screen, e.g. B01, Free, 2 seats, B02, Free, 2 seats, B03, Open, 12 min, Brian O., 75,000) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /supervisor/floor | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/floor | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/floor | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/floor | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/floor | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/floor | Close | runs handleCloseWorkspace (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if invalidSelectedTable; components/supervisor/floor/SupervisorFloorScreen.tsx:191 |
| /supervisor/floor | Close find order | runs onClose (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/supervisor/floor/SupervisorFindOrderDialog.tsx:169 |
| /supervisor/floor | Retry | runs: void listQuery.refetch() | — | — | none | code only, not on screen at load: shown if listQuery.isError; components/supervisor/floor/SupervisorFindOrderDialog.tsx:218 |
| /supervisor/floor | … Takeaway … | runs: handleSelect(order) | — | — | e2e/t5/chains.spec.ts | code only, not on screen at load: shown if !resultList.length === 0 and !listQuery.isLoading and !listQuery.isError; components/supervisor/floor/SupervisorFindOrderDialog.tsx:250 |
| /supervisor/reservations | Arriving · 4 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:431 |
| /supervisor/reservations | Seated · 2 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:432 |
| /supervisor/reservations | Attention · 1 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:433 |
| /supervisor/reservations | History | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | seen; words written at screens/reservations/ReservationsScreen.tsx:65 |
| /supervisor/reservations | Previous day | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:458 |
| /supervisor/reservations | Today · 4 booked | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/reservations | Next day | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/reservations/ReservationsScreen.tsx:459 |
| /supervisor/reservations | 09:03 L. arrival, party of three 3 guests · V03 Late 35 min | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/reservations | 09:53 W. table request 4 guests · M04 Table still in use | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/reservations | 11:08 T. dinner 6 guests · V01 In 1 h 29 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/reservations | 11:38 T. enquiry 2 guests · T08 Not confirmed | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/reservations | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/reservations | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/reservations | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/reservations | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/reservations | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/approvals | Waiting · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/approvals/ApprovalsScreen.tsx:560 |
| /supervisor/approvals | Done today · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/approvals/ApprovalsScreen.tsx:561 |
| /supervisor/approvals | History | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | seen; words written at screens/approvals/ApprovalsScreen.tsx:465 |
| /supervisor/approvals | Decline | setSheet("decline") | — | — | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:355 |
| /supervisor/approvals | Approve the discount | sends it | POST /api/pos/discounts/:/approve | pos:discount:approve | e2e/t1/approvals.spec.ts, e2e/j1/section6.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:360 |
| /supervisor/approvals | Decline | setSheet("decline") | — | — | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:378 |
| /supervisor/approvals | Approve the leave | sends it | PATCH /api/hr/leave/:/review | pos:hr:leave:review | e2e/t1/approvals.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:383 |
| /supervisor/approvals | Decline the swap | setSheet("decline") | — | — | e2e/t1/approvals.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:402 |
| /supervisor/approvals | Acknowledge | sends it | PATCH /api/analytics/anomalies/:/acknowledge | pos:analytics:anomalies:acknowledge | none | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:421 |
| /supervisor/approvals | Mark resolved | setSheet("resolve") | — | — | e2e/t1/approvals.spec.ts | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:427 |
| /supervisor/approvals | Try again | runs: void qc.invalidateQueries({ queryKey: ["supervisor", "approvals"] }) | — | — | none | code only, not on screen at load: shown if loadError and !loading; screens/approvals/ApprovalsScreen.tsx:475 |
| /supervisor/approvals | … | setSheet("detail") | — | — | none | code only, not on screen at load: shown if view === "waiting" and !rows.length === 0 && (view !== "waiting" // reqs.length === 0) and !loadError; screens/approvals/ApprovalsScreen.tsx:492 |
| /supervisor/approvals | … | setSheet("detail") | — | — | none | code only, not on screen at load: shown if !rows.length === 0 && (view !== "waiting" // reqs.length === 0) and !loadError and !loading; screens/approvals/ApprovalsScreen.tsx:514 |
| /supervisor/approvals | Requests | runs: go({ view: k as View, id: null }) | — | — | none | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:553 |
| /supervisor/approvals | Newer | runs: setHistoryPage((p) => p - 1) | — | — | none | code only, not on screen at load: shown if view === "history"; screens/approvals/ApprovalsScreen.tsx:569 |
| /supervisor/approvals | Older | runs: setHistoryPage((p) => p + 1) | — | — | none | code only, not on screen at load: shown if view === "history"; screens/approvals/ApprovalsScreen.tsx:573 |
| /supervisor/approvals | Cancel | setSheet(wide.phone ? "detail" : null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:734 |
| /supervisor/approvals | … | sends it | POST /api/pos/discounts/:/reject, PATCH /api/hr/leave/:/review, PATCH /api/hr/shift-swaps/:/approve, PATCH /api/analytics/anomalies/:/resolve | pos:discount:approve, pos:hr:leave:review, pos:hr:shift-swaps:approve, pos:analytics:anomalies:acknowledge | none | code only, not on screen at load; screens/approvals/ApprovalsScreen.tsx:737 |
| /supervisor/approvals | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestPanel.tsx:162 |
| /supervisor/approvals | Answering… | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | none | code only, not on screen at load: shown if !mine; screens/approvals/RequestPanel.tsx:166 |
| /supervisor/approvals | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/approvals | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/approvals | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/approvals | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/approvals | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/team | On now · 7 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/team/TeamScreen.tsx:139 |
| /supervisor/team | Holding tables · 3 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/team/TeamScreen.tsx:141 |
| /supervisor/team | Everyone | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/team/TeamScreen.tsx:142 |
| /supervisor/team | BO Brian O. Waiter · on since 04:43 · 6 tables open · sold UGX 160,000 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | SA Sanyu A. Waiter · on since 04:38 · 6 tables open · sold UGX 242,000 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | GN Gloria N. Waiter · on since 05:38 · 5 tables open · sold UGX 0 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | EN Esther N. Chef · on since 04:08 · 0 tables open · sold UGX 0 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | JA Joan A. Bartender · on since 04:40 · 0 tables open · sold UGX 0 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | MA Mirembe A. Cashier · on since 04:33 · 0 tables open · sold UGX 0 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | PA Patience A. Supervisor · on since 04:28 · 0 tables open · sold UGX 0 today | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/team | Who | setViewPicked(k !== "now"); setView(k === "now" ? "tables" : (k as "tables" / "everyone")) | — | — | none | code only, not on screen at load; screens/team/TeamScreen.tsx:136 |
| /supervisor/team | … | runs: { setPerson(p.userId); setPicked([]); setTo(null); setNotice(null); } | — | — | none | code only, not on screen at load; screens/team/TeamScreen.tsx:153 |
| /supervisor/team | … | runs: setPicked((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [.. | — | — | none | code only, not on screen at load: shown if chosen.tables.length and chosen; screens/team/TeamScreen.tsx:180 |
| /supervisor/team | … | runs: setTo(p.userId) | — | — | none | code only, not on screen at load: shown if chosen.tables.length and chosen; screens/team/TeamScreen.tsx:186 |
| /supervisor/team | Moving… | sends it | POST /api/pos/orders/:/transfer-server | pos:order:transfer | none | code only, not on screen at load: shown if chosen.tables.length and chosen; screens/team/TeamScreen.tsx:193 |
| /supervisor/team | Back to the team | runs: setPerson(null) | — | — | none | code only, not on screen at load: shown if chosen and wide.phone; screens/team/TeamScreen.tsx:212 |
| /supervisor/team | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/team | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/team | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/team | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/team | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/me | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/me | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/me | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/me | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/me | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/printing | Bills | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/printing/PrintQueueScreen.tsx:34 |
| /supervisor/printing | Receipts | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/printing/PrintQueueScreen.tsx:34 |
| /supervisor/printing | Decline | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:126 |
| /supervisor/printing | Approve | sends it | POST /api/approval-requests/:/decide | signed in (no right named on the route) | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if !mine; screens/approvals/RequestsCard.tsx:129 |
| /supervisor/printing | Return to login | goes to "/login?reason=supervisor_only" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:55 |
| /supervisor/printing | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:78 |
| /supervisor/printing | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/supervisor/shell/SupervisorSessionGuard.tsx:101 |
| /supervisor/orders | (the address itself) | opens /supervisor/floor | — | — | e2e/k3/old-addresses.spec.ts | seen: opened as this person |
| every page with the bar (7 pages) | Nimbus POS, home | opens /supervisor/floor | — | — | e2e/t1/floor.spec.ts, e2e/t1/receipts-till.spec.ts (+10) | seen; components/kit/TouchHeader.tsx:51 |
| /supervisor/floor + a table with an order | Find a table | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/floor.spec.ts | seen; words written at screens/floor/FloorScreen.tsx:187 |
| every page with the bar (7 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| /supervisor/floor + a table with an order | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /supervisor/floor + a table with an order | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Find order | not read from the code (its words are given as data or a prop) | — | — | e2e/order/kept.spec.ts | seen; words written at components/supervisor/floor/SupervisorFloorScreen.tsx:210 |
| /supervisor/floor + a table with an order | Floor | not read from the code (its words are given as data or a prop) | — | — | e2e/order/actions.spec.ts, e2e/order/kept.spec.ts (+7) | seen; words written at screens/order/OrderScreen.tsx:1081 |
| /supervisor/floor + a table with an order | Search the whole menu | not read from the code (its words are given as data or a prop) | — | — | e2e/order/evening.spec.ts, e2e/order/phone.spec.ts (+6) | seen; words written at screens/order/OrderScreen.tsx:1114 |
| /supervisor/floor + a table with an order | Food | shows the "Food" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+2) | seen; not matched in the code |
| /supervisor/floor + a table with an order | Drinks | shows the "Drinks" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+5) | seen; not matched in the code |
| /supervisor/floor + a table with an order | 2 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | 3 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | 4 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | 5 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | 6 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Popular | not read from the code | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+3) | seen; not matched in the code |
| /supervisor/floor + a table with an order | Tapas | not read from the code | — | — | e2e/t5/chains.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| /supervisor/floor + a table with an order | Starters and soups | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Grill | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | seen; not matched in the code |
| /supervisor/floor + a table with an order | Mains | not read from the code | — | — | e2e/order/data.spec.ts | seen; not matched in the code |
| /supervisor/floor + a table with an order | Sides | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/kept.spec.ts (+4) | seen; not matched in the code |
| /supervisor/floor + a table with an order | Desserts | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Breakfast | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Marinated olives, 12,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Garden salad, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Grilled chicken salad, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Whole grilled tilapia, 52,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Fish and chips, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Beef stew with matooke, 38,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Chicken curry with rice, 36,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Goat curry with chapati, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Beef burger, 34,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Lamb burger, 40,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Club sandwich, 30,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Chocolate lava cake, 22,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Hummus with flatbread, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Garlic prawns, 32,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Patatas bravas, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Chicken wings with smoked paprika, 24,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Fried calamari, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Ham croquetas, 18,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Sirloin steak 300 g, 68,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | Fillet steak 250 g, 85,000 | not read from the code | — | — | none | seen; not matched in the code |
| /supervisor/floor + a table with an order | 4 House lager, Bottle 500 ml, 28,000, not sent (in the code: …, …, …, the words come from data) | runs: onPick?.(m.key) | — | — | none | seen; components/kit/MeasureRow.tsx:36 |
| every page with the bar (7 pages) | Floor | opens /supervisor/floor | — | — | e2e/t1/floor.spec.ts, e2e/t1/receipts-till.spec.ts (+16) | seen; words written at screens/order/OrderScreen.tsx:1081 |
| every page with the bar (7 pages) | Reservations | opens /supervisor/reservations | — | — | e2e/t1/reservations.spec.ts, e2e/t1/sweep.spec.ts (+2) | seen; not matched in the code |
| every page with the bar (7 pages) | Approvals | opens /supervisor/approvals | — | — | e2e/t1/approvals.spec.ts, e2e/t1/sweep.spec.ts (+6) | seen; not matched in the code |
| every page with the bar (7 pages) | Team | opens /supervisor/team | — | — | e2e/t8/supervisor.spec.ts | seen; not matched in the code |
| every page with the bar (7 pages) | Me | opens /supervisor/me | — | — | e2e/t1/sweep.spec.ts, e2e/t8/supervisor.spec.ts | seen; not matched in the code |
| /supervisor/floor + a table with an order | each operational table (32 on screen, e.g. M01, Ready, 2 ready · 2 h 11, Sanyu A., 225,000, M02, Free, 4 seats, M03, Free, 4 seats) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |

## Kitchen (chef)

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /kitchen | All stations 9 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/TicketsScreen.tsx:138 |
| /kitchen | Kitchen 8 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/TicketsScreen.tsx:113 |
| /kitchen | Cold kitchen 1 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/ready/ReadyScreen.tsx:34 |
| /kitchen | Remake | runs onRemake (given by the screen that holds it) | — | — | e2e/t8/chains.spec.ts | seen; screens/kitchen/TicketsScreen.tsx:64 |
| /kitchen | Ready | not read from the code (its words are given as data or a prop) | — | — | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts (+1) | seen; words written at screens/kitchen/TicketsScreen.tsx:69 |
| /kitchen/done | Last hour | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/DoneScreen.tsx:72 |
| /kitchen/done | Today | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+1) | seen; words written at screens/kitchen/DoneScreen.tsx:73 |
| /kitchen/done | T11 Done 09:01 · took 14 min Ready | not read from the code | — | — | none | seen; not matched in the code |
| /kitchen/done | M07 Done 08:52 · took 14 min Ready | not read from the code | — | — | none | seen; not matched in the code |
| /kitchen/sold-out | Out or low · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/SoldOutScreen.tsx:85 |
| /kitchen/sold-out | All 132 items | shows the "All 132 items" tab | — | — | none | seen; not matched in the code |
| every page with the bar (4 pages) | Nimbus POS, home | opens /kitchen | — | — | e2e/t5/chains.spec.ts, e2e/t5/sweep.spec.ts (+4) | seen; components/kit/TouchHeader.tsx:51 |
| every page with the bar (4 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| /kitchen/store | Low and out · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/store/KitchenStoreScreen.tsx:208 |
| /kitchen/store | Everything · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/store/KitchenStoreScreen.tsx:209 |
| /kitchen/store | Take out of stock | runs: { setNotice(null); setTakingOut(true); } | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+1) | seen; screens/store/KitchenStoreScreen.tsx:163 |
| /kitchen/store | Ask for 0 items | not read from the code | — | — | none | seen; not matched in the code |
| every page with the bar (4 pages) | Tickets, 9 | opens /kitchen | — | — | e2e/t5/chains.spec.ts, e2e/t5/sweep.spec.ts (+4) | seen; not matched in the code |
| every page with the bar (4 pages) | Done | opens /kitchen/done | — | — | e2e/t1/approvals.spec.ts, e2e/t5/kitchen.spec.ts (+2) | seen; not matched in the code |
| every page with the bar (4 pages) | Sold out | opens /kitchen/sold-out | — | — | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts (+6) | seen; not matched in the code |
| every page with the bar (4 pages) | Store | opens /kitchen/store | — | — | e2e/t5/kitchen.spec.ts, e2e/t8/chains.spec.ts (+4) | seen; words written at screens/store/KitchenStoreScreen.tsx:89 |
| /kitchen/store | Try again | runs: void q.refetch() | — | — | none | code only, not on screen at load; screens/store/KitchenStoreScreen.tsx:119 |
| /kitchen/store | Asking… / Ask for … items`} | sends it | POST /api/store-requests | pos:store:request | none | code only, not on screen at load: shown if canAsk; screens/store/KitchenStoreScreen.tsx:165 |
| /kitchen/store | Receive | runs: { setNotice(null); setReceiving(r); } | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+3) | code only, not on screen at load: shown if r.status === "ISSUED" && canAsk; screens/store/KitchenStoreScreen.tsx:189 |
| /kitchen/store | Which items | setView(k as "low" / "all") | — | — | e2e/t8/kitchen.spec.ts | code only, not on screen at load; screens/store/KitchenStoreScreen.tsx:202 |
| /kitchen/store | … | not read from the code | — | — | none | code only, not on screen at load; screens/store/KitchenStoreScreen.tsx:216 |
| /kitchen/store | Back to sign in | goes to "/login" | — | — | none | code only, not on screen at load; components/kitchen/KitchenShell.tsx:43 |

## Bar (bartender)

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /kitchen | Remake | runs onRemake (given by the screen that holds it) | — | — | e2e/t8/chains.spec.ts | seen; screens/kitchen/TicketsScreen.tsx:64 |
| /kitchen | Ready | not read from the code (its words are given as data or a prop) | — | — | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts (+1) | seen; words written at screens/kitchen/TicketsScreen.tsx:69 |
| /kitchen | Saving… | sends it | POST /api/kds/tickets/:/mark-ready | pos:kds:write | none | code only, not on screen at load; screens/kitchen/TicketsScreen.tsx:68 |
| /kitchen | All stations | runs: setStation(null) | — | — | e2e/t5/kitchen.spec.ts | code only, not on screen at load: shown if stations.length > 1; screens/kitchen/TicketsScreen.tsx:138 |
| /kitchen | … | runs: setStation(s) | — | — | none | code only, not on screen at load: shown if stations.length > 1; screens/kitchen/TicketsScreen.tsx:139 |
| /kitchen | Try again | runs: void q.refetch() | — | — | none | code only, not on screen at load: shown if q.isError; screens/kitchen/TicketsScreen.tsx:154 |
| /kitchen | … today | sends it | POST /api/menu/items/:/available, POST /api/menu/items/:/sold-out | pos:menu:availability:write | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+2) | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:144 |
| /kitchen | Not now | runs done (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:175 |
| /kitchen | Done… still out` : ""} | runs done (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:177 |
| /kitchen | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:213 |
| /kitchen | Saving… | sends it | POST /api/pos/orders/:/lines/:/remake | pos:stock:remake | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:215 |
| /kitchen | … … | runs: setLine(l) | — | — | none | code only, not on screen at load: shown if live.length > 1; screens/kitchen/KitchenExtras.tsx:227 |
| /kitchen | … | runs: setReason(r) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:235 |
| /kitchen | Back to sign in | goes to "/login" | — | — | none | code only, not on screen at load; components/kitchen/KitchenShell.tsx:43 |
| /kitchen/done | Last hour | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/DoneScreen.tsx:72 |
| /kitchen/done | Today | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+1) | seen; words written at screens/kitchen/DoneScreen.tsx:73 |
| /kitchen/done | T11 Done 09:01 · took 14 min Ready | not read from the code | — | — | none | seen; not matched in the code |
| /kitchen/done | M07 Done 08:52 · took 14 min Ready | not read from the code | — | — | none | seen; not matched in the code |
| /kitchen/done | When | runs: setSpan(k as "hour" / "today") | — | — | none | code only, not on screen at load; screens/kitchen/DoneScreen.tsx:67 |
| /kitchen/done | … | setOpen(t) | — | — | none | code only, not on screen at load: shown if !done.length === 0 and !!q.data; screens/kitchen/DoneScreen.tsx:87 |
| /kitchen/done | Close | setOpen(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if open; screens/kitchen/DoneScreen.tsx:106 |
| /kitchen/done | Bring back to Tickets | closes | POST /api/kds/tickets/:/recall | pos:kds:write | e2e/t5/kitchen.spec.ts | code only, not on screen at load: shown if open; screens/kitchen/DoneScreen.tsx:108 |
| /kitchen/done | Back to sign in | goes to "/login" | — | — | none | code only, not on screen at load; components/kitchen/KitchenShell.tsx:43 |
| every page with the bar (3 pages) | Nimbus POS, home | opens /kitchen | — | — | e2e/t5/chains.spec.ts, e2e/t5/sweep.spec.ts (+4) | seen; components/kit/TouchHeader.tsx:51 |
| every page with the bar (3 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| /kitchen/sold-out | Out or low · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/kitchen/SoldOutScreen.tsx:85 |
| /kitchen/sold-out | All 110 items | shows the "All 110 items" tab | — | — | none | seen; not matched in the code |
| every page with the bar (3 pages) | Tickets, 8 | opens /kitchen | — | — | e2e/t5/chains.spec.ts, e2e/t5/sweep.spec.ts (+4) | seen; not matched in the code |
| every page with the bar (3 pages) | Done | opens /kitchen/done | — | — | e2e/t1/approvals.spec.ts, e2e/t5/kitchen.spec.ts (+2) | seen; words written at screens/kitchen/KitchenExtras.tsx:177 |
| every page with the bar (3 pages) | Sold out | opens /kitchen/sold-out | — | — | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts (+6) | seen; words written at screens/kitchen/SoldOutScreen.tsx:59 |
| every page with the bar (3 pages) | Store | opens /kitchen/store | — | — | e2e/t5/kitchen.spec.ts, e2e/t8/chains.spec.ts (+4) | seen; not matched in the code |
| /kitchen/sold-out | Which items | setView(k as "out" / "all") | — | — | e2e/t8/kitchen.spec.ts | code only, not on screen at load; screens/kitchen/SoldOutScreen.tsx:80 |
| /kitchen/sold-out | Set a number | runs: { setSetting(i); setCount(a.state === "low" ? String(a.left) : ""); } | — | — | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts | code only, not on screen at load: shown if !listed.length === 0 and !!q.data; screens/kitchen/SoldOutScreen.tsx:124 |
| /kitchen/sold-out | We have it | sends it | POST /api/menu/items/:/we-have-it | pos:menu:availability:write | e2e/t8/t11-mince-chain.spec.ts | code only, not on screen at load: shown if fromStock and !listed.length === 0 and !!q.data; screens/kitchen/SoldOutScreen.tsx:128 |
| /kitchen/sold-out | Back on | sends it | POST /api/menu/items/:/available | pos:menu:availability:write | e2e/t5/chains.spec.ts, e2e/t5/kitchen.spec.ts (+2) | code only, not on screen at load: shown if a.state === "soldOut" and !fromStock and !listed.length === 0; screens/kitchen/SoldOutScreen.tsx:130 |
| /kitchen/sold-out | Mark sold out | sends it | POST /api/menu/items/:/sold-out | pos:menu:availability:write | e2e/t5/kitchen.spec.ts, e2e/t12/journeys.spec.ts (+1) | code only, not on screen at load: shown if !a.state === "soldOut" and !fromStock and !listed.length === 0; screens/kitchen/SoldOutScreen.tsx:132 |
| /kitchen/sold-out | Cancel | runs: setSetting(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if setting; screens/kitchen/SoldOutScreen.tsx:150 |
| /kitchen/sold-out | Set … left / Type a number | sends it | PUT /api/menu/items/:/left | pos:menu:availability:write | none | code only, not on screen at load: shown if setting; screens/kitchen/SoldOutScreen.tsx:152 |
| /kitchen/sold-out | … | runs: setCount(String(k)) | — | — | none | code only, not on screen at load: shown if setting; screens/kitchen/SoldOutScreen.tsx:160 |
| /kitchen/sold-out | Remake | runs onRemake (given by the screen that holds it) | — | — | e2e/t8/chains.spec.ts | code only, not on screen at load: shown if onRemake; screens/kitchen/TicketsScreen.tsx:64 |
| /kitchen/sold-out | Saving… | sends it | POST /api/kds/tickets/:/mark-ready | pos:kds:write | none | code only, not on screen at load; screens/kitchen/TicketsScreen.tsx:68 |
| /kitchen/sold-out | All stations | runs: setStation(null) | — | — | e2e/t5/kitchen.spec.ts | code only, not on screen at load: shown if stations.length > 1; screens/kitchen/TicketsScreen.tsx:138 |
| /kitchen/sold-out | … | runs: setStation(s) | — | — | none | code only, not on screen at load: shown if stations.length > 1; screens/kitchen/TicketsScreen.tsx:139 |
| /kitchen/sold-out | Try again | runs: void q.refetch() | — | — | none | code only, not on screen at load: shown if q.isError; screens/kitchen/TicketsScreen.tsx:154 |
| /kitchen/sold-out | … today | sends it | POST /api/menu/items/:/available, POST /api/menu/items/:/sold-out | pos:menu:availability:write | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+2) | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:144 |
| /kitchen/sold-out | Not now | runs done (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:175 |
| /kitchen/sold-out | Done… still out` : ""} | runs done (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:177 |
| /kitchen/sold-out | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:213 |
| /kitchen/sold-out | Saving… | sends it | POST /api/pos/orders/:/lines/:/remake | pos:stock:remake | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:215 |
| /kitchen/sold-out | … … | runs: setLine(l) | — | — | none | code only, not on screen at load: shown if live.length > 1; screens/kitchen/KitchenExtras.tsx:227 |
| /kitchen/sold-out | … | runs: setReason(r) | — | — | none | code only, not on screen at load; screens/kitchen/KitchenExtras.tsx:235 |
| /kitchen/sold-out | Back to sign in | goes to "/login" | — | — | none | code only, not on screen at load; components/kitchen/KitchenShell.tsx:43 |

## Store

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /store | (the address itself) | opens /store/requests | — | — | e2e/t8/chains.spec.ts, e2e/t8/t11-alerts-chain.spec.ts (+1) | seen: opened as this person |
| /store/stock | To buy | goes to "/store/to-buy" | — | — | e2e/k3/reader.spec.ts | seen; screens/store/StockScreen.tsx:113 |
| /store/stock | Take out of stock | runs: { setNotice(null); setTakingOut(true); } | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+1) | seen; screens/store/StockScreen.tsx:114 |
| /store/stock | … | runs: { setStoreId(s.id); setItemId(null); } | — | — | none | code only, not on screen at load: shown if stores.length > 1; screens/store/StockScreen.tsx:106 |
| /store/stock | … | runs: setItemId(l.inventoryItemId) | — | — | none | code only, not on screen at load; screens/store/StockScreen.tsx:126 |
| /store/stock | Back to the items | runs: setItemId(null) | — | — | e2e/t8/store.spec.ts | code only, not on screen at load: shown if item and wide.phone; screens/store/StockScreen.tsx:143 |
| /store/stock | Save the levels | sends it | PUT /api/stores/:/levels/: | pos:store:levels:write | e2e/t8/store.spec.ts | code only, not on screen at load: shown if canLevels; screens/store/StockScreen.tsx:188 |
| /store/stock | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |
| /store/count | Count the Main store (in the code: Count the …, the words come from data) | sends it (reader, 28 Dec: on the second run no store had loaded for store1, the button said "Count the store" and stayed disabled; on the first it sent the call and the API answered 400: a fault in the page or the venue data, listed in the report, not fixed here) | POST /api/stock-counts | pos:stock:count | none | seen; screens/store/CountScreen.tsx:151 |
| /store/count | … | runs: setStoreId(s.id) | — | — | none | code only, not on screen at load: shown if stores.length > 1 and !count; screens/store/CountScreen.tsx:143 |
| /store/count | Open count … and finish it / Open the count still open | sends it | GET /api/stock-counts/: | pos:stock:count | none | code only, not on screen at load: shown if openOne and !count; screens/store/CountScreen.tsx:149 |
| /store/count | … | runs: setPicked(id) | — | — | none | code only, not on screen at load: shown if !wide.phone and !!count; screens/store/CountScreen.tsx:167 |
| /store/count | Saving… | sends it | PUT /api/stock-counts/:/lines/:, GET /api/stock-counts/: | pos:stock:count | none | code only, not on screen at load: shown if current and !!count; screens/store/CountScreen.tsx:198 |
| /store/count | Close the count / Close the count · … not counted | closes | POST /api/stock-counts/:/close | pos:stock:count | none | code only, not on screen at load: shown if !!count; screens/store/CountScreen.tsx:206 |
| /store/count | … | runs: setPicked(id) | — | — | none | code only, not on screen at load: shown if wide.phone and !!count; screens/store/CountScreen.tsx:218 |
| /store/count | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |
| /store/receive | Receive another delivery | runs: setResult(null) | — | — | none | code only, not on screen at load: shown if result; screens/store/ReceiveScreen.tsx:80 |
| /store/receive | … | runs: { setLines((ls) => (ls.some((l) => l.item.inventoryItemId === i.invent | — | — | none | code only, not on screen at load: shown if found.length; screens/store/ReceiveScreen.tsx:91 |
| /store/receive | Saving… / Receive … lines`} | sends it | POST /api/deliveries | pos:delivery:receive | none | code only, not on screen at load: shown if lines.length; screens/store/ReceiveScreen.tsx:112 |
| /store/receive | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |
| /store/requests | Decline | runs: setDeclining(r) | — | — | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if canIssue; screens/store/RequestsScreen.tsx:62 |
| /store/requests | Issue | runs: setIssuing(r) | — | — | e2e/t8/chains.spec.ts | code only, not on screen at load: shown if canIssue; screens/store/RequestsScreen.tsx:63 |
| /store/requests | … | runs: setChosen(r.id) | — | — | none | code only, not on screen at load; screens/store/RequestsScreen.tsx:75 |
| /store/requests | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/store/RequestsScreen.tsx:168 |
| /store/requests | Issuing… | sends it | POST /api/store-requests/:/issue | pos:store:issue | none | code only, not on screen at load; screens/store/RequestsScreen.tsx:170 |
| /store/requests | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/store/RequestsScreen.tsx:220 |
| /store/requests | Decline | sends it | POST /api/store-requests/:/decline | pos:store:issue | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load; screens/store/RequestsScreen.tsx:222 |
| /store/requests | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |
| /store/to-buy | Back to Stock | goes to "/store/stock" | — | — | none | seen; screens/store/ToBuyScreen.tsx:35 |
| /store/to-buy | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |
| every page with the bar (6 pages) | Nimbus POS, home | opens /store/requests | — | — | none | seen; components/kit/TouchHeader.tsx:51 |
| every page with the bar (6 pages) | Lock the screen | runs onLock (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | seen; components/kit/TouchHeader.tsx:66 |
| every page with the bar (6 pages) | Requests | opens /store/requests | — | — | none | seen; not matched in the code |
| every page with the bar (6 pages) | Stock | opens /store/stock | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+3) | seen; not matched in the code |
| every page with the bar (5 pages) | Receive | opens /store/receive | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+3) | seen; not matched in the code |
| every page with the bar (6 pages) | Count | opens /store/count | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+7) | seen; not matched in the code |
| every page with the bar (6 pages) | Me | opens /store/me | — | — | none | seen; not matched in the code |
| /store/me | Back to sign in | goes to "/lock" | — | — | none | code only, not on screen at load; screens/store/StoreShell.tsx:37 |

## Accountant

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /accounting | (the address itself) | opens /accounting/today | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts | seen: opened as this person |
| /accounting/today | Stock value UGX 0 What the stores hold, at cost | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/today | No cost yet 149 of 149 items | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/today | Cost changed 0 On deliveries | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/today | 149 items with no cost yet Their recipes cost nothing until you set one | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/today | … | goes to `/accounting/costs?item=${ch.inventoryItemId}` | — | — | none | code only, not on screen at load: shown if !(changes.data?.data ?? []).length === 0 and !!items.query.data and !items.query.isError; screens/accountant/AccountantTodayScreen.tsx:76 |
| /accounting/costs | All 149 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/accountant/CostsScreen.tsx:147 |
| /accounting/costs | No cost yet 149 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/accountant/CostsScreen.tsx:25 |
| /accounting/costs | Cost changed 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/accountant/CostsScreen.tsx:25 |
| /accounting/costs | Margin under 30% 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/accountant/CostsScreen.tsx:25 |
| /accounting/costs | Dishes 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/accountant/CostsScreen.tsx:26 |
| /accounting/costs | Almonds | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Aromatic bitters | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Aubergines | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Avocados | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Bacon | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Baguette | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Basil pesto | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef fillet | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef mince | not read from the code | — | — | e2e/t8/chains.spec.ts, e2e/t8/t11-mince-chain.spec.ts | seen; not matched in the code |
| /accounting/costs | Beef rib-eye | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef rump | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef sirloin | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef stewing cuts | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef T-bone | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Beef tomahawk | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/costs | Show 15 more (in the code: Show … more, the words come from data) | setShownCount(shownCount + 15) | — | — | none | seen; screens/accountant/CostsScreen.tsx:60 |
| /accounting/costs | Saving… / Save cost | runs: void save() | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:129 |
| /accounting/costs | View | runs: go({ view: k === "all" ? undefined : k, item: undefined }) | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:137 |
| /accounting/costs | All | runs: go({ view: undefined, item: undefined }) | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:147 |
| /accounting/costs | No cost yet | runs: go({ view: "no-cost", item: undefined }) | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:148 |
| /accounting/costs | Cost changed | runs: go({ view: "changed", item: undefined }) | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:149 |
| /accounting/costs | Margin under 30% | runs: go({ view: "low-margin", item: undefined }) | — | — | none | code only, not on screen at load; screens/accountant/CostsScreen.tsx:150 |
| /accounting/costs | Dishes | runs: go({ view: "dishes", item: undefined }) | — | — | e2e/t12/journeys.spec.ts | code only, not on screen at load; screens/accountant/CostsScreen.tsx:151 |
| /accounting/costs | … | runs: d.rows[0] && go({ view: undefined, item: d.rows[0].inventoryItemId }) | — | — | none | code only, not on screen at load: shown if !dishList.length === 0 and phone; screens/accountant/CostsScreen.tsx:186 |
| /accounting/costs | … | runs: go({ item: i.id }) | — | — | none | code only, not on screen at load: shown if !list.length === 0; screens/accountant/CostsScreen.tsx:222 |
| /accounting/stock-value | Main store, UGX 0 | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/stock-value | All stores | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/StockScreen.tsx:123 |
| /accounting/stock-value | Main store | shows the "Main store" tab | — | — | none | seen; not matched in the code |
| /accounting/reports | Payments by method Cash, mobile money, card; pending and failed | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Refunds Money that went back | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Stock on hand What is in each store and what it is worth | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Stock movements Everything in and out for one item | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Count differences What the count found against the books | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Used against sold What the recipes say against what left the store | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Cost and margin Cost, price and margin per item; items with no cost | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Purchases What was bought, from whom, price changes | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Till report Float, cash in, out, counted and the difference | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Sold-out log What ran out, from when to when | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Low stock and to buy What to order now | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Requests Asked, issued, received, short; how long each took | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Waste by reason What we threw away, why, and what it cost | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/reports | Staff meals What staff ate and its cost | not read from the code | — | — | none | seen; not matched in the code |
| every page with the bar (6 pages) | Nimbus POS, Today | opens /accounting/today | — | — | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+1) | seen; components/kit/laptop/AppBar.tsx:56 |
| every page with the bar (6 pages) | Costs | opens /accounting/costs | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts (+1) | seen; not matched in the code |
| every page with the bar (6 pages) | Stock value | opens /accounting/stock-value | — | — | e2e/t10/journeys.spec.ts | seen; words written at screens/backoffice/MoreScreen.tsx:83 |
| every page with the bar (6 pages) | Purchases | opens /accounting/purchases | — | — | e2e/t10/journeys.spec.ts | seen; words written at screens/backoffice/MoreScreen.tsx:84 |
| every page with the bar (6 pages) | Reports | opens /accounting/reports | — | — | e2e/t10/journeys.spec.ts | seen; words written at screens/backoffice/MoreScreen.tsx:23 |
| every page with the bar (6 pages) | Alerts | opens /accounting/today | — | — | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+1) | seen; components/kit/laptop/AppBar.tsx:99 |
| every page with the bar (6 pages) | Samuel B., my account (in the code: …, my account, the words come from data) | opens /accounting/more | — | — | none | seen; components/kit/laptop/AppBar.tsx:115 |
| /accounting/more | Today Costs to set and costs that changed | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/more | Item costs What each ingredient and bottle costs | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/more | Stock value By store | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/more | Purchases Deliveries and their prices | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/more | Reports Stock and costs | not read from the code | — | — | none | seen; not matched in the code |
| /accounting/more | Sign out Samuel B. · Tapas Downtown | not read from the code | — | — | none | seen; not matched in the code |

## Manager

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /manager/reports/day | Reports › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports/day | Today | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+1) | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /manager/reports/day | Yesterday | not read from the code | — | — | e2e/t12/journeys.spec.ts | seen; not matched in the code |
| /manager/reports/day | This week | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/0-shots.spec.ts | seen; words written at screens/backoffice/ReportScreen.tsx:237 |
| /manager/reports/day | Last week | not read from the code | — | — | e2e/t12/0-shots.spec.ts | seen; not matched in the code |
| /manager/reports/day | This month | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /manager/staff/directory/: | Staff › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory/: | Finish on this till | runs: setOnTill(true) | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load: shown if pending and can; screens/manager/StaffScreen.tsx:112 |
| /manager/staff/directory/: | Starting… / Start a password reset | runs: void start() | — | — | none | code only, not on screen at load: shown if !pending and can; screens/manager/StaffScreen.tsx:114 |
| /manager/staff/directory/: | Open on this till | goes to "/pin/set" | — | — | e2e/t8/shift.spec.ts, e2e/t10/journeys.spec.ts (+2) | code only, not on screen at load: shown if code; screens/manager/StaffScreen.tsx:237 |
| /manager/staff/directory/: | Later | runs: setCode(null) | — | — | none | code only, not on screen at load: shown if code; screens/manager/StaffScreen.tsx:247 |
| /manager/staff/directory/: | Discard changes | runs: setEdit(null) | — | — | none | code only, not on screen at load: shown if edit; screens/manager/StaffScreen.tsx:272 |
| /manager/staff/directory/: | Save | runs: void saveDetails(person) | — | — | e2e/order/waiter.spec.ts, e2e/t5/chains.spec.ts (+8) | code only, not on screen at load: shown if edit; screens/manager/StaffScreen.tsx:273 |
| /manager/staff/directory/: | Send … a PIN reset / Let … choose a PIN | runs: void resetPin(person, Boolean(pin.pinExists)) | — | — | none | code only, not on screen at load: shown if pin?.eligibleForPin; screens/manager/StaffScreen.tsx:294 |
| /manager/staff/directory/: | Suspend | setActive(person) (reader, 28 Dec: pressing it sends PATCH /api/hr/employees/: and PATCH /api/hr/frontline-staff/:/quick-pin/disable; the scan saw only the status read) | GET /api/hr/frontline-staff/:/quick-pin-status | auth:quick-pin:read | e2e/t12/0-shots.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load: shown if person.status === "ACTIVE"; screens/manager/StaffScreen.tsx:313 |
| /manager/staff/directory/: | Make active again | setActive(person) | GET /api/hr/frontline-staff/:/quick-pin-status | auth:quick-pin:read | e2e/t12/0-shots.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load: shown if !person.status === "ACTIVE"; screens/manager/StaffScreen.tsx:315 |
| /manager/staff/directory/: | Cancel | runs: setAdding(false) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:334 |
| /manager/staff/directory/: | Adding… / Add as … | runs: void onboard() | — | — | none | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:335 |
| /manager/staff/directory/: | … | runs: setDraft({ ...draft, role: r.name }) | — | — | none | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:347 |
| /manager/staff/directory/: | Add a person | runs: { setSaid(null); setAdding(true); } | — | — | e2e/t10/journeys.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load; screens/manager/StaffScreen.tsx:357 |
| /manager/staff/directory/: | … | goes to `/manager/staff/directory/${e.id}` | — | — | none | code only, not on screen at load: shown if phone and !!people.data and !people.isError; screens/manager/StaffScreen.tsx:414 |
| /manager/staff/directory/: | Back to invitations / Back to the person | closes | — | — | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:112 |
| /manager/staff/directory/: | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:124 |
| /manager/staff/directory/: | Saving… / Save my password | sends it | POST /api/onboarding/invitations/:/accept-on-till, POST /api/hr/employees/:/credential-reset/complete-on-till | onboarding:invitation:write, auth:credential-reset:write | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:143 |
| /manager/staff/directory/: | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:144 |
| /manager | (the address itself) | opens /manager/overview | — | — | e2e/t8/shift.spec.ts, e2e/t8/t11-bends-chain.spec.ts (+7) | seen: opened as this person |
| /manager/overview | Day report so far | goes to "/manager/reports/day" | — | — | e2e/k3/reader.spec.ts | seen; screens/manager/TodayScreen.tsx:91 |
| /manager/overview | Close the day | goes to "/manager/overview/close" | — | — | e2e/t12/journeys.spec.ts | seen; screens/manager/TodayScreen.tsx:92 |
| /manager/overview | Paid today UGX 402,000 5 payments | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview | Open now 17 bills UGX 2,982,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview | Voids 0 UGX 0 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview | Discounts UGX 0 Today | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview/close | Today › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview/close | Close the day · 26 loose ends left | not read from the code | — | — | none | seen; not matched in the code |
| /manager/overview/close | Carry all 17 to tomorrow (in the code: Carry all … to tomorrow, the words come from data) | runs: void carryAll(ofKind) | — | — | none | seen; screens/manager/DayCloseScreen.tsx:362 |
| /manager/overview/close | Other ways | setSheet({ end: e, way: "choose" }) | — | — | e2e/t12/journeys.spec.ts | seen; screens/manager/DayCloseScreen.tsx:380 |
| /manager/overview/close | Carry to tomorrow | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/0-shots.spec.ts, e2e/t12/journeys.spec.ts | seen; words written at screens/manager/DayCloseScreen.tsx:37 |
| /manager/overview/close | Send it | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/journeys.spec.ts | seen; words written at screens/manager/DayCloseScreen.tsx:39 |
| /manager/overview/close | Remove it | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/journeys.spec.ts | seen; words written at screens/manager/DayCloseScreen.tsx:40 |
| /manager/overview/close | Count and close | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/till.spec.ts (+2) | seen; words written at screens/manager/DayCloseScreen.tsx:41 |
| /manager/overview/close | … | closes | — | — | none | code only, not on screen at load; screens/manager/DayCloseScreen.tsx:226 |
| /manager/overview/close | … | setSheet({ end: e, way: w }) | DELETE /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load; screens/manager/DayCloseScreen.tsx:245 |
| /manager/overview/close | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/manager/DayCloseScreen.tsx:274 |
| /manager/overview/close | Saving… | sends it | DELETE /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load; screens/manager/DayCloseScreen.tsx:275 |
| /manager/overview/close | Paid by | runs setMethod (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if way === "method"; screens/manager/DayCloseScreen.tsx:282 |
| /manager/overview/close | … | setSheet({ end: e, way: "choose" }) | — | — | none | code only, not on screen at load: shown if phone and !left === 0 and !!status.data; screens/manager/DayCloseScreen.tsx:348 |
| /manager/overview/close | … | setSheet({ end: e, way: "carry" }) | — | — | none | code only, not on screen at load: shown if e.kind === "OPEN_TABLE" && d.ways.length > 2 and !phone and !left === 0; screens/manager/DayCloseScreen.tsx:383 |
| /manager/overview/close | … | setSheet({ end: e, way: w }) | DELETE /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load: shown if !e.kind === "OPEN_TABLE" && d.ways.length > 2 and !phone and !left === 0; screens/manager/DayCloseScreen.tsx:389 |
| /manager/operations | (the address itself) | opens /manager/operations/orders | — | — | e2e/t8/t11-bends-chain.spec.ts, e2e/t10/journeys.spec.ts (+3) | seen: opened as this person |
| /manager/operations/floor | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /manager/operations/floor | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor | each operational table (10 on screen, e.g. B01, Free, 2 seats, B02, Free, 2 seats, B03, Open, 13 min, Brian O., 75,000) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /manager/operations/orders | Filter orders | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000021 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000020 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000019 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000018 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000017 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000016 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000015 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000014 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000013 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000012 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000011 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000010 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000009 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000008 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000007 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000006 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000005 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000004 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000003 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000002 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | ORD-000001 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/orders | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/operations/orders | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/operations/orders | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/operations/orders | Back to orders | runs onClose (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !order and !detailQuery.isLoading; components/manager/operations/ManagerOrderDetailPanel.tsx:140 |
| /manager/operations/orders | … | setTab(entry.key) | — | — | none | code only, not on screen at load: shown if !detailQuery.isError // !order and !detailQuery.isLoading; components/manager/operations/ManagerOrderDetailPanel.tsx:182 |
| /manager/operations/orders | Open source order | runs onSelectOrder (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if order.splitFromOrderId and !tab === "lines" and !detailQuery.isError // !order; components/manager/operations/ManagerOrderDetailPanel.tsx:215 |
| /manager/operations/orders | Open target order | runs onSelectOrder (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if order.mergedIntoOrderId and !tab === "lines" and !detailQuery.isError // !order; components/manager/operations/ManagerOrderDetailPanel.tsx:228 |
| /manager/operations/orders | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/operations/orders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/operations/orders | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/operations/orders | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/operations/orders | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/operations/orders | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/operations/orders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/operations/orders | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/operations/orders | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/operations/orders | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/operations/orders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/operations/orders | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/operations/orders | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/operations/orders | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/operations/orders | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/operations/orders | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/operations/reservations | Active | runs: patchQuery({ scope: option }) | — | — | none | seen; components/manager/operations/ManagerReservationsScreen.tsx:127 |
| /manager/operations/reservations | History | runs: patchQuery({ scope: option }) | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | seen; components/manager/operations/ManagerReservationsScreen.tsx:127 |
| /manager/operations/reservations | Filter reservations | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/operations/ManagerReservationsScreen.tsx:155 |
| /manager/operations/reservations | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/operations/reservations | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/operations/reservations | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/operations/reservations | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/operations/reservations | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/operations/reservations | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/operations/reservations | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/operations/reservations | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/operations/reservations | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/operations/reservations | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/operations/reservations | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/operations/reservations | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/operations/reservations | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/operations/reservations | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/operations/reservations | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/operations/reservations | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/operations/reservations | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/operations/reservations | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/operations/reservations | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/operations/tables | (the address itself) | opens /manager/operations/floor | — | — | e2e/order/actions.spec.ts | seen: opened as this person |
| /manager/approvals | Waiting · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/ApprovalsScreen.tsx:188 |
| /manager/approvals | Answered today · 0 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/ApprovalsScreen.tsx:189 |
| /manager/approvals | Decline | runs: answer(r, "DECLINE") | — | — | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, not on screen at load: shown if r && pending && !done; screens/manager/ApprovalsScreen.tsx:136 |
| /manager/approvals | Saving… | runs: answer(r, "APPROVE") | — | — | none | code only, not on screen at load: shown if r && pending && !done; screens/manager/ApprovalsScreen.tsx:139 |
| /manager/approvals | … | runs: open(x.id, phone) | — | — | none | code only, not on screen at load: shown if !list.length === 0; screens/manager/ApprovalsScreen.tsx:157 |
| /manager/approvals | Which requests | setView(k as View) | — | — | none | code only, not on screen at load; screens/manager/ApprovalsScreen.tsx:183 |
| /manager/menu | Menu › | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/kit/laptop/ControlPanel.tsx:8 |
| /manager/menu | New item | goes to "/manager/menu/items/new" | — | — | e2e/t10/journeys.spec.ts | seen; screens/manager/MenuListScreen.tsx:75 |
| /manager/menu | Food · 132 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/MenuListScreen.tsx:97 |
| /manager/menu | Drinks · 110 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/MenuListScreen.tsx:98 |
| /manager/menu | All · 132 (in the code: All · …, the words come from data) | runs: go({ group: "", state: "", q: "" }) | — | — | none | seen; screens/manager/MenuListScreen.tsx:150 |
| /manager/menu | Tapas · 36 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Starters and soups · 13 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Grill · 26 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Mains · 29 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Sides · 10 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Desserts · 10 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Breakfast · 8 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Sold out and low · 0 (in the code: Sold out and low · …, the words come from data) | runs: go({ state: SOLD_OUT, group: "", q: "" }) | — | — | none | seen; screens/manager/MenuListScreen.tsx:155 |
| /manager/menu | Marinated olives | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Roasted pepper and almond dip | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Tomato bread with garlic | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Cured beef carpaccio | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Smoked fish pâté | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Hummus with flatbread | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Beetroot and goat cheese bites | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Avocado and lime salsa | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Pickled vegetable board | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Cheese board for two | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Tuna tartare | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Chickpea and herb salad | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Garlic prawns | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Patatas bravas | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Chorizo-style sausage in red wine | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Grilled halloumi with honey | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Spiced lamb meatballs | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Chicken wings with smoked paprika | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Fried calamari | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Stuffed mushrooms | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Charred corn with lime butter | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Beef skewer bites | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Spinach and cheese parcels | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Pan-fried tilapia bites | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Pork belly cubes with glaze | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu | Show 25 more of 132 (in the code: Show … more of …, the words come from data) | runs: setLimit(limit + 25) | — | — | none | seen; screens/manager/MenuListScreen.tsx:60 |
| /manager/menu | Food or drinks | runs: go({ section: k, group: "", state: "", q: "" }) | — | — | none | code only, not on screen at load; screens/manager/MenuListScreen.tsx:91 |
| /manager/menu | New item | goes to "/manager/menu/items/new" | — | — | e2e/t10/journeys.spec.ts | code only, not on screen at load; screens/manager/MenuListScreen.tsx:106 |
| /manager/menu | … | runs: open(i.id) | — | — | none | code only, not on screen at load: shown if !items.length === 0; screens/manager/MenuListScreen.tsx:126 |
| /manager/menu | … · … | runs: go({ group: g.id, state: "", q: "" }) | — | — | none | code only, not on screen at load; screens/manager/MenuListScreen.tsx:152 |
| /manager/stock | Main store, UGX 0 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/stock | All stores | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/StockScreen.tsx:123 |
| /manager/stock | Main store | shows the "Main store" tab | — | — | none | seen; not matched in the code |
| /manager/stock/count | Main store | not read from the code | — | — | none | seen; not matched in the code |
| /manager/stock/count | Start the count | runs: void open() | — | — | e2e/t10/journeys.spec.ts | seen; screens/manager/StockActionsScreens.tsx:327 |
| /manager/stock/count | Order … item… ` : ""} | runs: void order() | — | — | none | code only, not on screen at load: shown if lines.length and !!toBuy.data and !toBuy.isError; screens/manager/StockActionsScreens.tsx:124 |
| /manager/stock/count | Receive another | runs: { setResult(null); setLines([{ key: `r${++seq}`, inventoryItemId: "",  | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:210 |
| /manager/stock/count | See stock | goes to "/manager/stock" | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:211 |
| /manager/stock/count | Add a line | runs: setLines([...lines, { key: `r${++seq}`, inventoryItemId: "", amount: " | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:237 |
| /manager/stock/count | Receiving… / Receive… ` : ""} | runs: void receive() | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:239 |
| /manager/stock/count | Closing… / Close the count | closes | — | — | none | code only, not on screen at load: shown if !closed; screens/manager/StockActionsScreens.tsx:428 |
| /manager/stock/receive | Choose an item Almonds · kg Aromatic bitters · L Aubergines · kg Avocados · piece Bacon · kg Baguett | not read from the code | — | — | none | seen; not matched in the code |
| /manager/stock/receive | Add a line | runs: setLines([...lines, { key: `r${++seq}`, inventoryItemId: "", amount: " | — | — | none | seen; screens/manager/StockActionsScreens.tsx:237 |
| /manager/stock/receive | Receive | not read from the code (its words are given as data or a prop) | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+3) | seen; words written at screens/manager/StockActionsScreens.tsx:191 |
| /manager/stock/receive | Order … item… ` : ""} | runs: void order() | — | — | none | code only, not on screen at load: shown if lines.length and !!toBuy.data and !toBuy.isError; screens/manager/StockActionsScreens.tsx:124 |
| /manager/stock/receive | Receive another | runs: { setResult(null); setLines([{ key: `r${++seq}`, inventoryItemId: "",  | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:210 |
| /manager/stock/receive | See stock | goes to "/manager/stock" | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:211 |
| /manager/stock/receive | Receiving… / Receive… ` : ""} | runs: void receive() | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:239 |
| /manager/stock/receive | Start the count | runs: void open() | — | — | e2e/t10/journeys.spec.ts | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:327 |
| /manager/stock/receive | Closing… / Close the count | closes | — | — | none | code only, not on screen at load: shown if !closed; screens/manager/StockActionsScreens.tsx:428 |
| /manager/stock/stores | Main store Main store · deliveries arrive here | not read from the code | — | — | none | seen; not matched in the code |
| /manager/stock/stores | New store | setSheet(true) | — | — | none | seen; screens/manager/StoresSetupScreen.tsx:71 |
| /manager/stock/stores | Main store | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/StoresSetupScreen.tsx:16 |
| /manager/stock/stores | Choose an item Almonds · kg Aromatic bitters · L Aubergines · kg Avocados · piece Bacon · kg Baguett | not read from the code | — | — | none | seen; not matched in the code |
| /manager/stock/stores | Save minimum and fill-to | runs: void run( { method: "PUT", path: `/api/stores/${chosen.id}/levels/${lv | — | — | none | seen; screens/manager/StoresSetupScreen.tsx:114 |
| /manager/stock/stores | … | goes to { pathname: router.pathname, query: { store: s.id } } | — | — | none | code only, not on screen at load; screens/manager/StoresSetupScreen.tsx:60 |
| /manager/stock/stores | Cancel | setSheet(false) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if sheet; screens/manager/StoresSetupScreen.tsx:190 |
| /manager/stock/stores | Add the store | setSheet(false) | — | — | none | code only, not on screen at load: shown if sheet; screens/manager/StoresSetupScreen.tsx:191 |
| /manager/stock/stores | Point store | runs: setKind("POINT") | — | — | none | code only, not on screen at load: shown if sheet; screens/manager/StoresSetupScreen.tsx:204 |
| /manager/stock/stores | Second store | runs: setKind("SECONDARY") | — | — | none | code only, not on screen at load: shown if sheet; screens/manager/StoresSetupScreen.tsx:205 |
| /manager/stock/to-buy | Set minimums | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/manager/StockActionsScreens.tsx:90 |
| /manager/stock/to-buy | Order … item… ` : ""} | runs: void order() | — | — | none | code only, not on screen at load: shown if lines.length and !!toBuy.data and !toBuy.isError; screens/manager/StockActionsScreens.tsx:124 |
| /manager/stock/to-buy | Receive another | runs: { setResult(null); setLines([{ key: `r${++seq}`, inventoryItemId: "",  | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:210 |
| /manager/stock/to-buy | See stock | goes to "/manager/stock" | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:211 |
| /manager/stock/to-buy | Add a line | runs: setLines([...lines, { key: `r${++seq}`, inventoryItemId: "", amount: " | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:237 |
| /manager/stock/to-buy | Receiving… / Receive… ` : ""} | runs: void receive() | — | — | none | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:239 |
| /manager/stock/to-buy | Start the count | runs: void open() | — | — | e2e/t10/journeys.spec.ts | code only, not on screen at load; screens/manager/StockActionsScreens.tsx:327 |
| /manager/stock/to-buy | Closing… / Close the count | closes | — | — | none | code only, not on screen at load: shown if !closed; screens/manager/StockActionsScreens.tsx:428 |
| /manager/staff | (the address itself) | opens /manager/staff/directory | — | — | e2e/t8/shift.spec.ts, e2e/t12/0-shots.spec.ts (+3) | seen: opened as this person |
| /manager/staff/directory | Add a person | runs: { setSaid(null); setAdding(true); } | — | — | e2e/t10/journeys.spec.ts, e2e/k3/reader.spec.ts | seen; screens/manager/StaffScreen.tsx:357 |
| /manager/staff/directory | Faith Nansubuga | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Samuel Byaruhanga | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Lydia Achieng | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Peter Wamala | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Winnie Kabasinguzi | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Martin Odongo | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Esther Namuli | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Kenneth Ssali | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Joan Akello | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Felix Tumwine | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Gloria Nabirye | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Brian Okello | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Sanyu Atwine | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Tobias Nkurunziza | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Mirembe Asiimwe | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Ivan Lukwago | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Patience Ayebare | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Nora Kaweesa | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Daudi Mwesigye | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Rehema Ochwo | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Amani Kisoboka | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/directory | Finish on this till | runs: setOnTill(true) | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load: shown if pending and can; screens/manager/StaffScreen.tsx:112 |
| /manager/staff/directory | Starting… / Start a password reset | runs: void start() | — | — | none | code only, not on screen at load: shown if !pending and can; screens/manager/StaffScreen.tsx:114 |
| /manager/staff/directory | Open on this till | goes to "/pin/set" | — | — | e2e/t8/shift.spec.ts, e2e/t10/journeys.spec.ts (+2) | code only, not on screen at load: shown if code; screens/manager/StaffScreen.tsx:237 |
| /manager/staff/directory | Later | runs: setCode(null) | — | — | none | code only, not on screen at load: shown if code; screens/manager/StaffScreen.tsx:247 |
| /manager/staff/directory | Discard changes | runs: setEdit(null) | — | — | none | code only, not on screen at load: shown if edit; screens/manager/StaffScreen.tsx:272 |
| /manager/staff/directory | Save | runs: void saveDetails(person) | — | — | e2e/order/waiter.spec.ts, e2e/t5/chains.spec.ts (+8) | code only, not on screen at load: shown if edit; screens/manager/StaffScreen.tsx:273 |
| /manager/staff/directory | Send … a PIN reset / Let … choose a PIN | runs: void resetPin(person, Boolean(pin.pinExists)) | — | — | none | code only, not on screen at load: shown if pin?.eligibleForPin; screens/manager/StaffScreen.tsx:294 |
| /manager/staff/directory | Suspend | setActive(person) (reader, 28 Dec: pressing it sends PATCH /api/hr/employees/: and PATCH /api/hr/frontline-staff/:/quick-pin/disable; the scan saw only the status read) | GET /api/hr/frontline-staff/:/quick-pin-status | auth:quick-pin:read | e2e/t12/0-shots.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load: shown if person.status === "ACTIVE"; screens/manager/StaffScreen.tsx:313 |
| /manager/staff/directory | Make active again | setActive(person) | GET /api/hr/frontline-staff/:/quick-pin-status | auth:quick-pin:read | e2e/t12/0-shots.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load: shown if !person.status === "ACTIVE"; screens/manager/StaffScreen.tsx:315 |
| /manager/staff/directory | Cancel | runs: setAdding(false) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:334 |
| /manager/staff/directory | Adding… / Add as … | runs: void onboard() | — | — | none | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:335 |
| /manager/staff/directory | … | runs: setDraft({ ...draft, role: r.name }) | — | — | none | code only, not on screen at load: shown if adding; screens/manager/StaffScreen.tsx:347 |
| /manager/staff/directory | … | goes to `/manager/staff/directory/${e.id}` | — | — | none | code only, not on screen at load: shown if phone and !!people.data and !people.isError; screens/manager/StaffScreen.tsx:414 |
| /manager/staff/directory | Back to invitations / Back to the person | closes | — | — | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:112 |
| /manager/staff/directory | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:124 |
| /manager/staff/directory | Saving… / Save my password | sends it | POST /api/onboarding/invitations/:/accept-on-till, POST /api/hr/employees/:/credential-reset/complete-on-till | onboarding:invitation:write, auth:credential-reset:write | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:143 |
| /manager/staff/directory | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:144 |
| /manager/staff/invitations | Staff › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/staff/invitations | Invite someone | runs: { setSaid(null); setInviting(true); } | — | — | e2e/j1/section6.spec.ts, e2e/k3/reader.spec.ts | seen; screens/manager/InvitationsScreen.tsx:195 |
| /manager/staff/invitations | Cancel | setOpen(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if live and open; screens/manager/InvitationsScreen.tsx:131 |
| /manager/staff/invitations | Open on this till | runs: openOnTill(open) | — | — | e2e/t8/shift.spec.ts, e2e/t10/journeys.spec.ts (+2) | code only, not on screen at load: shown if live and open; screens/manager/InvitationsScreen.tsx:132 |
| /manager/staff/invitations | Done | setOpen(null) | — | — | e2e/t1/approvals.spec.ts, e2e/t5/kitchen.spec.ts (+1) | code only, not on screen at load: shown if !live and open; screens/manager/InvitationsScreen.tsx:135 |
| /manager/staff/invitations | Send again | runs: void again(open) | — | — | none | code only, not on screen at load: shown if live and open; screens/manager/InvitationsScreen.tsx:146 |
| /manager/staff/invitations | Stop this invitation | runs: void stop(open) | — | — | none | code only, not on screen at load: shown if live and open; screens/manager/InvitationsScreen.tsx:148 |
| /manager/staff/invitations | Send again | runs: void again(open) | — | — | none | code only, not on screen at load: shown if open.status === "PENDING" and !live and open; screens/manager/InvitationsScreen.tsx:153 |
| /manager/staff/invitations | Cancel | runs: setInviting(false) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if inviting; screens/manager/InvitationsScreen.tsx:172 |
| /manager/staff/invitations | Inviting… / Invite as … | runs: void invite() | — | — | none | code only, not on screen at load: shown if inviting; screens/manager/InvitationsScreen.tsx:173 |
| /manager/staff/invitations | … | runs: setDraft({ ...draft, role: r }) | — | — | none | code only, not on screen at load: shown if inviting; screens/manager/InvitationsScreen.tsx:183 |
| /manager/staff/invitations | … | setOpen(i) | — | — | none | code only, not on screen at load: shown if phone and !rows.length === 0 and !!list.data; screens/manager/InvitationsScreen.tsx:228 |
| /manager/staff/invitations | Back to invitations / Back to the person | closes | — | — | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:112 |
| /manager/staff/invitations | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:124 |
| /manager/staff/invitations | Saving… / Save my password | sends it | POST /api/onboarding/invitations/:/accept-on-till, POST /api/hr/employees/:/credential-reset/complete-on-till | onboarding:invitation:write, auth:credential-reset:write | none | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:143 |
| /manager/staff/invitations | Give the screen back | closes | — | — | e2e/j1/section6.spec.ts | code only, not on screen at load; screens/manager/TillPasswordStep.tsx:144 |
| /manager/staff/leave | Filter leave requests | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/staff/ManagerLeaveReviewScreen.tsx:150 |
| /manager/staff/leave | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/staff/leave | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/staff/leave | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/staff/leave | Approve | runs: { setNotes(""); setPending("APPROVED"); } | — | — | e2e/t1/approvals.spec.ts, e2e/t10/journeys.spec.ts (+1) | code only, not on screen at load: shown if decidable and selected; components/manager/staff/ManagerLeaveReviewScreen.tsx:255 |
| /manager/staff/leave | Reject | runs: { setNotes(""); setPending("REJECTED"); } | — | — | none | code only, not on screen at load: shown if decidable and selected; components/manager/staff/ManagerLeaveReviewScreen.tsx:265 |
| /manager/staff/leave | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/staff/leave | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/staff/leave | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/staff/leave | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/staff/leave | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/staff/leave | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/staff/leave | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/staff/leave | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/staff/leave | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/staff/leave | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/staff/leave | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/staff/leave | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/staff/leave | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/staff/leave | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/staff/leave | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/staff/leave | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/staff/leave | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/staff/leave | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/staff/leave | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/staff/onboarding | (the address itself) | opens /manager/staff/directory | — | — | none | seen: opened as this person |
| /manager/staff/quick-pin | (the address itself) | opens /manager/staff/directory | — | — | none | seen: opened as this person |
| /manager/staff/shift-swaps | Filter shift swaps | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/staff/ManagerShiftSwapReviewScreen.tsx:134 |
| /manager/staff/shift-swaps | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/staff/shift-swaps | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/staff/shift-swaps | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/staff/shift-swaps | Decline swap | runs: { setNotes(""); setConfirmOpen(true); } | — | — | none | code only, not on screen at load: shown if decidable and selected; components/manager/staff/ManagerShiftSwapReviewScreen.tsx:238 |
| /manager/staff/shift-swaps | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/staff/shift-swaps | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/staff/shift-swaps | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/staff/shift-swaps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/staff/shift-swaps | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/staff/shift-swaps | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/staff/shift-swaps | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/staff/shift-swaps | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/staff/shift-swaps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/staff/shift-swaps | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/staff/shift-swaps | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/staff/shift-swaps | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/staff/shift-swaps | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/staff/shift-swaps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/staff/shift-swaps | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/staff/shift-swaps | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/staff/shift-swaps | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/staff/shift-swaps | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/staff/shift-swaps | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/reports | Day report What we sold, how it was paid, what went wrong | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Till report Float, cash in, out, counted and the difference | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Sales by item and group What sells, what does not | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Sales by hour When we are busy | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Sales by waiter Who sold what; tables and the usual bill | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Payments by method Cash, mobile money, card; pending and failed | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Voids What was voided, by whom, why, made or not | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Discounts and on the house Who gave what away, and why | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Refunds Money that went back | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Exceptions Price changes, open items, no-sale openings, walk-outs | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Approvals log Who asked, who answered, how long it took | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Ticket times How long food and drinks take; how many late | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Sold-out log What ran out, from when to when | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Stock on hand What is in each store and what it is worth | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Low stock and to buy What to order now | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Requests Asked, issued, received, short; how long each took | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Waste by reason What we threw away, why, and what it cost | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Staff meals What staff ate and its cost | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Count differences What the count found against the books | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Used against sold What the recipes say against what left the store | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Cost and margin Cost, price and margin per item; items with no cost | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Bookings Seated, no-shows, cancelled, deposits | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Stock movements Everything in and out for one item | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports | Purchases What was bought, from whom, price changes | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports/catalog | (the address itself) | opens /manager/reports | — | — | none | seen: opened as this person |
| /manager/reports/runs | Filter report runs | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/reports/ManagerReportRunsScreen.tsx:202 |
| /manager/reports/runs | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/reports/runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/reports/runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/reports/runs | Retry | runs: void detailQuery.refetch() | — | — | none | code only, not on screen at load: shown if detailQuery.isError and !detailQuery.isLoading; components/manager/reports/ManagerReportRunsScreen.tsx:156 |
| /manager/reports/runs | Preparing CSV… / Download CSV | sends it | POST /api/reports/export | pos:reports:exports:read | none | code only, not on screen at load: shown if run.status === "COMPLETED"; components/manager/reports/ManagerReportSummaryPanel.tsx:103 |
| /manager/reports/runs | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/reports/runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/reports/runs | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/reports/runs | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/reports/runs | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/reports/runs | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/reports/runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/reports/runs | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/reports/runs | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/reports/runs | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/reports/runs | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/reports/runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/reports/runs | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/reports/runs | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/reports/runs | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/reports/runs | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/reports/runs | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| every page with the bar (5 pages) | Stock › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports/waste | Reports › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/reports/waste | Today | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+1) | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /manager/reports/waste | Yesterday | not read from the code | — | — | e2e/t12/journeys.spec.ts | seen; not matched in the code |
| /manager/reports/waste | This week | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/0-shots.spec.ts | seen; words written at screens/backoffice/ReportScreen.tsx:237 |
| /manager/reports/waste | Last week | not read from the code | — | — | e2e/t12/0-shots.spec.ts | seen; not matched in the code |
| /manager/reports/waste | This month | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /manager/settings | Discard changes | runs: { setForm(null); setSaid(null); } | — | — | none | seen; screens/manager/SettingsScreen.tsx:382 |
| /manager/settings | Save | not read from the code (its words are given as data or a prop) | — | — | e2e/order/waiter.spec.ts, e2e/t5/chains.spec.ts (+8) | seen; words written at screens/manager/SettingsScreen.tsx:379 |
| /manager/settings | Areas and tables 4 areas · 64 tables | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Stations and late times 4 stations | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Limits Caps, PINs and differences | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | The business day Ends at 05:00 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Sold out from stock Warn for the venue | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Service charge and tips No service charge · tips off | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Happy hours 0 set | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Stores 1 store | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Tax, currency and receipts VAT, rounding, exchange rates | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings | Areas and tables | goes to "/manager/settings/floor" | — | — | none | code only, not on screen at load; screens/manager/SettingsScreen.tsx:202 |
| /manager/settings | … | runs: go(p.key) | — | — | none | code only, not on screen at load; screens/manager/SettingsScreen.tsx:204 |
| /manager/settings | Stores | goes to "/manager/stock/stores" | — | — | e2e/t8/chains.spec.ts, e2e/t8/store.spec.ts (+1) | code only, not on screen at load; screens/manager/SettingsScreen.tsx:206 |
| /manager/settings | Tax, currency and receipts | goes to "/manager/settings/general" | — | — | none | code only, not on screen at load; screens/manager/SettingsScreen.tsx:207 |
| /manager/settings | Sold out from stock, for the venue | runs: set("mode", k) | — | — | e2e/t12/journeys.spec.ts | code only, not on screen at load; screens/manager/SettingsScreen.tsx:273 |
| /manager/settings | Tips at payment | runs: set("tips", k) | — | — | e2e/t12/journeys.spec.ts | code only, not on screen at load; screens/manager/SettingsScreen.tsx:317 |
| /manager/settings | … | runs: setHh({ ...hh, days: hh.days.includes(i) ? hh.days.filter((x) => x !== | — | — | none | code only, not on screen at load; screens/manager/SettingsScreen.tsx:350 |
| /manager/settings | Saving… | runs: void save() | — | — | none | code only, not on screen at load; screens/manager/SettingsScreen.tsx:383 |
| /manager/settings/general | Currency | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/general | Tax & VAT | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/settings/ManagerTaxMatrixSection.tsx:67 |
| /manager/settings/general | Rounding | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/general | Approval thresholds | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/general | Reservations & receipts | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/general | Attendance & inventory | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/general | Exchange rates | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/settings/ManagerExchangeRatesSection.tsx:29 |
| /manager/settings/general | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/settings/general | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/settings/general | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/settings/general | Discard | runs onDiscard (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if isDirty; components/manager/settings/ManagerSettingsSectionCard.tsx:56 |
| /manager/settings/general | Saving… / Save | runs onSave (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if isDirty; components/manager/settings/ManagerSettingsSectionCard.tsx:59 |
| /manager/settings/general | Remove | runs: setDraft((current) => ({ ...current, categories: current.categories.fi | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load; components/manager/settings/ManagerTaxMatrixSection.tsx:141 |
| /manager/settings/general | Add category | runs: setDraft((current) => ({ ...current, categories: [...current.categorie | — | — | none | code only, not on screen at load; components/manager/settings/ManagerTaxMatrixSection.tsx:155 |
| /manager/settings/general | … | runs: selectSection(section.key) | — | — | none | code only, not on screen at load; components/manager/settings/ManagerSettingsScreen.tsx:105 |
| /manager/settings/general | Adding… / Add rate | runs: { resetCreate(); create({ baseCurrencyCode: draft.baseCurrencyCode.tri | — | — | none | code only, not on screen at load; components/manager/settings/ManagerExchangeRatesSection.tsx:118 |
| /manager/settings/general | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/settings/general | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/settings/general | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/settings/general | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/settings/general | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/settings/general | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/settings/general | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/settings/general | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/settings/general | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/settings/general | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/settings/general | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/settings/general | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/settings/general | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/settings/general | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/settings/general | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/settings/general | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/settings/general | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/settings/general | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/settings/general | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/settings/floor | Settings › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/floor | New area | setSheet({ kind: "area" }) | — | — | none | seen; screens/manager/FloorSetupScreen.tsx:207 |
| /manager/settings/floor | Bar 10 tables | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/floor | Main hall 32 tables | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/floor | Terrace 16 tables | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/floor | VIP 6 tables | not read from the code | — | — | none | seen; not matched in the code |
| /manager/settings/floor | Add tables | setSheet({ kind: "add" }) | — | — | e2e/t10/journeys.spec.ts | seen; screens/manager/FloorSetupScreen.tsx:175 |
| /manager/settings/floor | Table B01, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B02, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B03, 3 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B04, 4 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B05, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B06, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B07, 3 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B08, 4 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B09, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Table B10, 2 seats (in the code: Table …, …, the words come from data) | setSheet({ kind: "table", table: t }) | — | — | none | seen; components/kit/laptop/SetupTile.tsx:10 |
| /manager/settings/floor | Put this area away | runs: void run({ method: "POST", path: `/api/areas/${area.id}/put-away` }, ` | — | — | none | seen; screens/manager/FloorSetupScreen.tsx:191 |
| /manager/settings/floor | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:76 |
| /manager/settings/floor | Adding… / Add … tables | runs: void run({ method: "POST", path: `/api/areas/${area.id}/tables`, body: | — | — | none | code only, not on screen at load: shown if sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:77 |
| /manager/settings/floor | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if sheet?.kind === "area" and !sheet?.kind === "table" and !sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:126 |
| /manager/settings/floor | Add the area | runs: void run({ method: "POST", path: "/api/areas", body: { name: areaName. | — | — | none | code only, not on screen at load: shown if sheet?.kind === "area" and !sheet?.kind === "table" and !sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:127 |
| /manager/settings/floor | Tables | runs: setAreaKind("TABLES") | — | — | none | code only, not on screen at load: shown if sheet?.kind === "area" and !sheet?.kind === "table" and !sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:140 |
| /manager/settings/floor | Tabs | runs: setAreaKind("TABS") | — | — | e2e/t1/floor.spec.ts, e2e/t5/chains.spec.ts (+2) | code only, not on screen at load: shown if sheet?.kind === "area" and !sheet?.kind === "table" and !sheet?.kind === "add" && area; screens/manager/FloorSetupScreen.tsx:141 |
| /manager/settings/floor | … | runs: chooseArea(a.id) | — | — | none | code only, not on screen at load; screens/manager/FloorSetupScreen.tsx:154 |
| /manager/settings/floor | … | setSheet({ kind: "table", table: t }) | — | — | none | code only, not on screen at load: shown if !tables.length === 0 and !area.kind === "TABS" and !!area; screens/manager/FloorSetupScreen.tsx:187 |
| /manager/settings/floor | New area | setSheet({ kind: "area" }) | — | — | none | code only, not on screen at load: shown if phone and !!areas.data and !areas.isError; screens/manager/FloorSetupScreen.tsx:224 |
| /manager/settings/floor | Put away | runs onPutAway (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/manager/FloorSetupScreen.tsx:250 |
| /manager/settings/floor | Save · … seats | runs onSeats (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/manager/FloorSetupScreen.tsx:251 |
| /manager/me | (the address itself) | opens /manager/more | — | — | e2e/t12/0-shots.spec.ts, e2e/t12/journeys.spec.ts | seen: opened as this person |
| /manager/more | Today Sales so far and what needs you | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Approvals Requests waiting for a manager | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Reports Sales, stock and voids | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Menu Items, prices, recipes and what is sold out | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Staff People, roles and PINs | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Stock on hand What each store holds and what it is worth | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | To buy Below minimum, with an order to fill | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Receive a delivery Line by line, with its price | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Counts Count a store; a big difference needs your note | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Stores Main store, point stores, which station takes from which | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Item costs What each ingredient and bottle costs | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Areas and tables Add tables, put away, change seats | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Settings Limits, stations and late times | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Orders Every order today, open and closed | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Bookings Today and coming up | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Leave Requests to review | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Shift swaps Requests to answer | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Invite a manager or accountant By email | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Dashboard Accounting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Invoices Customers | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Customer accounts Customers | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Credit notes Customers | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Bills Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Payments Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Credit notes Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Suppliers Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Recurring profiles Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Payment reminders Vendors | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Bank accounts Bank | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Bank statements Bank | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Reconciliation Bank | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Journal entries Accounting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Fiscal periods Accounting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Period close runs Accounting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Posting runs Review | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Posting errors Review | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Audit trail Review | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Aged receivable Reporting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Aged payable Reporting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Budgets vs actuals Reporting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Demand calendar Reporting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Forecast Reporting | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Chart of accounts Configuration | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Cost centres Configuration | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Posting source maps Configuration | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Tax configuration Configuration | not read from the code | — | — | none | seen; not matched in the code |
| /manager/more | Sign out Daudi M. · Tapas Downtown | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting | (the address itself) | opens /manager/accounting/dashboard | — | — | none | seen: opened as this person |
| /manager/accounting/dashboard | 0 | opens /manager/accounting/journals | — | — | e2e/k3/reader.spec.ts | seen; not matched in the code |
| /manager/accounting/dashboard | 0 | opens /manager/accounting/review/posting-runs | — | — | none | seen; not matched in the code |
| /manager/accounting/dashboard | 0 | opens /manager/accounting/review/posting-errors | — | — | none | seen; not matched in the code |
| /manager/accounting/dashboard | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/dashboard | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/dashboard | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/dashboard | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/dashboard | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/dashboard | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/dashboard | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/dashboard | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/dashboard | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/dashboard | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/dashboard | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/dashboard | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/dashboard | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/dashboard | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/dashboard | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/dashboard | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/dashboard | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/dashboard | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/dashboard | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/dashboard | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/dashboard | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/dashboard | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/dashboard | … | opens … | — | — | none | code only, not on screen at load: shown if row.href; components/manager/dashboard/ManagerDashboardCard.tsx:218 |
| /manager/accounting/dashboard | … | opens … | — | — | none | code only, not on screen at load; components/manager/dashboard/ManagerDashboardCard.tsx:254 |
| /manager/accounting/dashboard | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:55 |
| /manager/accounting/dashboard | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:111 |
| /manager/accounting/journals | Filter journal entries | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/core/JournalsScreen.tsx:157 |
| /manager/accounting/journals | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/journals | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/journals | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/journals | Back to journal entries | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !journal and !detailQuery.isLoading; components/manager/accounting/core/JournalsScreen.tsx:267 |
| /manager/accounting/journals | Back to journal entries | opens … | — | — | none | code only, not on screen at load: shown if !readableHere and !detailQuery.isError // !journal and !detailQuery.isLoading; components/manager/accounting/core/JournalsScreen.tsx:275 |
| /manager/accounting/journals | … | opens …?journalId=… | — | — | none | code only, not on screen at load: shown if journal.reversedFrom and journal.reversedFrom // journal.reversalEntry and !!readableHere; components/manager/accounting/core/JournalsScreen.tsx:318 |
| /manager/accounting/journals | … | opens …?journalId=… | — | — | none | code only, not on screen at load: shown if journal.reversalEntry and journal.reversedFrom // journal.reversalEntry and !!readableHere; components/manager/accounting/core/JournalsScreen.tsx:326 |
| /manager/accounting/journals | Reverse journal | runs: { setReverseReason(""); setReverseError(null); setReverseOpen(true); } | — | — | none | code only, not on screen at load: shown if canReverse and !!readableHere and !detailQuery.isError // !journal; components/manager/accounting/core/JournalsScreen.tsx:376 |
| /manager/accounting/journals | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/journals | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/journals | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/journals | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/journals | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/journals | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/journals | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/journals | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/journals | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/journals | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/journals | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/journals | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/journals | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/journals | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/journals | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/journals | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/journals | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/journals | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/journals | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/journals | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/bank/accounts | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/bank/accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/bank/accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/bank/accounts | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/bank/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/bank/accounts | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/bank/accounts | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/bank/accounts | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/bank/accounts | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/bank/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/bank/accounts | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/bank/accounts | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/bank/accounts | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/bank/accounts | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/bank/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/bank/accounts | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/bank/accounts | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/bank/accounts | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/bank/accounts | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/bank/accounts | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/bank/accounts | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/bank/accounts | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/bank/reconciliation | Filter reconciliations | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/bank/ReconciliationScreen.tsx:163 |
| /manager/accounting/bank/reconciliation | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/bank/reconciliation | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/bank/reconciliation | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/bank/reconciliation | Match | runs: openLineDialog("match", line) | — | — | none | code only, not on screen at load; components/manager/accounting/bank/ReconciliationScreen.tsx:320 |
| /manager/accounting/bank/reconciliation | Skip | runs: openLineDialog("skip", line) | — | — | none | code only, not on screen at load; components/manager/accounting/bank/ReconciliationScreen.tsx:323 |
| /manager/accounting/bank/reconciliation | Back to reconciliation | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !rec and !detailQuery.isLoading; components/manager/accounting/bank/ReconciliationScreen.tsx:359 |
| /manager/accounting/bank/reconciliation | Complete reconciliation | runs: { setCompleteError(null); setCompleteOpen(true); } | — | — | none | code only, not on screen at load: shown if canActOnLines and !detailQuery.isError // !rec and !detailQuery.isLoading; components/manager/accounting/bank/ReconciliationScreen.tsx:452 |
| /manager/accounting/bank/reconciliation | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/bank/reconciliation | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/bank/reconciliation | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/bank/reconciliation | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/bank/reconciliation | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/bank/reconciliation | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/bank/reconciliation | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/bank/reconciliation | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/bank/reconciliation | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/bank/reconciliation | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/bank/reconciliation | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/bank/reconciliation | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/bank/reconciliation | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/bank/reconciliation | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/bank/reconciliation | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/bank/reconciliation | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/bank/reconciliation | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/bank/reconciliation | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/bank/reconciliation | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/bank/reconciliation | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/bank/reconciliation | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/bank/reconciliation | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/bank/statements | Filter bank statements | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/bank/BankStatementsScreen.tsx:130 |
| /manager/accounting/bank/statements | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/bank/statements | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/bank/statements | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/bank/statements | Back to bank statements | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !statement and !detailQuery.isLoading; components/manager/accounting/bank/BankStatementsScreen.tsx:228 |
| /manager/accounting/bank/statements | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/bank/statements | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/bank/statements | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/bank/statements | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/bank/statements | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/bank/statements | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/bank/statements | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/bank/statements | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/bank/statements | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/bank/statements | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/bank/statements | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/bank/statements | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/bank/statements | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/bank/statements | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/bank/statements | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/bank/statements | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/bank/statements | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/bank/statements | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/bank/statements | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/bank/statements | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/closing/fiscal-periods | New period | runs: { resetCreateForm(); setCreateOpen(true); } | — | — | none | seen; components/manager/accounting/closing/FiscalPeriodsScreen.tsx:219 |
| /manager/accounting/closing/fiscal-periods | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/closing/fiscal-periods | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/closing/fiscal-periods | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/closing/fiscal-periods | Open | runs: openTransition("open", row) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+7) | code only, not on screen at load; components/manager/accounting/closing/FiscalPeriodsScreen.tsx:182 |
| /manager/accounting/closing/fiscal-periods | Close | runs: openTransition("close", row) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load; components/manager/accounting/closing/FiscalPeriodsScreen.tsx:189 |
| /manager/accounting/closing/fiscal-periods | Lock | runs: openTransition("lock", row) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; components/manager/accounting/closing/FiscalPeriodsScreen.tsx:196 |
| /manager/accounting/closing/fiscal-periods | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/closing/fiscal-periods | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/closing/fiscal-periods | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/closing/fiscal-periods | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/closing/fiscal-periods | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/closing/fiscal-periods | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/closing/fiscal-periods | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/closing/fiscal-periods | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/closing/fiscal-periods | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/closing/fiscal-periods | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/closing/fiscal-periods | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/closing/fiscal-periods | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/closing/fiscal-periods | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/closing/fiscal-periods | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/closing/fiscal-periods | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/closing/fiscal-periods | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/closing/fiscal-periods | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/closing/fiscal-periods | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/closing/fiscal-periods | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/closing/fiscal-periods | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/closing/fiscal-periods | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/closing/period-close-runs | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/closing/period-close-runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/closing/period-close-runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/closing/period-close-runs | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/closing/period-close-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/closing/period-close-runs | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/closing/period-close-runs | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/closing/period-close-runs | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/closing/period-close-runs | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/closing/period-close-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/closing/period-close-runs | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/closing/period-close-runs | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/closing/period-close-runs | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/closing/period-close-runs | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/closing/period-close-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/closing/period-close-runs | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/closing/period-close-runs | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/closing/period-close-runs | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/closing/period-close-runs | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/closing/period-close-runs | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/closing/period-close-runs | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/closing/period-close-runs | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/configuration/chart-of-accounts | New account | runs: { resetForm(); setCreateOpen(true); } | — | — | none | seen; components/manager/accounting/configuration/ChartOfAccountsScreen.tsx:117 |
| /manager/accounting/configuration/chart-of-accounts | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/configuration/chart-of-accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/configuration/chart-of-accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/configuration/chart-of-accounts | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/configuration/chart-of-accounts | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/configuration/chart-of-accounts | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/configuration/chart-of-accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/configuration/chart-of-accounts | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/configuration/chart-of-accounts | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/configuration/chart-of-accounts | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/configuration/chart-of-accounts | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/configuration/chart-of-accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/configuration/chart-of-accounts | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/configuration/chart-of-accounts | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/configuration/chart-of-accounts | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/configuration/chart-of-accounts | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/configuration/chart-of-accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/configuration/chart-of-accounts | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/configuration/chart-of-accounts | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/configuration/chart-of-accounts | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/configuration/chart-of-accounts | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/configuration/chart-of-accounts | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/configuration/chart-of-accounts | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/configuration/chart-of-accounts | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/configuration/cost-centres | New cost centre | runs: { resetForm(); setCreateOpen(true); } | — | — | none | seen; components/manager/accounting/configuration/CostCentresScreen.tsx:83 |
| /manager/accounting/configuration/cost-centres | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/configuration/cost-centres | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/configuration/cost-centres | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/configuration/cost-centres | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/configuration/cost-centres | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/configuration/cost-centres | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/configuration/cost-centres | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/configuration/cost-centres | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/configuration/cost-centres | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/configuration/cost-centres | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/configuration/cost-centres | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/configuration/cost-centres | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/configuration/cost-centres | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/configuration/cost-centres | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/configuration/cost-centres | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/configuration/cost-centres | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/configuration/cost-centres | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/configuration/cost-centres | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/configuration/cost-centres | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/configuration/cost-centres | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/configuration/cost-centres | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/configuration/cost-centres | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/configuration/cost-centres | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/configuration/cost-centres | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/configuration/posting-source-maps | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/configuration/posting-source-maps | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/configuration/posting-source-maps | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/configuration/posting-source-maps | Edit | runs: openEdit(row) | — | — | none | code only, not on screen at load; components/manager/accounting/configuration/PostingSourceMapsScreen.tsx:116 |
| /manager/accounting/configuration/posting-source-maps | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/configuration/posting-source-maps | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/configuration/posting-source-maps | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/configuration/posting-source-maps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/configuration/posting-source-maps | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/configuration/posting-source-maps | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/configuration/posting-source-maps | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/configuration/posting-source-maps | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/configuration/posting-source-maps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/configuration/posting-source-maps | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/configuration/posting-source-maps | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/configuration/posting-source-maps | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/configuration/posting-source-maps | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/configuration/posting-source-maps | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/configuration/posting-source-maps | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/configuration/posting-source-maps | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/configuration/posting-source-maps | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/configuration/posting-source-maps | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/configuration/posting-source-maps | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/configuration/posting-source-maps | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/configuration/posting-source-maps | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/configuration/tax-config | Configure | runs openEdit (given by the screen that holds it) | — | — | none | seen; components/manager/accounting/configuration/TaxConfigScreen.tsx:99 |
| /manager/accounting/configuration/tax-config | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/configuration/tax-config | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/configuration/tax-config | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/configuration/tax-config | Retry | runs: void configQuery.refetch() | — | — | none | code only, not on screen at load: shown if configQuery.isError and !notConfigured and !configQuery.isLoading; components/manager/accounting/configuration/TaxConfigScreen.tsx:115 |
| /manager/accounting/configuration/tax-config | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/configuration/tax-config | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/configuration/tax-config | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/configuration/tax-config | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/configuration/tax-config | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/configuration/tax-config | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/configuration/tax-config | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/configuration/tax-config | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/configuration/tax-config | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/configuration/tax-config | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/configuration/tax-config | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/configuration/tax-config | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/configuration/tax-config | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/configuration/tax-config | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/configuration/tax-config | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/configuration/tax-config | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/configuration/tax-config | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/configuration/tax-config | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/configuration/tax-config | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/configuration/tax-config | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/configuration/tax-config | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/customers/accounts | Filter customer accounts | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/customers/CustomersAccountsScreen.tsx:122 |
| /manager/accounting/customers/accounts | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/customers/accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/customers/accounts | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/customers/accounts | Back to accounts | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !account and !detailQuery.isLoading; components/manager/accounting/customers/CustomersAccountsScreen.tsx:192 |
| /manager/accounting/customers/accounts | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/customers/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/customers/accounts | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/customers/accounts | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/customers/accounts | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/customers/accounts | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/customers/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/customers/accounts | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/customers/accounts | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/customers/accounts | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/customers/accounts | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/customers/accounts | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/customers/accounts | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/customers/accounts | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/customers/accounts | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/customers/accounts | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/customers/accounts | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/customers/accounts | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/customers/credit-notes | Filter credit notes | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/customers/credit-notes | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/customers/credit-notes | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/customers/credit-notes | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/customers/credit-notes | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/customers/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/customers/credit-notes | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/customers/credit-notes | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/customers/credit-notes | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/customers/credit-notes | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/customers/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/customers/credit-notes | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/customers/credit-notes | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/customers/credit-notes | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/customers/credit-notes | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/customers/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/customers/credit-notes | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/customers/credit-notes | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/customers/credit-notes | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/customers/credit-notes | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/customers/credit-notes | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/customers/invoices | Filter invoices | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/customers/CustomersInvoicesScreen.tsx:133 |
| /manager/accounting/customers/invoices | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/customers/invoices | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/customers/invoices | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/customers/invoices | Back to invoices | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !invoice and !detailQuery.isLoading; components/manager/accounting/customers/CustomersInvoicesScreen.tsx:218 |
| /manager/accounting/customers/invoices | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/customers/invoices | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/customers/invoices | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/customers/invoices | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/customers/invoices | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/customers/invoices | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/customers/invoices | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/customers/invoices | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/customers/invoices | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/customers/invoices | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/customers/invoices | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/customers/invoices | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/customers/invoices | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/customers/invoices | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/customers/invoices | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/customers/invoices | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/customers/invoices | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/customers/invoices | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/reporting/aged-payable | UGX 0 | opens /manager/accounting/reporting/aged-payable | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/aged-payable | 0 | opens /manager/accounting/vendors/bills | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/aged-payable | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/reporting/aged-payable | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/reporting/aged-payable | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/reporting/aged-payable | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/reporting/aged-payable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/reporting/aged-payable | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/reporting/aged-payable | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/reporting/aged-payable | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/reporting/aged-payable | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/reporting/aged-payable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/reporting/aged-payable | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/reporting/aged-payable | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/reporting/aged-payable | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/reporting/aged-payable | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/reporting/aged-payable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/reporting/aged-payable | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/reporting/aged-payable | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/reporting/aged-payable | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/reporting/aged-payable | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/reporting/aged-payable | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/reporting/aged-payable | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/reporting/aged-payable | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/reporting/aged-payable | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:55 |
| /manager/accounting/reporting/aged-payable | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:111 |
| /manager/accounting/reporting/aged-receivable | UGX 0 | opens /manager/accounting/reporting/aged-receivable | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/aged-receivable | 0 | opens /manager/accounting/customers/invoices | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/aged-receivable | 0 | opens /manager/accounting/customers/accounts | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/aged-receivable | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/reporting/aged-receivable | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/reporting/aged-receivable | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/reporting/aged-receivable | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/reporting/aged-receivable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/reporting/aged-receivable | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/reporting/aged-receivable | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/reporting/aged-receivable | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/reporting/aged-receivable | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/reporting/aged-receivable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/reporting/aged-receivable | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/reporting/aged-receivable | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/reporting/aged-receivable | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/reporting/aged-receivable | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/reporting/aged-receivable | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/reporting/aged-receivable | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/reporting/aged-receivable | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/reporting/aged-receivable | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/reporting/aged-receivable | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/reporting/aged-receivable | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/reporting/aged-receivable | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/reporting/aged-receivable | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/reporting/aged-receivable | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:55 |
| /manager/accounting/reporting/aged-receivable | … | opens … | — | — | none | code only, not on screen at load: shown if binding.drillIn; components/manager/accounting/shared/AccountingKpi.tsx:111 |
| /manager/accounting/reporting/budgets | New budget | runs: { resetForm(); setCreateOpen(true); } | — | — | none | seen; components/manager/accounting/reporting/BudgetsScreen.tsx:192 |
| /manager/accounting/reporting/budgets | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/reporting/budgets | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/reporting/budgets | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/reporting/budgets | Refresh actuals | runs: setRefreshTarget(row) | — | — | none | code only, not on screen at load; components/manager/accounting/reporting/BudgetsScreen.tsx:172 |
| /manager/accounting/reporting/budgets | + Add line | runs: setLines((current) => [...current, { ...EMPTY_LINE }]) | — | — | none | code only, not on screen at load; components/manager/accounting/reporting/BudgetsScreen.tsx:287 |
| /manager/accounting/reporting/budgets | Remove | runs: setLines((current) => current.filter((_, i) => i !== index)) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load; components/manager/accounting/reporting/BudgetsScreen.tsx:359 |
| /manager/accounting/reporting/budgets | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/reporting/budgets | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/reporting/budgets | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/reporting/budgets | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/reporting/budgets | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/reporting/budgets | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/reporting/budgets | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/reporting/budgets | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/reporting/budgets | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/reporting/budgets | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/reporting/budgets | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/reporting/budgets | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/reporting/budgets | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/reporting/budgets | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/reporting/budgets | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/reporting/budgets | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/reporting/budgets | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/reporting/budgets | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/reporting/budgets | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/reporting/budgets | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/reporting/budgets | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/reporting/demand-calendar | New entry | runs openCreate (given by the screen that holds it) | — | — | none | seen; components/manager/accounting/reporting/DemandCalendarScreen.tsx:195 |
| /manager/accounting/reporting/demand-calendar | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/reporting/demand-calendar | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/reporting/demand-calendar | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/reporting/demand-calendar | Edit | runs: openEdit(row) | — | — | none | code only, not on screen at load; components/manager/accounting/reporting/DemandCalendarScreen.tsx:171 |
| /manager/accounting/reporting/demand-calendar | Archive | runs: setArchiveTarget(row) | — | — | none | code only, not on screen at load; components/manager/accounting/reporting/DemandCalendarScreen.tsx:174 |
| /manager/accounting/reporting/demand-calendar | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/reporting/demand-calendar | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/reporting/demand-calendar | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/reporting/demand-calendar | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/reporting/demand-calendar | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/reporting/demand-calendar | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/reporting/demand-calendar | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/reporting/demand-calendar | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/reporting/demand-calendar | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/reporting/demand-calendar | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/reporting/demand-calendar | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/reporting/demand-calendar | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/reporting/demand-calendar | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/reporting/demand-calendar | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/reporting/demand-calendar | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/reporting/demand-calendar | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/reporting/demand-calendar | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/reporting/demand-calendar | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/reporting/demand-calendar | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/reporting/demand-calendar | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/reporting/demand-calendar | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/reporting/forecast | Refresh forecast | runs: setRefreshOpen(true) | — | — | none | seen; components/manager/accounting/reporting/ForecastScreen.tsx:84 |
| /manager/accounting/reporting/forecast | Branch Rollup Franchise | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/forecast | Today Three Day Seven Day | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/reporting/forecast | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/reporting/forecast | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/reporting/forecast | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/reporting/forecast | Retry | runs: void forecastQuery.refetch() | — | — | none | code only, not on screen at load: shown if forecastQuery.isError and !forecastQuery.isLoading; components/manager/accounting/reporting/ForecastScreen.tsx:112 |
| /manager/accounting/reporting/forecast | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/reporting/forecast | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/reporting/forecast | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/reporting/forecast | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/reporting/forecast | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/reporting/forecast | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/reporting/forecast | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/reporting/forecast | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/reporting/forecast | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/reporting/forecast | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/reporting/forecast | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/reporting/forecast | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/reporting/forecast | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/reporting/forecast | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/reporting/forecast | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/reporting/forecast | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:163 |
| /manager/accounting/reporting/forecast | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/reporting/forecast | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/reporting/forecast | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/reporting/forecast | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/review/audit-trail | Filter audit trail by entity | not read from the code | — | — | none | seen; not matched in the code |
| every page with the bar (4 pages) | Choose columns | not read from the code | — | — | none | seen; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/review/audit-trail | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/review/audit-trail | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/review/audit-trail | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/review/audit-trail | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/review/audit-trail | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/review/audit-trail | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/review/audit-trail | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/review/audit-trail | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/review/audit-trail | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/review/audit-trail | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/review/audit-trail | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/review/audit-trail | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/review/audit-trail | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/review/audit-trail | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/review/audit-trail | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/review/audit-trail | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/review/audit-trail | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/review/audit-trail | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/review/audit-trail | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/review/posting-errors | Filter posting errors | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/review/PostingErrorsScreen.tsx:123 |
| /manager/accounting/review/posting-errors | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/review/posting-errors | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/review/posting-errors | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/review/posting-errors | Back to posting errors | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !error and !detailQuery.isLoading; components/manager/accounting/review/PostingErrorsScreen.tsx:221 |
| /manager/accounting/review/posting-errors | … | opens … | — | — | none | code only, not on screen at load: shown if error.postingRun and !detailQuery.isError // !error and !detailQuery.isLoading; components/manager/accounting/review/PostingErrorsScreen.tsx:242 |
| /manager/accounting/review/posting-errors | Resolve | runs: openDialog("resolve") | — | — | none | code only, not on screen at load: shown if isOpen and !detailQuery.isError // !error and !detailQuery.isLoading; components/manager/accounting/review/PostingErrorsScreen.tsx:266 |
| /manager/accounting/review/posting-errors | Dismiss | runs: openDialog("dismiss") | — | — | none | code only, not on screen at load: shown if isOpen and !detailQuery.isError // !error and !detailQuery.isLoading; components/manager/accounting/review/PostingErrorsScreen.tsx:269 |
| /manager/accounting/review/posting-errors | … | setDialog(null) | — | — | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:199 |
| /manager/accounting/review/posting-errors | Working… | sends it | PATCH /api/hr/shift-swaps/:/approve | pos:hr:shift-swaps:approve | none | code only, not on screen at load; components/pos-shell/ActionConfirmDialog.tsx:202 |
| /manager/accounting/review/posting-errors | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/review/posting-errors | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/review/posting-errors | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/review/posting-errors | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/review/posting-errors | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/review/posting-errors | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/review/posting-errors | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/review/posting-errors | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/review/posting-errors | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/review/posting-errors | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/review/posting-errors | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/review/posting-errors | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/review/posting-errors | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/review/posting-errors | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/review/posting-errors | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/review/posting-errors | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/review/posting-errors | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/review/posting-errors | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/review/posting-runs | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/review/posting-runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/review/posting-runs | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/review/posting-runs | … | opens …?journalId=… | — | — | none | code only, not on screen at load: shown if row.journalEntry; components/manager/accounting/review/PostingRunsScreen.tsx:57 |
| /manager/accounting/review/posting-runs | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/review/posting-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/review/posting-runs | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/review/posting-runs | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/review/posting-runs | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/review/posting-runs | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/review/posting-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/review/posting-runs | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/review/posting-runs | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/review/posting-runs | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/review/posting-runs | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/review/posting-runs | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/review/posting-runs | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/review/posting-runs | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/review/posting-runs | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/review/posting-runs | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/review/posting-runs | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/review/posting-runs | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/vendors/bills | Filter bills | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/vendors/VendorsBillsScreen.tsx:133 |
| /manager/accounting/vendors/bills | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/bills | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/bills | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/bills | Back to bills | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !bill and !detailQuery.isLoading; components/manager/accounting/vendors/VendorsBillsScreen.tsx:218 |
| /manager/accounting/vendors/bills | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/bills | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/bills | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/bills | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/bills | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/bills | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/bills | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/bills | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/bills | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/bills | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/bills | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/bills | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/bills | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/bills | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/bills | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/bills | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/bills | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/vendors/bills | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/accounting/vendors/credit-notes | Filter credit notes | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/vendors/credit-notes | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/credit-notes | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/credit-notes | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/credit-notes | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/credit-notes | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/credit-notes | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/credit-notes | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/credit-notes | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/credit-notes | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/credit-notes | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/credit-notes | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/credit-notes | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/credit-notes | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/credit-notes | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/credit-notes | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/credit-notes | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/credit-notes | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/credit-notes | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/vendors/payments | Filter payments | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/vendors/payments | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/payments | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/payments | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/payments | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/payments | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/payments | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/payments | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/payments | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/payments | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/payments | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/payments | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/payments | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/payments | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/payments | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/payments | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/payments | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/payments | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/payments | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/payments | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/payments | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/vendors/recurring | Filter recurring profiles | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/vendors/recurring | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/recurring | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/recurring | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/recurring | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/recurring | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/recurring | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/recurring | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/recurring | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/recurring | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/recurring | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/recurring | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/recurring | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/recurring | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/recurring | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/recurring | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/recurring | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/recurring | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/recurring | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/recurring | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/recurring | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/vendors/reminders | Filter reminders | not read from the code | — | — | none | seen; not matched in the code |
| /manager/accounting/vendors/reminders | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/reminders | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/reminders | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/reminders | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/reminders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/reminders | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/reminders | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/reminders | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/reminders | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/reminders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/reminders | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/reminders | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/reminders | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/reminders | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/reminders | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/reminders | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/reminders | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/reminders | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/reminders | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/reminders | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| every page with the bar (34 pages) | Alerts | opens /manager/approvals | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts | seen; components/kit/laptop/AppBar.tsx:99 |
| /manager/accounting/vendors/suppliers | Filter suppliers | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/manager/accounting/vendors/VendorsSuppliersScreen.tsx:131 |
| every page with the bar (18 pages) | Previous page | runs pager.onPrevious (given by the screen that holds it) | — | — | none | seen; components/manager/chrome/ManagerControlPanel.tsx:163 |
| every page with the bar (18 pages) | Next page | runs pager.onNext (given by the screen that holds it) | — | — | none | seen; components/manager/chrome/ManagerControlPanel.tsx:172 |
| /manager/accounting/vendors/suppliers | Return to login | goes to "/login?reason=manager_only" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:55 |
| /manager/accounting/vendors/suppliers | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:78 |
| /manager/accounting/vendors/suppliers | Return to login | goes to "/login?reason=session_required" | — | — | none | code only, not on screen at load; components/manager/shell/ManagerSessionGuard.tsx:101 |
| /manager/accounting/vendors/suppliers | Back to suppliers | opens … | — | — | none | code only, not on screen at load: shown if detailQuery.isError // !supplier and !detailQuery.isLoading; components/manager/accounting/vendors/VendorsSuppliersScreen.tsx:240 |
| /manager/accounting/vendors/suppliers | … | runs onChange (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerViewSwitcher.tsx:46 |
| /manager/accounting/vendors/suppliers | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerSearchFilterMenu.tsx:72 |
| /manager/accounting/vendors/suppliers | … | runs: onToggleFilter?.(filter.key) | — | — | none | code only, not on screen at load: shown if filters?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:92 |
| /manager/accounting/vendors/suppliers | … | runs: onSelectGroupBy?.(active ? null : option.key) | — | — | none | code only, not on screen at load: shown if groupBy?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:119 |
| /manager/accounting/vendors/suppliers | … | closes | — | — | none | code only, not on screen at load: shown if favorites?.length; components/manager/chrome/ManagerSearchFilterMenu.tsx:147 |
| /manager/accounting/vendors/suppliers | Save current search | runs onSaveCurrentSearch (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onSaveCurrentSearch; components/manager/chrome/ManagerSearchFilterMenu.tsx:163 |
| /manager/accounting/vendors/suppliers | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:47 |
| /manager/accounting/vendors/suppliers | … | closes | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerRecordActionsMenu.tsx:68 |
| /manager/accounting/vendors/suppliers | Retry | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if onRetry; components/manager/chrome/ManagerListTable.tsx:98 |
| /manager/accounting/vendors/suppliers | Choose columns | not read from the code | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:134 |
| /manager/accounting/vendors/suppliers | … | runs: setHiddenKeys((current) => current.includes(column.key) ? current.filt | — | — | none | code only, not on screen at load: shown if optionalColumns.length; components/manager/chrome/ManagerListTable.tsx:159 |
| /manager/accounting/vendors/suppliers | … | not read from the code | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerListTable.tsx:192 |
| /manager/accounting/vendors/suppliers | … | runs onSelectRow (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if index === 0 && onSelectRow; components/manager/chrome/ManagerListTable.tsx:216 |
| /manager/accounting/vendors/suppliers | Remove filter … | runs onClear (given by the screen that holds it) | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerControlPanel.tsx:80 |
| /manager/accounting/vendors/suppliers | … | opens … | — | — | none | code only, not on screen at load; components/manager/chrome/ManagerBreadcrumbs.tsx:35 |
| /manager/accounting/vendors/suppliers | Previous record | runs pager.onPrevious (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:52 |
| /manager/accounting/vendors/suppliers | Next record | runs pager.onNext (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if pager; components/manager/chrome/ManagerBreadcrumbs.tsx:61 |
| /manager/accounting/vendors/suppliers | … | opens … | — | — | none | code only, not on screen at load; components/manager/accounting/shared/AccountingDetailPrimitives.tsx:45 |
| /manager/menu/items/: | Menu › | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at components/kit/laptop/ControlPanel.tsx:8 |
| /manager/menu/items/: | Discard changes | runs discard (given by the screen that holds it) | — | — | none | seen; screens/manager/MenuItemScreen.tsx:526 |
| /manager/menu/items/: | Save item (in the code: Saving… / Save item, the words come from data) | runs: void save() | — | — | none | seen; screens/manager/MenuItemScreen.tsx:527 |
| /manager/menu/items/: | Food › Tapas Food › Starters and soups Food › Grill Food › Mains Food › Sides Food › Desserts Food › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Hot kitchen Cold kitchen Bar Desserts No station | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | None Cold tapas Hot tapas Croquetas and fritters | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | As bought A bottle, a packet | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | A measure Tot, glass, scoop | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Made from a recipe Uses ingredients | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Not tracked No stock is counted | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | How cooked Pick one · 5 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Side choice Pick one · 5 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Sauce Pick one · 4 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Burger extras Any · 5 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Leave out Any · 5 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Spice level Pick one · 3 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Add protein Pick one · 3 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Egg style Pick one · 4 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Milk Pick one · 3 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Coffee extras Any · 3 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Mixer Pick one · 4 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Ice Pick one · 2 choices · tap to add Not on it | not read from the code | — | — | none | seen; not matched in the code |
| /manager/menu/items/: | Mark sold out for today | runs: void setToday(true) | — | — | none | seen; screens/manager/MenuItemScreen.tsx:495 |
| /manager/menu/items/: | No offer | runs: set({ isOffer: false }) | — | — | none | seen; screens/manager/MenuItemScreen.tsx:503 |
| /manager/menu/items/: | On offer | runs: set({ isOffer: true }) | — | — | none | seen; screens/manager/MenuItemScreen.tsx:504 |
| /manager/menu/items/: | … | runs: set({ soldAs: s.value }) | — | — | none | code only, not on screen at load; screens/manager/MenuItemScreen.tsx:316 |
| /manager/menu/items/: | Add an ingredient | runs: setLines([...lines, { key: newKey(), inventoryItemId: "", qty: "", uni | — | — | e2e/t10/journeys.spec.ts | code only, not on screen at load: shown if !f.soldAs !== "RECIPE"; screens/manager/MenuItemScreen.tsx:337 |
| /manager/menu/items/: | Remove … | runs: setLines(lines.filter((x) => x.key !== l.key)) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load: shown if !f.soldAs !== "RECIPE"; screens/manager/MenuItemScreen.tsx:369 |
| /manager/menu/items/: | Add a serving | runs: setNewServing({ format: "SHOT", label: "", price: "", amount: "" }) | — | — | none | code only, not on screen at load: shown if !newServing and f.soldAs === "MEASURE" // servings.length; screens/manager/MenuItemScreen.tsx:405 |
| /manager/menu/items/: | … | runs: setChoiceIds(on ? (choiceIds ?? []).filter((x) => x !== g.id) : [...(c | — | — | none | code only, not on screen at load: shown if !(allGroups.data ?? []).filter((g) => g.isActive).length === 0; screens/manager/MenuItemScreen.tsx:477 |
| /manager/menu/items/: | Back on the menu | runs: void setToday(false) | — | — | e2e/t12/journeys.spec.ts | code only, not on screen at load: shown if ws?.availability.state === "SOLD_OUT" and !isNew; screens/manager/MenuItemScreen.tsx:493 |
| every page with the bar (55 pages) | Nimbus POS, Today | opens /manager/overview | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts | seen; components/kit/laptop/AppBar.tsx:56 |
| every page with the bar (55 pages) | Floor | opens /manager/operations/floor | — | — | e2e/order/actions.spec.ts, e2e/order/kept.spec.ts (+10) | seen; words written at screens/order/OrderScreen.tsx:1081 |
| every page with the bar (55 pages) | Menu | opens /manager/menu | — | — | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+1) | seen; not matched in the code |
| every page with the bar (55 pages) | Stock | opens /manager/stock | — | — | e2e/t8/t11-mince-chain.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| every page with the bar (55 pages) | Staff | opens /manager/staff/directory | — | — | e2e/t8/shift.spec.ts, e2e/t8/t11-bends-chain.spec.ts (+6) | seen; not matched in the code |
| every page with the bar (55 pages) | More | opens /manager/more | — | — | e2e/order/actions.spec.ts, e2e/order/evening.spec.ts (+9) | seen; words written at screens/order/phone/PhoneOrderScreen.tsx:179 |
| every page with the bar (21 pages) | Alerts | opens /manager/overview | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts | seen; components/kit/laptop/AppBar.tsx:99 |
| every page with the bar (55 pages) | Daudi M., my account (in the code: …, my account, the words come from data) | opens /manager/more | — | — | e2e/t10/journeys.spec.ts | seen; components/kit/laptop/AppBar.tsx:115 |
| /manager/operations/floor + a table with an order | Bar 10 | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/order/parts/ExceptionSteps.tsx:157 |
| /manager/operations/floor + a table with an order | Main hall 32 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Terrace 16 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | VIP 6 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Floor › | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Food | shows the "Food" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+2) | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Drinks | shows the "Drinks" tab | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+5) | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Popular | not read from the code | — | — | e2e/order/data.spec.ts, e2e/order/evening.spec.ts (+3) | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Tapas | not read from the code | — | — | e2e/t5/chains.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Starters and soups | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Grill | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Mains | not read from the code | — | — | e2e/order/data.spec.ts | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Sides | not read from the code | — | — | e2e/order/evening.spec.ts, e2e/order/kept.spec.ts (+4) | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Desserts | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Breakfast | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Marinated olives, 12,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Garden salad, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Grilled chicken salad, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Whole grilled tilapia, 52,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Fish and chips, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Beef stew with matooke, 38,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Chicken curry with rice, 36,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Goat curry with chapati, 42,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Beef burger, 34,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Lamb burger, 40,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Club sandwich, 30,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Chocolate lava cake, 22,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Hummus with flatbread, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Garlic prawns, 32,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Patatas bravas, 15,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Chicken wings with smoked paprika, 24,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Fried calamari, 28,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Ham croquetas, 18,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Sirloin steak 300 g, 68,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | Fillet steak 250 g, 85,000 | not read from the code | — | — | none | seen; not matched in the code |
| /manager/operations/floor + a table with an order | 4 House lager, Bottle 500 ml, 28,000, not sent (in the code: …, …, …, the words come from data) | runs: onPick?.(m.key) | — | — | none | seen; components/kit/MeasureRow.tsx:36 |
| /manager/operations/floor + a table with an order | each operational table (32 on screen, e.g. M01, Ready, 2 ready · 2 h 13, Sanyu A., 225,000, M02, Free, 4 seats, M03, Free, 4 seats) | runs: onPick?.(m.key) | — | — | e2e/order/actions.spec.ts | seen; components/kit/MeasureRow.tsx:36 |
| /manager/approvals/[id] | Decline | runs: answer(r, "DECLINE") | — | — | e2e/t1/approvals.spec.ts, e2e/t8/till.spec.ts | code only, page not opened: screens/manager/ApprovalsScreen.tsx:136 |
| /manager/approvals/[id] | Saving… | runs: answer(r, "APPROVE") | — | — | none | code only, page not opened: screens/manager/ApprovalsScreen.tsx:139 |
| /manager/approvals/[id] | … | runs: open(x.id, phone) | — | — | none | code only, page not opened: screens/manager/ApprovalsScreen.tsx:157 |
| /manager/approvals/[id] | Which requests | setView(k as View) | — | — | none | code only, page not opened: screens/manager/ApprovalsScreen.tsx:183 |

## Owner

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /owner/reports/day | Reports › | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports/day | Today | not read from the code (its words are given as data or a prop) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+1) | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /owner/reports/day | Yesterday | not read from the code | — | — | e2e/t12/journeys.spec.ts | seen; not matched in the code |
| /owner/reports/day | This week | not read from the code (its words are given as data or a prop) | — | — | e2e/t12/0-shots.spec.ts | seen; words written at screens/backoffice/ReportScreen.tsx:237 |
| /owner/reports/day | Last week | not read from the code | — | — | e2e/t12/0-shots.spec.ts | seen; not matched in the code |
| /owner/reports/day | This month | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at screens/backoffice/ReportScreen.tsx:72 |
| /owner/branches/: | Branches › | not read from the code | — | — | none | seen; not matched in the code |
| /owner/branches/: | Day report so far | goes to "/owner/reports/day" | — | — | e2e/k3/reader.spec.ts | seen; screens/owner/OwnerScreens.tsx:131 |
| /owner/branches/: | … · ` : ""}…, closed … | runs: go(`/owner/reports/day?from=${c.day}&to=${c.day}&branch=${r.branch.id} | — | — | none | code only, not on screen at load: shown if !closed.length === 0; screens/owner/OwnerScreens.tsx:65 |
| /owner/branches/: | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load; screens/owner/OwnerScreens.tsx:114 |
| /owner/branches/: | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load: shown if phone and !!t.list.data and !t.list.isError; screens/owner/OwnerScreens.tsx:192 |
| /owner/branches/: | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:287 |
| /owner/branches/: | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load: shown if phone and !!r and !!t.list.data; screens/owner/OwnerScreens.tsx:326 |
| /owner | (the address itself) | opens /owner/today | — | — | e2e/t12/0-shots.spec.ts | seen: opened as this person |
| /owner/today | Day report so far | goes to "/owner/reports/day" | — | — | e2e/k3/reader.spec.ts | seen; screens/owner/OwnerScreens.tsx:131 |
| /owner/today | Tapas Downtown 17 open · 0 voids 402,000 | not read from the code | — | — | none | seen; not matched in the code |
| /owner/today | … · ` : ""}…, closed … | runs: go(`/owner/reports/day?from=${c.day}&to=${c.day}&branch=${r.branch.id} | — | — | none | code only, not on screen at load: shown if !closed.length === 0; screens/owner/OwnerScreens.tsx:65 |
| /owner/today | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load; screens/owner/OwnerScreens.tsx:114 |
| /owner/today | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load: shown if phone and !!t.list.data and !t.list.isError; screens/owner/OwnerScreens.tsx:192 |
| /owner/today | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:287 |
| /owner/today | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load: shown if phone and !!r and !!t.list.data; screens/owner/OwnerScreens.tsx:326 |
| /owner/alerts | … · ` : ""}…, closed … | runs: go(`/owner/reports/day?from=${c.day}&to=${c.day}&branch=${r.branch.id} | — | — | none | code only, not on screen at load: shown if !closed.length === 0; screens/owner/OwnerScreens.tsx:65 |
| /owner/alerts | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load; screens/owner/OwnerScreens.tsx:114 |
| /owner/alerts | Day report so far | goes to "/owner/reports/day" | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:131 |
| /owner/alerts | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load: shown if phone and !!t.list.data and !t.list.isError; screens/owner/OwnerScreens.tsx:192 |
| /owner/alerts | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:287 |
| /owner/alerts | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load: shown if phone and !!r and !!t.list.data; screens/owner/OwnerScreens.tsx:326 |
| /owner/branches | Tapas Downtown | not read from the code | — | — | e2e/t8/shift.spec.ts, e2e/t10/journeys.spec.ts | seen; not matched in the code |
| /owner/branches | … · ` : ""}…, closed … | runs: go(`/owner/reports/day?from=${c.day}&to=${c.day}&branch=${r.branch.id} | — | — | none | code only, not on screen at load: shown if !closed.length === 0; screens/owner/OwnerScreens.tsx:65 |
| /owner/branches | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load; screens/owner/OwnerScreens.tsx:114 |
| /owner/branches | Day report so far | goes to "/owner/reports/day" | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:131 |
| /owner/branches | … | goes to `/owner/branches/${r.branch.id}` | — | — | none | code only, not on screen at load: shown if phone and !!t.list.data and !t.list.isError; screens/owner/OwnerScreens.tsx:192 |
| /owner/branches | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/owner/OwnerScreens.tsx:287 |
| /owner/branches | Day report so far | runs dayReport (given by the screen that holds it) | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load: shown if phone and !!r and !!t.list.data; screens/owner/OwnerScreens.tsx:326 |
| /owner/reports | Day report What we sold, how it was paid, what went wrong | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Sales by item and group What sells, what does not | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Voids What was voided, by whom, why, made or not | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Discounts and on the house Who gave what away, and why | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Exceptions Price changes, open items, no-sale openings, walk-outs | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Sold-out log What ran out, from when to when | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Waste by reason What we threw away, why, and what it cost | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Count differences What the count found against the books | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Till report Float, cash in, out, counted and the difference | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Sales by hour When we are busy | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Sales by waiter Who sold what; tables and the usual bill | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Payments by method Cash, mobile money, card; pending and failed | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Refunds Money that went back | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Approvals log Who asked, who answered, how long it took | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Ticket times How long food and drinks take; how many late | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Stock on hand What is in each store and what it is worth | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Low stock and to buy What to order now | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Stock movements Everything in and out for one item | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Requests Asked, issued, received, short; how long each took | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Staff meals What staff ate and its cost | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Used against sold What the recipes say against what left the store | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Cost and margin Cost, price and margin per item; items with no cost | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Purchases What was bought, from whom, price changes | not read from the code | — | — | none | seen; not matched in the code |
| /owner/reports | Bookings Seated, no-shows, cancelled, deposits | not read from the code | — | — | none | seen; not matched in the code |
| every page with the bar (7 pages) | Nimbus POS, Today | opens /owner/today | — | — | e2e/t10/journeys.spec.ts, e2e/t12/journeys.spec.ts (+1) | seen; components/kit/laptop/AppBar.tsx:56 |
| every page with the bar (7 pages) | Today | opens /owner/today | — | — | e2e/t1/receipts-till.spec.ts, e2e/t10/journeys.spec.ts (+2) | seen; words written at screens/backoffice/MoreScreen.tsx:19 |
| every page with the bar (7 pages) | Branches | opens /owner/branches | — | — | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+1) | seen; words written at screens/backoffice/MoreScreen.tsx:63 |
| every page with the bar (7 pages) | Reports | opens /owner/reports | — | — | e2e/t10/journeys.spec.ts | seen; words written at screens/backoffice/MoreScreen.tsx:23 |
| every page with the bar (7 pages) | Alerts | opens /owner/alerts | — | — | e2e/t10/journeys.spec.ts, e2e/t12/0-shots.spec.ts (+1) | seen; components/kit/laptop/AppBar.tsx:99 |
| every page with the bar (7 pages) | More | opens /owner/more | — | — | e2e/order/actions.spec.ts, e2e/order/evening.spec.ts (+11) | seen; words written at screens/backoffice/MoreScreen.tsx:96 |
| every page with the bar (7 pages) | Amani K., my account (in the code: …, my account, the words come from data) | opens /owner/more | — | — | e2e/j1/screens.spec.ts, e2e/k3/reader.spec.ts | seen; components/kit/laptop/AppBar.tsx:115 |
| /owner/more | Today Every branch so far today | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Branches One branch at a time | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Alerts What needs the owner | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Reports Sales and stock | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Staff People, roles, PINs and password resets | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Invite a manager or accountant By email; opened on the till | not read from the code | — | — | none | seen; not matched in the code |
| /owner/more | Sign out Amani K. · Tapas Downtown | not read from the code | — | — | none | seen; not matched in the code |

## Signed out

| Page | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| /login | Quick PIN | setMode("pin") | — | — | e2e/j1/night-acts.spec.ts, e2e/j1/screens.spec.ts | seen; pages/login.tsx:299 |
| /login | Email | setMode("password") | — | — | e2e/t8/shift.spec.ts, e2e/t8/t11-bends-chain.spec.ts (+6) | seen; pages/login.tsx:314 |
| /login | 1 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 2 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 3 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 4 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 5 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 6 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 7 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 8 | not read from the code | — | — | none | seen; not matched in the code |
| /login | 9 | not read from the code | — | — | none | seen; not matched in the code |
| /login | Clear PIN | not read from the code (its words are given as data or a prop) | — | — | none | seen; words written at pages/login.tsx:372 |
| /login | 0 | not read from the code | — | — | none | seen; not matched in the code |
| /login | Backspace | runs: handlePinKey(key) | — | — | none | seen; pages/login.tsx:366 |
| /login | Enter | not read from the code | — | — | e2e/t12/0-shots.spec.ts, e2e/t12/journeys.spec.ts | seen; pages/login.tsx:382 |
| /login | Sign in | not read from the code | — | — | e2e/t8/shift.spec.ts, e2e/t8/t11-bends-chain.spec.ts (+6) | code only, not on screen at load: shown if !mode === "pin"; pages/login.tsx:420 |
| /owner/sign-in | Sign in (in the code: Signing in… / Sign in, the words come from data) | not read from the code | — | — | none | seen; screens/backoffice/SignInScreen.tsx:58 |
| /owner/sign-in | Forgot your password? | goes to "/owner/forgot-password" | — | — | e2e/j1/section6.spec.ts | seen; screens/backoffice/SignInScreen.tsx:61 |
| /owner/sign-in | Sign in on a terminal instead | goes to "/login" | — | — | e2e/k3/reader.spec.ts | seen; screens/backoffice/SignInScreen.tsx:62 |
| /owner/forgot-password | Continue (in the code: Sending… / Continue, the words come from data) | not read from the code | — | — | none | seen; screens/backoffice/ForgotPasswordScreen.tsx:55 |
| /owner/forgot-password | Back to sign in | goes to "/owner/sign-in" | — | — | none | seen; screens/backoffice/ForgotPasswordScreen.tsx:49 |
| /owner/forgot-password | Back to sign in | goes to "/owner/sign-in" | — | — | none | code only, not on screen at load: shown if !asked; screens/backoffice/ForgotPasswordScreen.tsx:58 |
| /accounting/sign-in | Sign in (in the code: Signing in… / Sign in, the words come from data) | not read from the code | — | — | none | seen; screens/backoffice/SignInScreen.tsx:58 |
| /accounting/sign-in | Forgot your password? | goes to "/owner/forgot-password" | — | — | e2e/j1/section6.spec.ts | seen; screens/backoffice/SignInScreen.tsx:61 |
| /accounting/sign-in | Sign in on a terminal instead | goes to "/login" | — | — | e2e/k3/reader.spec.ts | seen; screens/backoffice/SignInScreen.tsx:62 |

## Shared screens (the order screen, the Floor, sheets and guards that several people reach)

| Who reaches it | Says | Does | Call | Right | Test | Source |
|---|---|---|---|---|---|---|
| Accountant, Manager, Owner | … | goes to p.href | — | — | none | code only, not on screen at load; screens/backoffice/MoreScreen.tsx:106 |
| Accountant, Manager, Owner | Sign out | sends it | POST /api/auth/logout | signed in (no right named on the route) | e2e/k3/reader.spec.ts | code only, not on screen at load; screens/backoffice/MoreScreen.tsx:113 |
| Accountant, Manager, Owner | Try again | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/backoffice/parts.tsx:68 |
| Accountant, Manager, Owner | … | runs: frame.choosePeriod(p.key) | — | — | none | code only, not on screen at load; screens/backoffice/ReportScreen.tsx:158 |
| Accountant, Manager, Owner | Open my reports | goes to REPORTS_PATH[role] | — | — | none | code only, not on screen at load; screens/backoffice/ReportScreen.tsx:364 |
| Accountant, Manager, Owner | … | runs: open(r.key) | — | — | none | code only, not on screen at load; screens/backoffice/ReportsScreen.tsx:40 |
| Cashier, Manager, Supervisor, Waiter | (Tile with no words) | runs onOpen (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/floor/FloorScreen.tsx:116 |
| Cashier, Manager, Supervisor, Waiter | Try again | runs onRetry (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/floor/FloorScreen.tsx:307 |
| Cashier, Manager, Supervisor, Waiter | … | runs onOpen (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/floor/FloorScreen.tsx:90 |
| Cashier, Store, Supervisor, Waiter | Say no | sends it | POST /api/handovers/:/: | signed in (no right named on the route) | none | code only, not on screen at load; screens/floor/Handover.tsx:125 |
| Cashier, Store, Supervisor, Waiter | Accept … tables`} | sends it | POST /api/handovers/:/: | signed in (no right named on the route) | none | code only, not on screen at load; screens/floor/Handover.tsx:127 |
| Cashier, Store, Supervisor, Waiter | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/floor/Handover.tsx:51 |
| Cashier, Store, Supervisor, Waiter | Offer … tables`} to … / Choose who | sends it | POST /api/handovers | pos:orders:write | none | code only, not on screen at load; screens/floor/Handover.tsx:53 |
| Cashier, Store, Supervisor, Waiter | … | runs: setTo(c.userId) | — | — | none | code only, not on screen at load; screens/floor/Handover.tsx:83 |
| Accountant, Manager | Store | runs: go({ store: k === "ALL" ? undefined : k, item: undefined }) | — | — | e2e/t5/kitchen.spec.ts, e2e/t8/chains.spec.ts (+3) | code only, not on screen at load; screens/manager/StockScreen.tsx:118 |
| Cashier, Store, Supervisor, Waiter | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/me/MeScreen.tsx:505 |
| Cashier, Store, Supervisor, Waiter | Send the request | sends it | POST /api/hr/leave | pos:hr:leave:create | e2e/t1/me.spec.ts | code only, not on screen at load; screens/me/MeScreen.tsx:508 |
| Cashier, Store, Supervisor, Waiter | … | runs: setType(t.key) | — | — | none | code only, not on screen at load; screens/me/MeScreen.tsx:538 |
| Cashier, Manager, Supervisor, Waiter | Save as PDF | runs: void readDocument(ctx as Ctx, job.pdf, "pdf").then((blob) => savePdf(b | — | — | none | code only, not on screen at load; screens/order/parts/BillSheet.tsx:147 |
| Cashier, Manager, Supervisor, Waiter | Print here | sends it | POST /api/pos/orders/:/bill/print | pos:orders:write | none | code only, not on screen at load; screens/order/parts/BillSheet.tsx:163 |
| Cashier, Manager, Supervisor, Waiter | Done | setSheet(null) | — | — | e2e/t1/approvals.spec.ts, e2e/t5/kitchen.spec.ts (+1) | code only, not on screen at load; screens/order/parts/BillSheet.tsx:166 |
| Cashier, Manager, Supervisor, Waiter | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/order/parts/BillSheet.tsx:206 |
| Cashier, Manager, Supervisor, Waiter | Printing… | sends it | POST /api/pos/orders/:/bill/print | pos:orders:write | none | code only, not on screen at load; screens/order/parts/BillSheet.tsx:210 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setLine(l) | — | — | none | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:115 |
| Cashier, Manager, Supervisor, Waiter | Saving… | sends it | POST /api/pos/orders/:/open-item | pos:orders:write | none | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:138 |
| Cashier, Manager, Supervisor, Waiter | Saving… | sends it | POST /api/pos/orders/:/lines/:/give | pos:orders:write | none | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:231 |
| Cashier, Manager, Supervisor, Waiter | On the house | runs: setGive("ON_THE_HOUSE") | — | — | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:239 |
| Cashier, Manager, Supervisor, Waiter | Staff meal | runs: setGive("STAFF_MEAL") | — | — | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:240 |
| Cashier, Manager, Supervisor, Waiter | Keep it open | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:261 |
| Cashier, Manager, Supervisor, Waiter | Saving… | sends it | POST /api/pos/orders/:/walk-out | pos:orders:read | none | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:263 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setWalkWhy(k) | — | — | none | code only, not on screen at load; screens/order/parts/ExceptionSteps.tsx:280 |
| Cashier, Manager, Supervisor, Waiter | … | runs: toggle(g, o.id) | — | — | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:148 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setOtherAllergy(false); setAllergy(allergy === a ? "" : a); } | — | — | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:163 |
| Cashier, Manager, Supervisor, Waiter | Other | runs: { setOtherAllergy(!otherAllergy); setAllergy(""); } | — | — | e2e/t12/0-shots.spec.ts, e2e/t12/journeys.spec.ts | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:165 |
| Cashier, Manager, Supervisor, Waiter | Here | runs: setTakeaway(false) | — | — | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:172 |
| Cashier, Manager, Supervisor, Waiter | Takeaway | runs: setTakeaway(true) | — | — | e2e/t5/chains.spec.ts | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:173 |
| Cashier, Manager, Supervisor, Waiter | All | runs: setGuest(null) | — | — | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:188 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setGuest(g) | — | — | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:189 |
| Cashier, Manager, Supervisor, Waiter | … · … | setSheet(null) | PATCH /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load; screens/order/parts/ItemSheet.tsx:96 |
| Cashier, Manager, Supervisor, Waiter | … | not read from the code | — | — | none | code only, not on screen at load; screens/order/parts/OrderPanel.tsx:159 |
| Cashier, Manager, Supervisor, Waiter | Back to the floor | setPaying(false); closes | — | — | e2e/order/evening.spec.ts | code only, not on screen at load; screens/order/parts/PayPane.tsx:249 |
| Cashier, Manager, Supervisor, Waiter | They paid … in cash / Cash needs your till open | sends it | POST /api/payments/:/change-method | pos:payment:create | none | code only, not on screen at load; screens/order/parts/PayPane.tsx:308 |
| Cashier, Manager, Supervisor, Waiter | Saving… / Record the code | sends it | POST /api/payments/:/confirm-pending | pos:payment:create | none | code only, not on screen at load; screens/order/parts/PayPane.tsx:345 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setMethod(m.key); setTyped(""); setRefError(null); } | — | — | none | code only, not on screen at load; screens/order/parts/PayPane.tsx:392 |
| Cashier, Manager, Supervisor, Waiter | Taking payment… / Take … | runs take (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/order/parts/PayPane.tsx:506 |
| Cashier, Manager, Supervisor, Waiter | Make 2 bills · … and … / Pick the lines for bill 2 | sends it | POST /api/pos/orders/:/split-items | pos:order:split | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:113 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setAmount(String(q / 100)) | — | — | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:129 |
| Cashier, Manager, Supervisor, Waiter | Half | runs: setAmount(String(Math.round(totalMinor / 200))) | — | — | e2e/t5/tables.spec.ts | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:131 |
| Cashier, Manager, Supervisor, Waiter | Make 2 bills · … and … / Type bill 1 | sends it | POST /api/pos/orders/:/split-bill | pos:order:split | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:138 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setCount(n) | — | — | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:148 |
| Cashier, Manager, Supervisor, Waiter | Make … bills / Choose how many | sends it | POST /api/pos/orders/:/split-bill | pos:order:split | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:163 |
| Cashier, Manager, Supervisor, Waiter | How to split | runs: setWay(k as Way) | — | — | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:177 |
| Cashier, Manager, Supervisor, Waiter | Make … bills / Needs two guests | sends it | POST /api/pos/orders/:/split-by-guest | pos:order:split | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:77 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setPicked((cur) => { const next = new Set(cur); if (next.has(l.key)) n | — | — | none | code only, not on screen at load; screens/order/parts/SplitSheet.tsx:87 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setAreaPick(a.id); setTarget(null); } | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:134 |
| Cashier, Manager, Supervisor, Waiter | Back | setStep("menu") | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+6) | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:161 |
| Cashier, Manager, Supervisor, Waiter | Move to … / Choose a table | sends it | POST /api/tables/:/move | pos:order:transfer | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:170 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(t.id) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:174 |
| Cashier, Manager, Supervisor, Waiter | Asking… | sends it | POST /api/pos/orders/:/discount-request | pos:orders:write | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:205 |
| Cashier, Manager, Supervisor, Waiter | …% | runs: setPercent(p) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:209 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setReason(r) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:213 |
| Cashier, Manager, Supervisor, Waiter | Take … % off / Choose how much | sends it | POST /api/pos/orders/:/discounts | pos:discount:request | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:233 |
| Cashier, Manager, Supervisor, Waiter | …% | runs: setPercent(p) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:236 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setReason(r) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:240 |
| Cashier, Manager, Supervisor, Waiter | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:256 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(o.tableId) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:261 |
| Cashier, Manager, Supervisor, Waiter | Split … off / Choose a table | sends it | POST /api/tables/:/split | pos:order:merge | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:285 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(t.id) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:287 |
| Cashier, Manager, Supervisor, Waiter | … | setStep("lineTo") | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:300 |
| Cashier, Manager, Supervisor, Waiter | Back | setStep("linePick") | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+6) | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:313 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(t.id) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:316 |
| Cashier, Manager, Supervisor, Waiter | Offer it to … / Choose who | sends it | POST /api/handovers | pos:orders:write | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:328 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(c.userId) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:331 |
| Cashier, Manager, Supervisor, Waiter | Give it to … / Choose who | sends it | POST /api/tables/:/change-waiter, POST /api/pos/orders/:/transfer-server | pos:order:transfer | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:344 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTarget(m.userId) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:347 |
| Cashier, Manager, Supervisor, Waiter | Mark it … / Choose a status | setTableStatus(ctx as Ctx) | PATCH /api/tables/:/status | pos:table:write | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:363 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setStatus(st) | — | — | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:365 |
| Cashier, Manager, Supervisor, Waiter | … | sends it | GET /api/menu/items/: | pos:menu:read | none | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:381 |
| Cashier, Manager, Supervisor, Waiter | Cancel the order | sends it | POST /api/pos/orders/:/void | pos:orders:void | e2e/order/actions.spec.ts | code only, not on screen at load; screens/order/parts/TableActionsSheet.tsx:392 |
| Cashier, Manager, Supervisor, Waiter | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/order/parts/TakeOverSheet.tsx:52 |
| Cashier, Manager, Supervisor, Waiter | Checking… / Take it over | runs submit (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/order/parts/TakeOverSheet.tsx:56 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setReason(r.key) | — | — | none | code only, not on screen at load; screens/order/parts/VoidSheet.tsx:102 |
| Cashier, Manager, Supervisor, Waiter | … | setSheet(null) | POST /api/orders/:/items/:/void, POST /api/pos/orders/:/items/:/void-request | pos:order:item:void, pos:orders:write | none | code only, not on screen at load; screens/order/parts/VoidSheet.tsx:69 |
| Cashier, Manager, Supervisor, Waiter | Was it made? | runs: setMade(k as "made" / "notMade") | — | — | none | code only, not on screen at load; screens/order/parts/VoidSheet.tsx:89 |
| Cashier, Manager, Supervisor, Waiter | Back to the order / Back to the floor | runs p.onBack (given by the screen that holds it) | — | — | none | code only, not on screen at load; screens/order/phone/PhoneOrderScreen.tsx:147 |
| Cashier, Supervisor | … | setOpen(null) | — | — | none | code only, not on screen at load; screens/printing/PrintQueueScreen.tsx:129 |
| Cashier, Supervisor | … | setOpen(j.id) | — | — | none | code only, not on screen at load; screens/printing/PrintQueueScreen.tsx:139 |
| Cashier, Manager, Supervisor, Waiter | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/receipts/ChangeMethodSheet.tsx:67 |
| Cashier, Manager, Supervisor, Waiter | Saving… | sends it | POST /api/payments/:/change-method | pos:payment:create | none | code only, not on screen at load; screens/receipts/ChangeMethodSheet.tsx:69 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTo(m) | — | — | none | code only, not on screen at load; screens/receipts/ChangeMethodSheet.tsx:93 |
| Cashier, Manager, Supervisor, Waiter | Which bills | runs: setWhen(k as "today" / "earlier") | — | — | none | code only, not on screen at load; screens/receipts/ReceiptsScreen.tsx:298 |
| Supervisor, Waiter | Seat at … | sends it | PATCH /api/reservations/:/seat | pos:reservation:seat | e2e/t1/reservations.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:277 |
| Supervisor, Waiter | Confirm booking | sends it | PATCH /api/reservations/:/confirm | pos:reservation:confirm | e2e/t1/reservations.spec.ts, e2e/k3/reader.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:283 |
| Supervisor, Waiter | Complete booking | sends it | POST /api/reservations/:/complete | pos:reservation:update | e2e/t1/reservations.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:289 |
| Supervisor, Waiter | Bookings | runs: { setNotice(null); go({ view: k as ResView, id: null }); } | — | — | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:437 |
| Supervisor, Waiter | Keep it | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:500 |
| Supervisor, Waiter | Move to … / No free table fits | sends it | PATCH /api/reservations/:/assign-table | pos:reservation:table:assign | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:503 |
| Supervisor, Waiter | … | runs: setChoice(t.id) | — | — | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:511 |
| Supervisor, Waiter | Keep waiting | setSheet(null) | — | — | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:528 |
| Supervisor, Waiter | Mark as no-show | sends it | PATCH /api/reservations/:/no-show | pos:reservation:no-show | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:531 |
| Supervisor, Waiter | Keep booking | setSheet(null) | — | — | none | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:650 |
| Supervisor, Waiter | Cancel booking | sends it | PATCH /api/reservations/:/cancel | pos:reservation:cancel | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:653 |
| Supervisor, Waiter | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:717 |
| Supervisor, Waiter | Create booking | setSheet(null) | POST /api/reservations | pos:reservation:create | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load; screens/reservations/ReservationsScreen.tsx:720 |
| Cashier, Manager, Supervisor, Waiter | Later, in Approvals / Send to Approvals instead | setSheet(null) | — | — | none | code only, not on screen at load; screens/shared/PinSheet.tsx:89 |
| Cashier, Manager, Supervisor, Waiter | Checking… / Approve | sends it | POST /api/approval-requests/:/pin | signed in (no right named on the route) | none | code only, not on screen at load; screens/shared/PinSheet.tsx:93 |
| Kitchen (chef), Store | Back | runs: setNeedPin(null) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+6) | code only, not on screen at load; screens/store/StockSheets.tsx:172 |
| Kitchen (chef), Store | Checking… / Take it out | sends it | POST /api/stock/take-out | pos:stock:take-out | none | code only, not on screen at load; screens/store/StockSheets.tsx:174 |
| Kitchen (chef), Store | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load; screens/store/StockSheets.tsx:199 |
| Kitchen (chef), Store | Saving… | sends it | POST /api/stock/take-out | pos:stock:take-out | none | code only, not on screen at load; screens/store/StockSheets.tsx:201 |
| Kitchen (chef), Store | … | runs: setReason(r) | — | — | none | code only, not on screen at load; screens/store/StockSheets.tsx:225 |
| Kitchen (chef), Store | Back / Cancel | setStep("check") | — | — | none | code only, not on screen at load; screens/store/StockSheets.tsx:73 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setPaymentId(p.id) | — | — | none | code only, not on screen at load: shown if !blocked and !loading and !done; screens/receipts/ReceiptsScreen.tsx:602 |
| Cashier, Manager, Supervisor, Waiter | Cancel | runs onClose (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if !done; screens/receipts/ReceiptsScreen.tsx:578 |
| Cashier, Manager, Supervisor, Waiter | Ask for the refund | sends it | POST /api/pos/orders/:/refunds | pos:refund:create | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+2) | code only, not on screen at load: shown if !done; screens/receipts/ReceiptsScreen.tsx:581 |
| Kitchen (chef), Store | … | runs: setItem(i) | — | — | none | code only, not on screen at load: shown if !item; screens/store/StockSheets.tsx:216 |
| Cashier, Manager, Supervisor, Waiter | … | sends it | GET /api/menu/items/: | pos:menu:read | none | code only, not on screen at load: shown if !l.unsendable and unsent.length and orderOpen; screens/order/phone/PhoneOrderScreen.tsx:278 |
| Cashier, Manager, Supervisor, Waiter | … | not read from the code | — | — | none | code only, not on screen at load: shown if !l.unsendable and unsent.length; screens/order/parts/OrderPanel.tsx:123 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setPaymentId(p.id as string); setTo(null); } | — | — | none | code only, not on screen at load: shown if !needPin && usable.length > 1; screens/receipts/ChangeMethodSheet.tsx:86 |
| Cashier, Manager, Supervisor, Waiter | Kitchen | runs: setStation("KITCHEN") | — | — | e2e/t8/chains.spec.ts, e2e/t8/t11-alerts-chain.spec.ts (+1) | code only, not on screen at load: shown if !needPin; screens/order/parts/ExceptionSteps.tsx:156 |
| Cashier, Manager, Supervisor, Waiter | Bar | runs: setStation("BAR") | — | — | none | code only, not on screen at load: shown if !needPin; screens/order/parts/ExceptionSteps.tsx:157 |
| Accountant, Manager, Owner | … | runs n.onClick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if !needs.length === 0; screens/backoffice/parts.tsx:32 |
| Cashier, Manager, Supervisor, Waiter | Order · … | runs: setOrderOpen(true) | — | — | e2e/order/phone.spec.ts, e2e/t5/chains.spec.ts (+3) | code only, not on screen at load: shown if !p.payPane; screens/order/phone/PhoneOrderScreen.tsx:216 |
| Cashier, Manager, Supervisor, Waiter | Next: the supervisor’s PIN / Type the new price | runs: setPinStep(true) | — | — | none | code only, not on screen at load: shown if !pinStep; screens/order/parts/ExceptionSteps.tsx:189 |
| Cashier, Manager, Supervisor, Waiter | Keep the item | setSheet(null) | — | — | e2e/order/evening.spec.ts | code only, not on screen at load: shown if !placement === "bottom"; screens/order/parts/VoidSheet.tsx:64 |
| Cashier, Manager, Supervisor, Waiter | Food or Drinks | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if !query.trim() and !!menu // !nav and !p.readOnly; screens/order/phone/PhoneOrderScreen.tsx:174 |
| Cashier, Manager, Supervisor, Waiter | … | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if !query.trim() and !!menu // !nav and !p.readOnly; screens/order/phone/PhoneOrderScreen.tsx:177 |
| Cashier, Manager, Supervisor, Waiter | Ask to void an item | setStep("voidPick") | — | shown with pos:order:item:void | none | code only, not on screen at load: shown if !rights.canVoidLine && rights.canAskVoidLine; screens/order/parts/TableActionsSheet.tsx:411 |
| Supervisor, Waiter | … | runs: select(r) | — | — | none | code only, not on screen at load: shown if !rows.length === 0 and !loadError and !loading; screens/reservations/ReservationsScreen.tsx:412 |
| Accountant, Manager | … | runs: go({ item: l.inventoryItemId }) | — | — | none | code only, not on screen at load: shown if !rows.length === 0; screens/manager/StockScreen.tsx:149 |
| Accountant, Manager, Owner | Open my screens | goes to "/login" | — | — | none | code only, not on screen at load: shown if !s.role; screens/backoffice/BackOfficeShell.tsx:74 |
| Cashier, Manager, Supervisor, Waiter | Food or Drinks | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if !searching; screens/order/parts/MenuPane.tsx:147 |
| Cashier, Manager, Supervisor, Waiter | … | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if !searching; screens/order/parts/MenuPane.tsx:171 |
| Cashier, Manager, Supervisor, Waiter | Close | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if !stock && canAnswer; screens/order/parts/SoldOutItemSheet.tsx:69 |
| Cashier, Manager, Supervisor, Waiter | Stop waiting for this payment | runs: setStopping(true) | — | — | e2e/j1/night-acts.spec.ts, e2e/j1/section6.spec.ts | code only, not on screen at load: shown if !stopping and onCancelPending; screens/order/parts/PayPane.tsx:337 |
| Cashier, Manager, Supervisor, Waiter | Add a tip | runs: setTipOpen(true) | — | — | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if !tipOpen and !tipDone and tipsOn && onTip; screens/order/parts/PayPane.tsx:434 |
| Accountant, Manager, Owner | … | runs action.onClick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if action; screens/backoffice/parts.tsx:82 |
| Supervisor, Waiter | Cancel booking | setSheet("cancel") | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load: shown if actions.has("cancel") and actions.has("changeTable") // actions.has("cancel") // actions.has("noShow"); screens/reservations/ReservationsScreen.tsx:364 |
| Supervisor, Waiter | Change table | setSheet("changeTable") | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load: shown if actions.has("changeTable") and actions.has("changeTable") // actions.has("cancel") // actions.has("noShow"); screens/reservations/ReservationsScreen.tsx:354 |
| Supervisor, Waiter | No-show | setSheet("noShow") | — | — | e2e/t8/supervisor.spec.ts | code only, not on screen at load: shown if actions.has("noShow") and actions.has("changeTable") // actions.has("cancel") // actions.has("noShow"); screens/reservations/ReservationsScreen.tsx:359 |
| Cashier, Manager, Supervisor, Waiter | All areas | runs: { setAreaPick(ALL_AREAS); setWhosePick("all"); } | — | — | e2e/t1/floor.spec.ts | code only, not on screen at load: shown if allAreasOffered and terminal && source && tiles.length; screens/floor/FloorScreen.tsx:399 |
| Cashier, Manager, Supervisor, Waiter | Wrong method? | runs: { setChangedWords(null); setChanging(true); } | — | — | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if canChangeMethod && paid.length and !detailQ.isError // !receipt and !detailQ.isLoading; screens/receipts/ReceiptsScreen.tsx:255 |
| Cashier, Manager, Supervisor, Waiter | Refund | runs: setRefunding(true) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+2) | code only, not on screen at load: shown if canRefund and !detailQ.isError // !receipt and !detailQ.isLoading; screens/receipts/ReceiptsScreen.tsx:260 |
| Cashier, Manager, Supervisor, Waiter | Same again | setSheet(null) | — | — | e2e/order/waiter.spec.ts | code only, not on screen at load: shown if canSameAgain; screens/order/parts/TableActionsSheet.tsx:415 |
| Cashier, Supervisor | Close | setOpen(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t5/chains.spec.ts (+5) | code only, not on screen at load: shown if chosen; screens/printing/PrintQueueScreen.tsx:162 |
| Cashier, Supervisor | Print here | sends it | POST /api/pos/orders/:/bill/print | pos:orders:write | none | code only, not on screen at load: shown if chosen; screens/printing/PrintQueueScreen.tsx:166 |
| Cashier, Supervisor | Retry | sends it | POST /api/print-jobs/:/retry | pos:orders:read | none | code only, not on screen at load: shown if chosen.status === "FAILED" and chosen; screens/printing/PrintQueueScreen.tsx:170 |
| Cashier, Supervisor | Print again | sends it | POST /api/print-jobs/:/again | pos:orders:write | none | code only, not on screen at load: shown if chosen.status === "PRINTED" and !chosen.status === "FAILED" and chosen; screens/printing/PrintQueueScreen.tsx:174 |
| Accountant, Manager, Owner | Cancel | runs: setDates(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if dates; screens/backoffice/ReportScreen.tsx:172 |
| Accountant, Manager, Owner | Show these days | runs: { frame.chooseDates(dates.from, dates.to); setDates(null); } | — | — | e2e/t12/0-shots.spec.ts | code only, not on screen at load: shown if dates; screens/backoffice/ReportScreen.tsx:173 |
| Cashier, Manager, Supervisor, Waiter | … | runs onArm (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if density === "touch" and !searching; screens/order/parts/MenuPane.tsx:159 |
| Cashier, Manager, Supervisor, Waiter | Leave it in Approvals / Done | runs onClose (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if done; screens/receipts/ReceiptsScreen.tsx:567 |
| Cashier, Store, Supervisor, Waiter | Keep working | runs: setEnding(false) | — | — | e2e/t1/me.spec.ts | code only, not on screen at load: shown if ending; screens/me/MeScreen.tsx:436 |
| Cashier, Store, Supervisor, Waiter | End my shift | sends it | POST /api/shifts/:/close, POST /api/shifts/open | pos:shift:close, pos:shift:open | e2e/t1/me.spec.ts, e2e/t5/chains.spec.ts (+1) | code only, not on screen at load: shown if ending; screens/me/MeScreen.tsx:439 |
| Cashier, Manager, Supervisor, Waiter | … | runs extraAction.onClick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if extraAction and terminal && source && tiles.length; screens/floor/FloorScreen.tsx:427 |
| Cashier, Manager, Supervisor, Waiter | … | runs extraAction.onClick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if extraAction; screens/floor/FloorScreen.tsx:348 |
| Cashier, Manager, Supervisor, Waiter | Print bill | runs onPrintBill (given by the screen that holds it) | — | — | e2e/order/data.spec.ts, e2e/t8/pay.spec.ts | code only, not on screen at load: shown if filled === "printBill" and !filled === "takePayment" and !filled === "send"; screens/order/parts/OrderPanel.tsx:78 |
| Cashier, Manager, Supervisor, Waiter | Sending… | sends it | GET /api/pos/orders, POST /api/pos/orders, POST /api/pos/orders/:/items, POST /api/pos/orders/:/send | pos:orders:read, pos:orders:write | e2e/order/data.spec.ts, e2e/t8/rights.spec.ts | code only, not on screen at load: shown if filled === "send"; screens/order/parts/OrderPanel.tsx:70 |
| Cashier, Manager, Supervisor, Waiter | Take payment | setPaying(true) | — | — | e2e/order/actions.spec.ts, e2e/order/data.spec.ts (+6) | code only, not on screen at load: shown if filled === "takePayment" and !filled === "send"; screens/order/parts/OrderPanel.tsx:74 |
| Cashier, Manager, Supervisor, Waiter | (Tile with no words) | runs open (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if found.length and query.trim() and searching; screens/floor/FloorScreen.tsx:225 |
| Cashier, Manager, Supervisor, Waiter | … › | runs back (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if frame === "laptop"; screens/order/OrderScreen.tsx:1080 |
| Cashier, Manager, Supervisor, Waiter | All | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if group && group.subgroups.length > 1 and !query.trim() and !!menu // !nav; screens/order/phone/PhoneOrderScreen.tsx:183 |
| Cashier, Manager, Supervisor, Waiter | … | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if group && group.subgroups.length > 1 and !query.trim() and !!menu // !nav; screens/order/phone/PhoneOrderScreen.tsx:185 |
| Cashier, Manager, Supervisor, Waiter | … | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if group && group.subgroups.length > 1 and !searching; screens/order/parts/MenuPane.tsx:179 |
| Cashier, Store, Supervisor, Waiter | Hand over your tables | runs: setOfferOpen(true) | — | — | e2e/t5/chains.spec.ts, e2e/t5/tables.spec.ts | code only, not on screen at load: shown if handingOver && user?.id; screens/me/MeScreen.tsx:322 |
| Supervisor, Waiter | Give the deposit back | runs: setOutcome("REFUND") | — | — | none | code only, not on screen at load: shown if hasDeposit; screens/reservations/ReservationsScreen.tsx:670 |
| Supervisor, Waiter | Keep the deposit | runs: setOutcome("FORFEIT") | — | — | none | code only, not on screen at load: shown if hasDeposit; screens/reservations/ReservationsScreen.tsx:671 |
| Supervisor, Waiter | Keep the deposit | runs: setNoShowOutcome("FORFEIT") | — | — | none | code only, not on screen at load: shown if heldDeposit(selected) > 0n; screens/reservations/ReservationsScreen.tsx:539 |
| Supervisor, Waiter | Give it back | runs: setNoShowOutcome("REFUND") | — | — | none | code only, not on screen at load: shown if heldDeposit(selected) > 0n; screens/reservations/ReservationsScreen.tsx:540 |
| Cashier, Manager, Supervisor, Waiter | More · … | runs: setMoreGroups(true) | — | — | e2e/order/phone.spec.ts, e2e/t5/chains.spec.ts | code only, not on screen at load: shown if hiddenCount > 0 and !query.trim() and !!menu // !nav; screens/order/phone/PhoneOrderScreen.tsx:179 |
| Cashier, Manager, Supervisor, Waiter | Same again | runs onSameAgain (given by the screen that holds it) | — | — | e2e/order/waiter.spec.ts | code only, not on screen at load: shown if i === 0 && canSameAgain && onSameAgain; screens/order/parts/OrderPanel.tsx:152 |
| Cashier, Manager, Supervisor, Waiter | Same again | runs onSameAgain (given by the screen that holds it) | — | — | e2e/order/waiter.spec.ts | code only, not on screen at load: shown if i === 0 && p.canSameAgain and orderOpen; screens/order/phone/PhoneOrderScreen.tsx:287 |
| Kitchen (chef), Store | Change | runs: setItem(null) | — | — | e2e/t1/reservations.spec.ts, e2e/order/actions.spec.ts (+5) | code only, not on screen at load: shown if item; screens/store/StockSheets.tsx:209 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setServing(s) | — | — | none | code only, not on screen at load: shown if item.servings.length > 1; screens/order/parts/ItemSheet.tsx:131 |
| Cashier, Manager, Supervisor, Waiter | Remove | runs: session.remove(l.key) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load: shown if l.unsendable and unsent.length and orderOpen; screens/order/phone/PhoneOrderScreen.tsx:275 |
| Cashier, Manager, Supervisor, Waiter | Bill … · … | runs: open(o.id) | — | — | none | code only, not on screen at load: shown if listed.length; screens/receipts/ReceiptsScreen.tsx:369 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setAreaPick(a.key); setListingAreas(false); } | — | — | none | code only, not on screen at load: shown if listingAreas; screens/floor/FloorScreen.tsx:241 |
| Supervisor, Waiter | Try again | runs: void qc.invalidateQueries({ queryKey: KEY }) | — | — | none | code only, not on screen at load: shown if loadError and !loading; screens/reservations/ReservationsScreen.tsx:389 |
| Cashier, Manager, Supervisor, Waiter | Exact | runs: setTyped(String(Math.trunc(due / 100))) | — | — | e2e/order/actions.spec.ts | code only, not on screen at load: shown if method === "CASH"; screens/order/parts/PayPane.tsx:443 |
| Cashier, Manager, Supervisor, Waiter | … | runs: setTyped(String(Math.trunc(a / 100))) | — | — | none | code only, not on screen at load: shown if method === "CASH"; screens/order/parts/PayPane.tsx:445 |
| Cashier, Manager, Supervisor, Waiter | No message yet: mark … pending | sends it | POST /api/pos/orders/:/payments/pending | pos:payment:create | none | code only, not on screen at load: shown if method === "MOMO" && onPending and !method === "CASH"; screens/order/parts/PayPane.tsx:478 |
| Cashier, Manager, Supervisor, Waiter | … | sends it | PATCH /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load: shown if mixer; screens/order/parts/MenuPane.tsx:192 |
| Cashier, Manager, Supervisor, Waiter | With the next Send | runs: setHold(false) | — | — | none | code only, not on screen at load: shown if mode === "add" // initial.hold !== undefined; screens/order/parts/ItemSheet.tsx:180 |
| Cashier, Manager, Supervisor, Waiter | Hold for later | runs: setHold(true) | — | — | e2e/t5/chains.spec.ts | code only, not on screen at load: shown if mode === "add" // initial.hold !== undefined; screens/order/parts/ItemSheet.tsx:181 |
| Cashier, Manager, Supervisor, Waiter | Remove | setSheet(null) | DELETE /api/pos/orders/:/items/: | pos:orders:write | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load: shown if mode === "edit" && onRemove; screens/order/parts/ItemSheet.tsx:91 |
| Cashier, Manager, Supervisor, Waiter | … | runs onNav (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if moreGroups && menu && section; screens/order/phone/PhoneOrderScreen.tsx:225 |
| Cashier, Manager, Supervisor, Waiter | Change | runs: setCap(null) | — | — | e2e/t1/reservations.spec.ts, e2e/order/actions.spec.ts (+5) | code only, not on screen at load: shown if needPin; screens/order/parts/ExceptionSteps.tsx:149 |
| Cashier, Manager, Supervisor, Waiter | Change | runs: setNeedPin(false) | — | — | e2e/t1/reservations.spec.ts, e2e/order/actions.spec.ts (+5) | code only, not on screen at load: shown if needPin; screens/receipts/ChangeMethodSheet.tsx:80 |
| Cashier, Manager, Supervisor, Waiter | Firing… / Fire now | sends it | POST /api/pos/orders/:/fire | pos:orders:write | none | code only, not on screen at load: shown if onFire && held.some((l) => l.held && !l.fireAt) and held.length; screens/order/parts/OrderPanel.tsx:134 |
| Cashier, Manager, Supervisor, Waiter | More for this table | setSheet({ kind: "actions" }) | — | — | e2e/order/actions.spec.ts, e2e/order/evening.spec.ts (+8) | code only, not on screen at load: shown if onMore; screens/order/parts/OrderPanel.tsx:198 |
| Cashier, Manager, Supervisor, Waiter | New tab | setTabError(null); setTabNote("") | — | — | e2e/t5/chains.spec.ts, e2e/t5/tables.spec.ts (+1) | code only, not on screen at load: shown if onNewTab && tabsArea; screens/floor/FloorScreen.tsx:163 |
| Cashier, Manager, Supervisor, Waiter | Printing… / Print receipt | sends it | POST /api/pos/orders/:/receipt/print | pos:orders:write | none | code only, not on screen at load: shown if onPrintReceipt; screens/order/parts/PayPane.tsx:232 |
| Cashier, Manager, Supervisor, Waiter | Remove | sends it | DELETE /api/pos/orders/:/items/: | pos:orders:write | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts (+3) | code only, not on screen at load: shown if onRemove and l.unsendable and unsent.length; screens/order/parts/OrderPanel.tsx:117 |
| Cashier, Manager, Supervisor, Waiter | Split this bill | setSheet({ kind: "actions", step: "split" }) | — | — | none | code only, not on screen at load: shown if onSplit; screens/order/parts/BillSheet.tsx:233 |
| Supervisor, Waiter | … | runs: setChoice(t.id) | — | — | none | code only, not on screen at load: shown if options.length and actions.has("seat"); screens/reservations/ReservationsScreen.tsx:324 |
| Cashier, Manager, Supervisor, Waiter | Walk-out | setStep("walkOut") | — | — | e2e/t8/t11-bends-chain.spec.ts, e2e/t12/journeys.spec.ts | code only, not on screen at load: shown if orderId && canWalkOut && savedLines > 0; screens/order/parts/TableActionsSheet.tsx:416 |
| Cashier, Manager, Supervisor, Waiter | On the house or staff meal | setStep("give") | — | shown with pos:orders:write | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if orderId && rights.canOrder && savedLines > 0 && canGive; screens/order/parts/TableActionsSheet.tsx:414 |
| Cashier, Manager, Supervisor, Waiter | Change a price | setStep("price") | — | shown with pos:orders:write | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if orderId && rights.canOrder && savedLines > 0; screens/order/parts/TableActionsSheet.tsx:413 |
| Cashier, Manager, Supervisor, Waiter | Open item | setStep("openItem") | — | shown with pos:orders:write | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if orderId && rights.canOrder; screens/order/parts/TableActionsSheet.tsx:412 |
| Cashier, Manager, Supervisor, Waiter | … | not read from the code | — | — | none | code only, not on screen at load: shown if orderOpen; screens/order/phone/PhoneOrderScreen.tsx:291 |
| Cashier, Manager, Supervisor, Waiter | Cancel | runs onArm (given by the screen that holds it) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if p.armedQty and !!menu // !nav and !p.readOnly; screens/order/phone/PhoneOrderScreen.tsx:194 |
| Cashier, Manager, Supervisor, Waiter | Print bill | runs p.onPrintBill (given by the screen that holds it) | — | — | e2e/order/data.spec.ts, e2e/t8/pay.spec.ts | code only, not on screen at load: shown if p.filled === "printBill" and !p.filled === "takePayment" and !p.filled === "send"; screens/order/phone/PhoneOrderScreen.tsx:141 |
| Cashier, Manager, Supervisor, Waiter | Take payment | runs p.onTakePayment (given by the screen that holds it) | — | — | e2e/order/actions.spec.ts, e2e/order/data.spec.ts (+6) | code only, not on screen at load: shown if p.filled === "takePayment" and !p.filled === "send"; screens/order/phone/PhoneOrderScreen.tsx:139 |
| Cashier, Manager, Supervisor, Waiter | … | sends it | PATCH /api/pos/orders/:/items/: | pos:orders:write | none | code only, not on screen at load: shown if p.mixer and !!menu // !nav and !p.readOnly; screens/order/phone/PhoneOrderScreen.tsx:204 |
| Cashier, Manager, Supervisor, Waiter | Firing… / Fire now | runs p.onFire (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if p.onFire && held.some((l) => l.held && !l.fireAt) and held.length and orderOpen; screens/order/phone/PhoneOrderScreen.tsx:258 |
| Cashier, Manager, Supervisor, Waiter | Print bill | runs p.onPrintBill (given by the screen that holds it) | — | shown with pos:orders:write | e2e/order/data.spec.ts, e2e/t8/pay.spec.ts | code only, not on screen at load: shown if p.rights.canRequestBill && ((p.filled === "send" && rounds.length > 0) // p.filled === "ta and orderOpen; screens/order/phone/PhoneOrderScreen.tsx:245 |
| Cashier, Manager, Supervisor, Waiter | More for this table | runs p.onMore (given by the screen that holds it) | — | — | e2e/order/actions.spec.ts, e2e/order/evening.spec.ts (+8) | code only, not on screen at load: shown if p.showMore && !p.payPane; screens/order/phone/PhoneOrderScreen.tsx:152 |
| Accountant, Manager | Back to the list | runs: go({ item: undefined }) | — | — | none | code only, not on screen at load: shown if phone and !!itemId; screens/manager/StockScreen.tsx:90 |
| Accountant, Manager, Owner | … | runs: { frame.choosePeriod(p.key); setDates(null); } | — | — | none | code only, not on screen at load: shown if phone and dates; screens/backoffice/ReportScreen.tsx:192 |
| Cashier, Manager, Supervisor, Waiter | Saving… / Set UGX … | sends it | POST /api/pos/orders/:/lines/:/price | pos:orders:write | none | code only, not on screen at load: shown if pinStep; screens/order/parts/ExceptionSteps.tsx:185 |
| Cashier, Manager, Supervisor, Waiter | Change | runs: setPinStep(false) | — | — | e2e/t1/reservations.spec.ts, e2e/order/actions.spec.ts (+5) | code only, not on screen at load: shown if pinStep; screens/order/parts/ExceptionSteps.tsx:201 |
| Kitchen (chef), Waiter | Try again | runs: void q.refetch() | — | — | none | code only, not on screen at load: shown if q.isError; screens/ready/ReadyScreen.tsx:110 |
| Cashier, Manager, Supervisor, Waiter | Saving… / Take it off the list | sends it | POST /api/pos/refunds/:/not-sent | pos:refund:create | none | code only, not on screen at load: shown if r.approved && notSent?.id === r.id; screens/receipts/MoneyToSendBack.tsx:131 |
| Cashier, Manager, Supervisor, Waiter | Keep it | runs: setNotSent(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/supervisor.spec.ts | code only, not on screen at load: shown if r.approved && notSent?.id === r.id; screens/receipts/MoneyToSendBack.tsx:134 |
| Cashier, Manager, Supervisor, Waiter | It was not sent | runs: setNotSent({ id: r.id, why: "" }) | — | — | e2e/j1/night-acts.spec.ts | code only, not on screen at load: shown if r.approved and !r.approved && notSent?.id === r.id; screens/receipts/MoneyToSendBack.tsx:138 |
| Cashier, Manager, Supervisor, Waiter | Saving… / Save the reference | sends it | POST /api/pos/refunds/:/reference | pos:refund:create | none | code only, not on screen at load: shown if r.approved; screens/receipts/MoneyToSendBack.tsx:122 |
| Cashier, Manager, Supervisor, Waiter | Take it over | setSheet({ kind: "takeover" }) | — | — | e2e/order/waiter.spec.ts | code only, not on screen at load: shown if readOnly and !reservation && !order && !summary && session.status === "ready" and !closed && order; screens/order/OrderScreen.tsx:1007 |
| Cashier, Manager, Supervisor, Waiter | Seating… / Seat them here | runs onSeat (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if reservation && !order && !summary && session.status === "ready" and !closed && order and !payPane; screens/order/OrderScreen.tsx:972 |
| Cashier, Manager, Supervisor, Waiter | Discount | setStep("discount") | — | — | e2e/order/actions.spec.ts | code only, not on screen at load: shown if rights.canAskDiscount && !hasPayment; screens/order/parts/TableActionsSheet.tsx:409 |
| Cashier, Manager, Supervisor, Waiter | Change waiter | setStep("waiter") | — | shown with pos:order:transfer | e2e/order/actions.spec.ts, e2e/t5/sweep.spec.ts (+1) | code only, not on screen at load: shown if rights.canChangeWaiter; screens/order/parts/TableActionsSheet.tsx:407 |
| Cashier, Manager, Supervisor, Waiter | Table status | setStep("status") | — | shown with pos:table:write | e2e/order/actions.spec.ts | code only, not on screen at load: shown if rights.canSetTableStatus && tableId; screens/order/parts/TableActionsSheet.tsx:421 |
| Cashier, Manager, Supervisor, Waiter | Split bill | setStep("split") | — | shown with pos:order:split | e2e/order/actions.spec.ts, e2e/t5/sweep.spec.ts (+2) | code only, not on screen at load: shown if rights.canSplit; screens/order/parts/TableActionsSheet.tsx:406 |
| Cashier, Manager, Supervisor, Waiter | Void an item | setStep("voidPick") | — | shown with pos:order:item:void | e2e/order/evening.spec.ts, e2e/order/phone.spec.ts (+1) | code only, not on screen at load: shown if rights.canVoidLine; screens/order/parts/TableActionsSheet.tsx:410 |
| Cashier, Manager, Supervisor, Waiter | Cancel the order | setStep("cancel") | — | shown with pos:orders:void | e2e/order/actions.spec.ts | code only, not on screen at load: shown if rights.canVoidOrder && !hasPayment; screens/order/parts/TableActionsSheet.tsx:417 |
| Accountant, Manager | To buy | goes to "/manager/stock/to-buy" | — | — | e2e/k3/reader.spec.ts | code only, not on screen at load: shown if role === "manager"; screens/manager/StockScreen.tsx:164 |
| Accountant, Manager | Count | goes to "/manager/stock/count" | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+5) | code only, not on screen at load: shown if role === "manager"; screens/manager/StockScreen.tsx:165 |
| Accountant, Manager | Receive a delivery | goes to "/manager/stock/receive" | — | — | none | code only, not on screen at load: shown if role === "manager"; screens/manager/StockScreen.tsx:167 |
| Cashier, Manager, Supervisor, Waiter | Whose tables | runs: setWhosePick(k as "mine" / "all") | — | — | none | code only, not on screen at load: shown if role === "waiter" and terminal && source && tiles.length; screens/floor/FloorScreen.tsx:416 |
| Cashier, Manager, Supervisor, Waiter | Whose tables | runs: setWhosePick(k as "mine" / "all") | — | — | none | code only, not on screen at load: shown if role === "waiter"; screens/floor/FloorScreen.tsx:336 |
| Cashier, Manager, Supervisor, Waiter | Back to the menu | runs onCloseSearch (given by the screen that holds it) | — | — | e2e/order/evening.spec.ts, e2e/order/waiter.spec.ts | code only, not on screen at load: shown if searching; screens/order/parts/MenuPane.tsx:134 |
| Cashier, Manager, Supervisor, Waiter | Refund | runs: setRefundOpen(true) | — | shown with pos:refund:create | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+2) | code only, not on screen at load: shown if serverActions?.includes("REFUND") && (user?.permissions ?? []).includes("pos:refund:create and closed && order; screens/order/OrderScreen.tsx:784 |
| Cashier, Manager, Supervisor, Waiter | All that is left | runs: setShareIdx(null) | — | — | none | code only, not on screen at load: shown if shares.length > 1 and !method === "CASH"; screens/order/parts/PayPane.tsx:464 |
| Cashier, Manager, Supervisor, Waiter | Share … | runs: setShareIdx(i) | — | — | e2e/t8/pay.spec.ts | code only, not on screen at load: shown if shares.length > 1 and !method === "CASH"; screens/order/parts/PayPane.tsx:466 |
| Cashier, Manager, Supervisor, Waiter | Leave without sending | setSheet(null); closes | — | — | e2e/order/kept.spec.ts, e2e/order/taps.spec.ts (+1) | code only, not on screen at load: shown if sheet?.kind === "leave"; screens/order/OrderScreen.tsx:522 |
| Cashier, Manager, Supervisor, Waiter | … | setSheet(null); closes | GET /api/pos/orders, POST /api/pos/orders, POST /api/pos/orders/:/items, POST /api/pos/orders/:/send | pos:orders:read, pos:orders:write | none | code only, not on screen at load: shown if sheet?.kind === "leave"; screens/order/OrderScreen.tsx:533 |
| Cashier, Manager, Supervisor, Waiter | Order … · … · … | setSheet(null) | — | — | none | code only, not on screen at load: shown if sheet?.kind === "orders"; screens/order/OrderScreen.tsx:689 |
| Cashier, Manager, Supervisor, Waiter | Print bill | runs onPrintBill (given by the screen that holds it) | — | — | e2e/order/data.spec.ts, e2e/t8/pay.spec.ts | code only, not on screen at load: shown if showPrintTonal; screens/order/parts/OrderPanel.tsx:200 |
| Cashier, Manager, Supervisor, Waiter | … | runs onPick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if single.length; screens/order/parts/MenuPane.tsx:80 |
| Cashier, Manager, Supervisor, Waiter | … | runs onPick (given by the screen that holds it) | — | — | none | code only, not on screen at load: shown if single.length; screens/order/phone/PhoneOrderScreen.tsx:78 |
| Kitchen (chef), Store | Received short / Received in full | setStep("pin") | — | — | none | code only, not on screen at load: shown if step === "check"; screens/store/StockSheets.tsx:76 |
| Cashier, Manager, Supervisor, Waiter | Cancel | setSheet(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if stock && canAnswer; screens/order/parts/SoldOutItemSheet.tsx:62 |
| Cashier, Manager, Supervisor, Waiter | Saving… / We have it | sends it | POST /api/menu/items/:/we-have-it | pos:menu:availability:write | none | code only, not on screen at load: shown if stock && canAnswer; screens/order/parts/SoldOutItemSheet.tsx:64 |
| Cashier, Manager, Supervisor, Waiter | Keep waiting | runs: { setStopping(false); setStopReason(""); } | — | — | none | code only, not on screen at load: shown if stopping and onCancelPending; screens/order/parts/PayPane.tsx:325 |
| Cashier, Manager, Supervisor, Waiter | Stop waiting for … | sends it | POST /api/payments/:/cancel-pending | pos:payment:cancel | e2e/j1/night-acts.spec.ts, e2e/j1/section6.spec.ts | code only, not on screen at load: shown if stopping and onCancelPending; screens/order/parts/PayPane.tsx:326 |
| Cashier, Manager, Supervisor, Waiter | Hand over this table | setStep("handover") | — | shown with pos:orders:write | e2e/t5/tables.spec.ts | code only, not on screen at load: shown if tableId && orderId && rights.canHandover; screens/order/parts/TableActionsSheet.tsx:408 |
| Cashier, Manager, Supervisor, Waiter | Split tables again | setStep("unjoin") | — | shown with pos:order:merge | e2e/t5/chains.spec.ts, e2e/t5/tables.spec.ts | code only, not on screen at load: shown if tableId && rights.canJoin && joinedHere.length; screens/order/parts/TableActionsSheet.tsx:404 |
| Cashier, Manager, Supervisor, Waiter | Join tables | setStep("join") | — | shown with pos:order:merge | e2e/order/actions.spec.ts, e2e/t5/chains.spec.ts (+2) | code only, not on screen at load: shown if tableId && rights.canJoin; screens/order/parts/TableActionsSheet.tsx:403 |
| Cashier, Manager, Supervisor, Waiter | Move a line | setStep("linePick") | — | shown with pos:order:move-items | e2e/t5/sweep.spec.ts, e2e/t5/tables.spec.ts | code only, not on screen at load: shown if tableId && rights.canMoveLine; screens/order/parts/TableActionsSheet.tsx:405 |
| Cashier, Manager, Supervisor, Waiter | Move table | setStep("move") | — | shown with pos:order:transfer | e2e/order/actions.spec.ts, e2e/t5/chains.spec.ts (+2) | code only, not on screen at load: shown if tableId && rights.canMoveTable; screens/order/parts/TableActionsSheet.tsx:402 |
| Cashier, Manager, Supervisor, Waiter | Cancel | setTabNote(null) | — | — | e2e/t1/receipts-till.spec.ts, e2e/t1/reservations.spec.ts (+4) | code only, not on screen at load: shown if tabNote !== null && tabsArea && onNewTab; screens/floor/FloorScreen.tsx:263 |
| Cashier, Manager, Supervisor, Waiter | Opening… / Open Tab … | setTabBusy(true); setTabError(null); setTabNote(null) | POST /api/areas/:/tabs | pos:orders:write | none | code only, not on screen at load: shown if tabNote !== null && tabsArea && onNewTab; screens/floor/FloorScreen.tsx:265 |
| Cashier, Manager, Supervisor, Waiter | … | setTabNote(n) | — | — | none | code only, not on screen at load: shown if tabNote !== null && tabsArea && onNewTab; screens/floor/FloorScreen.tsx:290 |
| Cashier, Manager, Supervisor, Waiter | … | runs: { setAreaPick(a.key); setWhosePick("all"); } | — | — | none | code only, not on screen at load: shown if terminal && source && tiles.length; screens/floor/FloorScreen.tsx:402 |
| Cashier, Manager, Supervisor, Waiter | Add the tip | sends it | POST /api/pos/orders/:/tip | pos:payment:create | e2e/t8/t11-bends-chain.spec.ts | code only, not on screen at load: shown if tipOpen and !tipDone and tipsOn && onTip; screens/order/parts/PayPane.tsx:417 |
| Supervisor, Waiter | Newer | runs: setHistoryPage((p) => p - 1) | — | — | none | code only, not on screen at load: shown if view === "history" && historyQ.data && historyQ.data.total > HISTORY_PAGE; screens/reservations/ReservationsScreen.tsx:468 |
| Supervisor, Waiter | Older | runs: setHistoryPage((p) => p + 1) | — | — | none | code only, not on screen at load: shown if view === "history" && historyQ.data && historyQ.data.total > HISTORY_PAGE; screens/reservations/ReservationsScreen.tsx:474 |
| Accountant, Manager, Owner | Show … more of … | setShown(shown + 25) | — | — | none | code only, not on screen at load: shown if view.rows.length > rows.length; screens/backoffice/ReportScreen.tsx:303 |
| Cashier, Manager, Supervisor, Waiter | A manager signs here | runs: setPinOpen(true) | — | — | none | code only, not on screen at load: shown if waiting and done; screens/receipts/ReceiptsScreen.tsx:571 |
| Cashier, Manager, Supervisor, Waiter | Newer | runs: setEarlierPage((p) => p - 1) | — | — | none | code only, not on screen at load: shown if when === "earlier"; screens/receipts/ReceiptsScreen.tsx:313 |
| Cashier, Manager, Supervisor, Waiter | Older | runs: setEarlierPage((p) => p + 1) | — | — | none | code only, not on screen at load: shown if when === "earlier"; screens/receipts/ReceiptsScreen.tsx:319 |
| Accountant | Open my Today | goes to TODAY_PATH[s.role as BackOfficeRole] | — | — | none | seen; screens/backoffice/BackOfficeShell.tsx:72 |
| Manager, Owner | Choose dates | runs: setDates({ from: frame.from ?? "", to: frame.to ?? "" }) | — | — | e2e/t12/0-shots.spec.ts | seen; screens/backoffice/ReportScreen.tsx:160 |
| Manager, Owner | Download (in the code: Downloading… / Download, the words come from data) | runs onDownload (given by the screen that holds it) | — | — | none | seen; screens/backoffice/ReportScreen.tsx:211 |
| Manager | Reports made before | goes to "/manager/reports/runs" | — | — | none | seen; screens/backoffice/ReportsScreen.tsx:70 |
| Manager | To buy | goes to "/manager/stock/to-buy" | — | — | e2e/k3/reader.spec.ts | seen; screens/manager/StockScreen.tsx:97 |
| Manager | Count | goes to "/manager/stock/count" | — | — | e2e/t1/receipts-till.spec.ts, e2e/t8/chains.spec.ts (+5) | seen; screens/manager/StockScreen.tsx:98 |
| Manager | Receive a delivery | goes to "/manager/stock/receive" | — | — | none | seen; screens/manager/StockScreen.tsx:99 |
| Cashier, Store, Supervisor, Waiter | Clock in | sends it | POST /api/shifts/:/close, POST /api/shifts/open, POST /api/hr/attendance/clock | pos:shift:close, pos:shift:open, pos:hr:attendance:clock | e2e/t1/me.spec.ts | seen; screens/me/MeScreen.tsx:308 |
| Cashier, Supervisor, Waiter | End my shift | sends it | POST /api/shifts/:/close, POST /api/shifts/open | pos:shift:close, pos:shift:open | e2e/t1/me.spec.ts, e2e/t5/chains.spec.ts (+1) | seen; screens/me/MeScreen.tsx:342 |
| Store | Start my shift | sends it | POST /api/shifts/:/close, POST /api/shifts/open | pos:shift:close, pos:shift:open | e2e/t8/shift.spec.ts, e2e/k3/reader.spec.ts | seen; screens/me/MeScreen.tsx:342 |
| Cashier, Store, Supervisor, Waiter | Ask for leave | runs: setAsking(true) | — | — | e2e/t1/me.spec.ts | seen; screens/me/MeScreen.tsx:406 |
| Cashier, Supervisor | Print queue | goes to `/${role}/printing` | — | — | none | seen; screens/me/MeScreen.tsx:418 |
| Cashier, Store, Supervisor, Waiter | Log out | runs: void doLogout() | — | — | e2e/t1/me.spec.ts | seen; screens/me/MeScreen.tsx:422 |
| Manager | Move table | setSheet({ kind: "actions", step: "move" }) | — | shown with pos:order:transfer | e2e/order/actions.spec.ts, e2e/t5/chains.spec.ts (+2) | seen; screens/order/OrderScreen.tsx:1090 |
| Manager | Split bill | setSheet({ kind: "actions", step: "split" }) | — | shown with pos:order:split | e2e/order/actions.spec.ts, e2e/t5/sweep.spec.ts (+2) | seen; screens/order/OrderScreen.tsx:1095 |
| Manager | Discount | setSheet({ kind: "actions", step: "discount" }) | — | shown with pos:discount:request | e2e/order/actions.spec.ts, e2e/t8/rights.spec.ts | seen; screens/order/OrderScreen.tsx:1100 |
| Cashier, Manager, Supervisor, Waiter | More for this table | setSheet({ kind: "actions" }) | — | — | e2e/order/actions.spec.ts, e2e/order/evening.spec.ts (+8) | seen; screens/order/OrderScreen.tsx:1106 |
| Waiter | All tables (in the code: All …, the words come from data) | runs onNav (given by the screen that holds it) | — | — | none | seen; screens/order/parts/MenuPane.tsx:177 |
| Cashier, Manager, Supervisor | Send 4 items (in the code: Sending…, the words come from data) | runs p.onSend (given by the screen that holds it) | — | — | e2e/order/data.spec.ts, e2e/t8/rights.spec.ts | seen; screens/order/phone/PhoneOrderScreen.tsx:135 |
| Waiter | Send 3 items (in the code: Sending…, the words come from data) | runs p.onSend (given by the screen that holds it) | — | — | e2e/order/data.spec.ts, e2e/t8/rights.spec.ts | seen; screens/order/phone/PhoneOrderScreen.tsx:135 |
| Cashier, Supervisor | Nothing waiting (in the code: Print the next one here · … waiting / Nothing waiting, the words come from data) | sends it | POST /api/print-jobs/next, POST /api/pos/orders/:/bill/print, POST /api/print-jobs/:/printed | pos:orders:read, pos:orders:write | none | seen; screens/printing/PrintQueueScreen.tsx:194 |
| Waiter | Collected (in the code: Saving… / Collected, the words come from data) | sends it | POST /api/kds/tickets/:/collected | pos:orders:write | none | seen; screens/ready/ReadyScreen.tsx:148 |
| Supervisor | New reservation | setSheet("create") | — | — | e2e/t1/reservations.spec.ts, e2e/t8/supervisor.spec.ts | seen; screens/reservations/ReservationsScreen.tsx:576 |
| Store | Receive (in the code: Checking… / Receive, the words come from data) | opens /store/receive | POST /api/store-requests/:/receive | pos:store:request | e2e/t8/store.spec.ts, e2e/t8/t11-mince-chain.spec.ts | seen; screens/store/StockSheets.tsx:78 |
