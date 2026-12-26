# RF report — the second reader (`rf/final-review`)

**Verdict: blockers.** Four blockers are shown red by kept probes [live]: B1 (mobile-money callback), B2 (seating move then "not made"), B3 (a booking cancelled twice), B4 (the drawer's expected cash). Ten should-fix findings are [live] as well. Full findings, owners and smallest fixes: `docs/reviews/final-review.md`.

RF wrote no product code. Tree reviewed: `t13/engines-4` + `t11/touch-2` + `t12/back-office-2` + `rebuild/main`, last merge `a19bc170`.

## Done when, line by line

### 1. `final-review.md` pushed, first line a verdict, first version within 90 minutes

- Started 16:45 EAT; v0 pushed 16:59 (14 minutes) [live: `git push` output in the session, and `origin/rf/final-review` carried `1e890085`].
- Second push 18:45 (`6eb52494`). The final push carries this report and review v3.
- The first line of `docs/reviews/final-review.md` is the verdict, **blockers** [live: `head -1`].

### 2. Steps 2–4 each have probes, listed with their results

| step | probes | result |
|---|---|---|
| 2. second read of T9 and T13 | 22 fix commits checked against their claims; T13's routes against the rights matrix; the three acts walked (`reports/RF_WALKS.md`) | table in the review [code]; the claims that could be run became step 3's probes |
| 3. money, rights, stock, allocator under load, Idempotency-Key replay, print rights | `apps/api/test/rf-money`, `rf-momo`, `rf-stock`, `rf-rights` (20 tests), run three times on `nimbus_event_rf_b` | run 1: 15 red, 5 green; runs 2 and 3: 16 red, 4 green [live]; per-test table in the review |
| 4. the screens' money work, decisions 32 and 35 | `apps/web/e2e/rf/decision35.spec.ts`, `decision32.spec.ts`, T5's `menu.spec.ts`, each ten times on the demo venue through `rf-browser` | see "Decisions 32 and 35" below |

The whole tree beside the probes, on `nimbus_event_rf_a` [live]: `api-typecheck`, `web-typecheck`, `check-event`, `check-ui`, `api-build`, `db-seed` exit 0; `api-unit` 1,340 of 1,340; `api-e2e` (every spec) 1,454 passed, 6 skipped, 17 failed. The 17 are the 16 red RF probes and T6's rights walk, which is finding S22.

### 3. Decisions 32 and 35 each have a cause, or an account of what was ruled out

The browser runs used a local production build on :3200 with RF's API on :4200, on the demo venue. They read Chromium 1234 from T14's cache (RF-D7). The first try (19:00–19:30) launched no browser at all: `reports/proof/RF/d35.txt`, `d32.txt` and `t5menu.txt` all say "Executable doesn't exist". So those runs test nothing and count for nothing.

- **Decision 35. Cause: another waiter's open order on T03.** T1's approvals spec opens a random Terrace table and leaves it open; T5's case later needs T03 as a different waiter, and then sees "This is …'s table" with no group tiles, so Grill is missing. `e2e/rf/decision35.spec.ts`: 40 of 40 passed, ten runs at four viewports (`d35_2.txt`) [emulation]. Every run showed the control (T03 free: Grill shown) and the fault (T03 held: the other-waiter card, no Grill). Ruled out: parallel workers, demo bookings, V06, the shift, the Food tab role.
  - T5's own case run ten times on one database ran 42 of its 80 tests (it is serial): 4 passed, 38 failed and 38 did not run, for a different reason: it leaves its order open, so the round count climbs (S23). Grill was never missing.
- **Decision 32. Cause: the supervisor's order screen mounts twice when opened with `?orderId=`, and the Refund sheet is local state of the first mount (S11).** `e2e/rf/decision32.spec.ts` (`d32_2.txt`) [emulation]:
  - two mounts in 80 of 80 runs;
  - the tap was lost in 1 of 80: the first run on the cold server, with no sheet even 4 s later. That the second mount threw the tap away is read in the code [code], not caught in the run;
  - with the floor's data slowed by 3 s, none of 40 was lost, so slow data is ruled out as the trigger.
  - Also ruled out: the sheet returning null, a double-tap guard, a replay or 409 (no request is sent on the tap), pointer interception.

### 4. No product file changed

`git diff --name-only a19bc170..HEAD`, with every RF path filtered out, prints nothing [live]. What remains:

- `docs/reviews/final-review.md`;
- `apps/api/test/rf-{momo,money,rights,stock}.e2e-spec.ts`;
- `apps/web/e2e/rf/{decision32.spec.ts,decision35.spec.ts,stack.sh,web.sh}`;
- `.loadmaster.toml`, where the diff only adds lines: `[resources.rf-api-4200]`, `[tasks.rf-web-rebuild]`, `[tasks.rf-web-stop]`, `[tasks.rf-browser]`;
- `reports/**`.

The 853 deletions under `reports/proof/` (commit `63f7fa41`) are the proof pictures and T13's baseline text taken out of git to keep `check:repo` light. They fall under `reports/**`, which RF owns.

The test runs rewrote two proof files of other tracks (`reports/proof/T5/phase2-menu-measured.json`, `reports/proof/T6/phase2_rights_walk.txt`). Both were put back with `git checkout`. The T5 file was rewritten a second time by the later browser run and slipped into `56d52194`; the next commit restores it from `a19bc170`. `git diff a19bc170..HEAD -- reports/proof/T5/phase2-menu-measured.json reports/proof/T6/phase2_rights_walk.txt` is empty [live].

## Red probes (RF-D4)

A probe states the correct behaviour. A red probe is therefore a finding, not a broken test, and it stays red until T15 or T14 fix the code. Every red probe is listed in the review with its output file and its finding. This settles rule 12's "own e2e green" (rule 21: the truth wins).

## Decisions taken

RF-D1 to RF-D8 are in `reports/RF_PROGRESS.md`. RF-D8: T11's sheets and badges were read, not driven, so S10, S12–S14 and S17 are [code]. Step 4's probes are the browser runs for decisions 32 and 35 and T5's case.

## Definition of Done (slow-qa), answered for a review track

- Acceptance tests: the probes are the acceptance tests for T15/T14's fixes, and each was seen red. Green probes have in-test controls.
- Lint, typecheck, test and build on HEAD: typecheck and build green; unit 1,340/1,340; e2e red only on probes and S22 (above). Lint: RF changed only test files; `api-eslint` was not run on them (not a gate for test specs here).
- Driven end to end as the real role: the API probes sign in as the fictional cast's roles (waiter, cashier, chef, manager) [live]. In the browser, a supervisor and two waiters signed in by PIN on the demo venue (decisions 32 and 35) [emulation].
- Screenshots of every screen at every width, the fresh look review and `last-run.json`: **not done; out of scope.** RF changes no screen. The slow-qa finish gate is answered with `.claude/qa/blocked.md` rather than a false pass (reported to the router as `re57cdfa2`).
- Every claim is graded in the review.

## Clean-up

- Databases dropped at the end: `nimbus_event_rf_a`, `nimbus_event_rf_b`, and any `nimbus_event_rf_<hex>` left by `stack.sh`. The listing is under "Final state" below.
- Processes: `rf-web-stop` stopped the web server RF started on :3200; `stack.sh` stops its own API on :4200 on exit. The port check is under "Final state".

## Final state

Checked 26 Dec 21:55 [live]:
- `nimbus_event_rf_a` and `nimbus_event_rf_b` are dropped. `pg_database` now holds no name like `nimbus_event_rf%`, so none of `stack.sh`'s `nimbus_event_rf_<hex>` databases is left either.
- `lsof` finds no listener on :3200 or :4200, and no `redis-rf` container is running.
- `rf-web-stop` passed at 21:53 (`reports/proof/RF/web_stop2.txt`).
- `check:repo` on `56d52194`: green, 2,925 files, exit 0 (`reports/proof/RF/check_repo_final.txt`). The only commit after it changes this report and adds that file.

## You need to

- Read the verdict and the four blockers in `docs/reviews/final-review.md`, and hand B1–B4, S1–S9, S15, S16, S18–S22 to T15 and S10–S14, S17, S23 to T14.
- Merge nothing from t13/t11/t12 until B1–B4 are fixed and their probes turn green.
