# The API's modules, as they are

One line for each folder under `apps/api/src/modules` (60), what it does and its route prefixes under `/api`. Why each is kept, and what was removed or parked: `docs/direction/keep-park-remove.md`. Code shared by all of them is in `apps/api/src/common`.

| Module | What it does | Routes |
|---|---|---|
| `accounting` | Chart of accounts, cost centres, fiscal periods, the books' reports | `accounting` |
| `accounts-payable` | Supplier bills, payments, credit notes, recurring bills, reminders | `accounting/ap` |
| `accounts-receivable` | House accounts: invoices, receipts, credit notes, ageing | `accounting/ar` |
| `alerts` | Alert rules, channels, deliveries, digests, the owner's live feed | `alerts`, `owner` |
| `analytics` | Anomaly rules, risk thresholds, anomaly events, staff risk | `analytics` |
| `approval-requests` | Requests for approval (void, discount, refund, till variance), answered by PIN or from Approvals | `approval-requests` |
| `attendance` | Attendance records, leave requests, attendance policies | `hr` |
| `audit-timeline` | The audit log, read as a timeline | `audit` |
| `auth` | Sign-in by password or PIN, sessions and tokens, PIN set-up, invitations, password reset | `auth` |
| `bank-rec` | Bank accounts and statements, reconciliation, period close | `accounting` |
| `billing` | The venue's own Nimbus plan, subscription and usage; API keys and webhooks for outside systems | `billing`, `dev` |
| `billing-pesapal` | Paying the Nimbus subscription through Pesapal | `billing/pesapal` |
| `budget` | Budgets, the demand calendar, forecasts, buying suggestions | `finance`, `franchise` |
| `client-onboarding` | A new venue's set-up steps and invitations | `onboarding` |
| `controlplane` | Feature flags, maintenance windows, training sessions, their audit | `flags`, `maintenance-windows`, `training` |
| `dashboards` | Dashboard figures and the live figures stream | `dash`, `stream` |
| `day-close` | Closing the business day, carrying tables over, walk-outs, the report book | `day-close`, `pos/orders`, `report-book` |
| `device-registry` | Devices, printers and print routes | `devices` |
| `discounts` | Discounts on a bill | `pos` |
| `documents` | Stored files and the storage settings | `documents` |
| `events` | Events, ticket classes, bookings, check-in | `events` |
| `exports` | Data exports and their downloads | `exports` |
| `feedback` | Guest feedback, NPS, the public feedback page | `feedback` |
| `floor` | Floor plans and tables | `floor-plans`, `tables` |
| `franchise` | Branches in a group: rankings, transfers, digests, scorecards | `franchise` |
| `franchise-analytics` | Consolidated finance and figures across branches | `franchise` |
| `hms-integration` | The hotel link, for callers with an API key | `hms` |
| `hr` | Employees, contracts, positions, compensation | `hr` |
| `inventory` | Stock items, batches and adjustments | `inventory` |
| `kds` | The kitchen display: the queue, ready, recall, how long a ticket may wait | `kds` |
| `ledger` | Posting sales and payments into the books | `accounting` |
| `menu` | Menu, categories, servings, modifiers, sold out and back | `menu` |
| `merchant-payments` | Connecting the venue's payment provider | `merchant/payments` |
| `money-capture` | T16A: what a true number needs. "Messages are slow" windows, the same last 4 digits once a day, guests on a bill, giving back one of several, opening a paid bill again, a day's VAT by rate, takeaway hand-over, returning a deposit, what the apps owe, pays later, letting an agreed spend go, the waiting list | `pos/mobile-money`, `pos/digits`, `pos/orders`, `pos/waiting`, `money`, `reservations` |
| `money-exceptions` | Open items, price changes, gifts, tips, payments waiting for confirmation, changing a method, no-sale, happy hours | `pos/orders`, `payments`, `tills`, `happy-hours` |
| `ops-portal` | Nimbus's own operator portal; its `ops:*` keys have no holder yet | `ops` |
| `orders` | Orders and their lines: send, void, bills | `orders`, `pos/orders` |
| `payments` | Taking payment on a bill; provider adapters and their callbacks | `payments`, `pos`, `webhooks`, `stream` |
| `payroll` | Pay components, adjustments, pay runs, payslips | `payroll` |
| `pos-handoff` | Merging, splitting and moving bills, tables and lines | `pos/orders` |
| `printing` | Printed bills and receipts, and the stations' print queue | `pos/orders`, `print`, `print-jobs` |
| `public-commerce` | The venue's public page, public events, booking holds | `merchant`, `public` |
| `public-commerce-payments` | Payments made from the public page | `public/payments` |
| `quick-sale` | The door and bar quick sale: the sale and its payment in one | `pos` |
| `receipts` | Receipts and reprints | `receipts` |
| `recipes` | Recipes and their cost | `inventory` |
| `refunds` | Refunds | `pos` |
| `reliability` | Idempotency keys, sync jobs, replays and conflicts | `idempotency`, `sync` |
| `reports` | Report runs, the report catalogue, exports of a run | `reports` |
| `reservations` | Reservations, deposits, their history | `reservations` |
| `seating` | Areas, tabs, putting tables away, seats, moving, joining and splitting tables | `areas`, `tables`, `tabs`, `handovers`, `pos` |
| `settings` | Organisation settings: currency, tax, rounding, thresholds | `settings`, `thresholds` |
| `shifts` | Shifts: start, end, the close summary | `shifts` |
| `staff-alerts` | Alerts on staff screens, read and cleared | `alerts` |
| `stock` | Stores, stock movements, requests, counts, deliveries, purchase orders, costs, sold out from stock | `stock`, `stores`, `stock-counts`, `store-requests`, `deliveries`, `purchase-orders`, `to-buy`, `cost` |
| `tenancy` | Organisations, branches, memberships | `orgs`, `branches`, `me` |
| `tickets` | Holding and firing courses, the stations' ready list, the floor's state | `kds`, `floor`, `pos/orders` |
| `tills` | Till sessions, cash movements, safe drops, reconciliation | `tills` |
| `workforce` | The rota: shift templates, schedules, assignments, coverage rules | `workforce` |
| `write-guard` | Refuses writes by category during maintenance or an outage (no routes) | |
