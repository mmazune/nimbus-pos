# T16B Done-when 7: one Saturday of 400 lines

Fresh venue, business day 2026-12-26; written by test/t16b-saturday.e2e-spec.ts.

## Each shelf equals its moves

| store | item | shelf | sum of moves | moves |
|---|---|---:|---:|---:|
| mainBar | Lager | 175000 | 175000 | 51 |
| mainBar | Gin | 196500 | 196500 | 51 |
| mainBar | Tonic | 180000 | 180000 | 51 |
| rooftop | Tonic | 180000 | 180000 | 51 |
| rooftop | Lager | 175000 | 175000 | 51 |
| rooftop | Gin | 195000 | 195000 | 51 |
| grill | Beans | 200000 | 200000 | 1 |
| grill | Beef | 187500 | 187500 | 51 |
| grill | Rice | 192500 | 192500 | 51 |
| grill | Goat | 180000 | 180000 | 51 |
| kitchen | Beef | 200000 | 200000 | 1 |
| kitchen | Beans | 191000 | 191000 | 51 |
| kitchen | Rice | 172000 | 172000 | 101 |
| kitchen | Goat | 178000 | 178000 | 51 |

## Each figure of the register equals its rows

| measure | figure | sum of rows | rows |
|---|---:|---:|---:|
| menu.units | 600.00 | 600.00 | 400 |
| profit.gross_est | 9011000.00 | 9011000.00 | 800 |
| cost.at_send | 2989000.00 | 2989000.00 | 400 |

## The day’s cost of sales equals the cost on its lines

- SALE moves on 2026-12-26: 650 rows, cost of sales 2989000.00
- the cost frozen on the 400 sent lines: 2989000.00
- the register's cost.at_send for the day: 2989000.00
