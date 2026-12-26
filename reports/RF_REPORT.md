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

BROWSER-RESULTS

### 4. No product file changed

`git diff --name-only a19bc170..HEAD`, with every RF path filtered out, prints nothing [live]. What remains:

- `docs/reviews/final-review.md`;
- `apps/api/test/rf-{momo,money,rights,stock}.e2e-spec.ts`;
- `apps/web/e2e/rf/{decision32.spec.ts,decision35.spec.ts,stack.sh,web.sh}`;
- `.loadmaster.toml`, where the diff only adds lines: `[resources.rf-api-4200]`, `[tasks.rf-web-rebuild]`, `[tasks.rf-web-stop]`, `[tasks.rf-browser]`;
- `reports/**`.

The 853 deletions under `reports/proof/` (commit `63f7fa41`) are the proof pictures and T13's baseline text taken out of git to keep `check:repo` light. They fall under `reports/**`, which RF owns.

The test runs rewrote two proof files of other tracks (`reports/proof/T5/phase2-menu-measured.json`, `reports/proof/T6/phase2_rights_walk.txt`). Both were put back with `git checkout` before commit, so they are not in the diff.

## Red probes (RF-D4)

A probe states the correct behaviour. A red probe is therefore a finding, not a broken test, and it stays red until T15 or T14 fix the code. Every red probe is listed in the review with its output file and its finding. This settles rule 12's "own e2e green" (rule 21: the truth wins).

## Decisions taken

RF-D1 to RF-D7 are in `reports/RF_PROGRESS.md`.

## Definition of Done (slow-qa), answered for a review track

- Acceptance tests: the probes are the acceptance tests for T15/T14's fixes, and each was seen red. Green probes have in-test controls.
- Lint, typecheck, test and build on HEAD: typecheck and build green; unit 1,340/1,340; e2e red only on probes and S22 (above). Lint: RF changed only test files; `api-eslint` was not run on them (not a gate for test specs here).
- Driven end to end as the real role: the API probes sign in as the fictional cast's roles (waiter, cashier, chef, manager) [live]. The browser runs are described under decisions 32 and 35.
- Screenshots of every screen at every width, the fresh look review and `last-run.json`: **not done; out of scope.** RF changes no screen. The slow-qa finish gate is answered with `.claude/qa/blocked.md` rather than a false pass (reported to the router as `re57cdfa2`).
- Every claim is graded in the review.

## Clean-up

- Databases dropped at the end: `nimbus_event_rf_a`, `nimbus_event_rf_b`, and any `nimbus_event_rf_<hex>` left by `stack.sh`. The listing is under "Final state" below.
- Processes: `rf-web-stop` stopped the web server RF started on :3200; `stack.sh` stops its own API on :4200 on exit. The port check is under "Final state".

## Final state

FINAL-STATE

## You need to

- Read the verdict and the four blockers in `docs/reviews/final-review.md`, and hand B1–B4, S1–S9, S15, S16, S18–S22 to T15 and S10–S14, S17 to T14.
- Merge nothing from t13/t11/t12 until B1–B4 are fixed and their probes turn green.
