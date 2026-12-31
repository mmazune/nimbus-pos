# T17 part 4: figureOf = sum of rowsFor, every summed measure, five filter sets

Fresh venue, business day 2026-12-31; written by test/t17-register.e2e-spec.ts.

| measure | the day | the last 7 days | one section | one person | one hour |
|---|---|---|---|---|---|
| sales.net | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.charged | 62000.00 = 62000.00 (4 rows) | 62000.00 = 62000.00 (4 rows) | 8000.00 = 8000.00 (2 rows) | 40000.00 = 40000.00 (2 rows) | 62000.00 = 62000.00 (4 rows) |
| sales.gross | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.by_hour | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.by_section | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.by_category | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.by_waiter | 52542.00 = 52542.00 (4 rows) | 52542.00 = 52542.00 (4 rows) | 6780.00 = 6780.00 (2 rows) | 33898.00 = 33898.00 (2 rows) | 52542.00 = 52542.00 (4 rows) |
| sales.bills | 2.00 = 2.00 (2 rows) | 2.00 = 2.00 (2 rows) | 0.00 = 0.00 (0 rows) | 1.00 = 1.00 (1 rows) | 2.00 = 2.00 (2 rows) |
| guests.covers | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (1 rows) | 0.00 = 0.00 (2 rows) |
| menu.units | 5.00 = 5.00 (4 rows) | 5.00 = 5.00 (4 rows) | 2.00 = 2.00 (2 rows) | 3.00 = 3.00 (2 rows) | 5.00 = 5.00 (4 rows) |
| profit.gross_est | 52542.00 = 52542.00 (8 rows) | 52542.00 = 52542.00 (8 rows) | 6780.00 = 6780.00 (4 rows) | 33898.00 = 33898.00 (4 rows) | 52542.00 = 52542.00 (8 rows) |
| money.collected | 62000.00 = 62000.00 (2 rows) | 62000.00 = 62000.00 (2 rows) | not-by-filter | 0.00 = 0.00 (0 rows) | 62000.00 = 62000.00 (2 rows) |
| money.momo_received | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | not-by-filter | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) |
| money.momo_unmatched | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | not-by-filter | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) |
| loss.discounts | 0.00 = 0.00 (4 rows) | 0.00 = 0.00 (4 rows) | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (4 rows) |
| loss.voids_sent | 4000.00 = 4000.00 (1 rows) | 4000.00 = 4000.00 (1 rows) | 4000.00 = 4000.00 (1 rows) | 0.00 = 0.00 (0 rows) | 4000.00 = 4000.00 (1 rows) |
| loss.voids_printed | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) |
| floor.table_takings | 52542.00 = 52542.00 (2 rows) | 52542.00 = 52542.00 (2 rows) | 0.00 = 0.00 (0 rows) | 33898.00 = 33898.00 (1 rows) | 52542.00 = 52542.00 (2 rows) |
| sales.by_bill_size | 2.00 = 2.00 (2 rows) | 2.00 = 2.00 (2 rows) | 0.00 = 0.00 (0 rows) | 1.00 = 1.00 (1 rows) | 2.00 = 2.00 (2 rows) |
| guests.spend_net | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) | 0.00 = 0.00 (0 rows) |
| cost.at_send | 0.00 = 0.00 (4 rows) | 0.00 = 0.00 (4 rows) | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (2 rows) | 0.00 = 0.00 (4 rows) |
| menu.earned_total | 52542.00 = 52542.00 (8 rows) | 52542.00 = 52542.00 (8 rows) | 6780.00 = 6780.00 (4 rows) | 33898.00 = 33898.00 (4 rows) | 52542.00 = 52542.00 (8 rows) |
| tax.day | 9458.00 = 9458.00 (4 rows) | 9458.00 = 9458.00 (4 rows) | 1220.00 = 1220.00 (2 rows) | 6102.00 = 6102.00 (2 rows) | 9458.00 = 9458.00 (4 rows) |

112 comparisons, 74 of them not zero; every one equal.
Two sections (kitchen and bar), two waiters, one line an hour earlier: each filter takes part of the day.
