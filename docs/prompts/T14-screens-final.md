# T14 — Screens final: one branch, the last features on screen, every screen to the mark

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Skills: `build-start`, `app-shell`, `app-kit`, `interaction-details`, `data-money`, `slow-qa`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` as files (`git show rebuild/main:<path>` before your merge): they are not installed on this Mac. Use the small mode of the second one for requests, held orders and printing on screen.
Folder: `~/Code/nimbus-t14`. Branch: `git switch -c t14/screens-final` from `t11/touch-2`, then `git merge --no-edit t12/back-office-2` and `git merge --no-edit t13/engines-4`. A trial showed two conflicts, in `.loadmaster.toml` (keep every task from both sides) and `design/screens/SCREENS-2.md` (keep every row; where both have a row, the status that is further along). The second merge was clean.
You own: all of `apps/web/**`, `reports/**`, the Status cells of `design/screens/SCREENS.md` and `SCREENS-2.md`, tasks you add to `.loadmaster.toml`. You are the only screens session in this run.
You never touch: `apps/api/**`, `packages/db/**` (track T15), `design/screens/html|png|kit.css`, `docs/reviews/**`.

**Before anything else (added 26 Dec 2026):** if the folder is missing, or `git rev-parse` does not give `53d4bf6d` for `t11/touch-2`, `96326de2` for `t12/back-office-2` and `a94ea307` for `t13/engines-4`, write that in your report and stop. Then, once your branch exists, merge the clean-up, which is on `rebuild/main` since 26 Dec: `git merge --no-edit rebuild/main`. A trial on 26 Dec gave conflicts of one kind only: K12 changed comments in files your side deleted or rewrote. Settle them so: a file your side deleted stays deleted; in the three back-office files (`ManagerSettingsScreen.tsx`, `ManagerSettingsSectionCard.tsx`, `ManagerEmployeeStatusAction.tsx`) keep your side; `package.json` keeps both `verify:web` and `check:repo`; `.loadmaster.toml` keeps every task. After that merge, take the old proof pictures out of git and keep them on disk: `git rm -rq --cached -- ':(glob)reports/proof/**/*.png'`, then `git rm -q reports/proof/T13/phase0_baseline_default_e2e_jest_order.txt` (2.1 MB; it stays readable on `t13/engines-4`), commit, and see `pnpm check:repo` green. Your own pictures stay on disk only; the clean-up ignores them. `docs/direction/keep-park-remove.md` says what must stay; it replaces `docs/reviews/c1-cleanup-plan.md`. The direction is `docs/direction/v3/00_DIRECTION.md`.

## Why

- "Even a waiter can print a bill actually." (Moses, 25 Nov 2026)
- "Supervisor… taps on the same table… void." (Moses, 25 Nov 2026)
- "By the time you're coding, they should look exactly the same as those pictures." (Moses, 26 Nov 2026)

The real case: T13 built what the screens were missing: a waiter's request for a void or a discount answered by a supervisor's PIN on the same device or from Approvals; who is on shift for Team; stock minimum and fill-to in the levels answer; printing of bills (with versions) and receipts as 80 mm HTML and PDF with a print queue per station; idempotency keys for send, pay and the rest; and new refusals (`DAY_CLOSED`, `PAYMENT_PENDING`, `REQUEST_STALE`). Endpoints are in `reports/T13_REPORT.md`. On screen: 4 touch screens stay under 20 of 24 (T11 decision 28) and 25 back-office screens score 16 to 19 (T12 decision D18).

## Before each phase

Read `git show rf/final-review:docs/reviews/final-review.md` if it exists. Fix every finding it gives to T14 before your next phase, one commit each `fix(rf): …`, with the probe passing.

## Phases

**1. One branch that works.** Do the merges. Every browser suite from T1 to T12 passes against T13's API on the demo venue; fix what T13's refusals and rules changed.

**2. Asking for permission, on screen.** Where `allowedActions` says "request", the waiter or cashier sees Ask instead of the action: void a sent line (with reason and "was it made?") and discount. The supervisor PIN pad opens on the asking device; the request also appears in Approvals and climbs; the asker sees the answer arrive; a stale request says so. Team shows who is on shift now.

**3. Printing.** Print bill (waiter, cashier, supervisor) and Print receipt, with "Bill changed" and version 2 after a new round; the print queue for a station with status, retry and print again; the venue header from settings; where no printer is set up, the bill opens as a page to print or save as PDF.

**4. A dropped connection.** To T7's drawings ("Not connected", held orders on the terminal, tiles marked Held): every send, pay and void carries an Idempotency-Key; when the line drops, the terminal keeps the order, marks it held, and sends it once when the line is back; a payment whose answer was lost is checked, never taken twice. Sign-in for someone who signed in on this terminal today keeps working while the line is down only if the API already allows it; otherwise it is left out and listed.

**5. Every screen to the mark.** The 4 touch screens of T11 decision 28 and the 25 back-office screens of T12 decision D18, plus every screen you build in phases 2 to 4: fix each named finding, then a fresh reviewer subagent re-scores against the page images and drawings, up to three rounds, 20 of 24 to pass. Under 20 after three rounds is a numbered decision naming what would lift it.

**6. The whole night, in the browser, on the demo venue,** three runs in a row, terminal sizes and phones as each role uses them: open with PINs and start shifts; a reservation seated at another table; orders sent in rounds with a held main fired; a dish runs out and goes grey; a waiter asks for a void and the supervisor answers by PIN; a bill printed, a round added, the bill printed again; a split bill paid in cash and by mobile money with one pending; the line dropped during a send and restored with one ticket; the kitchen store asks the main store and receives short; a staff meal and a spoiled kilo taken out; the till counted; the day closed with its loose ends; the owner reads the day report on a phone. One test file, **"A whole night at Tapas Downtown"**.

## Done when

1. The merges are done, conflicts listed; every earlier browser suite passes, three runs.
2. Every RF finding owned by T14 is fixed with its probe passing, or answered.
3. Requests for approval, Team, printing and held orders work as drawn, each beside its drawing in `reports/proof/T14/`.
4. Every screen in phase 5 scores 20 or more, or is settled by a numbered decision.
5. "A whole night at Tapas Downtown" passes three runs in a row.
6. Rule 10 holds at every size; `pnpm verify:web` and the web build are green.
7. `git diff --stat` from the last merge commit stays inside what you own.
