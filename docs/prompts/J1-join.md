# J1: one tree with everything built since November, and the whole night again

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Skills: `build-start`, `data-money`, `app-shell`, `app-kit`, `interaction-details`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` as a file.
Model: Opus. Size: 2 normal prompts, about four to five hours.
Folder: `~/Code/nimbus-j1` (new). Branch: `git switch -c j1/join` from `t14/screens-final` (`854764f9`).
Ports: web 3400, API 4400. Databases: `nimbus_event_j1_…`. Redis: 6304, container `redis-j1`. This is the only session running in this repository.
Ship policy: commit after every part, push only `j1/join`. You never merge into `rebuild/main`, and you never deploy.
You own: all of `apps/**`, `packages/**`, `reports/**`, `docs/direction/rights-matrix.json`, `docs/ARCHITECTURE.md`, the Status cells of `design/screens/SCREENS.md` and `SCREENS-2.md`, `.loadmaster.toml`, the root `package.json` scripts.
You never touch: `design/screens/html|png|kit.css`, `design/dashboards/**`, `docs/direction/v3/**`, `docs/prompts/**`, `docs/reviews/**`.

**Before anything else:** `git rev-parse` must give `854764f9` for `t14/screens-final`, `317d42b7` for `t15/engines-final` and `411db22d` for `rf/final-review`. If one differs, write that in your report and stop.

## Why

- "Now we're going to start building." (Moses, 26 Nov 2026) Six weeks of work sit on three branches that no one has run together. Nothing after this can be measured until there is one tree.
- "I don't want dead ends." (Moses, 26 Nov 2026) T15 closed the reset-token leak by removing the tokens from the answers. Three manager screens still read them, so on the joined tree a new person cannot be let in until those screens change.

The real case: Ruth, a manager, takes on a new cashier. On T15's API the answer says `acceptOn: 'TILL'`. On T14's screen there is an empty box where a token used to be.

## What the planner already checked (27 Dec 2026)

- A trial of the join: `t15/engines-final` into `t14/screens-final` conflicts in `.loadmaster.toml` and `package.json` only. `rf/final-review` then conflicts in the same two. No product file conflicts.
- T14 changed nothing under `apps/api` or `packages`. T15 changed nothing under `apps/web` or `design`. RF changed tests and reports only. T15's four `rf-*` probe files are the reviewer's own, byte for byte.
- No check has been run on the joined tree by anyone. That is your job.

## Phases

**1. The join.** Merge `t15/engines-final`, then `rf/final-review`, then `rebuild/main` (it holds newer documents and dashboards). Settle: `.loadmaster.toml` keeps every task from every side; `package.json` keeps every script (`verify:web`, `check:repo`, `check:secrets`, `verify`); where both sides have a script of one name, keep the one that checks more. Then on a fresh database: all migrations, the seed, API and web typecheck, both builds, all unit tests, `check:event`, `check:repo`, `check:secrets`, `check:ui`. Fix what the join itself broke before phase 2.

**2. The screens that T15's answers changed.** `reports/T15_REPORT.md` section 6 lists fourteen. Do each, with its words and its way forward:
- **Letting a person in, on the till.** Invitations and frontline onboarding lose the token box. The manager presses "Open on this till", hands the screen over, and the person types the password (`POST /api/onboarding/invitations/:id/accept-on-till`). `403 TARGET_HOLDS_MORE_RIGHTS` says that the Owner must open this one.
- **A new password, on the till.** After "Start reset", the same till step (`POST /api/hr/employees/:id/credential-reset/complete-on-till`). `409 NO_LIVE_RESET` says to start one first. The forgot-password page shows only the plain message and "Ask your manager at the till".
- No screen ever shows, stores or logs a token. Prove it: a search of `apps/web/src` for `invitationToken`, `setupToken` and `_devOnlyDeliveryPreview` finds nothing.
- **Refund to mobile money** asks for the network's reference (up to 64 characters). Then make S16 strict in the API: a mobile-money refund without a reference stays PENDING, shows in "Money to send back", and becomes COMPLETED when the reference is typed. Update the reviewer's B4 probe only in how it makes its refund, and say so.
- **A pending payment** has a way out for a manager: "Stop waiting for this payment" (`cancel-pending`), with a reason.
- **Rights by branch:** menus and buttons are built from `/api/auth/me` for the branch in use, never from the token.
- **Plain words** for the new refusals: `INTENT_ABOVE_BALANCE`, `MOMO_REFERENCE_USED`, `ITEM_ON_OPEN_COUNT`, `PO_ALREADY_RECEIVED`, `ANSWER_THE_REQUEST`, `JOB_TAKEN_BY_ANOTHER`, `IDEMPOTENCY_OUTCOME_UNKNOWN` ("We are not sure this went through. Look at the bill before you try again").
- Sales by waiter shows refunded and net. Waste shows what was lost between stores.

**3. What T14 asked the API for.** Each with a test that is red first:
- An `Idempotency-Key` on split, seating moves and refunds; the screens send it.
- A print job carries its bill number, version and total; the queue shows them.
- A second open order on an occupied table is refused, unless the person says it is a second bill.
- A reservation's day is the branch's business day, not the UTC day.
- `CreateRefundDto.amount` accepts a string, as every other money field does.
- "Used against sold" answers 0 kg of mince for burgers that sold: find whether the recipe or the report is wrong, and fix it.
- S22: a row for `pos:menu:availability:write` in the rights matrix with the five holders the seed gives, and rows for the two till routes. Nobody's rights change.
- S23: the menu case voids its own order when it ends, and passes ten times on one database.
- `docs/ARCHITECTURE.md` says how access tokens are signed now.

**4. Prove it.** On the joined tree, each on fresh databases:
- The full API e2e, both orders, 0 failed. The reviewer's 20 probes green, three runs.
- Every browser suite, three runs in a row.
- "A whole night at Tapas Downtown", three runs in a row, with three acts added: a new cashier let in on the till before the doors open; a mobile-money refund that waits for its reference; a mobile-money payment that never arrives and is stopped by the manager.
- The two cases that fail under heavy load (T15 D23): ten runs alone, and once more beside a web build. If "50 deliveries at once" fails, find out whether the extra query for the branch's rights is the cause, and read those rights inside the transaction that is already open if it is.
- Each screen you changed is scored by a fresh reader, 20 of 24 or more, beside its drawing. A screen with no drawing (the till password step) is drawn first, after `Set-Pin`, and listed for the owner.

## Not in it

The 28 screen sizes under 20 (they go to the next screens run). Deleting old pages (K3) and dead modules (K4). Any new report or dashboard. Any deploy. Any secret: Moses sets those himself, before staging.

## Done when

1. The three branches and `rebuild/main` are in `j1/join`, with every conflict listed, and nothing they held is missing (`git merge-base --is-ancestor` for each of the four).
2. Every gate in phase 1 is green on the last commit.
3. All fourteen lines of T15's section 6 are answered on screen, each with a browser test, and the token search finds nothing.
4. Every line of phase 3 is fixed with its test red first, or settled by a numbered decision.
5. Both API orders 0 failed; the reviewer's probes 20 of 20, three runs; the browser suites, three runs; the longer night, three runs.
6. The connection rows (from `connected-systems`) for a mobile-money refund and for letting a person in: where each is born, shown, counted, told and corrected.
7. `pnpm verify`, `pnpm verify:web` and the web build are green.

## Report

`reports/J1_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to if the merge into `rebuild/main` goes wrong. Then STOP.
