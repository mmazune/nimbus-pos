Model: Opus 5.5 (claude-opus-5-5).

# T16A read-back: what I will do, in my words

**The one thing.** After this run every sale carries what a true number needs: the tax of each line by rate, the guests who sat, the two sections of each line, its cost at Send, the trading day, and proof that its money came (mobile money seen or not seen, four digits used once a day). Table 31 (four guests, UGX 202,000, 10 % approved after the print, one more beer, half cash half MTN 4417) is the first end-to-end test.

## The order I will work in (not the prompt's numbering, and why)
1. **Part 0**: one migration widens every money column to `Decimal(18,2)`; the replay route answers 410 and writes nothing. First, because every later table must be born wide.
2. **Part 5** before part 2: `tax_codes` hangs on `legal_entities` in the accounting data model, so the company comes first; every organisation gets one from what it has.
3. **Parts 1, 2, 3 together**: one pure function works out a bill from its final state (lines, the discount's stored snapshot, service charge, each line's tax group, the VAT registration). The four places that sum a bill call it. The discount stores its lines and its base when it is asked. The tax and rate freeze on the line when the bill is paid.
4. **Part 4**: guests, sections at Send, cost at Send for every line, margin on the price without VAT, trading day on order, payment and cash movement, the four times written once.
5. **Part 6**: one claims table, unique on (branch, trading day, last four), makes "the same four digits once a day anywhere in the venue" a database rule; a second person's yes is a numbered second claim.
6. **Parts 7, 8, 10, 11, 12**, then **part 9** (the few web fields) and the gates.

## What I take as given
- Names and shapes of new tables come from `docs/direction/v3/books/data_model.prisma` where it has them: `legal_entities`, `tax_registrations`, `tax_codes`, `tax_rates`, the `cost_centers` columns `kind`, `area_id`, `store_id`, the `order_items` columns `cost_state`, the `CostState` words.
- Prices include VAT. Tax on a line = its payable × rate ÷ (100 + rate), whole shillings, worked out per line and summed, so the day's tax by rate is the sum of its lines (Done-when 4).
- The service charge is shared over the lines by value and taxed at each line's rate (P-01's example: 7,500 service charge carries 1,350 VAT).
- A gift keeps its menu value and the tax inside it, shown and not owed (P-06); a staff plate carries tax on its value (P-07).
- Pushes: the router allows one push of a branch an hour and three a day, so I commit after every part and push at most three times (D2).

## What I will not do
New screens, rights by person, stations, reports, the statement match, the safe, URA receipts (Not in it). No edit to an existing migration, to `docs/direction/v3/**`, `docs/prompts/**`, `design/**` or the look of a screen.

## Done when, and how each will be proven
0 a test writes and reads back UGX 290,049,000 through a bill, a till count, a shift total and a pay run; a test lists every `numeric(p,2)` column with p < 18; replay answers 410 and the journal count does not move.
1 the table-31 e2e, three runs in a row, numbers printed in the report.
2 `git grep` of bill arithmetic before and after; a 500-bill property test.
3 three race tests (same digits on two bills, one bill paid twice, one dish given back twice), requests fired together.
4 a day with 18 %, zero and exempt lines, a discount, a service charge and a refund: tax of the day = sum of the lines by rate.
5 a bill opened at 23:50 and paid at 00:20 with cut-off 05:00 carries the opening day on the order, the payment and the cash movement. (The cut-off makes 00:20 the same day; the test also crosses the cut-off hour itself.)
6 (role, key) lists before and after; the diff is only part 10's changes.
7 the register check seen red once; a test that a write leaves a change-log line.
8 `migrate deploy` on an empty database and on a copy of the demo venue loaded at base; closed bills' totals compared with `before_closed_bills.csv`.
9 API e2e in both orders, the browser suites, verify and verify:web.
10 `reports/T16A_CONNECTIONS.md`.
