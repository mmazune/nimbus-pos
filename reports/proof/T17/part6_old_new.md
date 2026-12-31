# T17 part 6: every figure page, before and after

Before: `reports/proof/T17/baseline/base-b6d05834.json`, read on a clone of the demo copy at the base `b6d05834`. After: `reports/proof/T17/baseline/after-part6.json`, read by the same spec (`T17_BASELINE=after-part6 loadmaster run api-e2e -- t17-baseline`, #24665, exit 0) on a clone of the same demo copy with the T17 migrations applied, the same day (31 Dec 2026). Addresses and shapes are the same: every answer has the same status and the same keys; only values moved, and one note's words.

## Why each one moved

| What moved | Before | After | Why |
|---|---|---|---|
| dash owner, manager, today-summary, stream, KPI snapshot: `grossSales`, `netSales`, `taxTotal`, `orderCount`/`closedOrders`, `avgOrderValue` today | 1,327,000 / 1,124,576 / 202,424 from 11 bills | 229,000 / 194,067 / 34,933 from 3 bills | Before: every CLOSED **or SERVED** bill made since the server's midnight, the bill's own total. After: the register (T17-D21, D30), the lines of **closed** bills of today's business day (cut-off 05:00 Kampala). The 8 served bills are still open tabs (unpaid), now `sales.open_tabs`; they count when they close. gross = net + tax holds in both. |
| the same, `mtd` | 1,327,000 (equal to today) | 589,000 | Before, month to date was the calendar month from the server's midnight, and the demo bills were all *made* today. After, by the business day stamped on each bill: the demo venue's bills sit on 30 and 31 December, so the month holds both days. |
| `subtotalSales` | 1,327,000 (= gross) | 194,067 | Before it was the orders' `subtotal`, which on the demo venue's VAT-inclusive prices is VAT in, so it equalled gross. After it is `sales.gross`: before VAT and before discounts, as its name says (MP0-10 called it "the ex-tax, pre-discount figure"). |
| `avgOrderValue` | 120,636.363636 (average bill total, VAT in, 11 bills) | 64,689 (net per closed bill, 3 bills) | `sales.avg_bill` = `sales.net` ÷ `sales.bills`, the register's one average (02 §A). |
| payment mix cash / card / total | 202,000 / 112,000 / 402,000 | 37,000 / 40,000 / 165,000 | Before: payments completed since the server's midnight (a payment later refunded dropped out). After: `money.taken_*`, payments taken (completed, or refunded since) on today's business day, as report 1's paidTotal has always counted them. The total is the register's own (`money.taken_ccm`), not a sum on the page. |
| KPI snapshot `snapshotDate` | the server's midnight | the business day (`2026-12-31`) | A snapshot is dated by the business day it describes. |
| report 1 (`day`) `tills` | 1 | 0 | A day's tills are now the ones *closed* in it, the same tills its till difference (`money.till_diff`) is taken from; the demo till is still open. Every money line of report 1 is unchanged on the demo venue. |
| sales by item and by hour: rows, totals | 88 units, 3,415,000 | 25 units, 499,151 | Before: every sent, unvoided line of any bill not voided, open tabs too, at its line price VAT in, by time of Send. After: `sales.gross` and `menu.units`, the lines of closed bills, before VAT and before discounts, by business day; the rows are the register's own split by item or hour, and their sum is the total. Order of rows follows the new values. |
| sales by waiter: the note | "Value is what was taken…" | "Value is what each waiter's lines brought in…" | Value is now what the lines a waiter sent brought in (`sales.lines_charged` by person); no money moved on the demo venue (no taken payment there in the range). |
| owner/live `upcomingReservations` | 3 | 0 | Not part 6: the baseline was read hours earlier, while those three reservations were still ahead. owner/live adds up no money. |

Unchanged on the demo venue: payments by method, voids, discounts, refunds, till, exceptions, approvals, the stock reports, bookings, day-tax, day close, low stock, open orders, the franchise overview.

## Every value that moved

Answers compared: 62; unchanged: 49; values that moved: 361

| Answer | Value | Before (b6d05834) | After part 6 |
|---|---|---|---|
| dash/owner | today.grossSales | "1327000" | "229000" |
| dash/owner | today.netSales | "1124576" | "194067" |
| dash/owner | today.taxTotal | "202424" | "34933" |
| dash/owner | today.subtotalSales | "1327000" | "194067" |
| dash/owner | today.orderCount | 11 | 3 |
| dash/owner | today.avgOrderValue | "120636.363636363636" | "64689" |
| dash/owner | mtd.grossSales | "1327000" | "589000" |
| dash/owner | mtd.netSales | "1124576" | "499151" |
| dash/owner | mtd.taxTotal | "202424" | "89849" |
| dash/owner | mtd.subtotalSales | "1327000" | "499151" |
| dash/owner | mtd.orderCount | 11 | 7 |
| dash/owner | mtd.avgOrderValue | "120636.363636363636" | "71307.285714285714286" |
| dash/owner | paymentMix.cash | "202000" | "37000" |
| dash/owner | paymentMix.card | "112000" | "40000" |
| dash/manager | today.grossSales | "1327000" | "229000" |
| dash/manager | today.netSales | "1124576" | "194067" |
| dash/manager | today.taxTotal | "202424" | "34933" |
| dash/manager | today.subtotalSales | "1327000" | "194067" |
| dash/manager | today.orderCount | 11 | 3 |
| dash/manager | today.avgOrderValue | "120636.363636363636" | "64689" |
| dash/today-summary | date | "2026-12-30" | "2026-12-31" |
| dash/today-summary | grossSales | "1327000" | "229000" |
| dash/today-summary | netSales | "1124576" | "194067" |
| dash/today-summary | taxTotal | "202424" | "34933" |
| dash/today-summary | subtotalSales | "1327000" | "194067" |
| dash/today-summary | paymentMix.cash | "202000" | "37000" |
| dash/today-summary | paymentMix.card | "112000" | "40000" |
| dash/today-summary | closedOrders | 7 | 3 |
| dash/today-summary | avgOrderValue | "120636.363636363636" | "64689" |
| dash/payment-mix | cash | "202000" | "37000" |
| dash/payment-mix | card | "112000" | "40000" |
| dash/payment-mix | total | "402000" | "165000" |
| dash/payment-mix | date | "2026-12-30" | "2026-12-31" |
| owner/live | counts.upcomingReservations | 3 | 0 |
| owner/live | live.upcomingReservations[0].sourceModule | "reservations" | (none) |
| owner/live | live.upcomingReservations[0].sourceRef | "reservation:cmyb4sntr02c97zcnadt40pzj" | (none) |
| owner/live | live.upcomingReservations[0].title | "Reservation reminder: Window table request" | (none) |
| owner/live | live.upcomingReservations[0].message | "Party of 4 at 2026-12-31T05:51:32.210Z" | (none) |
| owner/live | live.upcomingReservations[0].payload.reservationId | "cmyb4sntr02c97zcnadt40pzj" | (none) |
| owner/live | live.upcomingReservations[0].payload.customerName | "Window table request" | (none) |
| owner/live | live.upcomingReservations[0].payload.partySize | 4 | (none) |
| owner/live | live.upcomingReservations[0].payload.reservationAt | "2026-12-31T05:51:32.210Z" | (none) |
| owner/live | live.upcomingReservations[0].payload.branchId | "cmyb4sn3100037zcn23c96ruw" | (none) |
| owner/live | live.upcomingReservations[1].sourceModule | "reservations" | (none) |
| owner/live | live.upcomingReservations[1].sourceRef | "reservation:cmyb4sntv02cn7zcnsu8exqa7" | (none) |
| owner/live | live.upcomingReservations[1].title | "Reservation reminder: Team dinner" | (none) |
| owner/live | live.upcomingReservations[1].message | "Party of 6 at 2026-12-31T07:06:32.210Z" | (none) |
| owner/live | live.upcomingReservations[1].payload.reservationId | "cmyb4sntv02cn7zcnsu8exqa7" | (none) |
| owner/live | live.upcomingReservations[1].payload.customerName | "Team dinner" | (none) |
| owner/live | live.upcomingReservations[1].payload.partySize | 6 | (none) |
| owner/live | live.upcomingReservations[1].payload.reservationAt | "2026-12-31T07:06:32.210Z" | (none) |
| owner/live | live.upcomingReservations[1].payload.branchId | "cmyb4sn3100037zcn23c96ruw" | (none) |
| owner/live | live.upcomingReservations[2].sourceModule | "reservations" | (none) |
| owner/live | live.upcomingReservations[2].sourceRef | "reservation:cmyb4sntx02ct7zcnx18f7biv" | (none) |
| owner/live | live.upcomingReservations[2].title | "Reservation reminder: Terrace enquiry" | (none) |
| owner/live | live.upcomingReservations[2].message | "Party of 2 at 2026-12-31T07:36:32.210Z" | (none) |
| owner/live | live.upcomingReservations[2].payload.reservationId | "cmyb4sntx02ct7zcnx18f7biv" | (none) |
| owner/live | live.upcomingReservations[2].payload.customerName | "Terrace enquiry" | (none) |
| owner/live | live.upcomingReservations[2].payload.partySize | 2 | (none) |
| owner/live | live.upcomingReservations[2].payload.reservationAt | "2026-12-31T07:36:32.210Z" | (none) |
| owner/live | live.upcomingReservations[2].payload.branchId | "cmyb4sn3100037zcn23c96ruw" | (none) |
| owner/live | live.upcomingReservations.length | 3 | 0 |
| report-book/day | rows[16].value | 1 | 0 |
| report-book/day | totals.tills | 1 | 0 |
| report-book/day.csv | line 18 | `tills,1` | `tills,0` |
| report-book/sales-by-item | rows[0].item | "Single malt whisky 12-year" | "House red" |
| report-book/sales-by-item | rows[0].group | "Whisky" | "Red wine" |
| report-book/sales-by-item | rows[0].value | "624000.00" | "72034.00" |
| report-book/sales-by-item | rows[1].item | "Sharing tomahawk 1 kg" | "Avocado and prawn salad" |
| report-book/sales-by-item | rows[1].group | "Steaks" | "Salads" |
| report-book/sales-by-item | rows[1].quantity | 1 | 2 |
| report-book/sales-by-item | rows[1].value | "243000.00" | "57627.00" |
| report-book/sales-by-item | rows[2].item | "Seafood platter for two" | "Club sandwich" |
| report-book/sales-by-item | rows[2].group | "Fish and seafood" | "Burgers and sandwiches" |
| report-book/sales-by-item | rows[2].quantity | 1 | 2 |
| report-book/sales-by-item | rows[2].value | "180000.00" | "50847.00" |
| report-book/sales-by-item | rows[3].item | "Seafood paella for two" | "Espresso martini" |
| report-book/sales-by-item | rows[3].group | "Pasta and rice" | "Classic cocktails" |
| report-book/sales-by-item | rows[3].quantity | 1 | 2 |
| report-book/sales-by-item | rows[3].value | "120000.00" | "50847.00" |
| report-book/sales-by-item | rows[4].item | "Merlot" | "Grilled chicken salad" |
| report-book/sales-by-item | rows[4].group | "Red wine" | "Salads" |
| report-book/sales-by-item | rows[4].quantity | 1 | 2 |
| report-book/sales-by-item | rows[4].value | "105000.00" | "47458.00" |
| report-book/sales-by-item | rows[5].item | "Whole grilled tilapia" | "Añejo tequila" |
| report-book/sales-by-item | rows[5].group | "Fish and seafood" | "Tequila" |
| report-book/sales-by-item | rows[5].value | "104000.00" | "44068.00" |
| report-book/sales-by-item | rows[6].item | "Rib-eye steak 350 g" | "Spaghetti with tomato and basil" |
| report-book/sales-by-item | rows[6].group | "Steaks" | "Pasta and rice" |
| report-book/sales-by-item | rows[6].value | "96000.00" | "32203.00" |
| report-book/sales-by-item | rows[7].item | "House red" | "Pesto penne" |
| report-book/sales-by-item | rows[7].group | "Red wine" | "Pasta and rice" |
| report-book/sales-by-item | rows[7].value | "85000.00" | "27119.00" |
| report-book/sales-by-item | rows[8].item | "House white" | "Aubergine and cheese bake" |
| report-book/sales-by-item | rows[8].group | "White wine" | "Vegetarian mains" |
| report-book/sales-by-item | rows[8].value | "85000.00" | "27119.00" |
| report-book/sales-by-item | rows[9].item | "Fillet steak 250 g" | "Margarita" |
| report-book/sales-by-item | rows[9].group | "Steaks" | "Classic cocktails" |
| report-book/sales-by-item | rows[9].value | "85000.00" | "23729.00" |
| report-book/sales-by-item | rows[10].item | "Goat curry with chapati" | "Marinated olives" |
| report-book/sales-by-item | rows[10].group | "Stews and curries" | "Cold tapas" |
| report-book/sales-by-item | rows[10].value | "84000.00" | "20339.00" |
| report-book/sales-by-item | rows[11].item | "Fish and chips" | "African spiced tea" |
| report-book/sales-by-item | rows[11].group | "Fish and seafood" | "Coffee and tea" |
| report-book/sales-by-item | rows[11].value | "84000.00" | "11864.00" |
| report-book/sales-by-item | rows[12].item | "Lamb burger" | "Almond liqueur" |
| report-book/sales-by-item | rows[12].group | "Burgers and sandwiches" | "Liqueurs" |
| report-book/sales-by-item | rows[12].quantity | 2 | 1 |
| report-book/sales-by-item | rows[12].value | "80000.00" | "10169.00" |
| report-book/sales-by-item | rows[13].item | "Beef stew with matooke" | "Iced tea" |
| report-book/sales-by-item | rows[13].group | "Stews and curries" | "Sodas" |
| report-book/sales-by-item | rows[13].value | "76000.00" | "10169.00" |
| report-book/sales-by-item | rows[14].item | "Beef burger" | "Amber ale" |
| report-book/sales-by-item | rows[14].group | "Burgers and sandwiches" | "Bottled beer" |
| report-book/sales-by-item | rows[14].quantity | 2 | 1 |
| report-book/sales-by-item | rows[14].value | "74000.00" | "7627.00" |
| report-book/sales-by-item | rows[15].item | "Sirloin steak 300 g" | "Soda water" |
| report-book/sales-by-item | rows[15].group | "Steaks" | "Sodas" |
| report-book/sales-by-item | rows[15].quantity | 1 | 2 |
| report-book/sales-by-item | rows[15].value | "72000.00" | "5932.00" |
| report-book/sales-by-item | rows[16].item | "Chicken curry with rice" | (none) |
| report-book/sales-by-item | rows[16].group | "Stews and curries" | (none) |
| report-book/sales-by-item | rows[16].quantity | 2 | (none) |
| report-book/sales-by-item | rows[16].value | "72000.00" | (none) |
| report-book/sales-by-item | rows[17].item | "Avocado and prawn salad" | (none) |
| report-book/sales-by-item | rows[17].group | "Salads" | (none) |
| report-book/sales-by-item | rows[17].quantity | 2 | (none) |
| report-book/sales-by-item | rows[17].value | "68000.00" | (none) |
| report-book/sales-by-item | rows[18].item | "Club sandwich" | (none) |
| report-book/sales-by-item | rows[18].group | "Burgers and sandwiches" | (none) |
| report-book/sales-by-item | rows[18].quantity | 2 | (none) |
| report-book/sales-by-item | rows[18].value | "60000.00" | (none) |
| report-book/sales-by-item | rows[19].item | "Espresso martini" | (none) |
| report-book/sales-by-item | rows[19].group | "Classic cocktails" | (none) |
| report-book/sales-by-item | rows[19].quantity | 2 | (none) |
| report-book/sales-by-item | rows[19].value | "60000.00" | (none) |
| report-book/sales-by-item | rows[20].item | "Negroni" | (none) |
| report-book/sales-by-item | rows[20].group | "Classic cocktails" | (none) |
| report-book/sales-by-item | rows[20].quantity | 2 | (none) |
| report-book/sales-by-item | rows[20].value | "60000.00" | (none) |
| report-book/sales-by-item | rows[21].item | "Grilled chicken salad" | (none) |
| report-book/sales-by-item | rows[21].group | "Salads" | (none) |
| report-book/sales-by-item | rows[21].quantity | 2 | (none) |
| report-book/sales-by-item | rows[21].value | "56000.00" | (none) |
| report-book/sales-by-item | rows[22].item | "Mojito" | (none) |
| report-book/sales-by-item | rows[22].group | "Classic cocktails" | (none) |
| report-book/sales-by-item | rows[22].quantity | 2 | (none) |
| report-book/sales-by-item | rows[22].value | "52000.00" | (none) |
| report-book/sales-by-item | rows[23].item | "Añejo tequila" | (none) |
| report-book/sales-by-item | rows[23].group | "Tequila" | (none) |
| report-book/sales-by-item | rows[23].quantity | 2 | (none) |
| report-book/sales-by-item | rows[23].value | "52000.00" | (none) |
| report-book/sales-by-item | rows[24].item | "Blended Scotch whisky" | (none) |
| report-book/sales-by-item | rows[24].group | "Whisky" | (none) |
| report-book/sales-by-item | rows[24].quantity | 2 | (none) |
| report-book/sales-by-item | rows[24].value | "51000.00" | (none) |
| report-book/sales-by-item | rows[25].item | "Cabernet Sauvignon" | (none) |
| report-book/sales-by-item | rows[25].group | "Red wine" | (none) |
| report-book/sales-by-item | rows[25].quantity | 2 | (none) |
| report-book/sales-by-item | rows[25].value | "48000.00" | (none) |
| report-book/sales-by-item | rows[26].item | "Chocolate lava cake" | (none) |
| report-book/sales-by-item | rows[26].group | "Desserts" | (none) |
| report-book/sales-by-item | rows[26].quantity | 2 | (none) |
| report-book/sales-by-item | rows[26].value | "44000.00" | (none) |
| report-book/sales-by-item | rows[27].item | "Gin and tonic" | (none) |
| report-book/sales-by-item | rows[27].group | "Classic cocktails" | (none) |
| report-book/sales-by-item | rows[27].quantity | 2 | (none) |
| report-book/sales-by-item | rows[27].value | "44000.00" | (none) |
| report-book/sales-by-item | rows[28].item | "Half grilled chicken" | (none) |
| report-book/sales-by-item | rows[28].group | "Chicken" | (none) |
| report-book/sales-by-item | rows[28].quantity | 1 | (none) |
| report-book/sales-by-item | rows[28].value | "42000.00" | (none) |
| report-book/sales-by-item | rows[29].item | "Spaghetti with tomato and basil" | (none) |
| report-book/sales-by-item | rows[29].group | "Pasta and rice" | (none) |
| report-book/sales-by-item | rows[29].quantity | 1 | (none) |
| report-book/sales-by-item | rows[29].value | "38000.00" | (none) |
| report-book/sales-by-item | rows[30].item | "Pesto penne" | (none) |
| report-book/sales-by-item | rows[30].group | "Pasta and rice" | (none) |
| report-book/sales-by-item | rows[30].quantity | 1 | (none) |
| report-book/sales-by-item | rows[30].value | "32000.00" | (none) |
| report-book/sales-by-item | rows[31].item | "Garlic prawns" | (none) |
| report-book/sales-by-item | rows[31].group | "Hot tapas" | (none) |
| report-book/sales-by-item | rows[31].quantity | 1 | (none) |
| report-book/sales-by-item | rows[31].value | "32000.00" | (none) |
| report-book/sales-by-item | rows[32].item | "Aubergine and cheese bake" | (none) |
| report-book/sales-by-item | rows[32].group | "Vegetarian mains" | (none) |
| report-book/sales-by-item | rows[32].quantity | 1 | (none) |
| report-book/sales-by-item | rows[32].value | "32000.00" | (none) |
| report-book/sales-by-item | rows[33].item | "Garden salad" | (none) |
| report-book/sales-by-item | rows[33].group | "Salads" | (none) |
| report-book/sales-by-item | rows[33].quantity | 2 | (none) |
| report-book/sales-by-item | rows[33].value | "30000.00" | (none) |
| report-book/sales-by-item | rows[34].item | "Margarita" | (none) |
| report-book/sales-by-item | rows[34].group | "Classic cocktails" | (none) |
| report-book/sales-by-item | rows[34].quantity | 1 | (none) |
| report-book/sales-by-item | rows[34].value | "28000.00" | (none) |
| report-book/sales-by-item | rows[35].item | "Fried calamari" | (none) |
| report-book/sales-by-item | rows[35].group | "Hot tapas" | (none) |
| report-book/sales-by-item | rows[35].quantity | 1 | (none) |
| report-book/sales-by-item | rows[35].value | "28000.00" | (none) |
| report-book/sales-by-item | rows[36].item | "Marinated olives" | (none) |
| report-book/sales-by-item | rows[36].group | "Cold tapas" | (none) |
| report-book/sales-by-item | rows[36].quantity | 2 | (none) |
| report-book/sales-by-item | rows[36].value | "24000.00" | (none) |
| report-book/sales-by-item | rows[37].item | "Chicken wings with smoked paprika" | (none) |
| report-book/sales-by-item | rows[37].group | "Hot tapas" | (none) |
| report-book/sales-by-item | rows[37].quantity | 1 | (none) |
| report-book/sales-by-item | rows[37].value | "24000.00" | (none) |
| report-book/sales-by-item | rows[38].item | "House lager" | (none) |
| report-book/sales-by-item | rows[38].group | "Bottled beer" | (none) |
| report-book/sales-by-item | rows[38].quantity | 3 | (none) |
| report-book/sales-by-item | rows[38].value | "21000.00" | (none) |
| report-book/sales-by-item | rows[39].item | "Fresh mango juice" | (none) |
| report-book/sales-by-item | rows[39].group | "Juices" | (none) |
| report-book/sales-by-item | rows[39].quantity | 2 | (none) |
| report-book/sales-by-item | rows[39].value | "20000.00" | (none) |
| report-book/sales-by-item | rows[40].item | "Sparkling water" | (none) |
| report-book/sales-by-item | rows[40].group | "Water" | (none) |
| report-book/sales-by-item | rows[40].quantity | 4 | (none) |
| report-book/sales-by-item | rows[40].value | "20000.00" | (none) |
| report-book/sales-by-item | rows[41].item | "Dark stout" | (none) |
| report-book/sales-by-item | rows[41].group | "Bottled beer" | (none) |
| report-book/sales-by-item | rows[41].quantity | 2 | (none) |
| report-book/sales-by-item | rows[41].value | "18000.00" | (none) |
| report-book/sales-by-item | rows[42].item | "Fresh pineapple juice" | (none) |
| report-book/sales-by-item | rows[42].group | "Juices" | (none) |
| report-book/sales-by-item | rows[42].quantity | 2 | (none) |
| report-book/sales-by-item | rows[42].value | "18000.00" | (none) |
| report-book/sales-by-item | rows[43].item | "Draught lager" | (none) |
| report-book/sales-by-item | rows[43].group | "Draught" | (none) |
| report-book/sales-by-item | rows[43].quantity | 2 | (none) |
| report-book/sales-by-item | rows[43].value | "18000.00" | (none) |
| report-book/sales-by-item | rows[44].item | "Fresh passion fruit juice" | (none) |
| report-book/sales-by-item | rows[44].group | "Juices" | (none) |
| report-book/sales-by-item | rows[44].quantity | 2 | (none) |
| report-book/sales-by-item | rows[44].value | "18000.00" | (none) |
| report-book/sales-by-item | rows[45].item | "Ham croquetas" | (none) |
| report-book/sales-by-item | rows[45].group | "Croquetas and fritters" | (none) |
| report-book/sales-by-item | rows[45].quantity | 1 | (none) |
| report-book/sales-by-item | rows[45].value | "18000.00" | (none) |
| report-book/sales-by-item | rows[46].item | "Patatas bravas" | (none) |
| report-book/sales-by-item | rows[46].group | "Hot tapas" | (none) |
| report-book/sales-by-item | rows[46].quantity | 1 | (none) |
| report-book/sales-by-item | rows[46].value | "15000.00" | (none) |
| report-book/sales-by-item | rows[47].item | "Hummus with flatbread" | (none) |
| report-book/sales-by-item | rows[47].group | "Cold tapas" | (none) |
| report-book/sales-by-item | rows[47].quantity | 1 | (none) |
| report-book/sales-by-item | rows[47].value | "15000.00" | (none) |
| report-book/sales-by-item | rows[48].item | "African spiced tea" | (none) |
| report-book/sales-by-item | rows[48].group | "Coffee and tea" | (none) |
| report-book/sales-by-item | rows[48].quantity | 2 | (none) |
| report-book/sales-by-item | rows[48].value | "14000.00" | (none) |
| report-book/sales-by-item | rows[49].item | "Iced tea" | (none) |
| report-book/sales-by-item | rows[49].group | "Sodas" | (none) |
| report-book/sales-by-item | rows[49].quantity | 2 | (none) |
| report-book/sales-by-item | rows[49].value | "12000.00" | (none) |
| report-book/sales-by-item | rows[50].item | "Almond liqueur" | (none) |
| report-book/sales-by-item | rows[50].group | "Liqueurs" | (none) |
| report-book/sales-by-item | rows[50].quantity | 1 | (none) |
| report-book/sales-by-item | rows[50].value | "12000.00" | (none) |
| report-book/sales-by-item | rows[51].item | "Amber ale" | (none) |
| report-book/sales-by-item | rows[51].group | "Bottled beer" | (none) |
| report-book/sales-by-item | rows[51].quantity | 1 | (none) |
| report-book/sales-by-item | rows[51].value | "9000.00" | (none) |
| report-book/sales-by-item | rows[52].item | "Soda water" | (none) |
| report-book/sales-by-item | rows[52].group | "Sodas" | (none) |
| report-book/sales-by-item | rows[52].quantity | 2 | (none) |
| report-book/sales-by-item | rows[52].value | "7000.00" | (none) |
| report-book/sales-by-item | rows[53].item | "Still water" | (none) |
| report-book/sales-by-item | rows[53].group | "Water" | (none) |
| report-book/sales-by-item | rows[53].quantity | 2 | (none) |
| report-book/sales-by-item | rows[53].value | "6000.00" | (none) |
| report-book/sales-by-item | rows.length | 54 | 16 |
| report-book/sales-by-item | totals.quantity | 88 | 25 |
| report-book/sales-by-item | totals.value | "3415000.00" | "499151.00" |
| report-book/sales-by-item | notes[0] | "Sent lines, not voided, at their line price (before bill-level discounts)." | "Sent lines of closed bills, not voided, before VAT and before discounts (the register: sales.gross)." |
| report-book/sales-by-item.csv | line 2 | `Single malt whisky 12-year,Whisky,1,624000.00` | `House red,Red wine,1,72034.00` |
| report-book/sales-by-item.csv | line 3 | `Sharing tomahawk 1 kg,Steaks,1,243000.00` | `Avocado and prawn salad,Salads,2,57627.00` |
| report-book/sales-by-item.csv | line 4 | `Seafood platter for two,Fish and seafood,1,180000.00` | `Club sandwich,Burgers and sandwiches,2,50847.00` |
| report-book/sales-by-item.csv | line 5 | `Seafood paella for two,Pasta and rice,1,120000.00` | `Espresso martini,Classic cocktails,2,50847.00` |
| report-book/sales-by-item.csv | line 6 | `Merlot,Red wine,1,105000.00` | `Grilled chicken salad,Salads,2,47458.00` |
| report-book/sales-by-item.csv | line 7 | `Whole grilled tilapia,Fish and seafood,2,104000.00` | `Añejo tequila,Tequila,2,44068.00` |
| report-book/sales-by-item.csv | line 8 | `Rib-eye steak 350 g,Steaks,1,96000.00` | `Spaghetti with tomato and basil,Pasta and rice,1,32203.00` |
| report-book/sales-by-item.csv | line 9 | `House red,Red wine,1,85000.00` | `Pesto penne,Pasta and rice,1,27119.00` |
| report-book/sales-by-item.csv | line 10 | `House white,White wine,1,85000.00` | `Aubergine and cheese bake,Vegetarian mains,1,27119.00` |
| report-book/sales-by-item.csv | line 11 | `Fillet steak 250 g,Steaks,1,85000.00` | `Margarita,Classic cocktails,1,23729.00` |
| report-book/sales-by-item.csv | line 12 | `Goat curry with chapati,Stews and curries,2,84000.00` | `Marinated olives,Cold tapas,2,20339.00` |
| report-book/sales-by-item.csv | line 13 | `Fish and chips,Fish and seafood,2,84000.00` | `African spiced tea,Coffee and tea,2,11864.00` |
| report-book/sales-by-item.csv | line 14 | `Lamb burger,Burgers and sandwiches,2,80000.00` | `Almond liqueur,Liqueurs,1,10169.00` |
| report-book/sales-by-item.csv | line 15 | `Beef stew with matooke,Stews and curries,2,76000.00` | `Iced tea,Sodas,2,10169.00` |
| report-book/sales-by-item.csv | line 16 | `Beef burger,Burgers and sandwiches,2,74000.00` | `Amber ale,Bottled beer,1,7627.00` |
| report-book/sales-by-item.csv | line 17 | `Sirloin steak 300 g,Steaks,1,72000.00` | `Soda water,Sodas,2,5932.00` |
| report-book/sales-by-item.csv | line 18 | `Chicken curry with rice,Stews and curries,2,72000.00` | `` |
| report-book/sales-by-item.csv | line 19 | `Avocado and prawn salad,Salads,2,68000.00` | `` |
| report-book/sales-by-item.csv | line 20 | `Club sandwich,Burgers and sandwiches,2,60000.00` | `` |
| report-book/sales-by-item.csv | line 21 | `Espresso martini,Classic cocktails,2,60000.00` | `` |
| report-book/sales-by-item.csv | line 22 | `Negroni,Classic cocktails,2,60000.00` | `` |
| report-book/sales-by-item.csv | line 23 | `Grilled chicken salad,Salads,2,56000.00` | `` |
| report-book/sales-by-item.csv | line 24 | `Mojito,Classic cocktails,2,52000.00` | `` |
| report-book/sales-by-item.csv | line 25 | `Añejo tequila,Tequila,2,52000.00` | `` |
| report-book/sales-by-item.csv | line 26 | `Blended Scotch whisky,Whisky,2,51000.00` | `` |
| report-book/sales-by-item.csv | line 27 | `Cabernet Sauvignon,Red wine,2,48000.00` | `` |
| report-book/sales-by-item.csv | line 28 | `Chocolate lava cake,Desserts,2,44000.00` | `` |
| report-book/sales-by-item.csv | line 29 | `Gin and tonic,Classic cocktails,2,44000.00` | `` |
| report-book/sales-by-item.csv | line 30 | `Half grilled chicken,Chicken,1,42000.00` | `` |
| report-book/sales-by-item.csv | line 31 | `Spaghetti with tomato and basil,Pasta and rice,1,38000.00` | `` |
| report-book/sales-by-item.csv | line 32 | `Pesto penne,Pasta and rice,1,32000.00` | `` |
| report-book/sales-by-item.csv | line 33 | `Garlic prawns,Hot tapas,1,32000.00` | `` |
| report-book/sales-by-item.csv | line 34 | `Aubergine and cheese bake,Vegetarian mains,1,32000.00` | `` |
| report-book/sales-by-item.csv | line 35 | `Garden salad,Salads,2,30000.00` | `` |
| report-book/sales-by-item.csv | line 36 | `Margarita,Classic cocktails,1,28000.00` | `` |
| report-book/sales-by-item.csv | line 37 | `Fried calamari,Hot tapas,1,28000.00` | `` |
| report-book/sales-by-item.csv | line 38 | `Marinated olives,Cold tapas,2,24000.00` | `` |
| report-book/sales-by-item.csv | line 39 | `Chicken wings with smoked paprika,Hot tapas,1,24000.00` | `` |
| report-book/sales-by-item.csv | line 40 | `House lager,Bottled beer,3,21000.00` | `` |
| report-book/sales-by-item.csv | line 41 | `Fresh mango juice,Juices,2,20000.00` | `` |
| report-book/sales-by-item.csv | line 42 | `Sparkling water,Water,4,20000.00` | `` |
| report-book/sales-by-item.csv | line 43 | `Dark stout,Bottled beer,2,18000.00` | `` |
| report-book/sales-by-item.csv | line 44 | `Fresh pineapple juice,Juices,2,18000.00` | `` |
| report-book/sales-by-item.csv | line 45 | `Draught lager,Draught,2,18000.00` | `` |
| report-book/sales-by-item.csv | line 46 | `Fresh passion fruit juice,Juices,2,18000.00` | `` |
| report-book/sales-by-item.csv | line 47 | `Ham croquetas,Croquetas and fritters,1,18000.00` | `` |
| report-book/sales-by-item.csv | line 48 | `Patatas bravas,Hot tapas,1,15000.00` | `` |
| report-book/sales-by-item.csv | line 49 | `Hummus with flatbread,Cold tapas,1,15000.00` | `` |
| report-book/sales-by-item.csv | line 50 | `African spiced tea,Coffee and tea,2,14000.00` | `` |
| report-book/sales-by-item.csv | line 51 | `Iced tea,Sodas,2,12000.00` | `` |
| report-book/sales-by-item.csv | line 52 | `Almond liqueur,Liqueurs,1,12000.00` | `` |
| report-book/sales-by-item.csv | line 53 | `Amber ale,Bottled beer,1,9000.00` | `` |
| report-book/sales-by-item.csv | line 54 | `Soda water,Sodas,2,7000.00` | `` |
| report-book/sales-by-item.csv | line 55 | `Still water,Water,2,6000.00` | `` |
| report-book/sales-by-item.csv | line 56 | `` | `` |
| report-book/sales-by-hour | rows[0].value | "23000.00" | "19491.00" |
| report-book/sales-by-hour | rows[1].value | "337000.00" | "285593.00" |
| report-book/sales-by-hour | rows[2].value | "165000.00" | "139830.00" |
| report-book/sales-by-hour | rows[3].quantity | 20 | 3 |
| report-book/sales-by-hour | rows[3].value | "567000.00" | "54237.00" |
| report-book/sales-by-hour | rows[4].hour | "07:00" | (none) |
| report-book/sales-by-hour | rows[4].quantity | 27 | (none) |
| report-book/sales-by-hour | rows[4].value | "1704000.00" | (none) |
| report-book/sales-by-hour | rows[5].hour | "08:00" | (none) |
| report-book/sales-by-hour | rows[5].quantity | 19 | (none) |
| report-book/sales-by-hour | rows[5].value | "619000.00" | (none) |
| report-book/sales-by-hour | rows.length | 6 | 4 |
| report-book/sales-by-hour | totals.quantity | 88 | 25 |
| report-book/sales-by-hour | totals.value | "3415000.00" | "499151.00" |
| report-book/sales-by-hour | notes[0] | "Sent lines, not voided, at their line price (before bill-level discounts)." | "Sent lines of closed bills, not voided, before VAT and before discounts (the register: sales.gross)." |
| report-book/sales-by-hour.csv | line 2 | `03:00,3,23000.00` | `03:00,3,19491.00` |
| report-book/sales-by-hour.csv | line 3 | `04:00,12,337000.00` | `04:00,12,285593.00` |
| report-book/sales-by-hour.csv | line 4 | `05:00,7,165000.00` | `05:00,7,139830.00` |
| report-book/sales-by-hour.csv | line 5 | `06:00,20,567000.00` | `06:00,3,54237.00` |
| report-book/sales-by-hour.csv | line 6 | `07:00,27,1704000.00` | `` |
| report-book/sales-by-hour.csv | line 7 | `08:00,19,619000.00` | `` |
| report-book/sales-by-hour.csv | line 8 | `` | `` |
| report-book/sales-by-waiter | notes[0] | "Value is what was taken in the range (the day report's paidTotal); refunds made in the range are apart, and net is value less refunds." | "Value is what each waiter’s lines brought in, VAT in, by business day; refunded is refunds on their bills; net is value less refunded (the register: sales.lines_charged, loss.refunds)." |
| dash/kpi/refresh | snapshotDate | "2026-12-30T21:00:00.000Z" | "2026-12-31T00:00:00.000Z" |
| dash/kpi/refresh | grossSales | "1327000" | "229000" |
| dash/kpi/refresh | netSales | "1124576" | "194067" |
| dash/kpi/refresh | paymentCash | "202000" | "37000" |
| dash/kpi/refresh | paymentCard | "112000" | "40000" |
| dash/kpi/refresh | ordersClosedCount | 7 | 3 |
| dash/kpi/refresh | avgOrderValue | "120636.36" | "64689" |
