# T14 read-back

**Written late.** The run's rules ask for this file before the work. It was not written then: the scope, the plan and the RF answers were kept in `T14_PROGRESS.md` and `T14_GAPS.md`. This file was written on 27 Dec 2026 (00:30 EAT), at the end, from the prompt as read, so the record is complete. See decision 31 in the report.

## What T14 is asked to do

`docs/prompts/T14-screens-final.md` (read with `git show rebuild/main:`), under `LONG-RUN-RULES.md` and `LOCAL-RUN.md`.

1. One branch that works: merge t12/back-office-2 and t13/engines-4 onto t11/touch-2 (then the clean-up from rebuild/main); every browser suite from T1 to T12 passes three runs against T13's API on the demo venue.
2. Asking for permission on screen: where `allowedActions` says REQUEST_*, the waiter or cashier asks (void a sent line with reason and "was it made?", discount); the supervisor's PIN on the asking device or Approvals; stale requests said; the asker told; Team shows who is on shift now.
3. Printing: Print bill and Print receipt; "Bill changed" and version 2 after a new round; the print queue per station with status, retry and print again; the venue header from settings; with no printer the bill opens as a page.
4. A dropped connection: an Idempotency-Key on every send, pay and void; held orders kept on the terminal, tiles marked Held, sent once when the line is back; a pay answer that was lost is never taken twice; offline sign-in left out and listed.
5. Every screen to the mark: the 4 touch screens of T11 decision 28, the 25 back-office screens of T12 D18, and the new screens; a fresh reviewer, up to three rounds, 20 of 24; under 20 settled by a numbered decision.
6. "A whole night at Tapas Downtown" in the browser on the demo venue, three runs in a row.

## Owned and not owned

Owned: `apps/web/**`, `reports/**`, the Status cells of `design/screens/SCREENS.md` and `SCREENS-2.md`, T14 tasks in `.loadmaster.toml`. Never touched: `apps/api/**`, `packages/db/**`, `design/screens/html|png|kit.css`, `docs/reviews/**`. What the API cannot do is listed for T15, never faked.

## Done when (as the prompt words it)

1. The merges are done, conflicts listed; every earlier browser suite passes, three runs.
2. Every RF finding owned by T14 is fixed with its probe passing, or answered.
3. Requests for approval, Team, printing and held orders work as drawn, each beside its drawing in `reports/proof/T14/`.
4. Every screen in phase 5 scores 20 or more, or is settled by a numbered decision.
5. "A whole night at Tapas Downtown" passes three runs in a row.
6. Rule 10 holds at every size; `pnpm verify:web` and the web build are green.
7. `git diff --stat` from the last merge commit stays inside what T14 owns.

## How it is run

Web on 3100, API on 4100, each browser run on a fresh demo venue (`nimbus_event_t8_*` / `nimbus_event_t14_*`, dropped by the stack). Every check through loadmaster; Playwright Chromium only. One push to create the branch, one at the end.
