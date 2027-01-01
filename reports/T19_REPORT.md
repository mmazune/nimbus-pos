Model: Opus 5.5 (claude-opus-5-5).

# T19 report: rights and who answers

Branch `t19/rights`, base `708e0bdd`. Prompt: `docs/prompts/T19-rights-and-who-answers.md`, run under `LONG-RUN-RULES.md` and `LOCAL-RUN.md`.

Skills loaded first: build-start, data-money, slow-qa, pipeline.

Where things are:
- Decisions T19-D1 to D6 are in `reports/T19_READ_BACK.md`, and T19-D7 to D31 are in `reports/T19_PROGRESS.md`.
- Connections are in `reports/T19_CONNECTIONS.md`.
- Proofs are in `reports/proof/T19/`.

Evidence grades:
- [emulation]: driven through the API by an e2e test on a throwaway local database.
- [code]: read in the code.

No screen changed, and the web app has no changes.

## Verdict

**Done, but one part of line 10 is not met and is settled by decision T19-D33.** Each Done-when line is listed below, with its evidence.
- Lines 1 to 9 and 11 are proven.
- Line 10 is proven for the API (both orders 0 failed), `pnpm verify` and `verify:web`.
- The browser run is 136 of 137, short of the 137 asked for.
  - The red test is the t8 store spec. It measures the screen right after a reload, with nothing waiting for it.
  - It now loses that race because T19 reads rights live on every `/auth/me`.
  - It needs a wait in that web test, which is outside T19's folders.

The runs found three faults that T19 brought in, each now fixed:
- an invitation refused across branches (D29);
- T17's nightly comparison after 0a (D30);
- a supervisor's PIN at the till refused as off shift (D32).

T19 changes no screen.

## Done-when, line by line

**1. The real case as one e2e, three runs in a row.** Done [emulation].
- The test is `apps/api/test/t19-real-case.e2e-spec.ts`. It passed in three runs in a row: loadmaster #24918, #24921 and #24923 (`proof/T19/dw1_real_case_3runs.txt`). It also passes inside both full runs below.
- What it walks:
  - Saturday evening, with the owner and the manager gone home.
  - The stand-in is set and says yes.
  - An extra right is given with no end, and used.
  - 40 bills are open, and the till is taken over with a 2,000 difference.
  - The stand-in does a blind count.
  - The supervisor, holding a till, is refused the waiter's void (HOLDS_A_TILL).
  - A 30,000 discount climbs to the stand-in, and "May I?" names her.
  - Acting alone 3.5 minutes after the ask passes; acting too soon is refused (TOO_SOON).
  - Tonight's list puts the lone act first.
  - A second lone act passes the limit and is refused (LIMIT_REACHED).
  - At midnight the stand-in loses the right to answer.
  - On Sunday the extra right is taken back, and the next press is refused in under 5 s.
  - The rights log holds every change.

**2. The five repairs of part 0, each red first, and the 5 Saturdays.** Done [emulation].
- At base 9 of 9 tests failed, each for its own reason; on T19 9 of 9 pass (`proof/T19/part0_red.txt`, `part0_green.txt`).
- T17's five places were then attacked with three tests each, 15 in all, and all 15 held (`proof/T19/part0_attacks.txt`).
- The Saturdays below are from `part0a_saturdays_red.json` (before) and `part0a_saturdays_green.json` (after). They show sales.net at 20:12 against the usual evening.

| Saturday | Figure before | Figure after | Not paid yet (after) | Change before | Change after | Forecast before | Forecast after |
|---|---|---|---|---|---|---|---|
| 2026-11-28 (whole day) | 169,491.00 | 169,491.00 | 0.00 | | | | |
| 2026-12-05 (whole day) | 169,491.00 | 169,491.00 | 0.00 | | | | |
| 2026-12-12 (whole day) | 169,491.00 | 169,491.00 | 0.00 | | | | |
| 2026-12-19 (whole day) | 169,491.00 | 169,491.00 | 0.00 | | | | |
| 2026-12-26 at 20:12 | 50,847.00 | 84,745.00 | 33,898.00 | −40.0 % | 0.0 % | 110,169.20 | 169,491.00 |

The first four Saturdays are closed past days. Their whole-day figure is the history that the fifth evening is compared with, so they have no change or forecast of their own, and before and after are equal because they hold no open bill.

Before, the evening's open bills were missing: the figure read 40 % down and the forecast 59,322 short. After, they count and are shown as "not paid yet".

**3. Every check of `04`, seen red on its planted fault.** Done [emulation].
- The checks are in `test/t19-checks.e2e-spec.ts`:
  - the ceiling (OVER_OWN_LIMIT, TOO_LONG);
  - never to oneself (TO_ONESELF, with a REFUSED log line);
  - the last owner (LAST_OWNER, in an org of its own; with a second owner, stepping down is allowed, T19-D18);
  - a right that has ended (refused two hours after its end);
  - a stand-in who passes on (NOT_PASSED_ON);
  - the RS7 wall (RS7_WALL, both ways);
  - pay to a manager (PAY_TO_MANAGER);
  - no answer to one's own ask, by decide and by PIN (OWN_REQUEST), with the stand-in pair as well (STAND_IN_PAIR).
- With ten faults planted, every one of the 8 checks went red, and so did the pay walk: 9 failed (`proof/T19/dw3_dw8_red.txt`, loadmaster #24931). The files were restored with `git checkout`. The planting scripts are described in that proof.

**4. Ten acts of 15,000 at once against a limit of 100,000: six pass.** Done [emulation].
- In `t19-checks`, ten voids of 15,000 are decided at the same moment: 6 got 200 and 4 got 409 LIMIT_REACHED.
- The limit uses add up to 90,000, and the 4 refused climbed to MANAGER.
- The lock is a Postgres advisory lock per person, key and business day (`common/auth/limits.ts`).

**5. Stopped while signed in on three devices: refused on each within 5 s.** Done [emulation]. In `t19-checks`, a waiter signs in three times and the manager stops them. All three get 401 on the next press, in under 5 s, and 0 sign-ins are left live.

**6. The 17 roles, before and after.** Done [emulation]. Made by `test/t19-roles-table.e2e-spec.ts` through `/api/rights/me`; the full lists are `proof/T19/roles_before.tsv` and `roles_after.tsv`.

| Role | Before | After | T19 keys | Other added | Removed |
|---|---|---|---|---|---|
| Owner | 326 | 350 | +15 | +9 (0e) | 0 |
| Manager | 322 | 337 | +15 | 0 | 0 |
| Accountant | 131 | 132 | +1 | 0 | 0 |
| Supervisor | 123 | 132 | +9 | 0 | 0 |
| Cashier | 61 | 63 | +2 | 0 | 0 |
| Waiter | 43 | 44 | +1 | 0 | 0 |
| Chef | 25 | 26 | +1 | 0 | 0 |
| Bartender | 25 | 26 | +1 | 0 | 0 |
| Stock Manager | 16 | 17 | +1 | 0 | 0 |
| Procurement | 4 | 5 | +1 | 0 | 0 |
| Event Manager | 17 | 18 | +1 | 0 | 0 |
| Host | 11 | 12 | +1 | 0 | 0 |
| Runner | 3 | 4 | +1 | 0 | 0 |
| Head Chef | 28 | 29 | +1 | 0 | 0 |
| Head Bartender | 27 | 28 | +1 | 0 | 0 |
| Store Manager | 17 | 18 | +1 | 0 | 0 |
| Auditor | 5 | 6 | +1 | 0 | 0 |

- The owner's 9 keys from 0e are the books' writing keys, `hms:read:*` and `pos:feedback:public:token:read`. With them the owner holds every key that has a row again (RS5, V3-100).
- V3-101 changes no role (T19-D25).
- The test also checks R14 and the RS7 wall: the manager has no `pos:hr:compensation:read`, and the floor roles have no accounting or procurement keys.

**7. Every route has a key, every key is in `rights.ts`, and the owner holds all but those with no row.** Done [emulation].
- `k4-keys-guard` passes in both full runs: T19 adds 15 keys, all in `packages/db/prisma/rights.ts`, plus one code check for `pos:perm:person:grant`.
- `t19-roles-table` shows the owner holding every key with a row; 8 keys have no row.

**8. The manager sees no pay anywhere.** Done [emulation].
- `test/t19-no-pay.e2e-spec.ts` plants two pay figures on a waiter: 7,345,678 and 7,345,671.
- As a control, it shows that the owner does see them.
- It then walks every GET route as the manager: 327 routes and 747 calls in the final second-order run (724 in the first), with each id route tried with the person, employee, profile, contract and branch ids and `?view=full` on HR routes. It found 0 pay (`proof/T19/dw8_walk.txt`).
- It also searches the outbox messages and the trail lines for either figure and finds none.
- Pages, files and exports: every page of the web reads its data through these GET routes, and files and exports are GET routes too, so the walk covers what any page could show. No screen changed in T19.
- The only routes skipped are the three open event streams (`/api/stream/metrics`, `stream/payments`, `stream/kds`), because a stream never ends a call. They carry no pay [code]:
  - metrics sends gross and net sales, the order count and open anomalies (`dashboards.service.ts` `getStreamMetrics`);
  - payments sends payment events;
  - kds sends kitchen tickets.
- With a fault planted, the walk found the pay on `/api/hr/contracts` (`dw8_walk_red.txt`).

**9. New migrations only, on an empty database and on a copy of the demo venue.** Done.
- Since base only 6 migrations were added, and none was changed (`git diff --name-status 708e0bdd -- packages/db/prisma/migrations` shows 6 A).
- On an empty database all 106 apply (`proof/T19/dw9_empty_db.txt`).
- On `nimbus_event_t19_democopy`, the copy of the demo venue made at `708e0bdd` before this run, the 6 T19 migrations apply (`dw9_demo_copy.txt`).

**10. API e2e in both orders 0 failed; browser 137 of 137 or better; `pnpm verify` and `verify:web` green.** The API, verify and verify:web parts are done. The browser part is not met (136 of 137) and is settled by T19-D33 [emulation]. The API code in all runs below is that of `e950be18`; nothing under `apps/api/src` changed after it.
- The browser runs were made at `0e8bfe6e` (it adds only `tools/` and `reports/`), with the API built at `e950be18`.
- The second order ran from a tree that also held the new test file `t19-probe-timing.e2e-spec.ts`, committed in `6d7c1073`.
- `ccr ci` (verify) is stamped on the final commit.
- **API e2e, first order:** 1,755 passed, 0 failed, 11 skipped; 136 suites passed, 5 skipped (loadmaster #24982, `proof/T19/e2e_full_order1.txt`).
- **API e2e, second order (Jest's own order):** 1,756 passed, 0 failed, 11 skipped; 137 suites passed, 5 skipped (loadmaster #25000, `proof/T19/e2e_full_order2.txt`). This run includes the timing probe.
  - An earlier try (#24983) failed only t13-printing. Its first "add an item" hit Prisma's 5 s transaction limit at 9.1 s while the machine was overloaded, and the other 5 failures in that suite followed from it (`e2e_full_order2_first_try_load.txt`).
  - T19 does not touch `orders.service.ts`. Run alone, the suite passed 7 of 7 (`e2e_order2_t13printing_alone.txt`), and the whole order then passed on a fresh database.
- **Unit tests:** 1,303 of 1,303 passed (#24984).
- **Typecheck and build:** passed (#24974, #24976).
- **Browser suites, parts A to E:** 136 of 137 on the final build (loadmaster #24977; `proof/T19/browser_runs/t19-run1-*.txt`; part B again in `t19b-run1-B.txt`; the blank screenshots are kept beside them as `flake-store-*.png`, which `.gitignore` keeps out of git). Part A 86 passed (12 skipped), B 19 of 20, C 8, D 13, E 10.
  - The one red test is t8 `store.spec.ts`. Its controls check ran on a blank page, before the screen had drawn. It failed at a different step in each of three runs (#24954, #24977, #24991), and 4 of 4 when run alone (#25008).
  - Measured in the browser: the screen draws 100 to 240 ms after `goto`, once two `/auth/me` calls (18 to 55 ms each) and the store's data have answered. The test measures right after `goto` with nothing waiting for the screen (`store_reload_timing.txt`).
  - The race was always in the test, but T19 tips it: every `/auth/me` now reads rights live, which Done-when 5 needs.
  - Settled by **T19-D33**, the cause attributed to T19's live reads meeting a test with no wait. The follow-up is a wait in the web test, and optionally batching the resolver's reads.
  - The till test that T19 did break is mended (D32) and passes.
- **`pnpm verify`:** green through `ccr ci`: check-secrets, check-repo, check-event, check-register and build-schema `--check`. check-register now names T19's three new sums with their reasons (the limits, "May I?", and refund shares).
- **`verify:web`:** green (#24985): web lint, web typecheck, check-ui and check-web-reach.

**11. `reports/T19_CONNECTIONS.md`.** Done. It has a row for each new record (roles a business owns, roles with dates, extras and removals, stand-ins, limit uses, drawer counts, the rights log) and each new act. Each row says what it changes, who is told, where they see it, which report it lands in, or the run that brings it (screens are S1, S3 and T22; the day's close is T21).

## Found by the full run and fixed (commit `ea316917`)

- **T19-D29.** An onboarding invitation is pinned to the business's first branch. Under D8 an inviter from another branch held nothing there, so the check refused them. `covers-target` now reads the inviter's rights at each branch where they are an active member.
- **T19-D30.** T17's nightly comparison set the figure, which since 0a counts a day's open bills, against the day-tax, which counts paid bills only. It now compares the day-tax with the paid part of the figure, and takes the day's tax from paid rows only.
- **T19-D31.** Two older tests follow 0a and 0d: the register test, and t16a's change-log test, which now reads the one named list of tables that write no change-log line.

Found by the browser run and fixed (commit `e950be18`):
- **T19-D32.** In the t8 till suite a second supervisor signs a till difference by typing a PIN on the cashier's terminal. She had no shift and no live sign-in, so D17 refused her with NOT_ON_SHIFT. A PIN typed on this branch's terminal now counts as being here (RS46). From Approvals the check stands.
  - A new test in `t19-checks` covers it. It went red with the line taken out (`proof/T19/d32_red.txt`) and green after (`d32_green.txt`).
- The full unit run found four spec files still stubbing the old resolver's single `userRole` read. They now mock the resolver's answer; the resolver itself is tested by the t19 e2e suites.

## Left out, and why

Listed in `reports/T19_PROGRESS.md` under "Left out":
- Screens: S1, S3 and T22.
- Leave and shift swaps are not yet in the one way to ask.
- RS47 and the Me feed are not built.
- The prompt's own "Not in it" list: passkeys (T20), the day's states (T21), mirror and review (T33), several branches (T50), WhatsApp and push.

## Commits

```
ee8b9d04 feat(t19): part 0, five repairs red first; the records of parts 1 to 6
b8091a85 feat(t19): part 1, the one resolver answers every request
0645338c test(t19): part 0, T17's five places attacked, three tests each (15 held)
3999ad5d feat(t19): parts 2 to 9, grants, stand-ins, limits, one way to ask, the drawer, stop, May I, open tonight
bd416480 test(t19): real case 3 runs, pay walk, formatting; connections and decisions D15 to D28
d1f46725 test(t19): Done-when 3 and 8 seen red on ten planted faults; the walk skips only the streams
ea316917 fix(t19): found by the full run, covers-target across the actor's branches, the comparison with day-tax after 0a
e950be18 fix(t19): a PIN typed at the asker's terminal counts as on shift (D32); unit mocks follow the one resolver
0e8bfe6e chore(t19): check-register names the three new sums with their reason (limits, May I, refund shares)
6d7c1073 docs(t19): report, decision D33, timing probe, proofs of the final runs
(then)   two report-only commits: the screenshots note, and this list
```

## Where a second reader should attack first

1. `apps/api/src/common/auth/rights-here.ts`. This is the one resolver every request reads. Check:
   - roles with no org, and the business's own versions of shipped roles;
   - first and last days;
   - removals;
   - stand-ins, and what a stand-in may not carry.
2. `apps/api/src/modules/approval-requests/approval-requests.service.ts`: who may answer, the route and acting alone. Check:
   - "on shift" (T19-D17: a sign-in in the last 10 minutes counts);
   - S-16 by the till's `openedAt`;
   - the climb to the stand-in;
   - the two limits taken together.
3. `apps/api/src/common/auth/limits.ts`. Check the advisory lock key, the business day, and that limit uses are only ever added (T19-D20).
4. `apps/api/src/modules/tills/drawer.service.ts`, the take-over. Check that the old till closes with its own difference, the new one opens at the counted float, and the expected figure is never in the answer.
5. `apps/api/src/common/auth/covers-target.ts` and `rights/people.service.ts`, stop and hand-over. Check:
   - the inviter's rights read across their branches (D29);
   - every sign-in revoked;
   - bills, asks and tills handed to the supervisor;
   - the jwt strategy refusing on the next press.

## Rollback

Go back to `708e0bdd`: `git revert` the T19 commits (`git revert 708e0bdd..HEAD`). The six migrations only add tables, columns, rows and keys; nothing existing is dropped or rewritten. The base code runs on a database that has them.
