# T16A: every sale carries what a true number needs: its tax, its guests, its place, its cost, and proof of its money

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `interaction-details`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/T16A_GAPS.md` before the first code).
Model: Opus. Size: 6 to 7 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-t16a`, branch `t16a/capture`, cut from `rebuild/main` after K5 was merged.
Ports: API 4800, web 3800. Databases: `t16a_…`. Redis: 6308, container `redis-t16a`, only if something needs one.
Ship policy: commit after every part, push only `t16a/capture`. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/api/**`, `packages/**`, `docs/MODULES.md`, `reports/**` for your own files, and in `apps/web` only the calls and types that a changed answer needs, plus the few fields named in part 9.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`, the look of any screen.

**Before anything else:** `test -f reports/K5_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database. Read K5's report: it says where the database file, the rights file and the demo venue are now. Where this prompt names an old path, K5's report wins.

## Why

- "Taxes, everything. All this should be implemented." (Moses, 28 Dec 2026)
- The owner's dashboard is drawn and accepted. Today it would show wrong numbers: every bill's tax is 0, nobody writes down how many guests sat, and a typed mobile money number proves nothing.

The real case: table 31, four guests, a bill of UGX 202,000. A 10 % discount is approved after the bill was printed, one more beer is ordered, and it is paid half in cash and half by MTN with the digits 4417. Afterwards we must be able to say: how much of it was VAT, line by line; what each guest spent; what it cost us; who allowed the discount and on what; and whether 4417 was already used for another bill tonight. Make this the first end-to-end test.

## What the planner saw (28 Dec 2026, on K4's tree)

- **Four places work out a bill's total**, and they do not agree: `orders.service.ts` `recalcOrderTotals` (with service charge), `discounts.service.ts` `recalcOrderDiscount` (line 438, **without** service charge, so a discount approved last drops it), `pos-handoff.service.ts` from line 161, `quick-sale.service.ts` from line 331. None of them works out tax.
- A percentage discount is applied again to whatever is on the bill later, so a yes grows with the next round.
- `TaxCategory` (rate, per branch) exists, dishes can carry one, `OrgSettings.vatPercent` is 18. No order reads either.
- `Payment` holds the network, the last four digits of a card and a free `transactionId`; the index refuses the same mobile money reference only on the same bill (`payments.service.ts:330`).
- The cost of a dish is already kept on the line (`costUnit`, `costTotal`); prove when it is frozen.
- Moving part of a sent line drops it from the kitchen's ticket; one dish moved shows one table only.
- `ServiceType` has DINE_IN and TAKEAWAY. `Branch.timezone` starts as UTC and `currencyCode` as USD (`tenancy.service.ts:130`).
- `Area` exists with a kind. There is no guest count on an order, no section on a line, no waiting list, no company record.
- **Money of UGX 100,000,000 does not fit.** 52 columns are `Decimal(10,2)`: journal lines, till counts, shift totals, pay runs. The drawn full house sells 290,049,000 in one night (found on K5's tree).
- `POST /accounting/posting/replay` writes a journal of UGX 0.01 and marks the paper as posted (`ledger.service.ts`, `replayPosting`).
- Beers, sodas, tots and quick sales carry no cost on the line; an ingredient with no price counts as 0; the cost is worked out when the dish is written on the order, not at Send; the margin is taken from a price with VAT in it (`orders.service.ts:509`, `cost.service.ts:71, 93`).
- **The accounting suite is coming** (`docs/direction/v3/15_ACCOUNTING.md`). Its data model is settled and tested in `docs/direction/v3/books/data_model.prisma`; its accounts and posting rules lie beside it. Where this run makes a table that is in that file, it uses the name and the shape written there, so that nobody makes it twice.
- The rules S-1 to S-65 are in `design/venue/SCREENS.md`; V3-42 to V3-90 in `docs/direction/v3/13_WHOLE_APPLICATION.md`. They win over older documents.

## Parts

**0. Money fits, and nothing false is posted.** One new migration makes every money column wide enough for UGX 1,000,000,000,000 (`Decimal(18,2)`), and a test puts the full house (UGX 290,049,000) through a bill, a till count, a shift total and a pay run. The replay route goes: it answers 410 and writes nothing. No other change to the old accounting module.

**1. One function works out a bill.** Lines in, everything out: subtotal, discount, service charge, tax by rate, total, in whole shillings. The four places above call it and lose their own sums. Laws, each a test: the lines add up to the total; the order of approving, adding and voiding does not change the result; nothing is negative.

**2. Tax on every line** (V3-49). The tax groups and their rates are the tables `tax_codes` and `tax_rates` of the data model: a rate has a first day and is closed, never edited. Prices include VAT. Each dish has a tax group (18 %, zero, exempt); a new dish is 18 % until somebody says otherwise. A discount or service charge on the whole bill is shared over the lines by value and the last line takes the remainder. The tax and the rate are frozen on the line when the bill is paid; a refund uses what is stored on its lines. "Registered for VAT from (date)" sits on the company; one that is not registered shows no tax and says so. Bills already closed stay as they are and are marked "before tax was kept". What is given to a guest for free keeps its menu value and the tax inside it on the line, shown and not owed; a plate for staff carries tax on its value (`posting_rules.json`, P-06 and P-07).

**3. A discount is for what was on the bill when it was asked** (S-33). Its lines and its base are stored with it. What is ordered later keeps its price.

**4. Who sat, where, and when.** The number of guests on the order (asked at the first order, changeable, never blocking a sale). Two sections on every line, frozen at Send: where it was sold and who made it. A section is a row of `cost_centers`, extended as the data model says. **Every line gets a cost at Send**, whatever was sold: a dish by its recipe, a beer or a tot by the shelf, a quick sale too. The line and the stock it took agree to the shilling. A cost that is not known says so ("not known, at least …") and is never 0. Every margin the API answers is worked out on the price without VAT. The trading day on the order, the payment and the cash movement, by the venue's cut-off hour. Sent, ready, collected and paid times: check each is written once and by whom. Kampala time and UGX for a new business; an existing branch keeps what it has and the report lists the ones on UTC.

**5. The company behind a branch** (V3-28), the table `legal_entities` of the data model. The books, the tax number and the year hang on it. Legal name, TIN, VAT registration and its date, address. A branch belongs to one. Every existing organisation gets one from what it has.

**6. Mobile money seen or not seen, and one message for one thing** (V3-63, S-3, S-20). A payment by phone or card keeps: network, last 4 digits, amount, time, "seen" or "not seen", by whom. The same four digits on the same day are refused a second time anywhere in the venue (a bill, an old bill, a deposit, a tab) and answer who used them and for what; a named second person may let it through. "Not seen" above the limit asks the supervisor. "Messages are slow", 15 minutes, opened by the supervisor, listed. Never a full number, never a full card number.

**7. Money that is not a sale today** (V3-64, V3-62). Pays later: a name, a phone, a limit, who allowed it; paying it is money in today and not a sale today. What a delivery app owes us: a payment kind "the app pays us" with the app's name and its running sum. Takeaway: its own number from 101, a name, a ready time, handed over only when it is paid or owed. A drawer belongs to a place that takes money, the bar as well, one named person at a time. A deposit keeps how it came in and how it went back. The sum a party agreed to spend is kept on the booking and goes with it to the bill; a bill under it closes only when the rest is charged or a manager lets it go with a reason (S-56, S-60).

**8. Bills that change after the fact.** One of several on a line can be voided, moved or given back. A bill opened again keeps its payments and asks only for the difference (S-10). A dish goes back once (S-11). A moved dish stays on the kitchen's ticket with its new table.

**9. The least that a person needs on today's screens**, so that this can be used before the new ones are built: the guest count when a table opens, "seen / not seen" when mobile money is taken, tax by rate on the bill and the receipt. Existing kit pieces only.

**10. New roles, and a waiting list.** Host, head chef, head bartender, runner and store manager, with the rights of `13` part 3 and the matrix rulings; the supervisor loses `pos:menu:write` and `pos:tax:write`. Nobody else's rights move. The waiting list: name, guests, phone, told how long, seated or left; the phone is wiped when the day closes.

**11. Who owns each record, and what changed** (V3-58). One register names for every record type: the cloud, the venue, or never leaves; the build fails when a type has none. Every write leaves one line in a change log, in the same transaction, with no secret and no personal data in it. The audit log gets its organisation and branch.

**12. The demo venue tells the truth.** Guests, sections, tax groups, a second person's yes, two unpaid bills, one app order and one deposit, so that every new column has a real value to look at.

## Not in it

New screens (S1). Rights by person, limits by person, stand-ins (T19). Stations, dish photos, allergies on dishes, minutes, weighing (T16B). Reports and measures (T17). The statement match (T25). The safe (T23). URA receipts (V3-57). Parking.

## Done when

0. A bill, a till count, a shift total and a pay run of UGX 290,049,000 are written and read back whole. No money column of `Decimal(10,2)` is left (a test lists them). The replay route answers 410 and writes nothing.
1. The real case above passes as one end-to-end test, three runs in a row, and its numbers are printed in the report.
2. One function works out a bill: `git grep` finds no other place that adds or subtracts a discount, a service charge or a tax. A test tries 500 random bills in random order: the lines always add up to the total, and the result does not depend on the order.
3. Two people pay two different bills with the same four digits at the same moment: exactly one goes through. The same for one bill paid twice at once, and for one dish given back twice at once.
4. The tax of a day equals the sum of its lines, by rate, at 18 %, zero and exempt, with a discount, a service charge and a refund in it.
5. A bill crossing midnight belongs to the day it opened on, on all three records.
6. Before and after lists of (role, key): only the changes named in part 10.
7. The register covers every record type, seen red once by adding a type with no owner. A write with no line in the change log fails a test.
8. New migrations only; `prisma migrate deploy` runs on an empty database and on a copy of the demo venue made before this run, and no closed bill's total changes.
9. API e2e in both orders 0 failed; the browser run 137 of 137 or better; `pnpm verify` and `verify:web` green.
10. `reports/T16A_CONNECTIONS.md`: one row for each new record and action: what it changes, who is told, where they see it, which report it lands in. "Nowhere yet" names the run that brings it.

## Report

`reports/T16A_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to. A money run is read by a second reader afterwards: list the five places you would attack first. Then STOP.
