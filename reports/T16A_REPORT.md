Model: Opus 5.5 (claude-opus-5-5). Branch t16a/capture, base d95e399e. Skills: build-start, data-money, draw-first, app-shell, app-kit, interaction-details, slow-qa.

# T16A report: capture money and people

Every claim carries a grade: [live] means driven in this session against a running stack, [emulation] a local production build in Playwright, [code] read in the code or a unit test, [asserted] not checked this session. Proof files are under `reports/proof/T16A/`. Each was written by a command in this session.

## What was built, by part

| Part | What | Where |
|---|---|---|
| 0 | Every money column `Decimal(18,2)`; the replay route answers 410 | migrations `20261228100000…130000`; `ledger.controller` |
| 1 | One bill function: lines, discount share, service charge, VAT inside the price, by rate | `apps/api/src/common/money/bill.ts`, `bill-store.ts` |
| 2 | Tax, its rate and treatment on every line, frozen when paid | `order_items` tax fields; the close door |
| 3 | The discount keeps a snapshot of the lines it was asked on | `discounts.service.ts`, `bill.ts` |
| 4 | Guests, sections and cost at Send, margin on the price without VAT, trading day, times written once, Kampala time | `line-cost.ts`, `order-close.ts`, `common/day` |
| 5 | `legal_entities` (who is VAT registered, from when) | models + migration |
| 6 | Mobile money seen / not seen; the same 4 digits once a day; the "messages are slow" window | `money-capture`, `common/money/digits.ts` |
| 7 | Pays later, apps, takeaway, a drawer per place, deposit return, agreed spend | `money-capture` |
| 8 | One of several on a line; reopen; give back once; a moved dish keeps its ticket | `money-capture`, `orders` |
| 9 | Web: guest count, seen / not seen, VAT by rate on the bill and the receipt | `OrderPanel`, `PhoneOrderScreen`, `PayPane`, `ReceiptView` |
| 10 | New roles (Host, Runner, Head Chef, Head Bartender…); the supervisor loses `menu:write` and `tax:write`; waiting list | `prisma/rights.ts`, `waiting-list.ts` |
| 11 | Owners register, change log (one trigger per table), audit carries its place | `prisma/record-owners.mjs`, change-log migration |
| 12 | The demo venue tells the truth | `packages/db/demo-venue` |

Decisions D1 to D22 are in `reports/T16A_PROGRESS.md`; what was left out is there too, under "Left out".

## Done when, with proof

**0. UGX 290,049,000 whole; no narrow money column; replay 410.** [live]
- `t16a-money-fits.e2e-spec.ts` passed in both full runs:
  - "a bill of UGX 290,049,000 is sold, paid in cash, counted, closed into a shift and read back whole"
  - "a pay run of UGX 290,049,000 is written and read back whole"
- The narrow-column test was seen red on a planted `payments.planted_amount numeric(10,2)` and failed on it (`money_fits_seen_red.txt`); the plant was dropped. The 23 `numeric(p<18,2)` columns left are rates and scores, not money; the file lists them.
- Replay: `ledger.e2e-spec.ts:375` "answers 410 and writes nothing, with a body or without one" passed in both runs.

**1. Table 31, three runs in a row.** [live] All three passed on 1825acaf, on `nimbus_event_t16a_p1` (`table31_three_runs.txt`). Runs `my7zicgs`, `my7zij6z` and `my7zipwi` give identical numbers (compared by `diff`):

| | |
|---|---|
| Order | ORD-000001, 4 guests, trading day 2026-12-28 (run at 03:13 Kampala on the 29th, before the 05:00 cut-off) |
| Subtotal | 209,000 |
| Discount | 20,200 (10 % of 202,000, on the 6 lines on the bill when it was asked; the beer added afterwards keeps its full 7,000) |
| Total | 188,800 |
| VAT inside | 28,800 (sum of the lines: 9,336 + 6,178 + 5,217 + 1,647 + 2,883 + 2,471 + 1,068) |
| By guest | 1: 80,100 · 2: 47,500 · 3: 34,200 · 4: 27,000 (sum 188,800) |
| Paid | cash 94,400 + MTN 94,400, digits 4417, seen |
| Cost | beer known (9,600 and 3,200); the other dishes show "not known", never 0 |
| Allowed by | the manager, named |
| 4417 again | a second bill tonight was refused (409), then let through by a named second person (200) |

**2. One bill function; 500 random bills.** [code]
- `bill_sums_grep.sh` / `bill_sums_grep.txt` runs three patterns at the base commit and now:
  - a discount, a service charge or a tax added or taken away
  - a subtotal or total summed by hand
  - a tax written as a fixed 0
- At the base, the patterns find the sums in `discounts`, `orders`, `pos-handoff` and `quick-sale`. Now the arithmetic is in `common/money/bill.ts`.
- What still matches, and why each is not bill arithmetic:
  - `money-capture.service.ts:347` and `:328`: the day's report adding up stored line tax, and the zero a running total starts from.
  - `quick-sale.service.ts:333` and `:378`: the line subtotals summed to check the 12-digit limit, and the order's starting tax before `recalcBill` writes the real one in the same transaction.
  - `line-cost.ts:40`: a recipe's cost, not a bill.
- I widened the detector after the first version missed quick-sale's sum at the base commit. The base output above shows the new patterns find it.
- `bill.spec.ts:74` "500 random bills: lines add up to the total, nothing is negative, order changes nothing" passed (unit run #23801, 1315 of 1315).

**3. Races: exactly one goes through.** [live] `t16a-capture.e2e-spec.ts` passed in both runs:
- "two bills, the same four digits, at the same moment"
- "one bill paid twice at once"
- "one dish given back twice at once"

**4. A day's tax equals the sum of its lines, by rate.** [live] "18 %, zero and exempt, with a discount, a service charge and a refund" passed in both runs. The route is `GET /api/money/day-tax` (D18).

**5. A bill crossing midnight belongs to its opening day.** [live] "on the order, the payment and the cash movement" passed in both runs.

**6. Rights before and after.** [live] `rights_diff.txt`:
- 86 pairs added, all for the new roles of part 10.
- 2 removed: `Supervisor|pos:menu:write`, `Supervisor|pos:tax:write`.
- Nothing else changed. `t6-rights-matrix` lists the Head Chef and Head Bartender, who mark a dish sold out.

**7. Register and change log.** [live]
- Register: `check-owners` was seen red over 203 record types on a planted `PlantedNoOwner` (`owners_seen_red.txt`), then green.
- Change log: a table with no `t16a_change_line` trigger was planted by hand on `nimbus_event_t16a_p2`. `t16a-records` failed on it, naming `t16a_red_plant_no_line` (1 failed, 5 passed; `change_log_seen_red.txt`). The plant was dropped. Green in both full runs.

**8. New migrations only; migrate deploy on an empty database and on a demo copy; no closed bill changes.** [live]
- `git diff --diff-filter=M d95e399e -- packages/db/prisma/migrations` is empty: no existing migration was edited.
- Empty database: 82 migrations applied (`migrate_empty_db.txt`), and again on p1 and p2 in this session.
- Demo copy made before this run: 6 closed or voided bills before and after, with subtotal, tax, discount, service charge and total identical. All 6 are marked `BEFORE_TAX_KEPT` (`closed_bills_compare.txt`).

**9. Tests.**
- API e2e, default order, on fresh `nimbus_event_t16a_p1`: 112 suites passed, 1 skipped; 1608 passed, 7 skipped, **0 failed** (`api_e2e_default_order.txt`, #23830). [live]
- API e2e, Jest's order, on fresh `nimbus_event_t16a_p2`: 112 suites passed, 1 skipped; 1608 passed, 7 skipped, **0 failed** (`api_e2e_jest_order.txt`, #23862). [live]
- Browser, every earlier suite in one run on 2bdcfb49 (same code as 1825acaf; only reports added): **137 of 137** passed, 12 skipped, 0 failed (`suites/t16afull-run1-*.txt`, #23886, 05:39 to 05:58 Kampala). [emulation]

  | Part | Passed |
  |---|---|
  | A | 86 (12 skipped) |
  | B | 20 |
  | C | 8 |
  | D | 13 |
  | E | 10 |

- Earlier red runs, kept as proof:
  - Part A failed twice, in `e2e/t1/reservations.spec.ts` (`suites/t16a-A-at-0313-kampala.txt`, `suites/t16a-A-at-0503-kampala.txt`). That spec books "two hours from now" and "30 minutes ago". The bookings list starts its trading day at 05:00 Kampala (`businessDayEndsHour`). So between 03:00 and 05:30 Kampala, one of the two bookings falls on another trading day.
  - The demo venue was already Africa/Kampala with that cut-off at d95e399e, and this run does not touch the list's code. It is an older spec that depends on the hour: green at 02:04, 05:35 and 05:39 Kampala.
  - Part B once failed `t8/pay.spec` at 390, which led to the one-row Seen fix. Part E's t12 alert journey failed once and then passed twice.
- `pnpm verify` green, 4 of 4 steps (`ccr ci`); `pnpm verify:web` green: lint, typecheck, check:ui, check:reach (`verify_and_verify_web.txt`). [live]
- API unit 1315 of 1315; API and web typecheck green. API lint on the 54 files this branch changed: 0 errors other than formatting. There are 487 prettier formatting errors, which I did not fix, because the repository rule forbids `--fix`. [live]

**10. Connections.** `reports/T16A_CONNECTIONS.md`: one row per new record and action. "Nowhere yet" names the run that brings it. [code]

## Older tests whose expectation changed, and why
- `discounts.service.spec`, `orders.service.spec`, `payments.service.spec`, `quick-sale.service.spec`, `kds.service.spec`, `recipes.service.spec`: these services now call the one bill function and freeze cost at Send. Their unit tests mock those (D17); the close door's claim is one raw UPDATE (D19).
- `order-close.spec`: the close writes the order once (D19).
- `accounting-branch-scoping`, `ledger`: the replay route answers 410. The error rows it used to write are made directly where a test needs them.
- `quick-sale.e2e`: tax is now worked out and no longer written as 0.
- `t9-burger-cost`: cost at Send, and a line with no price shows "not known" in place of 0.
- `t6-rights-matrix`: the new roles of part 10.

## What the session found and fixed beyond the parts
- **The close door's lock order (D19).** The first full e2e run hung on E1's P8 (a void beside a close). Cause: a second UPDATE of the order inside the close re-checked its foreign keys. That took the table's row before the reservation. Status, paid at and paid by are now written in one statement, pinned to UTC. The e1-review and e1f probes pass, 55 of 55, and both full runs are green.
- **The day's tax used a key K4 had retired.** It now uses `pos:reports:payment-mix:generate` (D18).

## Look (slow-qa)
- Screens: Order-Guests, Pay-Mobile-Seen and Pay-Paid-Receipt-VAT, each at 390x844, 1280x800 and 1440x768 (`reports/qa/t16a/`, production build). `e2e/t16a/part9.spec.ts` clicks every new control by touch and by keyboard and checks what the server stored.
- Fresh reviewer (Opus, built nothing), round 3 of 3, on 1825acaf:

| Screen | 390 | 1280 | 1440 |
|---|---|---|---|
| Order-Guests | 22 | 21 | 21 |
| Pay-Mobile-Seen | **17** | 20 | 20 |
| Pay-Paid-Receipt-VAT | 21 | 21 | 21 |

- The reviewer's own verdict line was **fail**: Pay-Mobile-Seen at 390 has a 0 on "nothing cut". Two lowest: Pay-Mobile-Seen-390x844 (17) and Pay-Mobile-Seen on laptop (20 at 1280 and at 1440). The result file records `pass` only through slow-qa's rule that a screen under the mark has a rewrite prompt named, and gives that reason beside it.
- The reviewer put both causes in the older part of the screen. That claim is graded [code], not shown. No screenshot of that button from before this run exists, and the committed T8 measures hold no box sizes. In the code:
  - The button "No message yet: mark … pending" (bee59ad0) sits alone in its own flex row.
  - The kit Button is `whitespace-nowrap`, so its one-line label decides its width.
  - This run only adds sibling blocks above that row; it does not touch the row itself.
- My own findings on the new fields: the label "On the venue's phone?" wraps to two lines at 390 (Medium). The focus ring of the guests "+" touches the right gutter (Nit).
- No Floor item, according to the reviewer's pixel reading. rule10's clip measure is not counted as proof, because it missed the pending button.
- Highs carried, with a rewrite prompt at `reports/T16A_REWRITE_PAY_MOBILE_PHONE.md`:
  - The pending button "No message yet: mark … pending" (bee59ad0, 1 Dec) runs to the screen edge at 390.
  - The phone payment foot has no rule and no surface.
  - rule10's clip measure does not see a box clipped by a parent: the reviewer found the edge in the pixels while the measure said nothing was clipped.
  - This run may not change the look of older screens, so these wait for that prompt.
- The Seen row was put on one line in this run because its first version pushed the phone form down and `t8/pay.spec` caught the mobile money button cut at the top. Now `pay.spec` and `part9.spec` pass.

## Left out, listed, not faked
- The phone order sheet's own "Take payment" leaves the sheet open over the payment view (older). The foot's button works.
- The cashier sees generic words on 403 `NOT_SEEN_NEEDS_SUPERVISOR`: the supervisor PIN step belongs to S1.
- `payerPhone` in older flows; manual-reference payments claim digits only when `seen` is sent; confirm-pending has no second-person path.
- The browser suite's t12 alert journey failed once (one Floor alert still open at the check) and passed 10 of 10 when part E ran again. I counted that as a flake and recorded it.

## Five places a second reader should attack first
1. `apps/api/src/modules/orders/order-close.ts`: the claim, the tax freeze after it, and lock order against void, reservation and table.
2. `apps/api/src/common/money/bill.ts`: rounding of the discount share and the tax per line, the zero-rate and exempt paths, and the `vatRegistered` switch.
3. `apps/api/src/common/money/digits.ts` and its callers: every door that takes 4 digits (bill, deposit, tab, manual reference) and the second-person path.
4. The change-log trigger migration: a table added later without the trigger is caught only by `t16a-records`.
5. `money-capture.service.ts` day tax: refunds by rate, `BEFORE_TAX_KEPT` bills kept out, and the trading day's cut-off.

## Final block

```
VERDICT: done. Done-when 0 to 10 are proven; t16a/capture is pushed. Merge only on your word.
Proof: API e2e 1608/0 failed in both orders, browser 137/137 in one run, table 31 ×3 alike, verify + verify:web green.
Go back to: d95e399e (the base). The code ends at 1825acaf; after it, reports only.
Look: the new fields pass. Pay-Mobile-Seen 390 scored 17 (older pending button and foot): rewrite prompt written.
Attack first: order-close.ts claim and lock order · bill.ts rounding · digits.ts doors · change-log trigger · day tax.
Left out: phone sheet's Take payment stays open; supervisor PIN step on "not seen"; payerPhone in older flows.
You need to: read the five places above, run reports/T16A_REWRITE_PAY_MOBILE_PHONE.md, then merge t16a/capture when you choose.
```
