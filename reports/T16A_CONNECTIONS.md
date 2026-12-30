# T16A connections: each new record and action, what it touches, who hears of it, where it is seen

One row for each record and action T16A adds. **Changes** is what the write does. **Told** is who learns of it: every write below also lands in `change_log` (column names only, same transaction) and, where noted, in `audit_logs` (now with its organisation and branch). **Seen** is the screen or route where a person reads it today. **Report** is the report it feeds; "nowhere yet" names the run that brings it (run order: `docs/direction/v3/11_RUN_ORDER.md`).

Evidence grades: [code] read in the code or proved by a unit test; [emulation] driven by an API e2e on a local database.

## New records

| Record | Changes | Told | Seen | Report |
|---|---|---|---|---|
| `legal_entities` (company) | One per organisation; every branch points at one (`branches.legal_entity_id`). Made by the migration for existing ones and by `ensureCompany` for new ones [code] | change_log | `GET /api/money/day-tax` names it implicitly (registered or not) | Nowhere yet: S3 (office, taxes) shows it; L1 hangs the books on it |
| `tax_registrations` | "Registered for VAT from (date)"; a bill on a day outside it gets no tax and `tax_state = NOT_REGISTERED` [emulation] | change_log | The bill's `taxState` in the order answer | Nowhere yet: S3; L2 posts by it |
| `tax_codes`, `tax_rates` | Sale groups (standard, zero, exempt), each rate with a first day, closed not edited; `tax_categories.tax_code_id` points a dish's group at one [emulation] | change_log | Line `taxRatePct` and `taxTreatment` in the order answer | `GET /api/money/day-tax` (a day's VAT by rate); T17 measures; L2 posts by it |
| `discount_lines` | The lines and values a discount was asked on (S-33) [emulation] | change_log; audit `DISCOUNT_*` as before | The discount's answer | Nowhere yet: T17 (one definition of "discount") |
| `digit_claims` | Each use of the same last 4 digits in a trading day, numbered; the second needs a named second person (`let_through_by_id`) [emulation, races] | change_log; audit on the payment or deposit | `GET /api/pos/digits/:last4` (who used them, for what) | Nowhere yet: T19 (a second name on deposits); T21 (the day's chain) |
| `slow_message_windows` | "Messages are slow": a 15-minute window a supervisor opens; "not seen" inside it does not ask again [emulation] | change_log; audit | `GET /api/pos/mobile-money/slow` | Nowhere yet: T21 lists it on the day |
| `refund_lines` | What was given back from a line, with the tax stored on that line [emulation] | change_log; audit `DISH_GIVEN_BACK` | The order answer (`returnedQty`) | Nowhere yet: T17; L5 statements |
| `waiting_entries` | The waiting list: name, guests, phone, told how long, seated or left; the phone is wiped at day close [emulation] | change_log; audit without name or phone | `GET /api/pos/waiting` | Nowhere yet: S1 (host screens) |
| `change_log` | One line per write to any table, in the same transaction, column names only, no values [emulation] | it is the telling | Read by `t16a-records` e2e; no screen | Nowhere yet: T18V (the Nimbus box copies by it) |
| `audit_logs.org_id`, `branch_id` | Every audit row now carries its place (trigger) [emulation] | — | Audit timeline (`GET /api/audit`) | As before |

## New columns on existing records

| Column(s) | Changes | Told | Seen | Report |
|---|---|---|---|---|
| Money columns `Decimal(18,2)` | UGX 290,049,000 reads back whole [emulation] | — | Everywhere money is | Every report |
| `orders.trading_day`, `payments.trading_day`, `cash_movements.trading_day` | The day a bill opened on, by the venue's cut-off (trigger) [emulation, midnight case] | — | The order answer | `GET /api/money/day-tax`; T17; T21 |
| `orders.guest_count` | Guests at the table, asked when it opens, changeable, never blocking [emulation] | audit `ORDER_GUESTS_SET` | Order screen (part 9 stepper); order answer | Nowhere yet: T26 owner's home (spend per guest) |
| `orders.tax`, `tax_state`, line `tax_*`, `net_amount`, `payable`, `discount_share`, `service_share` | Written by the one bill function at every change, frozen at pay [emulation, 500 random bills in unit] | — | Bill and receipt (part 9: VAT by rate) | `GET /api/money/day-tax`; T17; L2 |
| `orders.paid_at`, `paid_by_id`; line `sent_by_id`, `ready_at`, `ready_by_id`, `collected_at`, `collected_by_id` | Each time written once, with who [emulation] | — | Order answer; KDS | Nowhere yet: T17 (ticket times) |
| line `sold_section_id`, `made_section_id`, `cost_state`, cost at Send | Where sold, who made it, the cost frozen at Send; "not known" never 0 [emulation] | — | Order answer; cost routes (margin on price without VAT) | Nowhere yet: T17; T26 |
| `orders.takeaway_no`, `takeaway_name`, `ready_by`, `handed_over_at/by` | Takeaway from 101 a day; handed over only when paid or owed [emulation] | audit `TAKEAWAY_HANDED_OVER` | Order answer | Nowhere yet: S1 |
| `payments.seen`, `seen_by_id`, `seen_at`, `momo_last4`, `second_person_id`, `supervisor_id`, `slow_window_id` | Mobile money seen or not seen, by whom; never a full number [emulation] | audit on the payment | Pay pane (part 9: seen / not seen) | Nowhere yet: T21 (the day's chain) |
| `payments.customer_account_id`, `allowed_by_id`; `customer_accounts.open_balance` | Pays later: who allowed it; the account's running balance [emulation] | audit | `GET /api/money/pays-later` | Nowhere yet: L4 money places |
| `payments.app_name` (method `APP`) | What a delivery app owes us, as a running sum [emulation] | audit | `GET /api/money/apps` | Nowhere yet: L4 |
| `reservation_deposits.returned_*`; deposit last 4 digits | How a deposit came in and how it went back [emulation] | audit | Reservation answer | Nowhere yet: T19 |
| `orders.agreed_spend`, `agreed_let_go_*`; `reservations.agreed_spend`, `deposit_required` | A party's agreed spend goes with the booking to the bill; a bill under it closes only when charged or let go with a reason [emulation] | audit `AGREED_SPEND_LET_GO` | Order answer | Nowhere yet: S1 |
| `orders.reopened_*`; line `returned_qty` | A bill opened again keeps its payments; a dish goes back once [emulation] | audit | Order answer | Nowhere yet: T17 |

## New actions (routes)

| Action | Changes | Told | Seen | Report |
|---|---|---|---|---|
| `POST /api/pos/orders/:id/close` with `last4`, `network`, `seen`, `secondPersonPin`, `supervisorPin`, `customerAccountId`, `appName` | Payment with its digits and seen; a second use of the digits refused (409 `DIGITS_USED_TODAY`) unless a second person's PIN | audit `PAYMENT_*` | Pay pane | day-tax; T21 |
| `POST /api/payments/manual-reference` with `seen` | Seen / not seen on a typed reference | audit | Pay pane | T21 |
| `POST /api/pos/mobile-money/slow`, `GET` | Opens and lists the slow window | audit `MESSAGES_SLOW_OPENED` | Supervisor (route only) | T21 |
| `GET /api/pos/digits/:last4` | Reads who used the digits today | — | Cashier (route only) | — |
| `POST /api/pos/orders/:id/guests` | Sets guests | audit | Order screen | T26 |
| `POST /api/pos/orders/:id/lines/:itemId/give-back` | Gives back one of several, once | audit | Order answer | T17 |
| `POST /api/pos/orders/:id/reopen` | Opens a paid bill again, payments kept | audit `ORDER_REOPENED` | Order answer | T17 |
| `GET /api/money/day-tax` | A day's VAT by rate, equal to the sum of its lines | — | Manager (route only) | S3; L2 |
| `POST /api/pos/orders/:id/hand-over` | Hands a takeaway over | audit | Order answer | S1 |
| `POST /api/reservations/deposits/:depositId/return` | Returns a deposit, how and by whom | audit `DEPOSIT_RETURNED` | Reservation answer | T19 |
| `GET /api/money/apps`, `GET /api/money/pays-later` | What apps and accounts owe | — | Manager (route only) | L4 |
| `POST /api/pos/orders/:id/agreed-spend/let-go` | Lets an agreed spend go with a reason | audit | Order answer | S1 |
| `POST /api/pos/waiting`, `GET`, `POST :id/seated`, `POST :id/left` | The waiting list | audit without name or phone | Host (route only) | S1 |
| `POST /api/accounting/posting/replay` | Now answers 410 and writes nothing [emulation] | — | — | — |
| Day close | Wipes the waiting list's phones; WAITING becomes LEFT [emulation] | change_log | — | T21 |
| Void / move / split part of a line | The part keeps who sent it, its sections, cost, ready and collected times, and its kitchen ticket [emulation] | audit as before | KDS shows the new table | T17 |

"Route only" means the API answers it and no screen calls it yet; the screen comes in the run named.
