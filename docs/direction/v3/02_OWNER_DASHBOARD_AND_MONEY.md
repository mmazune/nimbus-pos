# 02 · The owner's dashboard, the numbers under it, proof of money and loss control

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

For one venue: one Branch of a Business. Several branches are in `03_COMMAND_CENTRE.md`. Written 26 Dec 2026; nothing here is built. Rules in this document are numbered OM-1 onwards.

## In short
1. The owner's home answers first ("A strong Saturday, UGX 1.5M ahead. The kitchen is slow"), then shows one lead card, what needs him, and fourteen more cards in five named parts: Main, Floor, Stock, Money, Menu. It shows where tonight will end against his target, not only what has happened. Every number opens its own rows in place.
2. No number reaches a screen except through a **measure registry**: one definition, one function for the figure, one for its rows. The first version needs 52 measures (40, and the 12 added with the evening's drawings); W3 defines 173.
3. Six facts must be captured at the sale or no report can recover them: covers, two section ids, cost frozen at Send, the business day, a fixed reason code, and removals before Send.
4. Money is proved, not assumed. A **Money now** screen lists every place money sits as Proved, Expected or Unproved, ends with a **Not yours** line, and rests on ten reconciliations. Mobile money is proved in three steps (decision V3-15).
5. Loss control is one exceptions engine with fair scoring: peers in the same role, the person's own 12-week level, at least 30 bills and 5 shifts, the approver scored too, an outcome on every flag.
6. The owner acts from the dashboard: approve, sign off a day, lend a right until day close, ask a manager about a record, open and correct any bill. A morning message arrives 30 minutes after day close.
7. "Better than Toast and Simphony" is measured by a 12-point table and a 20-question tap test, not by report count (they ship 79 and 86; we have 24) [V W1 §4.5]. The LoanDisk home that requirement A2 names was seen first-hand on 26 Dec 2026; Design 6 says what is taken.

**Evidence.** W3 (main), W1, W11, W9, GC, GA, GB §8, GD §4.4, GE §4.6 and threats T68 to T71, GG §2 to §4, D1 §5 to §6, D2 §5 and P2, D3 §1.7 to §1.8, `design/REVIEW.md` with the drawn owner home and sales drill, and the skill `dashboard-craft` (the visual law; referred to, not restated).

## What Moses asked
| Id | His words (short) | Answered in |
|---|---|---|
| A1 | "all those statistics… how much he has been spending… how much he has made… top dish… how much the bar section made" | Design 2 (measures), 5 (home), 6 (pages). "Made" shows first as gross profit at recipe cost; "spending" starts on day one as a monthly staff-cost number and the five largest recurring bills (V3-35); full profit needs the expense ledger and labour of phase P6 and reads "not set up" until then |
| A2 | LoanDisk's portfolio: "the level of details, the analytics… is what we want" | Design 6, last paragraph: seen signed in; what is taken and what is left |
| A3 | "very clean… well informed, yet not too cluttered… really, really premium" | The parts on the home, nine at most on a page; the skill `dashboard-craft`; the 9 of 10 gate in Checks |
| A6 | "He has super rights… from within the admin dashboard" | Design 5, "What the owner can do from here" |
| A7 | "well interconnected: you can see the menu items, you can see accounting… the action an owner would like to perform" | One drill path (number, breakdown, record); Connection table; Money page |
| A8 | "better than Simphony, better than Toast" | Design 12 |
| A9 | "What data would you see?… Collect all that!" | W3's 173 measures, 60 questions and 30 alerts are the collection; Design 2 picks the first 40, Design 3 the capture list |
| B3 | "each section [gets] dashboards… a [reporting] section" | Design 6: eight dashboards on one skeleton, and a landing page for each role |

## What exists today
| Piece | State | Where | Gap |
|---|---|---|---|
| 24 reports, each as a screen and a CSV | Built | `GET /api/report-book/<key>`; `/owner/reports/<key>` (D1 §5.1 [V]) | One branch, one range; no comparison, no trend, no shared definitions |
| Owner Today and Alerts; Manager Today | Built | `screens/owner/OwnerScreens.tsx`; `screens/manager/TodayScreen.tsx` | The browser makes 9 calls a minute per branch; no roll-up on the server (D1 §5.1 [V]) |
| Stock ledger, blind counts, bar shift counts | Built | `StockMovement`, `StockCount` (D1 §5.5 [V]) | Stock leaves on Send at `stock.service.ts:164`; cost frozen on the sale line is unproven (GG §6 row 4) |
| Approvals by PIN, 4 kinds, 2 levels; on-screen alerts, 23 kinds | Built | `ApprovalRequest`; `StaffAlert`, `/api/alerts/needs-you` (D1 §5.4, §5.11 [V]) | No outcome on an alert; no scoring of approvers |
| Dashboard API, KPI snapshots, anomaly module; alert rules and digest schedule | Half-built | `modules/dashboards` (1,384 lines), `KpiSnapshot`, `modules/analytics` (1,739 lines); `AlertRule`, `DigestSchedule` (15 routes, no screens) | `dash/owner` has no screen; snapshots refresh by hand; one anomaly route is called; nothing is sent, because there is no mailer and no job runner (D1 §5.1, §5.11 [V]) |
| Bank statement and reconciliation models | Half-built, unused | `bank-rec` (2,087 lines) inside the idle ledger (D1 §5.8 [V]) | Reusable for statement import; nothing posts to it |
| Mobile money | Half-built | A typed reference is trusted; "pending, enter the reference" (W11 §8 item 3) | Proves nothing |
| Charts and data colours | Half-built | `BarRow` (17 lines), `ShareRow`; no chart library; no colour for data (D1 §6.2, §6.4 [V]) | Kit additions in P5; a palette was derived for the drawings (REVIEW §2) |
| Business-day hour | Half-built | `businessDayEndsHour` on the organisation's settings (D1 §5.3 [V]) | Must be per Branch and stamped on each fact |
| Covers; Section record and section ids on lines; day flags; measure registry; tie-out | Missing | `Order` has no covers column (D1 §5.7 [V]); no Section record was seen in the code, only stations and their store links (`StationStore`, D1 §5.5 [V]) | Phase P2 |
| Statement match, pay prompt, Money now, drops received, safe count, EFRIS receipts | Missing | EFRIS was off the old roadmap (D1, "did not ask" item 9) | Phase P4 |
| Expense ledger, clock-in with pay rates | Missing | W3 §9 item 4; GA | Phase P6. Until then the first venue has a monthly staff-cost number and its five largest recurring bills (V3-35; `05`); daily labour % and profit read "not set up" |

## The design
### 1. Time rules
| Rule | Subject | The rule | Source |
|---|---|---|---|
| OM-1 | Business day | Stamped on every fact when it is written, per Branch, from the Branch's cut-off hour (default 04:00). Never worked out later from a clock time. A new cut-off applies from the next day and restates nothing | V3-5; W3 §5 [P]. GG row 16 proposed 05:00; the decision says 04:00 |
| OM-2 | Which time dates a fact | A line by its Send time; a payment by its paid time, tied to the bill's business day; a refund on the day it is made. A sale is never moved to another day | W3 §5 [P]; V3-10; neither Toast nor Simphony moves a sale [V W1 §1.4] |
| OM-3 | A bill open across the cut-off | Sent lines stay in the old day; new lines and the payment fall in the new day; the day report shows "carried in" and "carried out" | W3 §5 [P]; Oracle reports checks carried over [V W3 §3] |
| OM-4 | The same-weekday baseline ("usual") | The average of the same weekday over the last 4 business weeks, leaving out flagged days (it was the median until 26 Dec 2026; medians of the sections do not add up to the median of the whole, so parts and total could not agree). It is the default comparison for Today and Yesterday and the label names it ("usual Saturday"). With fewer than 2 usable days the tile says "no comparison yet". Nothing is shown as a percentage of zero | W3 §0, §5 [P]; Square shows no change when the comparison day has no data [V W3 §3] |
| OM-5 | Part-day comparison | Today to 21:42 is set against the usual day to 21:42 and the label says "to 21:42". The open hour is drawn as "so far". A part period is never set against a whole one | W9 rule R86 [P]; drawn on the owner home |
| OM-6 | Other ranges | Week against last week, closed days only. Month against the same days of last month, per trading day and weekday-adjusted. Year on year by weekday (364 days back) only after 12 months of data. 28 days is the window for trends and top items | W3 §5 [P]; skill rule D50 |
| OM-7 | Day flags | A business day can carry flags: public holiday and its eve (a calendar ships and the owner can edit it), pay window (default 25th to 5th), tight weeks, event, match night, rain, power cut or outage, closed, soft opening or training, and a season flag for a run of days such as Ramadan. A flagged day is left out of baselines, is compared with days carrying the same flag, and shows as a chip on the range line | W3 §5 [V for the 2027 holiday list; P for the rest]; GG scenarios 3, 41, 45 |
| OM-8 | Day states on screen | Open and Closing read "so far, figures may change". Closed, Signed and Locked read "final". An entry that lands after close adds a "changed after close" mark and a new version of the day report | V3-10; W3 §5 [P] |
| OM-9 | Day-parts and grain | The venue sets day-parts (default breakfast, lunch, afternoon, dinner, late). The late part may cross midnight, never the cut-off. Grain follows range: hourly up to 2 days, daily up to 35 days, weekly up to 26 weeks, then monthly | W3 §5 [P]; skill rule D55 |
| OM-10 | "As at" | Every figure returns the time it was read and the sources still missing ("2 of 3 tills reported"). A stale stamp turns amber at the limits in skill rule D70 | D2 P2 [P]; MARU's screen does this [V D3 §1.8]; W3 rows N6, N12 |

### 2. The measure registry (V3-6)
**Fields.** `id · name · unit · formula · base · grain · upIsGood · compactAllowed · defaultCompare · floorForPercent · drillTarget · permission · definition · comesFrom · ask · asAtSource` (skill, method step 2; W9 §8.2), plus three of ours [P]: `needs` (the capture or set-up it depends on), `notSetUpText`, `phase`. Each measure has one function `figureOf` and one `rowsFor`; the tile, the panel, the export, the morning message and the tests import those two and nothing else (D2 P2). Totals sit in daily tables, refreshed every few minutes for an open day and rebuilt at close (W3 §10.1). A report is a saved view of the registry (GG row 50). Right keys below are W5 §3.11 families; the key map of phase P3 gives each its final `pos:` spelling (V3-8). **One name:** the label on screens is "net sales ex VAT"; it is the same measure as "net sales before VAT" (V3-3), the words this set uses in prose.

| Id (W3 row) | Plain name | Formula | Base | Up is good | Default comparison | Opens | Right key |
|---|---|---|---|---|---|---|---|
| `sales.net` (A3) | Net sales ex VAT | Sum over sent, unvoided lines of (price × quantity − discounts − comps) ÷ (1 + the line's VAT rate), less refunds | Itself | Yes | Usual weekday to the same time | Bills, by hour | `report:sales:summary` |
| `sales.charged` (A2) | Sales charged, VAT in | The same lines with VAT left in; service charge and tips left out | Money line only | Yes | Usual weekday | Bills | `report:sales:summary` |
| `sales.gross` (A1) | Sales before discounts | List price × quantity on sent, unvoided lines, before VAT | Itself | Yes | Usual weekday | Bills | `report:sales:summary` |
| `sales.by_hour` (A11) | Net sales by hour | `sales.net` by clock hour of Send inside the business day | Net sales before VAT | Yes | Usual weekday, same hour | Bills of that hour | `report:sales:summary` |
| `sales.by_section` (A9) | Net sales by section | `sales.net` by "who made it" (default) or "where it was sold"; share = section ÷ total | Net sales before VAT | Yes | Usual weekday to the same time | The Section page, then items | `report:sales:summary` |
| `sales.by_category` (A13) | Net sales by category | `sales.net` by the item's reporting group as it stood at Send | Net sales before VAT | Yes | The equal period before | Items, then bills | `report:sales:summary` |
| `sales.by_waiter` (F10) | Net sales per waiter | `sales.net` by the person on the line; shown per cover and per bill | Net sales before VAT | Yes | Peer middle, same role | That person's bills | `report:sales:by_staff` |
| `sales.bills` (B2) | Bills | Count of bills with at least one sent line | Count | Neither | Usual weekday | Bills | `report:sales:summary` |
| `sales.avg_bill` (B4) | Average bill | `sales.net` ÷ `sales.bills` | Net sales before VAT | Yes | The equal period before | Bills, largest first | `report:sales:summary` |
| `guests.covers` (B1) | Covers | Sum of the cover count on bills opened in the business day | Count | Yes | Usual weekday to the same time | Bills by day-part | `report:sales:summary` |
| `guests.spend` (B3) | Spend per cover | `sales.net` ÷ `guests.covers`; bills with no covers are left out and counted beside it | Net sales before VAT | Yes | Usual weekday | Bills by section | `report:sales:summary` |
| `sales.open_tabs` (A16) | On open tables and tabs | Unpaid balance of open bills; their count; the oldest age | VAT in (money) | Neither | Usual count by now | Open bills, oldest first | `dash:today:view` |
| `menu.units` (C1) | Units sold by item | Quantity per item | Count | Yes | Usual by now (average of the last 4 same weekdays to this time) | The item, then its bills | `report:menu:quantities` |
| `menu.earned` (C3) | Earned per portion | Price before VAT − cost frozen at Send | Money | Yes | The 28 days before | Item card | `report:menu:performance` |
| `menu.class` (C6) | Keep, promote, reprice or rethink | Popular (units at or above 70 % of the category's average per item) crossed with earned per portion at or above the category's sales-weighted average | Class | Neither | The 28 days before | Items in the class | `report:menu:performance` |
| `menu.sold_out` (C10) | Sold-out time | Minutes an item was marked sold out, by source; lost sales ≈ usual units an hour × hours out × price | Minutes | No | Usual weekday | Sold-out log | `report:soldout:log` |
| `cost.recipe_pct` (D3) | Cost of sales at recipe cost | Sum of (quantity × cost frozen at Send) ÷ `sales.net` | Net sales before VAT | No | Usual weekday, in points | Items by share of cost | `report:cost:margin` |
| `profit.gross_est` (D5) | Gross profit so far (estimate) | `sales.net` − cost frozen at Send; labelled "Estimate" while any sold item has no cost | Net sales before VAT | Yes | Usual weekday | Items, then bills | `report:cost:margin` |
| `stock.loss` (D9 to D11) | Stock loss | Count differences below book + waste + marked missing, at cost, week so far; also as % of `sales.net` | Net sales before VAT | No | Last week to the same day | The three kinds, then entries | `report:stock:variance` |
| `stock.count_diff` (D9) | Count differences | (Counted − book) × cost, by item and store | Cost | No | The count before | Count sheet and ledger | `report:stock:variance` |
| `stock.waste` (D10) | Waste | Take-outs with a waste reason × cost | Cost; % of net sales before VAT | No | Last week | Entries by reason and person | `report:stock:waste` |
| `stock.missing` (D11) | Marked missing | "Missing" take-outs × cost | Cost | No | Last week | Entries | `report:stock:variance` |
| `stock.value` (D6) | Stock on hand | Quantity × average cost, by store | Cost | Neither | Last week's close | Store, then item | `stock:value:view` |
| `stock.days_cover` (D7) | Days of cover | Stock value ÷ average daily usage at cost over 28 days | Days | Neither | Days to the next delivery | Items at risk | `report:stock:levels` |
| `bar.pour_variance` (E4) | Pour variance by brand | (Opening + issued − closing) − serves sold × ml per serve; in ml, at cost and at selling price | ml and UGX | No | The shift count before | The shift counts | `report:stock:variance` |
| `money.collected` (A4) | Paid so far, VAT in | Payments − refunds paid out; "paid of billed" = this ÷ (`sales.charged` + service charge + tips) | VAT in | Yes | Usual weekday | Payments by method | `report:payments:method` |
| `money.cash_expected` (G2) | Cash expected in drawers | For each open till: float + cash sales − cash refunds − pay-outs − drops | VAT in | Neither | The count at close | Till session | `report:till:sessions` |
| `money.till_diff` (G2) | Till over or short | Counted − expected, per till session | UGX | No: zero is good | The cashier's last 28 days | Count sheet and drops | `report:till:sessions` |
| `money.momo_received` | Mobile money received | Mobile-money payments in states Paid, Matched or Claimed, by network | VAT in | Yes | Usual weekday | Payments | `report:payments:method` |
| `money.momo_unmatched` (G4, G5) | Mobile money not matched | Count, value and oldest age of payments Claimed, Unknown or Unmatched; matched share = matched ÷ all | UGX | No | Zero | The payments | `money:now:view` |
| `money.card_unsettled` (G6) | Card, awaiting settlement | Card payments not yet on a bank line, with the date due | VAT in | Neither | The date due | Batches | `money:now:view` |
| `money.held` (G13) | Held for guests | Deposits, covered-tab deposits, vouchers and guest credit not yet used | UGX owed | Neither | Yesterday's close | The ledger, by age | `money:now:view` |
| `money.not_yours` | Not yours | VAT owed + tips and service charge held for staff + `money.held` + suppliers unpaid (from P6) | UGX owed | Neither | Last week | Each part | `money:now:view` |
| `tax.vat_owed` (K12) | VAT owed so far | VAT inside sales since the last return, less input VAT on purchases with a valid fiscal document (input side from P6) | UGX | Neither | The period before | Fiscal documents | `report:tax:vat` |
| `tax.fiscal_pending` (N7) | Receipts not yet fiscalised | Count, value, tax and oldest age of fiscal documents not yet Fiscalised | UGX | No | Zero | The EFRIS queue | `report:tax:vat` |
| `loss.discounts` (H1, H7) | Discounts and on the house | Discount and comp value before VAT ÷ `sales.net`, by type, reason, giver and approver | Net sales before VAT | No | The venue's 12-week level | Each discount | `report:discounts_voids` |
| `loss.voids_sent` (H3) | Voids after Send | Value of lines voided after Send ÷ `sales.net`; made and not made apart | Net sales before VAT | No | The venue's 12-week level | Each void | `report:discounts_voids` |
| `loss.voids_printed` (H5) | Voids after the bill was printed | Count and value where the void is later than the bill print | UGX | No | Zero expected; usual shown | Each void on its bill timeline | `report:discounts_voids` |
| `loss.at_risk` | Money at risk today | Open exceptions at their value: unmatched mobile money + till shortages + voids after print awaiting review + today's count variance at selling price | UGX | No | Usual weekday | The exceptions | `loss:review` |
| `kitchen.ticket_time` (I1) | Ticket time | Median and 90th percentile of ready − sent, by station | Minutes | No | Usual weekday, same hours | Tickets over target | `report:kitchen:times` |
| `kitchen.order_to_plate` | Order to plate | Average of (ready − sent) over the lines finished in the hour; the day's figure is the average over all lines | Minutes | No | Usual weekday, same hour | Slowest orders | `report:kitchen:times` |
| `guests.in_room` | Guests in the room | Guest count on tables and tabs open now | Guests | Yes | Seats | Open tables | `report:sales:summary` |
| `floor.table_takings`, `floor.turns` | What a table earned; times used | Net sales by table; bills opened ÷ tables | UGX; times | Yes | Room average | The table's bills | `report:sales:summary` |
| `sales.forecast_close` | Where tonight, the week or the month should end | Sold so far + (usual remaining hours × how today compares so far, held between 0.7 and 1.3) [P] | UGX | Yes | Target if set, else usual | How it is worked out | `report:sales:summary` |
| `target.day`, `target.branch_week` | Target | Set by the owner; the day's share comes from weekday weights | UGX | n/a | n/a | Targets | `pos:target:write` to change |
| `stock.runs_out_at` | Runs out at | Now + (on hand at the station ÷ units sold an hour at tonight's pace); "none in the store" when the main store is at zero | Time | No | Closing time | The item | `stock:levels:read` |
| `profit.per_1000` | Each 1,000 shillings | VAT, recipe cost, wages and the rest, each ÷ billed with VAT × 1,000; the four add to 1,000 | Of 1,000 | The rest: yes | Usual of the last 4 same weekdays | Each part | `report:profit:read` |
| `money.clean_night` | Clean nights | A closed day with every till within UGX 5,000 and no unmatched mobile money; the run counts back from the last closed day | Nights | Yes | Best run | The night | `pos:money:now:read` |
| `ahead.due` | Coming up | Amounts due in 7 and 30 days, by source; deposits held shown apart and never subtracted | UGX | No | n/a | The bill or booking | `pos:money:now:read` |
| `sales.by_bill_size` | How big a bill is | Bills and money by size band, VAT in | Bills; UGX | Yes | Period before | Bills | `report:sales:summary` |

The other 133 measures are in W3 §1, rows A to N; each joins the registry with the same fields when its page is built. Twelve data-health checks (W3 §1N) are not counted in the 52; four ship first because they drive the stamp and the Partial pill: lines with no section, bills with no covers, sales with no cost, devices not synced. Labour %, prime cost, spend by category, profit and the cash bridge (W3 rows F and K; GA §3.4, §5) join in P6. **Ruling on the base:** W3 rows H1 and H3 divide by gross sales and the drawing's Needs-you row says "of gross"; V3-3 binds, so loss rates use net sales before VAT and the drawing's wording changes.

### 3. What must be recorded at the sale (V3-7; field names only, full list in W3 §6)
| Moment | Must be recorded | Today | Unlocks |
|---|---|---|---|
| Table or tab opened | `business_day`, `sold_in_section_id`, `cover_count` (required to open a table: one tap on a number pad; a tab starts at 1 and can be edited), `order_type`, `opened_by`, `device_id`, `event_id` | No covers column and no event id on `Order` (D1 §5.6, §5.7 [V]) | Covers, spend per cover, every per-guest ratio |
| Line added, or removed before Send | `line_id`, `added_by`, `added_at`, `removed_by`, `removed_at` | UNKNOWN whether removals are logged | Removals before Send (W3 row H4; W11 scheme 26) |
| Line sent | `sent_at`, `station_id`, `made_by_section_id`, `cost_at_sale`, `recipe_version`, `price_list_id`, reporting group and VAT code as they stood | No Section record seen (D1 §5.5 [V]: stations and store links only; made in P2, OM-B1); cost freeze unproven (GG §6 row 4) | Section profit, margin that does not move when a delivery lands, hour and day-part |
| Kitchen and bar | `seen_at`, `ready_at`, `collected_at`, `recalled_at`, remake with reason | Ticket-times report is built (D1 §5.1 [V]) | Ticket time, wait at the pass |
| Void, discount, comp, price override | `state_at_void` (before Send, after Send, after bill, after payment), `made` (yes or no), `reason_code` from a short fixed list where "Other" needs a note, `requested_by`, `approved_by`, the approver's `device_id` | Approvals built for 4 kinds (D1 §5.4 [V]); a fixed reason list is UNKNOWN | Loss measures; scoring of approvers |
| Bill printed | `bill_no`, `bill_version`, `printed_at`, copy number | `BillPrint` versions exist (D1 §5.12 [V]) | Voids after print; reprints |
| Payment and refund | `method`, `amount`, `tendered`, `change`, `state`, `reference`, the payer's number as a hash plus its last 4 digits, `fee`, `till_session_id`, `taken_by`, `paid_at`, `tip`, `service_charge`; a refund adds `original_payment_id`, the same method, `reason_code`, `approved_by` | A typed reference is trusted (W11 §8 item 3) | Money now; mobile-money proof; refund by another method as a fraud route |
| Till and cash | Opening float; drops sent and received, two names; pay-outs with reason and photo; no-sale opens with reason; blind count; witness | Till report built; drops received and safe count missing (W11 §3.3) | Reconciliations 1 to 4 |
| Fiscal receipt | `fiscal_document` with state, fiscal document number, verification code, QR, attempts | Missing | VAT owed; receipts pending |
| Day context | Weekday, day flags, trading hours, seats per section | Missing | Baselines; Explain |
| Every record | `created_by`, `created_at`, `effective_at`, `device_id`, `synced_at`; nothing deleted | The audit log has no organisation or branch column (D1 §5.10 [V]) | Late and back-dated marks |

### 4. Records and states
| Record | Fields (names) | States, and who moves each |
|---|---|---|
| `measure_definition` | The registry fields | Draft → Live → Retired. A changed formula is a new dated version, released by Nimbus staff; never edited inside a venue |
| `daily_total` | measure id, branch, business_day, section ids, value, row count, as_at, missing sources, day_version | Open (refreshed) → Final (rebuilt at close) → Restated (a late or adjusting entry; the old version is kept). Moved by the job runner only |
| `day_flag`, `target` | business_day, branch, kind, note, set_by · measure id, month, value, weekday weights | Set or removed by a manager or the owner, logged; the holiday calendar is seeded by Nimbus staff |
| `exception` | kind, subject (person, approver, shift, station, device, day), value, evidence rows, noise tag, state, outcome, reviewer, note | New → Looked at → Explained, Coaching, Investigating or Confirmed loss; Snoozed to a date. Raised by the engine; moved by a holder of the loss-review right, never by its subject |
| `mm_account`, `mm_payment` | network, product (wallet, contracted merchant, API collection), merchant_code, fee_rule, fee_value, settles_to_bank · tender (prompt, to code), reference_id, network_txn_id, payer hash, state, requested_at, final_at, matched_statement_line | Account: set by the owner or accountant, a change needs a second person. Payment: Design 10 |
| `statement_import`, `statement_line` | source (MTN, Airtel, bank), reference, amount, fee, time, matched_to | Imported → Matched or Leftover → Resolved. Accountant; a duplicate transaction id is refused |
| `reconciliation` | kind, business_day, left, right, difference, state, signed_by, reason | Due → Balanced; or Difference → Explained and signed. Design 9 |
| `fiscal_document` | bill_id, kind, state, fdn, verification_code, qr_payload, original_fdn, attempts, last_error, issued_offline, manual | To issue → Sending → Fiscalised; or Queued → Sending; or Rejected → fixed → To issue; a manual receipt: Issued by hand → Uploaded. After Fiscalised only a credit note can follow (GC §14.2 [P]) |
| `digest`, `note` | kind, business_day, recipients, lines as sent, sent_at, opened_at · record link, from, to, text | Digest: Built → Sent → Opened; or Held (day not closed); or Skipped. Note: Asked → Answered → Closed |

### 5. The owner home, part by part
*Rewritten on the evening of 26 Dec 2026, after Moses rated the first prototype 7 ("this information is boring… I don't like that black stick… the graphs look weird on phone"). The working page is `design/dashboards/index.html`; its look, colours, motion and phone rules are the skill's.*

Reader and question: "Owner: how is today going, what needs me, and is it all there?" **The title is the answer**, worked out from the figures: "A strong Saturday, UGX 1.5M ahead. The kitchen is slow." The part that is wrong is red and opens that problem.

| Part | Card | What it shows | Measures | Opens |
|---|---|---|---|---|
| Top | **Lead card** (navy) | Net sales so far against the usual same weekday to the same minute; bars by hour with what is above usual as a bright tip and what is missing hatched; this hour in orange; the rest of the night dim, at our forecast; one road to tonight's target; best hour, tables taken, not paid yet | `sales.net`, `sales.by_hour`, `sales.forecast_close`, `target.day`, `guests.in_room`, `sales.open_tabs` | The hour's bills; how the forecast is made; the open tabs |
| Top | **Needs you** | What cannot wait first (by the clock), then the largest. The first is open with one black button that names the person: "Ask the kitchen". After asking, it waits in view | `exception`, approvals, `loss.at_risk` | The item, with its one action |
| Main | Four tiles, each with its own small picture | Guests, and how many are in the room; spend per guest by room; what is left after food and drink; order to plate this hour against usual | `guests.covers`, `guests.in_room`, `guests.spend`, `profit.gross_est`, `kitchen.order_to_plate` | Rows of each |
| Main (phone) | Just now | The last five things that happened | The bill timeline | The bill |
| Floor | The floor tonight | Each table shaded by what it has earned, a dot if it is taken; each room's takings, spend and times used | `floor.table_takings`, `floor.turns` | The table's bills |
| Floor | Who sold it | One block for each UGX 200K, by waiter, with guests and spend | `sales.by_waiter` | That person's bills |
| Stock | Running out | One line of time from now to closing; a bar a thing, ending when it runs out at tonight's pace; red only if there is none in the store | `stock.runs_out_at` | The item: here, in the store, sold an hour |
| Stock | Lost this week | At cost, against last week: count differences, kitchen waste, marked missing | `stock.loss` and its three parts | The entries |
| Money | **Each 1,000 shillings** | Of every 1,000 guests pay: VAT for URA, food and drink, wages, and what is left before rent and power, each against its usual | `profit.per_1000` and its parts | What each part is made of |
| Money | Where tonight's money is | A hundred squares, 1% each: mobile money (and how many are not matched), cash (drawers, safe), card, open tabs | `money.*` as in Design 9 | Money now, at that line |
| Money | **Clean nights** | A night is clean when every till is right and every mobile-money payment is matched. The run, the best run, and the nights that broke it, by how much | `money.clean_night` | The night: which till, who, how much |
| Money | Coming up | To pay in the next 7 days, and beyond: deliveries, supplier accounts, rent, VAT so far; deposits held for coming bookings | `ahead.due` | The bill or booking |
| Menu | Items | Earning most, Least, Not sold; the last eight same weekdays as small bars; sold against usual; net sales | `menu.units`, `sales.net` by item | The item, then its bills |
| Menu | Sections | Made by, or Sold in: takings, share, cost, change | `sales.by_section`, `cost.recipe_pct` | The Section page |

**Periods.** Today, Yesterday, Week, 4 weeks; the comparison beside it is the usual day or the same day last week. **The laptop** shows every part on one page with the names pinned; **the phone** shows the answer, the period, the lead card and the names on its first screen, and a name swaps what is under it.

**What each new card needs before it can be true.** The build leaves a card out, and lists it, until its source exists.

| Card | Needs | From |
|---|---|---|
| Guests, spend per guest, tables taken, floor | The guest count when a table opens; seats per table | T16 |
| Order to plate | Sent and ready times on every line | T16 |
| Tonight's forecast and target | 4 usual days of data; a target he sets, or none is shown (OM-O2) | T17, T26 |
| Running out | Recipes, a stock count, and transfers between stores | Built engines; shown per item only when it has a count under 14 days old |
| Each 1,000 shillings | Cost frozen at the sale; wages from the monthly staff-cost number (V3-35) until the rota exists | T16, T27, then T39 |
| Clean nights | Blind till count and the statement match; until the match exists it counts tills only and says so | T23, T25 |
| Coming up | The five recurring bills (V3-35) and VAT so far first; supplier bills and deliveries with purchasing; deposits with events | T27, then T41, T45 |

**What the owner can do from here (A6).** OM-11: the owner holds every right, and each act runs through the same record, reason and log as anyone's. Nobody below the owner approves an act they asked for themselves (V3-24, V3-31). The owner's own money acts go through, marked "owner acted alone" on the audit trail and the Loss screen (V3-31), and are listed in the morning message [P for the message].

| Act | Where | Taps from Home | Rule |
|---|---|---|---|
| Approve or decline: a write-off, a void, discount or refund over a limit, a till difference, a Request | Needs you row → panel → Approve (the one filled button) | 2 | Rights are checked live at the tap (V3-9). The panel shows the bill, the reason and the asker's rate this week (W11 §6). The next item then opens (W9 §2.6) |
| Sign off a day | Yesterday → Day report → Sign | 2 on a laptop, 3 on a phone | Closed → Signed. The signer is not the person who closed. OM-27 must hold |
| Lend a right until day close | In an approval panel: "Let this person do this until day close"; or More → People → the person | 2 or 4 | Makes a temporary grant that ends by itself (record and rules in `04`). He cannot lend what he does not hold. It stays in Needs you until it ends |
| Ask a manager about a record | Any panel → "Ask about this" | 2 or 3 | Makes a `note` on the record. The manager is told on screen and by email; the reply sits on the record's timeline. A link in an email shows the record after sign-in and approves nothing (V3-11) |
| Open any bill | Search (bill number, table, item, person), or any number → rows → bill | 2 or 3 | Lines, VAT split, payments with their proof state, fiscal number, history. From it: reprint, reopen the same day, refund to the method it came by, each as a sheet with a reason. After a fiscal receipt a correction is a credit note (GC §14.3 rule 4) |
| Accept or write off unproven mobile money | Needs you → the payment | 2 | "Accepted unverified" or "Written off", in his name, with a reason (OM-33) |
| Give an exception its outcome, or snooze it | Needs you, or Loss → the item | 2 | An outcome is required; "Not a problem" asks for a reason (OM-44) |
| Mark an item sold out or back; add a day flag; set a target or an alert threshold | Items row; Explain; More → Settings | 2 to 3 | Each is logged. Targets and thresholds apply from the next business day |
| Close the day, or force-close it | Home → Close the day | 2 | A forced close needs a second person and records every open gate (GG row 14) |

### 6. A dashboard for each subject and each section (B3)
One skeleton for all: a hero with three tiles, a trend, two or three breakdowns, exceptions, records; as many cards as there are questions, in named parts; each page opens on a lead picture of its own (the skill's "Lead pictures"). Six subject pages sit under Reports. One page for each Section sits under Sections; a Section of type bar or kitchen adds its own blocks, and other Sections (restaurant floor, garden, takeaway) use the report card of W3 §7 item 5. Every page has the same control row, Export and in-place drill, and each block opens as a table, which is that page's report. The second table gives each role the page it lands on, made of the same parts.

| Page | Reader and question | Blocks | Phase |
|---|---|---|---|
| Sales (drawn, evening of 26 Dec) | Owner, manager: what drives sales, and when? | The title says how the period went and names the day that was weak. Lead card: a bar a day, food and drinks, with tips and hatching; on a phone a month calendar shaded in equal steps of money. Beside it the chosen day by hour. Then bills, average bill by way of paying, guests by weekday, spend split into drinks and food · what guests buy, as blocks to scale · how big a bill is · when it is busy, and that hour's bills · every bill as a dot · keep, promote, raise the price, rethink, with "Try this" · **Every number**: each measure for yesterday, 7, 14 and 28 days and the month, each with its change | P5, first venue |
| Menu | Owner, head chef, bar manager: which items earn, and which to reprice or drop? | 1 hero: total earned after recipe cost; tiles: items sold of items listed, items with no sale in 28 days, items with no cost · 2 trend: earned per week · 3 keep, promote, reprice, rethink, per category · 4 top and bottom 10 by total earned · 5 sold-out timeline with lost sales · 6 cost movers: items now under their target margin · 7 items table | P5 |
| Stock | Owner, store keeper, accountant: what are we losing, and what will run out? | 1 hero: stock loss this week; tiles: stock value, days of cover, counts done of counts due · 2 trend: loss per week, 12 weeks · 3 loss by kind and reason · 4 by store, along the chain of stores · 5 at risk before the next delivery; items below zero · 6 used against sold, worst first · 7 movements table | P5, first venue |
| Bar (Section of type bar) | Owner, bar manager: is the bar earning, and is it leaking? | 1 hero: bar net sales; tiles: pour cost at recipe, variance at selling price, on the house · 2 trend: by hour against usual · 3 pour variance by brand, with the shift counts · 4 brand share inside each category · 5 bar ticket time and sold-out · 6 tabs: open value, oldest, covered and not covered · 7 bar bills and counts | P5 |
| Kitchen (Section of type kitchen) | Owner, head chef: is the kitchen fast, and what does it waste? | 1 hero: kitchen net sales; tiles: ticket time (median and 90th percentile), late tickets, food cost at recipe · 2 trend: ticket time by hour, with load · 3 time by station · 4 remakes and dishes sent back, by reason and item · 5 waste by reason · 6 sold-out log · 7 tickets over target | P5 |
| People | Owner, manager: who sells well, and are we staffed right? | 1 hero: net sales per labour hour; tiles: labour % ("add pay rates" until P6; the monthly staff-cost number of V3-35 from day one), on shift now, missed clock-outs · 2 trend by day · 3 waiters by rate against the peer middle · 4 hours worked against sales, weekday by hour · 5 approvals asked and given, by approver · 6 shifts table | P5 frame; true in P6 |
| Money | Owner, accountant: where is the money, is it proved, and what is not mine? | 1 hero: cash and near-cash you can touch today; tiles: Coming, Not yours, Unproved · 2 trend: money in against money out (out from P6) · 3 Money now, by place · 4 reconciliations by day · 5 mobile money by account: matched, unmatched, fees · 6 VAT owed and the EFRIS queue · 7 profit and loss with the cash bridge (P6) | P4 data, P5 page |
| Loss | Owner, loss reviewer: what is wrong, and what do I do about each one? | 1 hero: money at risk today; tiles: cash over and short, mobile money not matched, voids, comps and discounts as % of net sales, stock variance at selling price · 2 trend: exceptions as % of net sales, 12 weeks · 3 the "Needs a look" queue · 4 people: Calm, Watch, Review, with sample sizes · 5 shifts of the last 14 days · 6 stations · 7 the Changes feed (prices, recipes, rights, past-day entries) | P5; queue in the first venue |

| Role | Lands on | Its numbers | Never sees |
|---|---|---|---|
| Manager | Home, the same parts | As the owner | Any person's pay (O5); the review of their own approvals |
| Supervisor | Floor, with a shift strip | Open tables and the oldest, late tickets, approvals waiting, unproved mobile money on the shift | Cost, margin, pay |
| Bar manager, head chef | Their Section page | As in the table above | Another Section's margin unless granted |
| Store keeper | Stock | Loss, days of cover, counts due, requests | Margin on selling prices |
| Accountant | Money | Reconciliations due, mobile-money leftovers, EFRIS queue, VAT owed | Staff discipline notes (W11 §7.3) |
| Cashier; any staff member | Till; Me | Own till session with a blind count; own sales, own rates against the peer middle, own exceptions and outcomes | Expected cash before the count; anyone else's numbers (W11 §2.4 rule 12; GE §4.6) |

**A2, the LoanDisk benchmark.** Seen signed in on 26 Dec 2026 (`research/L1_loandisk_first_hand.md` [V]). Its home opens with a stamp ("Snapshot, not live, worked out at…"), then Needs attention (six counts that open their lists), Coming up (7 and 30 days), three bars of collected against due with "behind target" in words, one large total split into its parts, an activity grid of measures by week, month, year and all time, top 3 lists, a call list of the ten worst cases, then more than thirty charts and a build-your-own chart. The design already has the stamp, Needs you, the split total and the ranked worst cases. It takes three more [P]: **Coming up** (a card on the home), **the road to the owner's own target** for tonight and for each branch's week, hidden until he sets one (OM-O2); and the **activity grid**, now "Every number" on Sales, on Branches and in Reports, every cell opening its rows. All three are drawn. It leaves the build-your-own chart: thirty-odd statistics that each open their rows carry the same depth.

### 7. The morning message
1. OM-12: the job runner sends it 30 minutes after the day is Closed (W3 §10.6 [P]); Toast's daily email comes within 5 hours of cut-off at a time that cannot be changed [V W1 §1.1]. If the day is not closed 1 hour after the cut-off, the owner gets "Day not closed" and the message waits.
2. OM-13: five lines, each from the registry, each with its change against the usual weekday. **Sales:** net sales before VAT, covers, spend per cover. **Sections:** who made it, share and change. **Money:** paid of billed; cash counted against expected; mobile money "n of m matched"; Not yours. **Loss:** stock loss, voids after print, discounts against usual, money at risk. **Needs you:** the count and the top three by UGX; who closed the day and any gate that was forced.
3. OM-14: one more line only when earned: target reached, best same weekday in 12 months, a week with no cash difference (W3 §4 alert 30).
4. OM-15: no guest details; staff names only for readers allowed to see them; no figure a reader has no right to. Each line links to its rows; the link asks for sign-in and never acts.
5. OM-16: not sent when the Branch did not trade and nothing is waiting (MARU's Monday email sends nothing when nothing changed [V D3 §1.8]).
6. OM-17: channels now are push and email. Nothing in a message shows amounts before sign-in (`04` part 12): the push and the email say that the message is ready and how many things need the reader, and the five lines open after sign-in. WhatsApp only as a share from the owner's own phone, as a picture carrying venue, range and "as at" (GG row 52; W9 §10 item 12). The owner chooses who receives it. The weekly and monthly messages are in W3 §10.6 and need P6 for profit.

### 8. Alerts and their thresholds
OM-18: an alert compares with the venue's own history, never an outside benchmark; before 8 weeks of data it says "learning". OM-19: each has a value floor, fires once per crossing and opens its record. OM-20: what is not urgent waits for the morning message; quiet hours for push are the owner's setting. OM-21: where service can fix it, the manager is told first. Defaults are [P] from W3 §4 and W11 §2.3; none is an industry standard; the owner can change each. The other 16 of W3's 30 arrive with their pages.

| No. | Alert | Default threshold | When | Told |
|---|---|---|---|---|
| 1 | Sales well behind, or well ahead | After 2 trading hours: net sales so far below 70 %, or above 140 %, of the usual to the same hour | Now, once a day | Owner, manager |
| 2 | Large discount | One discount of UGX 50,000 or more, or 30 % or more of a bill; listed from 20 % | Now | Owner |
| 3 | Void after the bill was printed | Any of UGX 20,000 or more; every one is listed | Now | Owner, manager |
| 4 | Paid bill reopened or edited; refund to another method or over the owner's limit | Any | Now | Owner |
| 5 | Till over or short | Listed above UGX 5,000; pushed above UGX 20,000 or on a third short in 7 days for one cashier (W11 §2.3 row 16) | At till close | Supervisor, then owner |
| 6 | Mobile money not proved | Claimed or Unknown 15 minutes after the bill closed; any Unmatched after the morning import | Now to the supervisor; morning to owner and accountant | As stated |
| 7 | Cash not banked | Cash due older than 1 working day, or the safe above the owner's limit | Morning message | Owner, accountant |
| 8 | Stock marked Missing; count does not match | Any Missing entry; a count difference of UGX 100,000 or 5 % of the period's usage; a bar product 15 % or more over recipe use, a "pattern" when it repeats on the next count [2H W11 §2.1 for the 15 %] | When the entry or count posts | Owner, manager |
| 9 | A top seller is sold out | Any of the top 20 items by total earned, during service | Now | Manager, then owner |
| 10 | Old or large open tab | Open over 4 hours or above the owner's limit; any bill still open at the cut-off | Now | Supervisor, manager |
| 11 | Day not closed; device offline | No close 1 hour after the cut-off; no contact from a device for 10 minutes in trading hours (`09` G.6; W3 said 15), or unsynced sales older than 30 minutes | Morning; now | Owner; manager, with a banner on every dashboard |
| 12 | Fiscal receipts failing | 5 or more pending over 1 hour; a manual receipt at 12 hours (amber) and 20 hours (red) of its 24; documents held offline at day 3 and day 4 of 5 [V GC §0 for the two clocks; P GC §14.3 rule 5 for the alarms]. W11 and GG row 45 designed to the shorter clock; GC (round 2) settled it as two clocks for two kinds of receipt | Now | Accountant, owner |
| 13 | Entry for a past day; closed day reopened; item now selling below cost; price, recipe or rights changed | Any | Past-day and below-cost now; the rest in the morning message | Owner |
| 14 | Waiting for your approval | An ask that has reached the owner and is unanswered at half its time limit (limits in `05` Design 3; a till ask climbs after 3 minutes, `04` RS50). W3's flat 30 minutes is dropped | Now | Owner |

### 9. Money now, and the reconciliations
One list. Each line is a place, an amount in UGX, an age and a proof state: **Proved** (matched to a count, a statement or a batch), **Expected** (worked out by the system; proof not yet due), **Unproved** (proof is due and missing, or did not match) (W11 §3.2 [P]).

| Group | Lines | Proved by |
|---|---|---|
| Cash | Each till drawer; drops in transit; safe; petty cash; deposit on the way to the bank; a waiter's pouch only where the Business lets waiters hold cash (off by default, GG row 53) | Blind count; the receiver's count; a safe count by a second person; receipt photos; the bank line |
| Bank | Each account, at its last imported balance | Bank statement |
| Mobile money | MTN wallet; Airtel wallet; not yet matched; settling to the bank | Wallet statement or balance; the statement match; the bank line |
| Card | Each terminal's open batch; batches awaiting settlement | Batch report; the bank line (delay and fees UNKNOWN, W11 §10) |
| Owed to us | Open tables and tabs, with age; bills carried past close; house accounts by age band | The bills; the carry list; the statement sent |
| Not yours | VAT collected since the last return; tips and service charge held for staff; held for guests (tab, booking and event deposits, vouchers, guest credit); suppliers unpaid (from P6) | EFRIS totals; signed pay-out sheet; the held-for-guests ledger, which must equal the sum of its open items (GD §4.4); supplier statement |
| Stock (memo, at cost) | Each store; in transit | Count; receive with count |

OM-22: the screen ends with three lines: **Cash and near-cash you can touch today** (tills + safe + bank + wallets) · **Coming** (card settlement, house accounts, open bills) · **Not yours**. Under them one figure [P]: "Left after what is not yours" = the first line less the third; when it is below zero it shows red with the words "you are holding other people's money". OM-23: nothing in Not yours is netted against sales in any report (GD §4.3). OM-24: Money now and the home's money line are the only places with VAT-in figures (V3-3). OM-25: profit is not on this screen; the cash bridge (GA §5.3) joins profit to cash in P6, and its last row, "Unexplained", must be zero. W11 §3.3 lists 18 reconciliations. These ten ship with P4; purchases, suppliers, house accounts, tips pay-out and payroll join in P6.

| No. | Reconciliation | Left side | Right side | When | Who | A difference goes to |
|---|---|---|---|---|---|---|
| 1 | Till | Expected cash for the session | Blind count | Each till close | Cashier counts, one recount; supervisor signs above the limit | Over and short, by person |
| 2 | Drop | Amount and bag number sent | Amount counted on receipt | Each drop | Receiver | Drop difference, both names |
| 3 | Safe | Book balance | Count | Day close, and one surprise count a week | A person who does not bank | Safe difference |
| 4 | Banking | Deposit prepared | Bank credit | Next working day | Accountant | "Deposit on the way", aged |
| 5 | Mobile money, three-way | POS payment: amount, reference | Statement line (transaction id, amount, time) and the bill | At once for a pay prompt; else next morning | System, then accountant | Two lists: payments with no line; lines with no bill |
| 6 | Wallet balance | Opening + credits − fees − sweeps − reversals | Wallet balance | Daily | Accountant | Wallet difference; fee predicted against fee charged |
| 7 | Card | POS card payments by terminal | Batch report, then the bank credit less fees | Daily | Accountant | Card difference |
| 8 | Open bills | Open tables and tabs | Floor walk | Day close | Supervisor | Pay, carry, or walk-out with a reason |
| 9 | Tax | POS sales and VAT | Fiscalised documents | Daily and monthly | Accountant | Receipts pending, with the tax at risk |
| 10 | Sales to stock | Units sold × recipe | Units used (opening + in − out − closing) | Each count | System | Variance by item, station, shift |

OM-26 (this document's entries for the one day-close gate list, which `04` owns and writes as the first step of P3, V3-37): day-close gates are the five built loose ends, plus drops not received, safe not counted, mobile money not matched or not named, and card batch not entered (W11 §3.3), plus a rejected fiscal document with nobody assigned (GC §14.3 rule 6). A day may close with queued fiscal documents; they carry forward by name. OM-27: a day cannot be Signed while a reconciliation shows a difference with no name and no reason. OM-28: VAT status belongs to the Legal entity and has a start date; "VAT off, EFRIS on" is a normal venue [V GC §1.2], and then "before VAT" equals the price and the label says "not VAT registered". OM-29: a bill is fiscalised at payment; the pre-bill says "Not a tax receipt" (GC §14.3 rule 2 [P]).

### 10. Mobile money in three steps (V3-15)
| Step | What changes | What it stops | Phase and gate |
|---|---|---|---|
| 1. No reused references | A reference is refused if it was ever used on that network in the Business; its shape is checked per network; the payer's number (a hash and the last 4 digits) and the amount are kept; the payment is **Claimed**, never "paid"; the merchant code and the bill number print on every bill. A bill may close on Claimed up to the owner's ceiling (default UGX 500,000 a bill, V3-25), online or offline; above it a supervisor is needed (GB §8). Offline it is marked "not checked yet" | A reused or edited message; staff reusing a reference (W11 §4.2 patterns 1 and 2 [V for Rwanda and Kenya; no Ugandan venue study found]) | P4, first |
| 2. Morning match | The accountant imports each wallet's statement; the system matches on the network's transaction id, the amount and the time; leftovers on both sides go to Needs you and Loss; the wallet balance is reconciled with a fee line | A forged message, payment to a personal number, an under-payment: all by next morning | P4, first venue. Blocked on one real statement from each network: formats UNKNOWN (GC §6.4) |
| 3. Pay prompt from the till | The cashier types the guest's number; the POS creates the reference, asks MTN to prompt the guest, and closes the bill only on a final status that our own server fetched. Airtel follows. "To code" stays for a guest who dials the merchant code and for when the API is down, because the API cannot see a payment made to a code [V on MTN's method list, GC §6.5; confirm with MTN] | All of the above, live; staff never handle a number or a message | P4, after step 2. Needs a business account and approval: about 10 days after testing [V GC §6.5]; fees UNKNOWN. W11's extra level, a phone at the till that reads payment SMS, is not in V3-15 and is left out |

| State | Means | Moved by | Next | Effect on the bill |
|---|---|---|---|---|
| Asked | Prompt sent; the network answered "accepted", which is not success | System | Paid, Failed, Expired, Unknown | Stays open |
| Paid | A final success read by our own status call; amount, currency, reference and payer all match | System only. A callback is a hint and never marks a bill paid (V3-15; GE threat T68) | Reversed | Closes; the receipt is fiscalised |
| Failed, Expired | Declined, or no answer in the window (default 3 minutes [P]; the network's own time-out is UNKNOWN) | System | The cashier retries or takes another tender | Stays open |
| Unknown | No callback, and the status call failed | System, polling with growing gaps (GE T70) | Paid or Failed on a later poll; else a named manager resolves it | Stays open; the guest may pay another way |
| Claimed | The cashier typed the transaction id of a payment to the code | Cashier | Matched, Unmatched | May close in the cashier's name up to the owner's ceiling (default UGX 500,000 a bill); it sits under "Mobile money not matched" until proved (V3-25). A deposit, a covered tab or a door entry may not rest on Claimed |
| Matched | A statement line with the same id and amount was found | System at import; accountant for near misses | Reversed | none |
| Unmatched | No line after the next morning's import | System | Matched late; Accepted unverified; Written off | In Needs you and Loss at its value, against the cashier and the shift |
| Accepted unverified, Written off | A named manager or owner decided, with a reason, inside their limit | Manager, owner | Closed | The decider's name stays on the exception |
| Reversed | The network took the money back after Paid or Matched | Accountant, from the statement | Owed to us | The bill becomes a debt carrying the payer's last 4 digits |

OM-30: one effect for each provider reference; a replayed callback gives one payment (GE T69). OM-31: a late success after the guest paid another way opens a refund task for the manager, back to the same wallet (W11 §4.3). OM-32: money in the wallet with no bill is as much a finding as a bill with no money; it ages on the leftover list and is never booked as sales by hand. OM-33: accepting unverified and writing off are rights with an amount limit, never held by the cashier who claimed the payment. OM-34: each account has a fee rule (none, percentage, flat): a self-registered MTN wallet receives 100 % and a contracted merchant pays 0 to 2.5 % by category [V GC §6.1]; the venue's own rate is in its contract (UNKNOWN). OM-35: cashing out a wallet costs 0.5 % excise [V GC §6.3]; the screen advises a sweep to the bank (whether a sweep is also taxed is UNKNOWN, GC §6.3). **Ruling on states:** W11 gave four exits from pending, GC two state lists, GG row 39 five words; the table above is the one list. W11 wanted "cash only" offline; GB (round 2) allowed Claimed offline with a ceiling; V3-25 makes the ceiling apply to every bill closed on Claimed.

### 11. The exceptions engine and fair scoring (V3-24)
One engine raises `exception` records from the same facts as the measures. Two triggers. **All:** every occurrence is listed (void after print or after payment, refund, reopened bill, attempt to approve one's own act, no-sale, price override, past-day entry, unmatched mobile money, till difference over tolerance). **Above the peer limit:** discounts, comps, voids after Send, transfers after print, reprints, waste, cash share, sales per hour. All 35 kinds with defaults are in W11 §2.3; the first venue ships the 14 that P2 and P4 data can feed. Needs you is this queue filtered to what waits for the reader, with approvals added, largest UGX first. **Ruling:** W1 §9.8 and W3 §10.5 proposed Oracle's rule, the 12-week mean plus one standard deviation [V W1 §1.3]; W11 proposed peers, a floor and a chance limit; V3-24 binds and adds the person's own level. Oracle's rule is kept only for venue-level alerts that name no person.

- OM-36: record before serving. An order exists before the drink or dish leaves; every later rule rests on that (W11 §0 item 1).
- OM-37: rates, not counts: events per 100 bills, or UGX per UGX 1,000,000 of net sales before VAT. Peers are the same role, the same kind of station and the same shift band; the peer rate is the median of the others, leaving the person out.
- OM-38: a person is flagged only when all three hold: at least 30 bills and 5 shifts in the last 12 weeks (20 approvals for an approver, 3 counts for a station); above what chance would give at the peer rate, at the 1 % level (worked table in W11 §2.4); and above their own 12-week level. Under the floor the screen says "Not enough data yet (18 bills)". Trainees in their first 14 shifts are shown apart. OM-39: Watch on one signal. Review only on two independent signals together, or one signal in 2 of the last 3 weeks.
- OM-40: the approver is scored with the asker on every void, discount and comp; approvals given in 1 to 2 seconds every time are a signal. Nobody approves their own act: the engine refuses it and lists the attempt.
- OM-41: noise is tagged, shown and not scored: offline windows, a declared printer fault, event nights, menu-change days, soft opening and training.
- OM-42: the words are Calm, Watch, Review; never suspect, thief or fraud. Every list carries "These results are not necessarily theft", as Oracle's report does [V W11 §2.1]. Stock evidence is by station and shift first; two bartenders on one bar share a variance ("shared by 2").
- OM-43: each person sees their own rates against the peer middle on "Me". Staff are told what is logged and scored before their first shift; the venue signs an impact assessment; person-level scoring can be switched off for one person while station evidence stays (GE §4.6 [P]; the legal ground is for the lawyer, O12).
- OM-44: every flag ends with an outcome and a note. The owner sees the share that ended Explained; above about half, the thresholds are too tight. The board is seen by the owner and holders of the loss-review right; nobody reviews their own row.

### 12. How "better than Toast and Simphony" is measured
Two measures. (a) The table: each row can be checked on our build. (b) A tap test: 20 of the 60 owner questions in W3 §2 are answered on our build in 3 taps or fewer with the rows open, and the same 20 are timed on their products at the venue visits (requirement C3). Their tap counts are UNKNOWN until then: no screen of either product was seen (W1 §10 item 7). Where they stay ahead: report count (79 and 86 against 24 [V W1 §4.5]), Simphony's report builder, labour and forecasting, and benchmarks across venues (W3 §9 item 5). We do not claim those.

| Point | What they show | What we show | Source |
|---|---|---|---|
| Numbers on the home | Toast web home: net sales, hourly labour cost %, discounts. Simphony has no fixed home; its Daily Operations page leads with net sales, margin %, cost of goods %, labour %, guests, checks | The parts: sales against usual, by hour, Needs you, where the money is, sections, gross profit with stock loss, items | [V W1 §1.1] |
| Opening a number | Toast: each Weekly Overview number opens one named report. Simphony: counts and amounts drill to the checks | Every number opens its own rows in place, then the bill; a test proves the figure equals its rows | [V W1 §1.1; W3 §3] |
| Cash on the home | Neither puts cash expected against counted on its home | The money line, and Money now with Not yours | [P reading of W1 §1.1] |
| Stock loss | Toast uses xtraCHEF and Simphony uses Inventory Management, both separate products | Loss from the same ledger as the sale, on the home | [2H W1 §8A item 5] |
| Push alerts | Toast Now: push "coming soon". Simphony InMotion: push when a count is 50 % above its 6-week average | Fourteen alerts on the venue's own baseline, with value floors, once per crossing | [V W1 §1.3] |
| Daily message | Toast: within 5 hours of cut-off, time fixed. Simphony: report mail on a schedule | 30 minutes after day close; five lines; the owner picks readers | [V W1 §1.1, §4.5] |
| Exceptions | Toast: no statistical threshold found. Simphony: 12-week average plus one standard deviation; no sample floor stated | Peers, floor, chance limit, own level, approver scored, an outcome on each | [V W1 §1.3; W11 §2.1] |
| Bar against restaurant | Both give a whole order to one revenue centre, by where it was rung; Oracle also shows what was sold beside it | Two section ids on each line and a switch on the block | [V W3 §7] |
| Why a number moved | The help pages read show the change, not the reason | Explain: covers × spend, section, day-part, with day flags | [V for the pages read, W3 §12 item 10] |
| Freshness | Toast's reports dashboard refreshes hourly | "As at" and missing sources on every figure | [V W1 §1.1] |
| Past days | Neither moves a sale; both allow narrow, logged corrections | The same, plus a "changed after close" mark and day-report versions | [V W1 §1.4] |
| Mobile-money proof | UNKNOWN: not looked for in either product's pages | Three steps, Design 10 | W1 did not cover it |

### 13. Screens
| Screen | Who | On it | One main action | Path from the role's home | Phone and laptop |
|---|---|---|---|---|---|
| Home (called Today until 26 Dec 2026) | Owner, manager | The parts of Design 5 | The first item in Needs you: "Ask …" | Home | Phone: answer, period, lead card and part names on the first screen; Main, Floor, Stock, Money, Menu swap what is below. Laptop: lead card 8, Needs you 4, then every part in order |
| Drill panel | Any dashboard reader | Number, comparison, small trend, rows; three levels (total, breakdown, record) under a breadcrumb | Open full page | 1 tap on any number | Laptop: a 440 px panel, the page stays. Phone: a sheet as tall as its content, with back |
| Bill | Owner, manager, accountant | Lines, VAT split, covers, who served and who took payment, payments with proof state, fiscal number, history | Reprint receipt | Search, or number → rows → bill: 2 to 3 | A panel; a full page for a long bill |
| Explain | Owner, manager | A change split into covers × spend, then section, day-part and order type, largest first; day flags, sold-out items, outages | Add a day flag | The hero's change: 1 | Same on both |
| Needs you | Owner; each role sees its own | List, then detail: what happened, the number against its usual, the rows behind it; Snooze; "Not a problem" | The item's own action | Alerts, or See all: 1 | Laptop: list and detail side by side. Phone: list, then detail |
| Subject page; Section page | As Design 6 | As Design 6 | Export | Reports → page, or Sections → section: 2 | The skill's section pattern at both widths |
| Money now | Owner, accountant | Design 9: places, proof states, the three closing lines | Reconcile (accountant) | The money line: 1 | Phone: grouped rows. Laptop: one table |
| Mobile-money match; EFRIS queue | Accountant; manager reads | For each account: POS says, network says, fee, difference; two leftover lists. Queue rows: bill, amount, tax, age, state, last error | Import statement; Send all | Money → the block: 2 | Import on a laptop; both read on a phone |
| Loss; person timeline; Me | Owner, loss reviewer; the person | Design 6 and 11; a person's shifts, bills, exceptions on a day strip, rates against peers with the sample size, outcomes | Review the top item; set an outcome | Reports → Loss: 2; → person: 3; Me: 1 | Phone first |
| Day report | Owner, manager, accountant | The closed day: totals, reconciliations, gates forced, carried bills, versions, the "changed after close" list | Sign | Yesterday → Day report: 2 | Prints on 80 mm and A4 |
| "Can I trust this?" and the definition sheet | Every reader | Last sync of each device, days not closed, sales with no cost or section, the tie-out result; for one number: definition, formula, base, "comes from", "ask" | None | The stamp: 1; the "i": 1 | A sheet on both |

Right keys this document adds, in the house form [P; final spelling in the P3 key map]: `pos:dash:owner:read`, `pos:money:now:read`, `pos:money:recon:sign`, `pos:money:statement:import`, `pos:money:momo:accept-unverified` and `:write-off` (each with an amount limit), `pos:loss:review`, `pos:day:report:sign` (the key `04` names for signing a day), `pos:dayflag:write`, `pos:target:write`, `pos:alerts:threshold:write`, `pos:digest:recipients:write`.

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Sale line | At Send, on the order screen | Order lines, with frozen section ids, cost and business day | Stock ledger, kitchen or bar ticket, daily totals | Bill, Home, Sales, Menu, Section pages | `sales.*`, `menu.*`, `cost.*` | Nobody, unless an alert crosses | The waiter sees own; readers by report right | A void with reason and approval; after a fiscal receipt, a credit note. Never deleted | Kept at least 5 years after the tax period [V GC §4.1]; in every export |
| Payment | At the till, or by pay prompt | Payments, `mm_payment` | Closes the bill; till expected cash; Money now; fiscal document | Bill panel, money line, Money now | `money.*` | Supervisor at 15 minutes unproved; owner and accountant on Unmatched | Cashier takes; manager and owner resolve | A refund to the source, or a reversing entry | As the sale line |
| Statement line | Imported by the accountant, or read by a status call | Statement tables (the `bank-rec` models exist) | Matches payments; wallet balance; fees to expenses (P6) | Mobile-money match, Money now | `money.momo_unmatched` | Accountant | Accountant, owner | A re-import replaces nothing; duplicates are refused | Kept with tax records |
| Till session and drop | Till open and close; drop sent and received | Till tables | Expected cash, safe book balance, day-close gates | Till report, Money now, Loss | `money.cash_expected`, `money.till_diff` | Supervisor above tolerance; owner above UGX 20,000 | Cashier counts blind; supervisor signs | A new dated count with a reason | Stays |
| Fiscal document | At payment | Fiscal table | VAT owed, the printed receipt, a day-close gate | Receipt, EFRIS queue, Money page | `tax.*` | Cashier (a count), manager (a list), owner (tax at risk) | Accountant retries and fixes | A credit note only | As the sale line |
| Exception | Raised by the engine at the fact, the count or the import | Exception table | Needs you, a person's band, the morning message | Needs you, Loss, person timeline, Me | `loss.at_risk` | Owner or reviewer; the manager for service items | A reviewer sets the outcome, never its subject | Reopened with a note | Scores roll off after 12 weeks (GE §4.6) |
| Business day | Opens by itself once the day before is Closed (GG row 15) | Day record with state, seal and versions | Makes totals Final; starts the morning message | The pill on the range line; Day report | Every daily total | Owner: not closed, gates forced, changed after close | Manager closes; owner or accountant signs | A late or adjusting entry makes a new version | Locked days stay for good |
| Daily total; morning message | Job runner | Totals tables; digest rows as sent | Nothing: both are copies | Every tile and report; push, email, Alerts | The nightly tie-out; opens counted | Nimbus staff and a banner if the tie-out fails | Nobody edits either | Totals are rebuilt from facts; a wrong message is followed by a correction that says what changed | Old versions kept; messages 13 months |

## Scenarios and the rule for each
| No. | Situation | Rule |
|---|---|---|
| 1 | A drink is sent at 01:30 on Saturday; a bar tab runs past the 04:00 cut-off | The drink belongs to Friday's business day (OM-1; a named test). On the tab, lines already sent stay in Friday; new lines and the payment fall in Saturday (OM-3) |
| 2 | The owner moves the cut-off from 04:00 to 05:00 | It applies from the next day; the first day is 25 hours and is flagged, so it leaves baselines; nothing past is restated |
| 3 | A device was offline and syncs after the day was Closed | Its sales keep the business day they were rung in and are filed as Late; the totals become Restated with a "changed after close" mark and a new day-report version; the next morning message says so. Into a Signed day the accountant accepts the late list first (`04`) |
| 4 | Two of three tills are offline now | Each block shows Partial and names them ("bar till last seen 19:40"); no total drops a source silently; alerts against the usual are held as noise |
| 5 | A new venue, week one | Tiles say "no comparison yet"; alerts say "learning"; no person band under the floor; year on year stays hidden for 12 months. OPEN (pass 3, GAPS G-80 and G-89): OM-38 asks for a person's own 12-week level, so the first twelve weeks, when staff test a new system, have no person-level rule; and at the day-14 sign-off the home still reads "no comparison yet", "learning" and "not set up". Nobody has yet proposed seeding the "usual" baseline from the old system's daily totals (`07` scenario 27). Planner and owner, before P5 |
| 6 | A soft-opening week of free meals | The owner sets the "soft opening" flag: the days leave baselines; exceptions are shown, not scored; comps are still counted |
| 7 | Ramadan, a curfew or an early-closing order for a month; the first December; a public holiday on the comparison day | A season flag covers the run of days: after the first week the flagged days are compared with each other, and "below usual" alerts use that baseline. A first December has no year on year; each day is set against its usual weekday and against days with the same flag. A flagged comparison day is left out of the average and the chip says so |
| 8 | The terrace floods, or an inspector closes the kitchen for a week | The Section is flagged closed for those days; its baseline is kept; the venue total says "1 section closed"; Explain names it |
| 9 | A competitor opens next door and sales fall 20 % | Explain shows what moved (covers or spend, which day-part) and offers no cause beyond the flags it holds |
| 10 | Supplier prices rise 15 % in a month | Cost frozen at Send keeps old days true; Menu's cost-movers block lists items now under target. Changing many prices at once is done on the Price and cost sheet of `06` (screen 2), filtered by "cost changed since the price was set", inside the limits of `06` CD15; its drawing is still owed (GG §5) |
| 11 | A manager opens a shared link to margin without the right; a tile's figure does not equal its rows | The link opens "Refused", naming the missing right: never a blank or a zero. A figure that differs from its rows fails the tie-out: the block shows its last good copy and "being checked", Nimbus staff are alerted, and nobody types a correction |
| 12 | Items were sold with no recipe cost; bills have no covers | Gross profit says "Estimate: 38 items have no cost" and opens the list. A bill with no covers (takeaway) is left out of spend per cover and counted beside it; a table cannot open without covers. OPEN (GAPS G-6; pass 3, G-78): whether nothing or zero is frozen on a line with no recipe is not ruled; and a wrong cost frozen at Send (a crate price typed as a bottle price at that morning's delivery) has no way to be put right: `05` scenario 17 says cost is reworked, `04` part 7 that stock is recalculated forward, and the gate below that a past day's margin must not move. No "cost restated" entry exists. Planner, before P2 |
| 13 | The landlord wants a certified monthly turnover; a buyer asks if numbers were ever restated | A month export of the Day reports with `sales.net` and `sales.charged` and their definitions; which one the lease means is the owner's call. One report lists every Restated day: the entry, who, why |
| 14 | A manager on profit share asks "which profit?" | OPEN, owner. Default: controllable profit (GA §5.1) of a Locked month; not before P6 |
| 15 | The guest shows a payment message; nothing reached the wallet | The bill closed on Claimed in the cashier's name, inside the ceiling of V3-25; next morning it is Unmatched, in Needs you at its value, on the cashier's and the shift's record |
| 16 | The same reference is typed on two offline tills | Both accept. At sync the second is refused and goes straight to Unmatched, to the supervisor |
| 17 | A prompt is sent and the guest's phone is dead, or the window runs out; or the guest pays cash while the prompt is pending and the prompt then succeeds | First case: Expired; the cashier retries or takes another tender, and no bill is left half-paid without a name. Second case: a refund task for the manager, back to the same wallet (OM-31) |
| 18 | The guest sends UGX 150,000 for a bill of UGX 105,000 | The extra is neither tip nor sales until the guest says so. Default: guest credit in Held for guests, refundable to the same wallet. Who pays the network fee on a refund: OPEN, owner |
| 19 | The network or its API is down | "To code" with the transaction id still works while the guest's phone does; if the whole network is down, other tenders; a banner names the network |
| 20 | The sender asks the network to reverse the payment days later | Reversed; the bill becomes a debt. Who answers the network's request: OPEN, owner; default the owner or accountant, never floor staff |
| 21 | Money sits in the wallet with no bill | On the leftover list, aged; told to the owner after 7 days; never booked as sales by hand (OM-32) |
| 22 | A guest pays a waiter's own number, or tips to it | A payment to a personal number never settles a bill: it stays open, or is Claimed and then Unmatched. A tip to a personal phone is outside the system; venue policy decides |
| 23 | Two branches share one merchant code | Ruled by V3-36: each Branch takes mobile money on its own merchant code. Two branches on one code cannot be matched to a statement branch by branch; if a Business insists, the match is done for the Business and each payment is given to a Branch by its bill, and the screen says so. The wallet is then reconciled once, at the Legal entity that owns it (`03` Design 3), and what matches no bill waits at that level |
| 24 | The accountant has left; nobody imported a statement this morning | If there is no import by noon the owner is told; Claimed payments age as Unproved on Money now; any owner or manager holding the right can import. OPEN (pass 3, GAPS G-76 and G-87): until the pay prompt of step 3 the match is the next morning's import and the morning message leaves 30 minutes after close, so at the first venue every message says all of last night's mobile money is not matched, and block 4 cannot read "matched" on the night; nobody is named to import on a Saturday or Sunday. The venue's URA and EFRIS sign-in is often held by an outside accountant: who must hold it at set-up, and what happens when that person leaves, is OPEN in `07` scenario 33. Planner and owner, before P4 |
| 25 | The approver has gone home and a void waits | The ask climbs after 3 minutes to the next level and then to the owner's phone; it never approves by itself (`04` RS50). A void inside the waiter's own limit needs no second person (`04` RS1, RS28); one that still waits blocks shift close, not service (GG row 11; W11 §6) |
| 26 | The owner is away for a month on a weak signal | The morning message is five short lines; approvals that would stall on him are listed before he goes and each needs a stand-in (`04`) |
| 27 | An armed robbery; or the manager is robbed on the way to the bank | Neither over-and-short nor staff loss: a "Robbery" entry by the owner against the place (tills, safe, deposit on the way) with the police reference. It shows on Money now and the day report and prints as a dated list. Tax treatment: OPEN, adviser |
| 28 | The bank rejects a note as counterfeit next morning | A banking difference on the day it is found, reason "Counterfeit"; the sale day does not change. Whose loss: OPEN, owner; default the venue's |
| 29 | Yesterday's walk-out returns and pays | The payment is taken today against the old bill; the sale stays in its own day; the walk-out exception closes as Explained; the money line shows "paid for an earlier day" |
| 30 | The internet was down and 40 receipts have no fiscal number | They sit in the queue with their ages. Manual receipts must be uploaded within 24 hours and held documents within 5 days [V GC §0]. The owner sees the tax at risk; the penalty is double the tax due or UGX 200,000, whichever is higher [V GC §2.6]; whether that is counted for each receipt is UNKNOWN (GC question T6). Regularising older ones: OPEN, tax adviser |
| 31 | The venue crosses, or drops under, the VAT threshold mid-year (UGX 300 million a year, 75 million a quarter [V GC §1.1]); or the VAT rate changes on 1 July with a bill open across midnight | The Legal entity's VAT status changes on a date; each bill keeps the rule of its day; "before VAT" series carry a marker on that date; a meter warns at 80 % of either test. On a rate change each line takes the rate in force at its Send time: OPEN, adviser to confirm |
| 32 | The owner takes cash from the till every Friday | "Owner took out": a movement, not a pay-out and not a loss (GA §11.1 item 5). Until P6 it is a pay-out with the reason "Owner", so the till still balances |
| 33 | A staff member disputes their Watch band | The reviewer records the reply on the exception; the venue answers within 14 days [V GE §4.10]; person-level scoring can be switched off for that person |
| 34 | 29 February; a device clock an hour wrong; a guest pays in dollars | The first two are named tests: device and server time are both kept, and a clock more than 2 minutes off is flagged (`04` RS33; `09` G.6). A second currency is not in the first version: OPEN, owner (W1 §11 item 9) |
| 35 | Training mode is switched on at a till in trading hours | OPEN (pass 3, GAPS G-77): training mode keeps a sale out of the kitchen, stock, EFRIS and every report (`07` build steps; `09` section E, feature 24), and no document says who may switch it on, on which device, in which hours, or who is told. W11 §1B scheme 40 has the controls (TRAINING on the print, named devices only, any training bill in trading hours flagged); none is yet an exception kind in Design 11 or a key in `04`. Planner, before P12; owner for the hours |
| 36 | A business guest asks for a receipt bearing the company's TIN or registration number; a tax officer asks for the day's Z report | OPEN (pass 3, GAPS G-90 and G-91): business receipts "should bear the buyer's Business Registration Number", NIN or TIN [V GC §1.2], and Design 3 has no such field at payment and no rule for a guest who asks after the receipt is fiscalised. A daily Z report at close and a price look-up report for EFRIS downtime (regulation 10 [2H GC §4.1]) are in no document. Adviser and planner, before P4; the reports with `05` Design 13 |
| 37 | A guest rings on Monday: "I was charged twice on mobile money"; or the bank charges a card payment back weeks later | OPEN (pass 3, GAPS G-95 and G-96): bill search takes the bill number, table, item or person, not the payer's reference, the last 4 digits of the payer's number or the amount, though all three are stored (Design 3); and "Reversed" is defined for mobile money only (Design 10), so a card charge-back has no state. Planner, before P4 |

## Build steps
| Step | What | Phase | Prompts | Done when | Test that proves it |
|---|---|---|---|---|---|
| OM-B1 | Capture: covers required, Section record and two section ids, cost frozen at Send, removals logged, fixed reason codes | P2 | 3 | No sale line can be written without them | A delivery after the sale leaves yesterday's margin unchanged; a line with no section turns the tie-out red |
| OM-B2 | Business day per Branch; day flags; holiday calendar | P2 | 1 | Every fact carries its day; flagged days leave baselines | "01:30 sale"; cut-off change; flagged-day fixture |
| OM-B3 | Measure registry (40), `figureOf` and `rowsFor`, totals tables, nightly tie-out, lint | P2 | 3 | The 24 built reports read from it | Figure equals rows for all 40; lint red on a number from outside the registry |
| OM-B4 | Job runner and mailer (shared with `05` and `07`) | P2 | 1 | A job fires on time and a real email arrives | Kill and restart: the job runs once |
| OM-B5 | Day states on screen; Day report with versions; Sign | P3 | 1 | "So far", "final" and "changed after close" show from the day record (the model is `04`'s) | A late entry makes version 2 and the mark |
| OM-B6 | Money map: drops sent and received, safe count, card batch; Money now data; reconciliations 1 to 4 and 7 to 9; four new day-close gates | P4 | 2 | Every place has an amount, an age and a proof state | A drop not received blocks close; a withheld count shows Unproved |
| OM-B7 | Mobile money step 1 | P4 | 1 | No payment is ever "paid" on a typed reference | A reused reference is refused, online and at sync |
| OM-B8 | Mobile money step 2: import, match, wallet reconciliation, leftovers | P4 | 2 | Both leftover lists are right on a real statement | A planted claim with no line and a line with no bill both appear |
| OM-B9 | Mobile money step 3: MTN prompt, states, polling; then Airtel | P4 | 2 | A bill closes only on a status we fetched | A forged callback pays nothing; 100 replays give one payment; with every callback dropped, payments still settle (GE §6 gate 19) |
| OM-B10 | EFRIS: tax profile per Legal entity, fiscal document and queue, receipts, credit notes | P4 | 2 | A test receipt carries its three fiscal fields | A rejected document blocks close; the 12-hour and 20-hour alarms fire |
| OM-B11 | Kit additions, data colours, chart wrapper, drill panel | P5 | 3 | A gallery page shows each part in every state at both widths | The skill's automated checks |
| OM-B12 | Owner home on phone and laptop, with Explain and the bill panel | P5 | 3 | It matches the drawings; a fresh reviewer scores 9 of 10 | Drill and back keep scroll and filters; part-day test with a frozen clock |
| OM-B13 | Exceptions engine (first 14 kinds), Needs you, Loss, person timeline, Me | P5 | 3 | Every flag has an outcome path | 18 bills shows "Not enough data yet"; own approval refused |
| OM-B14 | Morning message and the 14 alerts | P5 | 2 | Sent once, 30 minutes after close | Not sent before close; link does not act; no guest data |
| OM-B15 | Sales and Stock pages; then Menu, Bar, Kitchen, People, Money | P5 | 2, then 5 | Each on the one skeleton, scored 9 of 10 | As OM-B12 |

The first venue takes OM-B1 to B8, B10, and from P5 nine prompts: kit 2, home 2, Needs you 1, morning message 1, Sales and Stock 2, and 1 for the monthly staff-cost number and the five largest recurring bills (V3-35; level 0 and recurring bills of `05`). Held for guests (2 prompts, `08` S2) and the independent review complete P4 at 12 of its 11 to 13; the first-venue cut of P4 in `10` (8 prompts) is OM-B6 to B8, B10 and the review. Spend, labour %, profit and the cash bridge reach the People and Money pages in P6 (OM-B16, counted in `05`); done when "Unexplained" on the bridge is zero, and a missing expense must make it non-zero.

## Checks and gates (each must go red on the planted fault)
| Gate | Planted fault |
|---|---|
| Figure equals its rows, for every measure | One bill hidden from the rows |
| Tie-out: by item = by category = by waiter = by section = payments + unpaid (W11 failure 41) | A line with no section; a payment with no bill |
| No number from outside the registry | A hand-written sum in a tile |
| Business day and comparison | A sale at 01:30; a changed cut-off; today at 14:10 against a whole day; a flagged day inside the baseline |
| Cost is frozen; direction of good | A delivery at a new price after the sale; voids up, shown in green |
| Rights on numbers | A manager opens margin or a person's pay; an export carries pay by person |
| Mobile money | A reused reference; a forged callback; 100 replays; every callback dropped; a claim with no statement line; a statement line with no bill |
| Fair scoring | A person with 18 bills gets a band; an approver is left unscored; someone approves their own act; an event night is scored |
| Days | A late sale lands in a Closed day with no mark; a day is Signed over a difference with no name |
| Morning message | Sent while the day is open; sent twice; holds a guest's phone number; its link approves something |
| Look | A fresh reviewer scores under 9 of 10, or the house sheet under 20 of 24 (O16), on any dashboard at 390 or 1440 |

## For the owner
| No. | Decision | Default |
|---|---|---|
| O2, O3, O4, O5, O7, O13 | The smallest winning version; EFRIS before go-live with a tax adviser; mobile-money API on the roadmap; managers see one staff-cost total; the 48 px hero figure and dense laptop rows; sign in to LoanDisk and arrange the venue visits | Yes to the first five, and this document assumes them. O13 is open: A2 and the tap test stay provisional |
| OM-O1 | Alert thresholds: large discount UGX 50,000 or 30 %; void after print UGX 20,000; till listed above UGX 5,000 and pushed above UGX 20,000 | As listed; you can change each |
| OM-O2 | Who receives the morning message, and a monthly sales target | Owners only; no target, tiles say "no target set" |
| OM-O3 | The ceiling up to which a bill may close on a Claimed mobile-money payment, online or offline; above it a supervisor is needed (V3-25; the same decision as O-09-5 in `09`) | UGX 500,000 a bill |
| OM-O4 | When you yourself void, refund or write off: is a second person needed? V3-31 rules it unless you overturn it | No; it is marked "owner acted alone" on the audit trail and the Loss screen, and listed in the morning message |
| OM-O5 | Staff see their own numbers, and are told what is scored, from day one | Yes; no person is scored until the notice is given and the impact assessment is signed |
| OM-O6 | Get one real MTN and one real Airtel statement, and say which merchant product each venue holds (self-registered wallet or contracted merchant) | Needed before OM-B8 can start |
| OM-O7 | Loss rules with no default in law: a counterfeit note, a robbery, an over-payment's network fee, who answers a reversal request, which "profit" a profit share uses | Venue bears the first three; owner or accountant answers; controllable profit |

## Still unverified
1. LoanDisk's home and rights were seen signed in; its report pages were not. Toast and Simphony: no screen seen; every layout statement comes from help text (W1 §10), and the 15 unknowns of W1 §1.5 stand.
2. Whether the code freezes cost at Send, logs removals before Send, or has a fixed reason list: not checked against the merged tree, which does not exist yet.
3. MTN and Airtel statement formats, API fees, limits, the prompt time-out, and whether one wallet serves both the code and the API (GC §6.4 to §6.6, questions P1 to P4). Airtel's own pages were not read. How Kampala venues really take mobile money (code, till phone or personal number) and share service charge: no survey found (W11 §4.1; GA §0 item 9).
4. How EFRIS treats deposits, vouchers, service charge, tips and comps; its rounding rule; which offline clock applies to our design (GC §15, questions T1 to T12).
5. No East African benchmark exists for any ratio (W3 §11 item 1); every threshold here is a starting default, to be replaced by the venue's own first 8 weeks.
6. The first drawings are withdrawn. A fresh reviewer had passed three of the seven from screenshots, but they were drawn at two fixed widths and broke when Moses opened them on 26 Dec 2026. The working prototype that replaced them was rated 7 by Moses, then went through ten rounds the same evening. Nine fresh readers opened the page itself: 7.5, 8, 8.3, 8, 8.5, 8.5, 8.5, 8.5, 8.5 for the whole set; the ninth reader's 32 marks average 8.7, the lowest 7.5. All faults found were fixed; the last fixes have been read by nobody. No reader gave 9, so the gate for T26 is Moses's own word.
