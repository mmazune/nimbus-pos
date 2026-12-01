Verdict: **blockers**

# Review of T6 (rights, tests, stock, stores) and T2's engines

Reviewer: track T9, phase 0 (`docs/prompts/LOCAL-RUN.md`: three sessions, so T9 reviews T6 before it
fixes anything). T9 built none of T6 or T2. **The same session then fixes what it found** (commits
`fix(rt6f): …` on `t9/engines-3`), so an **independent review of those fixes is still owed before
merge**.

Diff judged: `git diff 1604419..origin/t6/engines-2` — `1604419` is T6's merge of T2 and T4, so this
is T6 alone (`origin/t4/review-and-data` is not downloaded on this Mac). T2's engines were read at
the same head. Grades: **[live]** run here and seen · **[emulation]** a state written by SQL with the
real code run on it · **[code]** read, not run · **[asserted]** someone's word.

Probes: `apps/api/test/rt6-money.e2e-spec.ts`, `rt6-privacy.e2e-spec.ts`, `rt6-stock.e2e-spec.ts`,
`rt6-orders.e2e-spec.ts` — 37 tests. Each states the **correct** behaviour, so it fails while the
fault is there. Run on a fresh throwaway database (`nimbus_event_t9_a`, Postgres 16 in Docker on
127.0.0.1:55432), orders file last: **21 failed, 16 passed** —
`reports/proof/T9/phase0_rt6_probes_before_fixes.txt`. T6's own rights walk
(`t6-rights-matrix.e2e-spec.ts`) re-run here: **green** [live].

## Findings (most serious first)

| # | sev | where | what goes wrong | probe → result | smallest fix |
|---|---|---|---|---|---|
| R23 | **blocker** | `apps/api/src/modules/client-onboarding/client-onboarding.service.ts:309-340, ~416`; `apps/api/src/modules/auth/invitation-lifecycle.service.ts:68-88` | A manager invites **an existing person's email** (an owner of another branch); the invitation token comes back to the manager; accepting it overwrites that person's password. The manager then signs in as the owner. | `rt6-privacy` R23: sign-in with the manager-chosen password answers **201** [live] | Never bind an invitation to an existing account's password: for an existing email, add the membership and send no password step (or refuse); `accept()` sets a password only for an account that has never signed in. |
| R1 | **blocker** | `apps/api/src/modules/refunds/refunds.service.ts:109-157` | Refund limit is summed outside any lock: **three** refunds of 30,000 sent at once on a 50,000 payment were all accepted — 90,000 back. | `rt6-money` R1: 3 accepted, expected 1 [live] | `SELECT … FROM payments WHERE id = $1 FOR UPDATE` inside the create transaction, then re-sum and re-check. |
| R2 | **blocker** | `apps/api/src/modules/orders/orders.service.ts:103-118`, `pos-handoff.service.ts:330-342`, `reservations.service.ts:971` | After a split, the newest order is `ORD-n-S1`; the generator takes the newest **by time**, parses `n` and proposes `ORD-(n+1)`, which exists when any order was opened after the parent: **every** later order answers 500 until something else is newest. Two orders at the same instant also collide: 10 opened at once → 8 or 9 answered 500. | `rt6-orders` R2: 500 [live]; "ten at once": 9 of 10 → 500 [live] | `allocateOrderNumber` (advisory lock + numeric MAX, already used by quick sale) everywhere an order is numbered; split children numbered so the numeric MAX never reads them. (T9 phase 1.) |
| R13 | **blocker** | `apps/api/src/modules/stock/stock.service.ts:154-186, 202-235`; `orders.service.ts:1117-1126` (`emit`, not awaited) | Stock for a send is written by a listener **after** the send answers, from the line as it is then. A "not made" void that lands first: the sale is skipped (line voided) but the reversal adds the portion back — **+150 g of mince that never existed**. A listener error is only logged; that sale is never written. | `rt6-stock` R13: net +150 [emulation] | Write SALE rows inside the send transaction; reverse only SALE rows that exist (see R14). |
| R24 | **blocker** | `apps/api/src/modules/hr/frontline-staff-onboarding.service.ts:98-123`; `quick-pin.service.ts:333, 422-428` | Frontline onboarding accepts an existing person of the same organisation who holds an Owner role elsewhere; the manager receives that person's PIN setup token (and a 72-hour password token). A PIN session carries all the person's roles, so the manager gets an owner's session. | `rt6-privacy` R24: onboarding answers **201** [live]. The PIN-session half is [code]. | Refuse an existing person unless every role they hold is frontline; build PIN sessions from the branch's PIN-eligible roles only. |
| R14 | should-fix | `stock.service.ts:214-228` | The "not made" reversal recomputes from today's recipe: a recipe changed from 150 g to 200 g between send and void gives back 200 g for 150 g taken. | `rt6-stock` R14: net **+50** [live] | Reverse from the line's own SALE rows, row by row. |
| R4 | should-fix | `refunds.service.ts:64-75` | Two refunds that together repay the whole payment leave it `COMPLETED`, so it keeps accepting refunds. | `rt6-money` R4: `COMPLETED` [live] | Same payment row lock as R1. |
| R25 | should-fix | `apps/api/src/modules/auth/auth.controller.ts:142-170`; `quick-pin.service.ts:343-365` | The identity PIN routes take the branch from the body and only check the caller is in the same organisation: a manager of branch A starts a PIN setup (ending the PIN) for staff of branch B and receives their token. | `rt6-privacy` R25: **201** [live] | Require the target's branch to be the caller's `X-Branch-Id`, as `loadEmployeeForBranch` does. |
| R26 | should-fix | `quick-pin.service.ts:578, 647`; `auth.controller.ts:172-191` | Quick-PIN status and settings of **any user id in any organisation** are read and changed. | `rt6-privacy` R26: status **200** for a stranger in another organisation [live] | Pass the caller's organisation and branch; answer 404 on mismatch. |
| R6 | should-fix | `apps/api/src/modules/tills/tills.service.ts` (sign-off effect, ~319); `approval-requests.service.ts` | Only the counter is barred from signing. A cashier counts a supervisor's till 30,000 short; that supervisor — the till's operator — signs off their own shortage. | `rt6-money` R6: **200** [live] | Carry the till's operator in the request and refuse them as approver. |
| R8 | should-fix | `approval-requests.service.ts:200-213` | `GET /api/approval-requests/:id` has no rights check: a waiter reads a till request with the counted and expected cash. | `rt6-money` R8: waiter **200** [live] | Requester, or holder of `pos:approvals:answer`. |
| R5 | should-fix | `approval-requests.service.ts:249, 275-278` | The five-tries PIN limit is a read-then-write on the request's JSON: ten wrong PINs at once leave the right PIN still accepted. A wrong PIN never counts against the person's own lockout. | `rt6-money` R5: right PIN **200** after 10 wrong [live] | Atomic increment-and-check; count against the PIN owner's lockout too. |
| R17 | should-fix | `stock.service.ts:289-315`; `stores.service.ts:380-395` | Take-out and receive PINs ignore `pinLockedUntil` and count no failure: after 8 wrong supervisor PINs the right one still works. | `rt6-stock` R17: **201** [live] | Route through the quick-PIN lockout. |
| R9 | should-fix | `apps/api/src/modules/seating/seating.service.ts:259-305` | Bulk add takes the branch's table lock, put-away of the area does not: 6 races left **60** active tables in put-away areas. | `rt6-orders` R9: 60 [live] | Take the `tables:<branch>` advisory lock in `putAwayArea` and re-read the area. |
| R16 | should-fix | `stock.service.ts` `mainStore` | No unique index for "one main store per branch": three first uses at once made **3** main stores. | `rt6-stock` R16: 3 [live] | Partial unique index `stores(branch_id) WHERE kind = 'MAIN'`; catch and re-read. |
| R15 | should-fix | `stock.service.ts:623-675` | Moving average read and written without a lock: two deliveries at once (10 kg at 26,000 and at 32,000 onto 10 kg at 20,000) gave **23**/g instead of 26/g in one of two runs. | `rt6-stock` R15: failed 1 of 2 runs [live] | `SELECT … FROM inventory_items WHERE id = $1 FOR UPDATE` first. |
| R12 | should-fix | `seating.service.ts:981-1040` | The same table offered to two colleagues at once: both offers are made. | `rt6-orders` R12: [201, 201] [live] | Lock the offered tables' rows before the pending check. |
| R20 | should-fix | `migrations/20261127300000_t6_stock_ledger/migration.sql:92-94` | The append-only trigger covers UPDATE and DELETE; **TRUNCATE succeeds**. | `rt6-stock` R20: truncate ran (rolled back by the probe) [live] | Statement-level `BEFORE TRUNCATE` trigger (new migration). |
| R22 | should-fix | `apps/api/src/modules/stock/line-ingredients.ts:78-79` | `servings-left?servingId=` takes any serving id, including another item's. | `rt6-stock` R22: **200** [live] | Check the serving belongs to the item. |
| R18 | should-fix | `stores.service.ts:828-839, 900-956` | Count save checks `OPEN` then updates unguarded; a save during close changes a closed count's line with no adjustment. | none: not raced here [code] | `updateMany where status = OPEN`; lock the count row on close. |
| R3 | note | `pos-handoff.service.ts:344-470` | `split-items` reads quantities before its transaction and takes no order lock. **Not reproduced**: 5 rounds of three splits at once kept 2 portions. Phase 1 takes the order lock anyway. | `rt6-orders` R3: passes [live] | Order row lock first in the transaction. |
| R7 | note | `tills.service.ts:53-70, 98-111` | A declined count reopens the till; feared double open sessions **not reproduced** (the second open was refused). | `rt6-money` R7: passes [live] | — |
| R10 | note | `approval-requests.service.ts:291-297`; `stock.service.ts:315` | A PIN owner's rights are flattened over every branch's roles. Pre-dates T6 (PIN sign-in does the same). | [code] | Filter roles to the branch. |
| R11 | note | `approval-requests.service.ts:183-187, 325` | A manager may answer a supervisor-level request before it climbs, but the list hides it until then. | [code] | Show it to managers in `scope=all`. |
| R19 | note | `stock.service.ts:252-264` | Remake has no client key; a double tap cannot be told from two remakes. | [code] | A client idempotency key when the screen sends one. |
| R21 | note | `migrations/20261126000000_e1_order_truth/migration.sql` | An applied migration was edited in place (T6 D1); safe only if it never ran outside throwaway databases, which T6 asserts. | [asserted] | — |
| R27 | note | `rights-rulings.ts:23-26`; seed | Manager holds `pos:payroll:slips:read`, whose slips carry gross and net pay, while contracts hide salary without `pos:hr:compensation:read`. The owner's rule names compensation; payslips are a judgment call. | [code] | Owner to rule. |
| R28 | note | `password-lifecycle.service.ts:137-176` | Reset-password token checked then consumed by id: two concurrent resets both succeed (the same person's token, so low impact). | [code] | Conditional consume. |

## What passed (probes green)

- **Answered twice at once** (HTTP decide vs PIN on the device): one 200, one 409 [live]. T6's own
  tests cover a wrong PIN, a waiter's PIN, the requester's own PIN and another device (re-run green).
- **Business day:** 23:30 and 00:30 Kampala are one day; 04:59 and 05:00 are two; a supervisor's
  refund of a bill paid one minute before the last 05:00 waits for a manager [live + emulation].
- **Till limit:** a difference of exactly 10,000 closes; 10,001 needs a sign-off (`>` on Decimal) [live].
- **PIN setup token:** single use (T6's race test), refused after 15 minutes and after a newer setup [emulation].
- **forgot-password** answers no token with the stub off [live].
- **No hash, PIN or pay** in any list a waiter, cashier, supervisor (or manager, for hashes) reads,
  across employees, leave, swaps, attendance, contracts, my-slips, me, users, approvals [live].
- **Manager** reads no compensation by any of three routes; a **supervisor** of one branch gets 403/404
  in the other by switching the header; **D8** no role holds a billing/franchise/dev/merchant/support/ops
  key (bar the deliberate finance key `franchise:forecast:read`); **D9** `/api/ops/*` refuses the owner [live].
- **Stock:** two sends at once write one sale row; a "not made" void after a remake gives back the
  first serving once and keeps the remake used [live]. T6's own tests (re-run green) cover request
  received twice (409), issue raced, blind count while selling, the moving average to the shilling,
  negative stock and UPDATE/DELETE refused.
- **T2:** the last serving raced by five sends goes to exactly one; a held line fired while the order
  is sent twice reaches the kitchen once [live, on a database not yet poisoned by R2].

## What I could not test

- The forgot-password path on a production-mode server (refuses by `NODE_ENV`; read only) [code].
- Approval answered "from a different device" beyond T6's own case (another cashier's session) —
  there is no device identity other than the session.
- Logs: T6's recorder test searches every log line of the PIN flows (re-run green); I added none.

## For T9's phases

Phase 1 fixes R2 and R3 (order numbers, split lock). Every other blocker and should-fix is fixed
before phase 2 starts, one `fix(rt6f): …` commit each with its probe passing; notes are answered in
`reports/T9_REPORT.md`.

## After the fixes (T9, same session — an independent check is still owed)

Every blocker and should-fix above is fixed in a `fix(rt6f)` or phase-1 commit on `t9/engines-3`;
R3 and R7 were not reproduced; R10, R11, R19, R21, R27, R28 are answered in `reports/T9_REPORT.md`.
All 37 probes pass, three runs in a row on fresh databases (`reports/proof/T9/final_cases_run_{1,2,3}.txt`).
Correction to the count above: of the 21 reds before the fixes, two ("last serving", "held line")
failed only because R2 had poisoned order creation in that run; 19 were faults of their own.
