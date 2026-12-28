Skills loaded first: build-start, data-money, interaction-details, slow-qa, pipeline (Skill tool, before any code was opened). Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md (small mode). Not listed here: none missing. For part 9's screen fields the router's hook also asked for draw-first, app-shell and app-kit, loaded before the first screen edit.

Model: Opus 5.5 (claude-opus-5-5).

# T16A progress

Branch `t16a/capture`, base `d95e399e` (merge of K5 into rebuild/main). Folder `~/Code/nimbus-t16a`. API 4800, web 3800. Databases `t16a_*`; the demo venue's loader refuses any name but `nimbus_event_*`, so its databases are `nimbus_event_t16a_*` (D1).

## Where the work is

| Part | State | Proof |
|---|---|---|
| preflight: K5 report, baseline e2e, before-snapshots | done | `proof/T16A/base_api_e2e*.txt` |
| 0 money fits; replay 410 | done | `t16a-money-fits` e2e; `proof/T16A/money_fits_seen_red.txt` |
| 1 one bill function | done | `common/money/bill.ts`, `bill.spec.ts` (500 random bills); `proof/T16A/bill_sums_grep.txt` |
| 2 tax on every line | done | `t16a-table-31`, `t16a-capture` (day tax) |
| 3 discount snapshot | done | `t16a-table-31` (base 202,000 on 6 lines) |
| 4 guests, sections, cost at Send, times, Kampala | done | `t16a-table-31`, `t9-burger-cost` (margin on price without VAT), `proof/T16A/branches_time_zone.txt` |
| 5 company | done | migration `t16a_company_and_tax`; `t16a-capture` midnight case |
| 6 digits, seen, slow window | done | `t16a-capture` races and part 9 test |
| 7 pays later, apps, takeaway, drawer, deposit, agreed spend | done | `t16a-lines`, `t16a-capture` |
| 8 one of several; reopen; give back once; moved dish on its ticket | done | `t16a-lines` |
| 9 web fields | done | guest stepper, seen/not seen, VAT by rate on bill and receipt; web typecheck and check-ui green |
| 10 roles, waiting list | done | `proof/T16A/rights_diff.txt`; `t16a-records` |
| 11 owners register, change log, audit place | done | `proof/T16A/owners_seen_red.txt`; `t16a-records` |
| 12 demo venue | done | `proof/T16A/demo_venue_truth.txt` |

## Before-snapshots (taken at d95e399e, before any code)
- `reports/proof/T16A/before_closed_bills.csv`: the 5 closed bills of a demo venue loaded at base (`nimbus_event_t16a_before`, never migrated by this run).
- `reports/proof/T16A/rights_before_pairs.txt`: 1,074 (role, key) pairs, identical to K5's after-list.
- `reports/proof/T16A/before_bill_sums.txt`: `git grep` of bill arithmetic (discount, service charge, tax) at base: 7 lines in 5 files.

## Decisions taken
- D1 The demo venue's databases are named `nimbus_event_t16a_*`: `demo-venue/run.sh` refuses any other name, and changing the loader's guard is not this run's to do.
- D2 Prices include VAT: a line's VAT is payable × r / (100 + r), in whole shillings for UGX; the bill's discount and service charge are shared over the lines by value and the last line takes the remainder (`shareByValue`).
- D3 The live discount of a bill is the newest one approved; the older rule that refuses a stale subtotal is kept.
- D4 VAT registration starts on the organisation's first trading day for every organisation that existed, when its settings carry a VAT percent; one with 0 % is not registered and its bills say `NOT_REGISTERED`.
- D5 Where a line was sold: the floor when the bill has a table, the bar when it has none. Who made it: the bar for what the bar pours, the kitchen for the rest.
- D6 A line costed before Send (an old pre-send margin) is costed again at Send; the Send cost is the one kept.
- D7 What an app owes is a running sum of its `APP` payments by name; pays later uses `CustomerAccount.openBalance`, never above its limit.
- D8 Part 7's "a drawer for a place, one named person at a time" is already held by the index `till_sessions_open_per_branch` and the single operator on a session. A second index (one open session per person) broke the quick-sale fixtures and added nothing the first does not hold; it was taken out of this run's own migration before it was merged anywhere.
- D9 A deposit's second person is named by their PIN, as at the close.
- D10 Confirming a pending payment with a code whose last 4 digits were used today is refused; that screen has no second-person path yet (T19 brings it).
- D11 The owners register: 139 record types live in the cloud, 52 at the venue, 11 never leave the machine they are made on (`packages/db/prisma/record-owners.mjs`, each with its reason). The build (`packages/db` `build`) fails on a type with no owner.
- D12 The change log keeps column names only, never values, so no secret or personal data is copied into it; an update that changes only `updated_at` writes no line.
- D13 Quick sale: the 18 % VAT is now inside its price (tax 1,220 on 8,000, total unchanged). The old test that expected tax 0 was changed to the new truth.
- D14 Margins are on the price without VAT (the burger: 28,000 is 23,728.81 without VAT; margin 18,028.81, 75.98 %). The t9 test was changed to say so.
- D15 The manual-reference route takes "seen / not seen" for mobile money; with it, the last 4 digits of the code are kept and claimed for the day. Without it the route works as before (no digits, waiting to be checked), so screens and tests that do not say "seen" are unchanged.
- D16 The demo venue's VAT is worked out by the one bill function, imported by the loader from `apps/api/src/common/money/bill.ts` (a pure function), never a copy. Its groups are the three sale groups; every dish is in the standard group (no dish is zero-rated or exempt by any source we hold).
- D17 Unit specs of services that now call the bill function mock it (`recalcBill`, `freezeAtSend`); the arithmetic itself is proved in `bill.spec.ts` and the e2e suites against a database.
- D18 The day's tax (`GET /api/money/day-tax`) is guarded by `pos:reports:payment-mix:generate` (owner, manager, accountant: the people who read the day's money). The first choice, `pos:reports:daily-sales:generate`, was retired by K4, and `k4-keys-guard` caught it. Reusing a live key leaves the rights diff unchanged.
- D19 The close door writes the order row once: status, paid at and paid by in one UPDATE. A second update of a row the same transaction already wrote makes Postgres re-check its foreign keys. That took a KEY SHARE on the table row before the reservation, broke the order → reservation → table lock order, and made E1's P8 (a void beside a close) wait forever. Found by `e1-review.probes`, fixed, 55 of 55 probes green.
- D20 `/api/pos/orders/:id/send` answers 200 (it always has); the T16A tests expected 201 and were wrong, not the route.
- D21 The guest count shows above the lines in the order panel (laptop) and at the top of the order sheet (phone), from one block, after the fresh review found the phone had none and the laptop had it below the lines.
- D22 Seen / Not seen carries a visible label ("Did it show on the venue's phone?") and sits after the code's help text; nothing is chosen for the cashier (asserted in the browser test).

## Left out, and why
- A screen for most new routes (slow window, digits lookup, apps, pays later, waiting list, deposit return, reopen, give back): the API answers them; the screens are S1, S3 and T21's (see `T16A_CONNECTIONS.md`).
- `payerPhone` still holds a whole number in the older pending and manual-reference flows: removing a column the screens send is not this run's; the new paths keep the last 4 digits only.
- The cashier's screen shows the generic "not recorded" words when "not seen" above the limit needs a supervisor (403 `NOT_SEEN_NEEDS_SUPERVISOR`): the supervisor PIN step is S1's.
- Older than this run, found while testing part 9 on a phone. Neither is changed here, because the prompt forbids touching the look of existing screens:
  - In the order sheet, "Take payment" opens the payment view but leaves the sheet open over it. The phone foot's own "Take payment" works.
  - The pending button "No message yet: mark … pending" runs into the right gutter at 390 px. The rewrite prompt is `reports/T16A_REWRITE_PAY_MOBILE_PHONE.md`.
