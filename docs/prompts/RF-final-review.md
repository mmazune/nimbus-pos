# RF — The second reader: a review of the money, rights and stock work before anything is merged

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you, except that you write no product code.
Skills: `build-start`, `data-money`, `slow-qa`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` as files (`git show rebuild/main:<path>` before your merge): they are not installed on this Mac. Walk three acts from your findings through every place they should show: a void, a refund and a stock issue.
Folder: `~/Code/nimbus-rf`. Branch: `git switch -c rf/final-review t13/engines-4`, then `git merge --no-edit t11/touch-2` and `git merge --no-edit t12/back-office-2`. A trial showed two conflicts, in `.loadmaster.toml` (keep every task from both sides) and `design/screens/SCREENS-2.md` (keep every row; where both have a row, the status that is further along). You review the code as it will be merged.
You own: `docs/reviews/final-review.md`, new probe tests named `rf-*.e2e-spec.ts` under `apps/api/test/` and `apps/web/e2e/rf/**`, tasks you add to `.loadmaster.toml`, `reports/**`.
You never touch: any other file. A fault you find is written down for track T15 (API) or track T14 (screens), which read your file before each of their phases.

**Before anything else (added 26 Dec 2026):** if the folder is missing, or `git rev-parse` does not give `53d4bf6d` for `t11/touch-2`, `96326de2` for `t12/back-office-2` and `a94ea307` for `t13/engines-4`, write that in your report and stop. Then, once your branch exists, merge the clean-up, which is on `rebuild/main` since 26 Dec: `git merge --no-edit rebuild/main`. A trial on 26 Dec gave conflicts of one kind only: K12 changed comments in files your side deleted or rewrote. Settle them so: a file your side deleted stays deleted; in the three back-office files (`ManagerSettingsScreen.tsx`, `ManagerSettingsSectionCard.tsx`, `ManagerEmployeeStatusAction.tsx`) keep your side; `package.json` keeps both `verify:web` and `check:repo`; `.loadmaster.toml` keeps every task. After that merge, take the old proof pictures out of git and keep them on disk: `git rm -rq --cached -- ':(glob)reports/proof/**/*.png'`, then `git rm -q reports/proof/T13/phase0_baseline_default_e2e_jest_order.txt` (2.1 MB; it stays readable on `t13/engines-4`), commit, and see `pnpm check:repo` green. Your own pictures stay on disk only; the clean-up ignores them. `docs/direction/keep-park-remove.md` says what must stay; it replaces `docs/reviews/c1-cleanup-plan.md`. The direction is `docs/direction/v3/00_DIRECTION.md`.

## Why

"Building on a structure that is dependable." (Moses, 25 Nov 2026). Twice now a track reviewed work and then fixed its own findings in the same session (T9 for T6, T13 for T9 and for its own phases). Each said so and asked for a second reader before merge. You are that reader. You built none of this.

## Do this, in order

1. **Push a first version of `docs/reviews/final-review.md` within 90 minutes** (verdict so far, findings so far), and update it after each step. T14 and T15 are waiting on it.
2. **The second read of T9 and T13.** Read `reports/T9_REPORT.md`, `reports/T13_REPORT.md`, `docs/reviews/t6-engines-2.md` and `docs/reviews/t9-engines-3.md`. Then the diffs: every `fix(rt6f)`, `fix(rt9f)` and `fix(t13-review)` commit against the finding it claims to close; T9 phases 1, 2, 4 and 5; T13 phases 1 to 4 (`git diff t9/engines-3...t13/engines-4`). Judge the code, not the reports.
3. **Probe what matters most,** each as a kept test: money (refunds against payments, partial and repeated; tips and service charge in the till's expected cash, decision F12; pending mobile money settled, changed and replayed; walk-out; a payment after day close, decision D1; any float or rounding in the money path; every report total against the events it sums, to the shilling); rights (every request-for-approval path including double taps, stale requests and a request answered after its order changed; the PIN on the asking device; the climb; every endpoint added in T13 against `docs/direction/rights-matrix.json`); stock (sends, voids "not made", remakes, take-outs, requests, receipts and counts racing each other; block mode and "We have it"); the one number allocator under load; replay with an Idempotency-Key after a timeout, after a refusal, and after a partial failure; who may print and reprint what.
4. **The screens' money work.** T11's money-exception sheets, its badge counting, and its decisions 32 (a lost Refund tap) and 35 (the menu case that fails 2 runs in 10): run the touch flows in the browser on the demo venue, and find the causes of 32 and 35 or narrow them as far as you can.
5. For every finding: blocker, should-fix or note; file and line; the probe that shows it; the smallest fix; and which track owns the fix (T15 for `apps/api` and `packages/db`, T14 for `apps/web`).

## Done when

1. `docs/reviews/final-review.md` is pushed, its first line a verdict (**pass**, **pass with should-fix**, **blockers**), and its first version went out within 90 minutes.
2. Steps 2 to 4 each have probes, listed with their results.
3. Decisions 32 and 35 each have a cause, or a written account of what was ruled out.
4. No product file changed (`git diff --stat` from your last merge commit shows only your files).
