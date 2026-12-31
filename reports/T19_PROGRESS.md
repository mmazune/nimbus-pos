Skills loaded first: build-start, data-money, slow-qa, pipeline. Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md. Not listed here: none missing.

# T19 progress

Model: Opus 5.5 (claude-opus-5-5). Branch `t19/rights` from `708e0bdd`.

| Item | State | Proof |
|---|---|---|
| Preflight | T17 report present; demo copy `nimbus_event_t19_democopy` loaded at `708e0bdd`; baseline e2e run from a checkout of the base commit | `proof/T19/baseline_e2e.txt` |
| Part 0 a–e | red at base (9 of 9 failed, each for its own reason), green on T19 (9 of 9) | `proof/T19/part0_red.txt`, `part0_green.txt`, `part0a_saturdays_{red,green}.json` |
| Records for parts 1–6 | schema and migrations written (roles a business owns, roles with dates, extras and removals, stand-ins, limits used, drawer counts, the rights log) | migrations `20270101*` |
| Part 0: T17's five places attacked | done: 15 attacks, three per place, all held | `proof/T19/part0_attacks.txt` |
| Part 1: one resolver | done: `rightsHere`, read by JwtStrategy on every request | `test/t19-part1*`, roles table |
| Parts 2–9 | done: grants and removals, stand-ins, limits, one way to ask, the drawer, stop, May I, open tonight | `t19-real-case`, `t19-checks`, `t19-roles-table`, `t19-no-pay` |
| Done-when 1 | three runs in a row green | `proof/T19/dw1_real_case_3runs.txt` |
| Done-when 3 and 8 red | ten planted faults, 9 tests red (every Done-when 3 check, and the walk) | `proof/T19/dw3_dw8_red.txt`, `dw8_walk_red.txt` |
| Done-when 9 | empty database 106 migrations; demo copy 6 T19 migrations | `proof/T19/dw9_empty_db.txt`, `dw9_demo_copy.txt` |
| Full e2e, first run | 1,747 passed, 7 failed in 5 suites; fixed as T19-D29 to D31 | commit `ea316917` |
| Full e2e, both orders; browser; verify | see `reports/T19_REPORT.md` | |

## Decisions taken

T19-D1 to T19-D6 are in `reports/T19_READ_BACK.md`. Since then:

- **T19-D2, revised.** A business's own version of a shipped role is made when the business first changes it (rename, change, put away), not by the migration for every business. `roles.replaces_id` names the shipped role it stands for: whoever holds the shipped role in that business holds its version. A copy made as a new role carries `made_from_id`. So no existing user_role or membership is repointed, and a business that changes nothing reads the shipped roles as before.
- **T19-D7.** The five places to attack first are T17's: the register's sources, the kept totals, the clock, the outbox, and the account doors with the trail fence.
- **T19-D8.** A role with no organisation counts only at a branch where the person's membership is ACTIVE (the branch guard already refuses a branch without one). The migration stamps each such row with its organisation from the person's memberships, adds a row for each further organisation, and leaves the rest, which count nowhere; the migration's notice gives the three counts.
- **T19-D9.** 0a: "open" means no CLOSED `business_days` row for the bill's branch and day. While open, a bill not CLOSED, not VOIDED and not merged counts by its sent, unvoided lines (BILL by their sum, not its total). Every source row carries `paid`; a summed answer carries `notPaidYet`. `tax.day` is paid-only (as `GET /money/day-tax`), read from rows on every day.
- **T19-D10.** 0b: a bill voided after it was paid stays sold on its own day (LINE and BILL count it, and day-tax's sold); its money back is a refund on the day it was handed back, shared over its lines with their tax. Before, the register took it off twice (the bill left the sales and the refund came off too): seen red in `part0_red.txt`.
- **T19-D11.** The backfill shares each line-less refund by its lines' value without first taking off earlier refunds on the same bill (the API does take them off). The function `t19_share_lineless_refunds()` stays, so a test proves it. On the demo copy there were 0 refunds, so 0 were filled in.
- **T19-D12.** 0c: the beat passes its wall-clock start to the handler (`JobCtx.wallAtNow`); a claim and an outbox lock use beat time + wall time spent so far.
- **T19-D13.** 0e: the owner's books writes are marked by one interceptor over every route whose key is a books writing key (`OWNER_ACTED_ALONE` on the trail, `ownerActedAlone: true` on the answer) when the writer holds the owner's role and not the accountant's.
- **T19-D14.** Found on the way: T17's four records (DayFlag, DayTotal, DayTotalBuild, MeasureCheck) had no line in `record-owners.mjs`; `check-owners.mjs` is not in `verify`, so nothing caught it. Added.
- **T19-D15.** A request with no branch header reads live too: the person's roles inside their dates, not put away, minus removals at the session's branch; a stopped employee gets nothing. Before, the unscoped path kept the token's rights until it ran out.
- **T19-D16.** A past day that was never closed stays open: its open tables count, with "not paid yet" (attacked in `t19-attack-t17`, 2a).
- **T19-D17 (settles `04` open item 32 for P3).** "On shift" means a shift open here in the person's name, a clock-in with no clock-out, or, until shift records are kept everywhere (labour level 0), a live sign-in at this branch used in the last 10 minutes (RS46: "active at that Branch in the last 10 minutes"). It applies to answering till kinds (refund, till difference, void, discount); the owner is on shift wherever he is (RS5). The older suites answer from devices signed in a moment before, so they pass unchanged.
- **T19-D18.** An owner may step down from her own Owner role; the last owner may not (RS27, `LAST_OWNER`). Every other change to one's own roles stays refused (RS15). Without it the last-owner check sat behind the level rule (nobody is above an owner) and could never be reached.
- **T19-D19.** The act-alone key `pos:approvals:act-alone` is held by owner, manager and supervisor; only someone holding a till may use it (V3-62), after the climb minutes, up to the evening act-alone limit (50,000), and the act names nobody as deciding (`acted_alone`, `decided_by_id` empty).
- **T19-D20.** Limit uses are append-only: a cancelled or reversed act does not give its amount back. Ten small acts therefore count as one large one, and two at once are serialised by an advisory lock per branch, person, code and business day.
- **T19-D21.** A GRANT ask (a right that needs a second person) is at manager level, and "on shift" does not apply to it (it is not a till kind): the second person may answer from home.
- **T19-D22.** Taking a right away from a role deletes its `role_permissions` row (a join row, not a business record) and writes a `ROLE_CHANGED` line with before and after; the role and its history stay.
- **T19-D23.** Hand-over on stop: open bills move to the supervisor on shift (else a manager on shift, else whoever stopped the person); asks the person made keep their asker and are marked `handedToId`, so the taker cannot answer them; asks climbed to the person move to the taker; a till is marked `handedToId` and is taken over by a count (part 6), never moved by itself.
- **T19-D24.** The real case's Sunday extra right is `pos:menu:write` (a supervisor lacks it by role since T16A); the manager's stand-in is an Event Manager (level 3) set by the owner. "Away" in the test is no shift, no clock-in and no use of a sign-in in the last 10 minutes.
- **T19-D25.** Done-when 6: T19's 15 new keys are the only change to any role but the owner's (0e: every key with a row). V3-101 changes no role: the books' writing keys reach a manager only as a grant with a second person. `proof/T19/roles_diff.txt`.
- **T19-D26.** A safe drop above 20,000 goes through the drawer's cash move with a second PIN (S-12); 20,000 and below stays as built.
- **T19-D27.** A take-over or a check off by more than 5,000 needs a reason and opens a TILL_VARIANCE ask at manager level (S-14); the count's answer never carries expected or difference (S-13).
- **T19-D29.** Found by the full run: an onboarding invitation is pinned to the business's first branch, which need not be the inviter's. Under D8 the inviter held nothing there, so every invitation by a manager of another branch was refused (`TARGET_HOLDS_MORE_RIGHTS`). `covers-target` now reads the actor's rights at every branch of the business where they are an active member, and the target's at the branch the account is for.
- **T19-D30.** Found by the full run: T17's nightly comparison set the figure of sales charged (which, by 0a, counts the open bills of a day still open) against the day-tax (paid bills only, D9), and summed every row of the day's tax although that figure is paid-only. It now compares the day-tax with the figure less "not paid yet", sums a paid-only term's paid rows, and does not hold a paid-only term against a kept total it never reads.
- **T19-D31.** T17's register test changes in two places, both by 0a: the day-tax equals sales charged less what is not paid yet; and a day closed with a bill still open moves the figures that counted it, each of which is told (T17-D24), while nothing paid moves. t16a's change-log test reads the one named list (0d) as l1-part0 already did.
- **T19-D32.** Found by the browser run (t8 till: the second supervisor signs a till difference with her PIN on the cashier's terminal). A PIN typed on this branch's terminal, beside the person who asked, is that person here now (RS46: active at that branch), so the on-shift check of D17 is met by the PIN itself. The PIN is matched in this branch only, five tries per ask and per device as before. From Approvals the check stands. Seen red with the line taken out (`proof/T19/d32_red.txt`), green after (`d32_green.txt`).
- **T19-D33 (Done-when 10, browser).** Three runs of part B on the final API build each gave 19 of 20. The one red test is t8 `store.spec.ts`: its "controls hit-tested" check went 0 at a different step each time (Requests at 390, then Count at 1280 twice).
  - The screenshot each time is a blank page (`proof/T19/browser_runs/flake-store-requests-390-blank.png` and `flake-store-count-1280-blank.png`, kept in the worktree; proof images are not committed, per `.gitignore`). The store shell draws nothing until the web's sign-in boot answers.
  - It is not load alone. Run by itself, twice at both sizes, the spec fails 4 of 4 (loadmaster #25008), and no earlier part-B run in `reports/proof/T14/suites` shows it.
  - What happens, measured in the browser on the stack (`proof/T19/browser_runs/store_reload_timing.txt`):
    - every call answers 200, and the screen does draw;
    - after `goto` it waits for `/auth/me` twice, one after the other (18 to 55 ms each over HTTP), then the requests list and the stock levels;
    - it is drawn 100 to 240 ms after `goto`.
  - The test measures right after `goto` and a screenshot, with nothing waiting for the screen; the wait for "Reading the requests…" is met at once on a blank page.
  - So the race was always in the test. T19 tips it, because every `/auth/me` now reads rights live through the one resolver (T19-D3, D15): about six small reads where the old code made one. In-process that costs p50 11.2 ms and p95 23.7 ms (`proof/T19/resolver_timing.txt`).
  - Live reads are what Done-when 5 needs (refused within 5 s), so they stay.
  - Settled: 136 of 137, the cause attributed as above.
  - Follow-ups:
    - the web suite waits for the shell to draw before hit-testing (`apps/web/e2e`, outside T19's folders);
    - optionally, the resolver batches its reads into two round trips.
  - The till suite that T19 did break is mended (D32) and passes.
- **T19-D28.** The full e2e of b8091a85 was started while later parts were being written in the same folder, and compiled half-written files: its output is void and is not a proof. Full runs are made only on a committed tree.

## Left out, and why

- Screens: T19 adds API answers only. The rights screens, the stand-in screen and the open-tonight page are drawn by later runs (`04` §8, T21); where no screen exists the API answer is the only place, as `T19_CONNECTIONS.md` says per row.
- Leave and shift swaps keep their own routes; they are not yet asks in the one list (they need their effects registered; listed for the HR run).
- "Was this you?" (RS47) and the approver's Me feed within 5 seconds are not built (no feed exists yet).
