# Keep, park or remove: the register (26 Dec 2026)

This replaces `docs/reviews/c1-cleanup-plan.md` on every branch. That plan measured what the old screens reached; ten of its fourteen modules are needed by direction v3. **No module is removed before K4, on the merged tree.** "Park" moves the code to the archive tag; tables stay; nothing is ever dropped from the database.

| Module (lines) | The C1 plan said | Now | Why it is needed |
|---|---|---|---|
| `tenancy` (856) | Remove, high risk | Keep | The owner's Branches screen calls it; about 32 e2e specs pass through `GET /api/me`; it is the Business → Branch spine (V3-2) [V D1 §3.2] |
| `franchise` (1,716), `franchise-analytics` (2,377) | Remove | Keep | Command centre: ranking, compare, transfers between branches, to be moved onto the stock ledger (V3-13). Phase P9 |
| `billing`, `billing-pesapal`, `ops-portal` (3,683) | Remove | Keep | Nimbus console: plans, who has paid, support sessions (V3-23). `checkPlanLimit` is called by onboarding and tenancy. Phase P10 |
| `alerts` (2,004) | Remove | Keep | The only email, digest and delivery tables in the product. Morning message (P5), notification matrix (P6) |
| `events` (2,172) | Remove | Keep | Event record, ticket classes, check-in (V3-19). Phase P8 |
| `documents`, `exports` (1,746) | Remove | Keep | Stored files: receipt photos for expenses, purchase-order attachments, data export. Phases P6, P10 |
| `workforce` (1,654) with `attendance` | Remove | Keep | Rota and attendance tables under labour-lite; leave and shift-swap pages are still linked from More [GA §9 item 2; D1 §2.4]. Phase P6 |
| `payroll` (1,542) | Deferred | Keep in place, no screen | Guarded pay rates; privacy probes call it to prove refusals. Nimbus does not run payroll [GA finding 3] |
| `feedback` (1,403) | Remove | Keep | Feedback by QR is in phase P8. D1 proposed parking it; GD reverses that [GD §13.8] |
| Ledger set: `accounting`, `ledger`, `accounts-payable`, `accounts-receivable`, `bank-rec`, `budget` (14,895) | Not listed; its 29 old screens were at risk in the web clean-up | Keep the API; park the 29 screens behind a flag | Hidden posting engine (V3-14); supplier ledger; statement matching for mobile money; house accounts. Phases P4, P6, P8 |
| `quick-sale` (1,444) and its three e2e files | Keep | Keep | The door and event-bar path (V3-19); `tills.service.ts:21` imports it; it is the replay pattern [V D1 §2.9] |
| `device-registry`, `reliability`, `controlplane`, `printing` | Keep | Keep | Device register, sync replay and conflicts, maintenance windows, print queue: all of V3-20. Rename `bg3-reliability` |
| `merchant-payments` (587), `public-commerce` and its payments (2,050) | Leave until confirmed | Keep, no screen | Pay prompt from the till (V3-15, P4); payment intents and booking holds for deposits and tickets (P8) |
| `hms-integration` (892); `staff-insights` (1,454) | Leave until confirmed; remove | Park. The hotel link only after Moses confirms no key is live | The hotel link joins the sister product and may have an outside caller. No screen calls staff insights; loss scoring is rebuilt on the measure registry (V3-24) |
| `unified-approvals` (1,141), old `reports` (4,459) | Remove; old reports not listed | Remove in K4 | Superseded by `approval-requests` and `report-book`. Five reports are ported first: event summary, event bookings, event check-ins, reservation deposits, no-shows [V D1 §3.2] |

## Reach, measured (T15 phase 2, 26 Dec 2026)

The table above is the direction: what is needed and why. The table below is the measurement it rests on. It is the C1 plan's method re-run on the code as it is now, by a script anyone can run again: `node tools/reach-register.mjs`.

**How it was measured**
- Tree: `t15/engines-final`, which is `t13/engines-4` plus `rebuild/main`. The screens are this tree's `apps/web/src`, plus the two screen branches `t11/touch-2` (`53d4bf6d`) and `t12/back-office-2` (`96326de2`), exported read-only with `git archive`. Command: `node tools/reach-register.mjs --web=<t11 src>,<t12 src>`.
- Routes are read from each controller: the prefix plus each method's path.
- **Modules that import it**: other modules that import from it. Wiring it into `app.module` is not counted.
- **Screen files**: web source files with an `/api/…` literal that reaches one of the module's routes. Comments are dropped, and a template hole matches one path segment. A screen file on two branches counts once.
- **e2e specs**: `apps/api/test` files that call a route; "+n" is specs that `jest-e2e.json` ignores.
- **Browser suites**: files in `apps/web/e2e`.
- The full lists (every caller and every screen file by name) are in `reports/proof/T15/phase2_reach_register.json`.
- Grade: [code], produced by running the script. A route whose only callers are outside the repository (a provider's callback, the hotel system) is invisible to this method.

**No module was removed, parked or renamed in T15.** Removal is K4's, on the owner's word.

| module | lines | routes | modules that import it | screen files | e2e specs (+ignored) | browser suites |
|---|---|---|---|---|---|---|
| `accounting` | 777 | 11 | — | 1 | 3 | 0 |
| `accounts-payable` | 2571 | 19 | unified-approvals | 1 | 4 | 0 |
| `accounts-receivable` | 1586 | 10 | — | 2 | 3 | 0 |
| `alerts` | 1704 | 15 | — | 4 | 9 | 0 |
| `analytics` | 1236 | 13 | — | 3 | 1 | 1 |
| `approval-requests` | 643 | 4 | day-close, money-exceptions, orders, refunds, stock, tills | 5 | 10 | 0 |
| `attendance` | 1228 | 11 | unified-approvals | 6 | 4 | 1 |
| `audit-timeline` | 297 | 1 | — | 1 | 2 | 0 |
| `auth` | 2910 | 19 | approval-requests, hr, money-exceptions, stock | 4 | 63 (+4) | 1 |
| `bank-rec` | 1321 | 15 | — | 2 | 2 | 0 |
| `bg3-reliability` | 283 | 0 | accounts-payable, accounts-receivable, device-registry, exports, inventory, money-exceptions, orders, payments, payroll, pos-handoff, printing, public-commerce, receipts, refunds, shifts, stock, tills | 0 | 0 | 0 |
| `billing` | 1217 | 14 | client-onboarding, tenancy | 0 | 0 (+2) | 0 |
| `billing-pesapal` | 501 | 4 | — | 0 | 0 | 0 |
| `budget` | 1994 | 12 | — | 1 | 1 | 0 |
| `client-onboarding` | 856 | 9 | — | 1 | 5 | 0 |
| `controlplane` | 1267 | 12 | bg3-reliability, inventory | 0 | 1 | 0 |
| `dashboards` | 851 | 9 | — | 3 | 2 | 2 |
| `day-close` | 620 | 7 | — | 8 | 9 | 0 |
| `device-registry` | 1283 | 10 | — | 1 | 1 | 0 |
| `discounts` | 633 | 6 | unified-approvals | 4 | 3 | 1 |
| `documents` | 774 | 10 | exports | 0 | 1 | 0 |
| `events` | 1564 | 17 | — | 0 | 4 | 0 |
| `exports` | 573 | 4 | — | 0 | 1 | 0 |
| `feedback` | 905 | 12 | — | 0 | 1 | 0 |
| `floor` | 616 | 10 | — | 8 | 4 | 0 |
| `franchise` | 1357 | 12 | unified-approvals | 0 | 0 (+2) | 0 |
| `franchise-analytics` | 1897 | 9 | — | 0 | 0 (+1) | 0 |
| `hms-integration` | 898 | 18 | — | 0 | 0 (+1) | 0 |
| `hr` | 2397 | 17 | — | 4 | 5 | 0 |
| `inventory` | 541 | 5 | — | 0 | 3 | 0 |
| `kds` | 761 | 6 | orders | 3 | 2 | 0 |
| `ledger` | 1137 | 10 | accounts-payable, accounts-receivable | 1 | 3 | 0 |
| `menu` | 3635 | 42 | day-close, kds, orders, stock | 10 | 31 | 0 |
| `merchant-payments` | 404 | 5 | — | 0 | 0 | 0 |
| `money-exceptions` | 1074 | 10 | orders | 3 | 9 | 0 |
| `ops-portal` | 698 | 14 | — | 0 | 1 | 0 |
| `orders` | 3400 | 16 | day-close, money-exceptions, payments, pos-handoff, quick-sale, reservations, seating, stock, tickets | 18 | 54 | 1 |
| `payments` | 1729 | 12 | — | 5 | 24 | 1 |
| `payroll` | 1176 | 15 | — | 0 | 6 | 0 |
| `pos-handoff` | 1639 | 6 | — | 4 | 7 | 0 |
| `printing` | 894 | 11 | orders | 0 | 3 | 0 |
| `public-commerce` | 1049 | 19 | — | 0 | 0 | 0 |
| `public-commerce-payments` | 235 | 5 | — | 0 | 0 | 0 |
| `quick-sale` | 790 | 1 | tills | 0 | 3 | 0 |
| `receipts` | 668 | 4 | — | 3 | 1 | 0 |
| `recipes` | 804 | 7 | — | 3 | 20 | 0 |
| `refunds` | 585 | 5 | unified-approvals | 3 | 8 | 0 |
| `reliability` | 1201 | 7 | bg3-reliability | 0 | 1 | 0 |
| `reports` | 3472 | 29 | exports | 2 | 2 | 3 |
| `reservations` | 1436 | 13 | — | 5 | 10 | 0 |
| `seating` | 1567 | 20 | floor | 4 | 9 | 0 |
| `settings` | 881 | 14 | — | 7 | 10 | 0 |
| `shifts` | 560 | 6 | — | 6 | 11 | 0 |
| `staff-alerts` | 445 | 5 | approval-requests, day-close, money-exceptions, orders, printing, stock | 4 | 8 | 0 |
| `staff-insights` | 985 | 10 | — | 0 | 1 | 0 |
| `stock` | 4999 | 38 | day-close, menu, orders, recipes, settings | 17 | 19 | 0 |
| `tenancy` | 688 | 10 | — | 3 | 32 | 0 |
| `tickets` | 393 | 7 | — | 5 | 2 | 0 |
| `tills` | 796 | 6 | — | 5 | 12 | 0 |
| `unified-approvals` | 1149 | 3 | — | 0 | 1 | 0 |
| `workforce` | 983 | 11 | — | 0 | 1 | 0 |

modules: 61; reached by nothing at all: 6 — billing-pesapal, franchise-analytics, hms-integration, merchant-payments, public-commerce, public-commerce-payments

**What the figures say, against the direction above**
- **Reached by nothing in the repository (6):**
  - `billing-pesapal`, `merchant-payments`, `public-commerce` and `public-commerce-payments` are provider callbacks and the public booking site;
  - `hms-integration` is the hotel system, behind an API key;
  - `franchise-analytics` has only an ignored spec.

  All six stay as the direction says. Their callers would be outside the repository; whether any production key or callback is live is the owner's to say.
- **No screen, but other modules import them:**
  - `bg3-reliability` (17 modules);
  - `billing` (`client-onboarding`, `tenancy`);
  - `controlplane`, `reliability`, `documents` (through `exports`), `franchise` (through `unified-approvals`), `printing` and `quick-sale`.

  Removing any of these breaks a caller first.
- **No screen and no importer, tests only:** `events`, `exports`, `feedback`, `inventory`, `ops-portal`, `payroll`, `staff-insights`, `unified-approvals` and `workforce`. The direction keeps all of them except `unified-approvals` (K4) and `staff-insights` (park).
- **Correction to the C1 plan:** `tenancy` now has 3 screen files (the Branches screens on the screen branches); C1 counted none.
- **Wording:**
  - Nothing tracked calls the old back end "100%" any more. `git grep` found no such claim outside `docs/direction/research`, `docs/prompts` and `docs/direction/v3`, which quote it as history.
  - The `README.md:5` line that v3 `09` §A.3 named was already rewritten by K12.
  - `docs/direction/research/A3_backend_as_built.md:844` quotes the old claim in order to refute it, so it stays.

## What K4 did (28 Dec 2026, branch `k4/api-and-rights`)

Each line was first proven dead, with a proof per caller, in `reports/K4_PART1_TABLE.md`; the proofs are in `reports/proof/K4/`. Nothing was dropped from the database.

| Module | Done | Where the proof is |
|---|---|---|
| `unified-approvals` | **Removed** (part 2). No screen, job, webhook or module called `/api/approvals`; each source it decided has its own route. The cross-source inbox it had is gap G1 (`reports/K4_GAPS.md`), for the "needs me" list | `K4_PART1_TABLE.md`; `e2e_after_part2.txt` |
| `staff-insights` | **Parked** (part 3). Its code is at the tag `archive/pre-cleanup-2026-12`, byte for byte; its tables and their seed rows stay | `e2e_after_part3.txt` |
| old `reports` | **24 generators removed** (part 4). Runs made before, their exports, the download and the catalogue stay. The catalogue marks the 24 `MOVED`, each with the report-book key that answers it (or none). Five were ported first, as reports 25 to 29 of the report book: event summary, event bookings, event check-ins, reservation deposits, no-shows | `apps/api/test/k4-ported-reports.e2e-spec.ts` |
| `hms-integration` | **Stays**, as the prompt says: an outside key holder may exist | — |
| `bg3-reliability` | **Renamed** `write-guard` (part 6): it wraps a risky write with its idempotency key, the maintenance window and training mode. The error codes it sends are unchanged | api typecheck, build, unit and e2e |
| `common/guards/api-key-auth.guard.ts` | **Stays** | — |
