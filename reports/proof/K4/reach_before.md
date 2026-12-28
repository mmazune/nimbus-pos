| module | lines | routes | modules that import it | screen files | e2e specs (+ignored) | browser suites |
|---|---|---|---|---|---|---|
| `accounting` | 777 | 11 | — | 1 | 3 | 0 |
| `accounts-payable` | 2571 | 19 | unified-approvals | 1 | 4 | 0 |
| `accounts-receivable` | 1586 | 10 | — | 2 | 3 | 0 |
| `alerts` | 1704 | 15 | — | 4 | 9 | 0 |
| `analytics` | 1236 | 13 | — | 3 | 1 | 0 |
| `approval-requests` | 643 | 4 | day-close, money-exceptions, orders, refunds, stock, tills | 5 | 10 | 0 |
| `attendance` | 1228 | 11 | unified-approvals | 6 | 4 | 0 |
| `audit-timeline` | 297 | 1 | — | 1 | 2 | 0 |
| `auth` | 3196 | 19 | approval-requests, client-onboarding, hr, money-exceptions, stock | 5 | 66 (+4) | 2 |
| `bank-rec` | 1321 | 15 | — | 2 | 2 | 0 |
| `bg3-reliability` | 277 | 0 | accounts-payable, accounts-receivable, device-registry, exports, inventory, money-exceptions, orders, payments, payroll, pos-handoff, printing, public-commerce, receipts, refunds, seating, shifts, stock, tills | 0 | 0 | 0 |
| `billing` | 1217 | 14 | client-onboarding, tenancy | 0 | 0 (+2) | 0 |
| `billing-pesapal` | 501 | 4 | — | 0 | 0 | 0 |
| `budget` | 1994 | 12 | — | 1 | 1 | 0 |
| `client-onboarding` | 902 | 10 | — | 3 | 7 | 0 |
| `controlplane` | 1267 | 12 | bg3-reliability, inventory | 0 | 1 | 0 |
| `dashboards` | 851 | 9 | — | 3 | 2 | 0 |
| `day-close` | 620 | 7 | — | 8 | 10 | 2 |
| `device-registry` | 1283 | 10 | — | 1 | 1 | 0 |
| `discounts` | 658 | 6 | unified-approvals | 4 | 3 | 1 |
| `documents` | 774 | 10 | exports | 0 | 1 | 0 |
| `events` | 1584 | 17 | — | 0 | 4 | 0 |
| `exports` | 573 | 4 | — | 0 | 1 | 0 |
| `feedback` | 905 | 12 | — | 0 | 1 | 0 |
| `floor` | 616 | 10 | — | 8 | 5 | 3 |
| `franchise` | 1357 | 12 | unified-approvals | 0 | 0 (+2) | 0 |
| `franchise-analytics` | 1897 | 9 | — | 0 | 0 (+1) | 0 |
| `hms-integration` | 898 | 18 | — | 0 | 0 (+1) | 0 |
| `hr` | 2457 | 18 | — | 5 | 8 | 1 |
| `inventory` | 541 | 5 | — | 0 | 3 | 0 |
| `kds` | 761 | 6 | orders | 3 | 2 | 0 |
| `ledger` | 1137 | 10 | accounts-payable, accounts-receivable | 1 | 3 | 0 |
| `menu` | 3635 | 42 | day-close, kds, orders, stock | 8 | 32 | 2 |
| `merchant-payments` | 404 | 5 | — | 0 | 0 | 0 |
| `money-exceptions` | 1136 | 11 | orders | 3 | 10 | 0 |
| `ops-portal` | 698 | 14 | — | 0 | 1 | 0 |
| `orders` | 3459 | 16 | day-close, money-exceptions, payments, pos-handoff, quick-sale, reservations, seating, stock, tickets | 20 | 59 | 7 |
| `payments` | 1831 | 12 | — | 5 | 27 | 6 |
| `payroll` | 1176 | 15 | — | 0 | 6 | 0 |
| `pos-handoff` | 1639 | 6 | — | 4 | 8 | 1 |
| `printing` | 977 | 11 | orders | 1 | 6 | 0 |
| `public-commerce` | 1049 | 19 | — | 0 | 0 | 0 |
| `public-commerce-payments` | 235 | 5 | — | 0 | 0 | 0 |
| `quick-sale` | 790 | 1 | tills | 0 | 3 | 0 |
| `receipts` | 668 | 4 | — | 3 | 1 | 0 |
| `recipes` | 804 | 7 | — | 2 | 22 | 0 |
| `refunds` | 896 | 8 | unified-approvals | 4 | 11 | 0 |
| `reliability` | 1201 | 7 | bg3-reliability | 0 | 1 | 0 |
| `reports` | 3472 | 29 | exports | 2 | 2 | 0 |
| `reservations` | 1449 | 13 | — | 5 | 11 | 2 |
| `seating` | 1590 | 20 | floor | 4 | 10 | 0 |
| `settings` | 881 | 14 | — | 9 | 10 | 0 |
| `shifts` | 563 | 6 | — | 7 | 11 | 2 |
| `staff-alerts` | 445 | 5 | approval-requests, day-close, money-exceptions, orders, printing, stock | 4 | 8 | 0 |
| `staff-insights` | 985 | 10 | — | 0 | 1 | 0 |
| `stock` | 5183 | 38 | day-close, menu, orders, recipes, settings | 16 | 21 | 1 |
| `tenancy` | 688 | 10 | — | 3 | 32 | 0 |
| `tickets` | 393 | 7 | — | 5 | 2 | 0 |
| `tills` | 804 | 6 | — | 5 | 15 | 1 |
| `unified-approvals` | 1149 | 3 | — | 0 | 1 | 0 |
| `workforce` | 983 | 11 | — | 0 | 1 | 0 |

modules: 61; reached by nothing at all: 6 — billing-pesapal, franchise-analytics, hms-integration, merchant-payments, public-commerce, public-commerce-payments
