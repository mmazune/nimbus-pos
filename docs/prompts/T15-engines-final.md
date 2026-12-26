# T15 — Engines final: the second reader's fixes, the last API gaps, clean-up, and ready to deploy

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Skills: `build-start`, `data-money`, `pipeline` (for phase 3), `slow-qa`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` as files (`git show rebuild/main:<path>` before your merge): they are not installed on this Mac. Use the small mode of the second one for the secrets and reset-token phase.
Folder: `~/Code/nimbus-t15`. Branch: `git switch -c t15/engines-final` from `t13/engines-4`.
You own: `apps/api/**` with every test file, `packages/db/**`, `tools/**`, `.loadmaster.toml`, new `deploy/**`, `docs/deploy/**`, `docs/reviews/c1-cleanup-plan.md`, `reports/**`. Every change to an existing answer is additive unless a review finding requires otherwise; say so when it does.
You never touch: `apps/web/**`, `design/**`, `docs/reviews/final-review.md`.

**Before anything else (added 26 Dec 2026):** if the folder is missing, or `git rev-parse` does not give `53d4bf6d` for `t11/touch-2`, `96326de2` for `t12/back-office-2` and `a94ea307` for `t13/engines-4`, write that in your report and stop. Then, once your branch exists, merge the clean-up, which is on `rebuild/main` since 26 Dec: `git merge --no-edit rebuild/main`. A trial on 26 Dec gave one conflict, in `.loadmaster.toml`: keep every task from both sides. After that merge, take the old proof pictures out of git and keep them on disk: `git rm -rq --cached -- ':(glob)reports/proof/**/*.png'`, then `git rm -q reports/proof/T13/phase0_baseline_default_e2e_jest_order.txt` (2.1 MB; it stays readable on `t13/engines-4`), commit, and see `pnpm check:repo` green. Your own pictures stay on disk only; the clean-up ignores them. `docs/direction/keep-park-remove.md` says what must stay; it replaces `docs/reviews/c1-cleanup-plan.md`. The direction is `docs/direction/v3/00_DIRECTION.md`.

## Why

- "Remove junk code… building on a structure that is dependable." (Moses, 25 Nov 2026)
- "Redo the entire roadmap until deployment." (Moses, 25 Nov 2026)
- Owner's standing rule, 21 Aug 2026: Manager has every right except compensation (salary, bank details, date of birth, home address, emergency contacts).

## Before each phase

Read `git show rf/final-review:docs/reviews/final-review.md` if it exists. Fix every blocker and should-fix it gives to T15 before your next phase, each its own commit `fix(rf): …` with the reviewer's probe copied in and passing. A finding you disagree with is answered in your report.

## Phases

**1. The four gaps T11 found.** (a) Switching the whole venue's stock mode raises the sold-out alerts it should. (b) Happy-hour prices apply to servings too. (c) The open-item route takes a seat number. (d) Reservations read and store days in the branch's own time zone (Africa/Kampala), not UTC: a booking made at 01:30 for "today" lands on today. Each with a test. Then the payslip ruling (number it R29; R27 already means "the menu keeps its tree"), by the owner's August rule: a manager does not see payslip amounts (gross, net, deductions) or bank details; the owner and the payroll right do. Prove it as every role.

**2. The reach register, removing nothing.** Do not carry out `docs/reviews/c1-cleanup-plan.md`: it would delete branches, franchise, billing, events, alerts and rota code that direction v3 needs. Re-run its reach scripts on the code as it is now, and fill `docs/direction/keep-park-remove.md` with what you find: for each module its callers, its screens and its tests. No module is removed in this run. Remove the stale wording that calls the old back end "100%" from anything K12 left.

**2b. Secrets and reset tokens.** (a) Token signing by key pair with a key id, so a secret can be rotated without signing everyone out by surprise; a token signed with a retired key is refused. (b) Production refuses to start with `NIMBUS_EXPOSE_RESET_TOKENS` on, or with a sandbox payment key. (c) No answer from the API returns an invitation or reset token to the caller; until a mailer exists the token is spent on a venue till with the person present. (d) `lint` loses `--fix`. (e) A secret scan runs on every change. The owner rotates the real values; you never see them.

**3. Ready to deploy (D1 preparation, no deploying).** `deploy/`: a production Dockerfile for the API and a compose file for API, Postgres and Redis that a single server can run; the web app's build settings for Vercel. `docs/deploy/RUNBOOK.md`: every environment variable by name with what it is for (never a value), how to apply migrations, how to load a venue (the demo-venue loader as the model, never `db:seed`), `/api/health` answering 200 only when the database answers, a daily backup and a tested restore, how to roll back. Prove the image builds and the stack starts on this Mac with a throwaway database, the health check answers, and a backup restores into an empty database with the same row counts.

**4. The final engine run.** The default e2e run is 0 failed in both orders; every real case from E1 onwards passes three runs in a row; a contract test shows no existing answer lost a field except where a finding required it.

## Done when

1. Every RF finding owned by T15 is fixed with its probe passing, or answered.
2. The four gaps and R29 are fixed with tests.
3. The register is filled and no module was removed; phase 2b's five points each have a test that was red first.
4. The image builds, the stack starts, health answers 200 and 503 when the database is stopped, and a backup restores with matching counts; `RUNBOOK.md` names every variable and no value.
5. Phase 4's runs pass; API typecheck 0, build 0, unit tests 0 failed, `eslint` clean on changed files, `pnpm check:event` green.
6. The report lists anything a screen must change because of phases 1 and 2.
