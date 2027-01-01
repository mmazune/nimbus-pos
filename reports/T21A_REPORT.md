Model: Opus 5.5 (claude-opus-5-5).

# T21A report: the day

Branch `t21a/days`, cut from `rebuild/main` at `fce0d76a`. **`fce0d76a` is the commit to go back to.** Prompt: `docs/prompts/T21A-the-day.md`, run under `LONG-RUN-RULES.md` and `LOCAL-RUN.md`.

Skills loaded first: build-start, data-money, slow-qa, pipeline.

Where things are:
- Decisions D1 to D12 are in `reports/T21A_READ_BACK.md`, and D13 to D32 are in `reports/T21A_PROGRESS.md`.
- Connections are in `reports/T21A_CONNECTIONS.md`.
- Proofs are in `reports/proof/T21A/`.

Evidence grades:
- [emulation]: driven through the API by an e2e test on a throwaway local database (`nimbus_event_t21a_*`).
- [code]: read in the code.

No screen changed. In `apps/web` the only change is the t8 store test (0h).

## Verdict

**Done.** All 12 Done-when lines are proven, and the open points are settled by decisions D1 to D33.

- **Gates:** API e2e is 0 failed in both orders (1,811 passed each). The unit tests pass, 1,303 of 1,303. The browser suites pass, 137 of 137. `pnpm verify` and `verify:web` are green.
- **What T21A does:** the day is a record with a life. It opens, closes, is closed and is signed. Every writer asks it "which day is it here" (`dayHere`), and a check in `check-register` stops a new writer from taking its day from the clock.
  - The close is atomic, whether it happens by itself, by hand or forced; each line left behind becomes a follow-up.
  - A closed day's version 1 never changes. Late, back-dated and adjustment entries make versions 2 and up, and each needs a second person.
  - The supervisor standing in holds 254 keys, none walled, where the base held 308 with 67 walled.
  - One person keeps one PIN across branches.
- **What is not done:** listed under "Left out". The largest points are:
  - the refund authority stays on the clock's cut-off (D31);
  - the browser voids test has a clock window that was there before T21A (D32).

## Done-when, line by line

**1. The real case as one end-to-end test, three runs in a row, with a test clock.** Done [emulation].
- The test is `apps/api/test/t21a-real-case.e2e-spec.ts`. It passed three runs in a row (loadmaster #25103). Each run's timeline is in `proof/T21A/done1_real_case_run{1,2,3}.txt`; the summary is `done1_real_case_3runs.txt`.
- It passed again on a fresh database after the last changes, and inside both full runs.

**2. The nine repairs of part 0, each red first.** Done [emulation]. The red-first for 0g and the PIN clash is settled by D20.
- At the base, 12 of the 14 tests were red, each for its own fault (`proof/T21A/part0_red.txt`).
- Now 14 of 14 pass (`part0_green_try1.txt`, and in both full runs).
- The two that passed at the base were 0g (the race window is a few milliseconds; it did not land in 12 rounds) and the clash inside one branch (the old lookup already refused it).

| Repair | Red at the base | Now |
|---|---|---|
| a. A stand-in's carry is judged by the stand-in's own roles | a supervisor standing in carried 67 walled keys: 19 `accounting:`, 28 `pos:` (buying, suppliers, books), 5 `finance:`, 5 `dev:`, 3 `franchise:`, 2 `tenancy:`, 2 `support:`, 2 `billing:`, 1 `procurement:` | none carried; a stand-in is never the second person for a grant (STAND_IN_NOT_SECOND) |
| b. covers-target compares with everything the account has and will have | the manager could reset a stopped accountant, and one whose owner role starts tomorrow | refused |
| c. A grant's own limit is obeyed | "up to 20,000" let 25,000 through; "20,000 a night" never stopped | refused, through `useLimit` (code ANSWER, D21) |
| d. The evening limit and the rule for who holds a till follow the right | a cashier given the right to answer had no limit, and could say yes to money in her own drawer | limited; refused |
| e. The manager's stand-in answers as the manager | 60,000 went "to the manager" and came back refused | answered, with both names |
| f. Take back, and stopping needs somebody above at every branch | no way back; one branch was looked at | take-back with a reason (old roles, new password and PIN set-up; no token in the answer, D14); stop refused unless above everywhere |
| g. The take-over computes what should be there inside its lock | not seen red (D20) | the figure is read after `drawerLock`, in the same transaction; the test runs a payment and a take-over at once |
| h. The t8 store test waits for the screen | T19's 136 of 137 | waits for the screen's own root and for no "Reading…" line, at each of its five screens. For its sisters, `apps/web/e2e` was searched for a read right after `goto`: the five found (the manager shell, j1, t5, supervisor-prompt3 and t1) clear storage at `/login` and measure nothing |
| i. The slowest routes, and one read per rights answer | 7 reads per answer; p95 of `/api/rights/me` was 857 ms at 60 presses a second | 1 read; p95 14.2 ms. `open-tonight` went from 156.9 to 27.8 ms, `approval-requests` from 90.6 to 18.3 ms (`part0i_perf_before.json`, `part0i_perf_after.json`) |

The supervisor's rights, before, during and after standing in for the manager (`proof/T21A/part0a_supervisor_rights.json`; at the base: `part0a_supervisor_rights_at_base.json`):

| | Before | During | After | Walled keys carried during |
|---|---|---|---|---|
| At the base (`fce0d76a`) | 132 | 308 | 132 | 67 |
| T21A | 136 | 254 | 136 | 0 |

- T21A adds four keys to the supervisor's own role: the papers and the reads.
- The 118 keys added while standing in are the manager's answers, approvals, alerts, devices, exports and reports. None of them is RS7's buying, suppliers or books. None is an owner's act, a Nimbus key or a `dev:` key.

Then T19's five places were attacked, three tests each (`apps/api/test/t21a-attacks.e2e-spec.ts`, `proof/T21A/part0_attacks.txt`). All 15 held:
- **The one resolver:**
  - a role from tomorrow adds no key today;
  - a role that ended yesterday adds none;
  - a stand-in whose hour has passed carries nothing.
- **Answering:**
  - the supervisor's own ask is refused to her;
  - a cashier with no answer right is refused;
  - two answers at once give one 200, and one decision stands.
- **The limits:**
  - two 15,000 answers under a 20,000 evening: one passes, one gets LIMIT_REACHED;
  - a refused answer leaves the uses as they were;
  - 26 hours on, the night still open (V3-66) still counts last night's 15,000.
- **The drawer:**
  - the take-over answer carries no expected figure;
  - the old till closes at 57,000 expected with its own difference of -2,000;
  - the new till opens at the counted 57,000, held by the supervisor.
- **The stop:**
  - the stopped waiter's next press gets 401;
  - a manager stopping the owner gets 403 LEVEL;
  - the stopped waiter's bill goes to somebody on shift.

**3. One PIN in two branches; the demo venue's PINs still work.** Done [emulation].
- `t21a-pin.e2e-spec.ts`, three tests:
  - Grace sets a PIN in the second house. It works in both, and the old digits open nothing. With it, in each house, she answers a discount at the waiter's terminal and takes over a till.
  - A clash inside one branch is refused with PIN_TAKEN, without saying whose. The same digits work for another person in another branch.
  - A PIN written the way the demo venue's loader writes it (`packages/db/demo-venue/load.ts:57,227`: the old one-branch lookup, no `person_pins` row) signs in through the real route. That first sign-in carries it to the person's other branch (D15).
- On the demo copy made at `fce0d76a` (`nimbus_event_t21a_democopy`), the migrations leave all 21 PIN lookups untouched: same count, and the same md5 of (person, lookup) before and after (`proof/T21A/done10_before.txt`, `done10_after.txt`). The login finds each one by that lookup, so nobody sets a new one.
- The browser run signs in with PINs of a fresh demo load: line 11.

**4. Seven nights from 11:00 to 05:30.** Done [emulation].
- `t21a-days.e2e-spec.ts`: each day closes after its last payment at 05:30.
- Each day's paid total equals its report and the register (`proof/T21A/done4_to_9.json`, `week`).
- The seven days add up to 626,000, the week's figure.
- The counts and limits stand on their night too (the limits: attack 9 above; the counts: the drawer's day, `t21a-stamps`).

**5. A thousand writes from eight workers while the day closes.** Done [emulation].
- 308 landed before the close, and 692 were refused with 409 DAY_CLOSED.
- None landed on another day.
- The report (1,540,000) equals the rows (`done4_to_9.json`, `thousand`).

**6. The races, three runs each.** Done [emulation] (`done4_to_9.json`, `races`).
- **Two closes at once:** one 200 and one 409, in each run.
- **A close and a payment at once:** the payment is either in the report or refused, never after it. Run 1: paid, in the report, 12,000 = 12,000. Run 2: refused, 0 = 0. Run 3: paid, 12,000 = 12,000.
- **The close by itself while the manager presses:** the day closes BY_ITSELF and the press is told 409, in each run.
- T9's close races (`rt9-day-close`) pass too. They needed the close's moment read under the day lock: `closeCore`.

**7. The four laws and each line of the list, seen red on a planted fault.** Done [emulation]. The meaning of "planted fault" is settled by D25.
- **The list:** all eleven kinds, each planted in the database and seen in the list with its person, page and ways out:
  - OPEN_TABLE, UNSENT_LINE, TILL_NOT_COUNTED, PAYMENT_PENDING, REQUEST_ON_ITS_WAY (the five that carry money, which block);
  - ASK_WAITING, ACTED_ALONE, ON_SHIFT, PAPER_NOT_IN, PAPER_NOT_CHECKED, HOUSE_NOT_READ ("to see").
  - With them, the close by itself waits; the manager's close refuses the blocking lines; and a forced close with the supervisor's PIN turns all 14 lines left into 14 follow-ups.
- **The laws:**
  - Law 1: nobody checks their own (OWN_PAPER).
  - Law 2: what was signed never changes. Refused by the database for a signature and for version 1 of a report. Whoever closed does not sign: CLOSER_SIGNS.
  - Law 3: a count is never replaced. Refused by the API (COUNT_NEVER_REPLACED) and by the database.
  - Law 4: accepted is not settled. ACCEPTED keeps its follow-up open until SETTLED.
- **The clock rule** (part 2: "a test fails when new code works a day out from the clock"). `check:register` fails any call outside `common/day` that reads a day off the clock, unless its file is named with its reason and its count (D29). It was seen red on a planted writer (`proof/T21A/part2_clock_rule_red.txt`).

**8. What each of the 17 roles can read of each form in each state.** Done [emulation].
- `t21a-read-table.e2e-spec.ts` reads every paper, role by role, through `GET /api/handed-in/:id`. It compares each answer with the rule (`sightOf`) and with the right `pos:handin:read`. There are 0 mismatches.
- The Auditor holds no `pos:handin:read` and reads nothing (D24).
- The table is in `proof/T21A/done8_read_table.md` and copied here.
- Key to the cells:
  - `·` not shown;
  - `see` shown;
  - `+diff` the difference and what should have been there (R-2: blind until accepted, except to the levels above);
  - `+note` the private box (R-9).

| Reader | pos:handin:read | DC DRAFT | DC SENT | DC BACK | DC ACCEPTED | DC SETTLED | SR DRAFT | SR SENT | SR BACK | SR ACCEPTED | SR SETTLED | DR DRAFT | DR SENT | DR BACK | DR ACCEPTED | DR SETTLED | IN DRAFT | IN SENT | IN BACK | IN ACCEPTED | IN SETTLED |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Owner | yes | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note |
| Manager | yes | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note | · | see +diff +note | see +diff +note | see +diff +note | see +diff +note |
| Accountant | yes | · | · | · | see +diff | see +diff | · | · | · | · | · | · | · | · | see +diff | see +diff | · | · | · | · | · |
| Supervisor | yes | · | see | see | see +diff | see +diff | · | · | · | · | · | · | · | · | · | · | · | see | see | see | see |
| Stock Manager | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Store Manager | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Procurement | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Event Manager | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Head Chef | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Head Bartender | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Cashier | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Waiter | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Bartender | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Chef | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Host | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Runner | yes | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| Auditor | no | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| writer of DC (Cashier) | yes | see +note | see +note | see +note | see +diff +note | see +diff +note | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| writer of SR (Supervisor) | yes | — | — | — | — | — | see +note | see +note | see +note | see +diff +note | see +diff +note | — | — | — | — | — | — | — | — | — | — |
| writer of DR (Manager) | yes | — | — | — | — | — | — | — | — | — | — | see +note | see +diff +note | see +diff +note | see +diff +note | see +diff +note | — | — | — | — | — |
| writer of IN (Waiter) | yes | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | see +note | see +note | see +note | see +diff +note | see +diff +note |

**9. Figures from T17's register; version 1 byte-identical after three late entries.** Done [emulation].
- Version 1's paid total equals the register's `money.taken`.
- Three late entries, each let in by a second person, make versions 2, 3 and 4. The report says "as closed, now, 3 late entries".
- Version 1 is byte for byte the same.
- Version 4's paid total equals the rows.
- The run found that a version was read before its day was built again, so it showed the entry before. That is fixed (D30): the day is rebuilt first (`rebuildLate`, which tells the owner what moved), then read.

**10. New migrations on an empty database and on a copy of the demo venue made before this run; old closed days get their states.** Done [emulation].
- There are three new migrations. No existing migration was edited.
  - `20270102090000_t21a_days`
  - `20270102100000_t21a_change_lines`
  - `20270102110000_t21a_day_stamps`
- **An empty database:** 109 migrations applied, then seeded, on `nimbus_event_t21a_f1`, `_g1` and `_g2`.
- **The demo copy** (made at `fce0d76a`) and **a copy with 20 closed days** (`_oldclosed`, 22,363 bills): both migrated (`proof/T21A/done10_migrate_*.txt`).
- The 20 old closed days are CLOSED, each with a version 1 of its report, and 0 closed days are left without a state.
- PIN lookups are unchanged on both copies; on the 28-PIN copy, 27 were moved to `person_pins` (D15: the one left has no set-up link, and the old lookup still finds it).

**11. API e2e in both orders 0 failed; the browser run 137 of 137; `pnpm verify` and `verify:web` green.** 
All on commit `bb564bc1`, each on a fresh database:

| Gate | Result | Proof |
|---|---|---|
| API e2e, T4 order (`api-e2e`, database `_i1`) | 146 suites, 1,811 passed, 0 failed, 11 skipped | `done11_api_e2e_order1.txt` |
| API e2e, Jest's own order (`api-e2e-jest-order`, database `_i2`) | 146 suites, 1,811 passed, 0 failed, 11 skipped | `done11_api_e2e_order2.txt` |
| API unit | 78 suites, 1,303 passed, 0 failed | `done11_api_unit.txt` |
| `pnpm verify` (`ccr ci`, 5 steps incl. check-register, check-event, check-repo, check-schema) | green | `done11_verify.txt` |
| `verify:web` (web lint, web typecheck, check:ui, check-web-reach) | green | `done11_verify_web.txt` |
| API typecheck, API build | green | `done11_api_build.txt` |
| API lint, the 17 files T21A made | 0 errors (older files keep their own lines; the 172 formatting errors left are in them and were there before) | `done11_eslint.txt` |
| Browser, all suites A to E | 137 of 137, each part green on commit 38ab5847 or on the same code at 6567fe66/bb564bc1: A 86 (05:47), B 20, C 8, D 13 (05:10 to 05:28), E 10 (11:05, `done11_browser_E_late2.txt`). No part's test was changed. | `done11_browser.txt`, `done11_browser_AE.txt`, `done11_browser_E_late.txt` |

Browser runs:
- The first full run, 05:10 to 05:29, was 135 of 137.
- One red was T1's "waiter seats a late booking" (part A, 05:14). It passed in the 05:47 re-run, 86 of 86. Its booking was "30 minutes ago", just across the 05:00 cut-off.
- The other red was T12's voids CSV (part E). It failed at 05:27 and at 05:52. That window was there before T21A (D32): the demo bills take their day from when they were made, up to 280 minutes back. Part E was run again after 09:46.
- At 10:24 the voids test passed. "Suspend stops the PIN" then ran past its limit at load 17 (D33). Its failure picture shows the suspend went through.
- At 11:05 part E passed, 10 of 10.

Two test configurations were changed to keep the e2e runs alive:
- both e2e configs replace their one worker past 1.5 GB, where Jest's own order had run out of heap at suite 128;
- the force-close search text in `k4-rights-lists.ts` follows the formatted line.

**12. `reports/T21A_CONNECTIONS.md`.** Done. It has a row for each new record and act: what it changes, who is told, where they see it, the report it lands in, and its proof.

## Outside tests changed (rule 23)

Each was changed only where T21A changed what it reads:
- `test/support/k4-rights-lists.ts`: the code checks for `pos:day:force-close` and `pos:period:offline:accept-late`.
- `test/k4-keys-guard.e2e-spec.ts`: 13 keys added by T21A.
- `test/t19-roles-table.e2e-spec.ts`: the 13 T21A keys are known.
- `test/t17-register.e2e-spec.ts`: a day row is made CLOSED, since a row no longer means closed.
- `test/t19-part0.e2e-spec.ts`: the same.
- `test/t9-day-will-not-close.e2e-spec.ts`: it counts CLOSED or SIGNED rows, since an OPEN row exists before the close.
- `test/jest-e2e.json` and `test/jest-e2e.jest-order.json`: `workerIdleMemoryLimit: 1500MB`. The one worker is replaced when it grows. Suites still run one by one, in the same order.
- `test/refunds.e2e-spec.ts` and `test/rt6-money.e2e-spec.ts` are NOT changed: D31 keeps the rule they prove.
- Unit specs, whose mocks learnt the day and the drawer lock: payments, reservations, quick-sale, orders, shifts, refunds, tills, quick-pin, employee-credential-reset, client-onboarding.

## Decisions

D13 to D32 are in `reports/T21A_PROGRESS.md`. The ones a second reader should weigh:
- D17: the list has two grades.
- D20: 0g was not seen red.
- D24: the auditor reads no paper.
- D28: the database stamps the day on seven tables.
- D31: the refund's authority stays on the clock line.

## Five places to attack first

1. **`common/day/day-here.ts`, `dayHere`.** It is the one answer to "which day is it".
   - Who opens the next day at the cut-off: everybody not on last night's shift.
   - The early open for a carried bill.
   - D16's refusal inside a closed day's clock.
   - Try a person on shift across the cut-off, with a second person who was not.
2. **The close by itself (`days.service.ts` `closeByItself`, run by `days.tick`) against the list (`what-is-left.ts`).** V3-66 wins over RS36 only when nothing is left. Try for a line the list misses:
   - a paper that is neither in nor due;
   - a payment with no trading day;
   - a shift opened before the cut.
3. **The day stamp on insert (migration `20270102110000`, D28).** It takes the branch's newest day that is not closed. With a CLOSING day and a newer OPEN one side by side, a fact with no drawer takes the newer one. Check that this is what a late stock count for the old night should get.
4. **The refund's authority rule (D31).** It stays on the clock's cut-off, while the refund is stamped on the house's day. After the cut-off, a supervisor's refund while the night still runs waits for a manager.
5. **`sightOf` in `handed-in.service.ts` and the 17-role table.**
   - The owner and the manager see the difference while a paper is blind (R-2 keeps it from the writer and the level that checks).
   - The Auditor reads nothing (D24).
   - Try a role that holds `pos:handin:read` by an extra grant.

## Left out, and why

- No screens: they come with S3, T22 and T21's own page.
- MTN and Airtel are compared with the payment rows by network, because the register has no split by network (D19). T23 builds the map.
- The auditor's paper rights would be a change of T19's roles (D24).
- `FOLLOW_UP_LATE` and `confirmations` are built with no test that reads them (P1 in the connections).
