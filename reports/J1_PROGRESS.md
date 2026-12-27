Skills loaded first: build-start, data-money, app-shell, app-kit, interaction-details, slow-qa, pipeline (all from ~/.claude-x5/skills, loaded before any code was opened). `docs/skills/connected-systems/SKILL.md` read as a file. Not listed here: none missing. `draw-first` is not on the prompt's Skills line; it was loaded before the till-password drawings were made (phase 2).

# J1 progress

Branch `j1/join` from `t14/screens-final` (`854764f9`). Folder `~/Code/nimbus-j1`. Ports web 3400, API 4400.

## Where the work is

| Phase | State | Last commit |
|---|---|---|
| 0 preflight | done: 854764f9 / 317d42b7 / 411db22d all match | — |
| 1 the join | merges done (`81c8e98f`); gates green on the joined tree (`reports/proof/J1/phase1_gates.txt`: typecheck ×2, api-build, api-unit 1353/1353, check-event, check-repo, check-secrets, check-ui, check-secrets-test); web build and the rerun on the last commit come in phase 4 | bc591170 |
| 2 screens T15 changed | built, browser tests being written | |
| 3 what T14 asked of the API | red runs saved; fixes under way | |
| 4 prove it | not started | |

## Section 6 of T15's report, read as 14 lines (D4)

| # | Line | Screen / file | Test |
|---|---|---|---|
| 1 | Invitations: no token box; "Open on this till"; 403 `TARGET_HOLDS_MORE_RIGHTS` | `screens/manager/InvitationsScreen.tsx` + `TillPasswordStep.tsx` at `/manager/staff/invitations` | `e2e/j1/section6.spec.ts` |
| 2 | Staff, password login: start reset, then the till step; 409 `NO_LIVE_RESET`. Frontline PIN: "Open on this till" (no code on screen) | `screens/manager/StaffScreen.tsx` (`PasswordAccess`, the hand-over card), `lib/auth/pin-handover.ts`, `screens/lock/SetPinScreen.tsx` | same |
| 3 | Forgot password: the plain message and "Ask your manager at the till" | `screens/backoffice/ForgotPasswordScreen.tsx` at `/owner/forgot-password`, linked from Sign-In | same |
| 4 | Refund sheet asks for the mobile-money reference; S16 strict; Money to send back | Receipts `RefundSheet`, `MoneyToSendBack.tsx`; API refunds | same + `apps/api/test/j1-join.e2e-spec.ts` |
| 5 | Sales by waiter: refunded and net | `screens/backoffice/report-book.ts` | same |
| 6 | Waste: lost between stores | `report-book.ts` (tile and "Lost between stores"), `lib/backoffice/reports.ts`, `screens/manager/WasteReportScreen.tsx` (D21) | same |
| 7 | Receipt print: refunds, "Kept after refunds" | Receipts (already shown; T15 S8 prints it) | same |
| 8 | Rights by branch from `/api/auth/me` | `lib/auth/AuthProvider.tsx` (`withBranchRights`, `readRightsOf`), `lib/manager/branch-context.ts` | same |
| 9 | Payment intent: `INTENT_ABOVE_BALANCE`, `MOMO_REFERENCE_USED` | `lib/api/refusals.ts`; pay pane says them | same |
| 10 | Pending payment: "Stop waiting for this payment" (`cancel-pending`) with a reason | `PayPane.tsx`, `OrderScreen.tsx`, `data/exceptions.ts`; API code `PAYMENT_NOT_PENDING` | same + API e2e |
| 11 | Stock count: `ITEM_ON_OPEN_COUNT` | `lib/api/refusals.ts` | same |
| 12 | Delivery: `PO_ALREADY_RECEIVED`, an `Idempotency-Key` | `lib/api/refusals.ts` | same |
| 13 | Old discount / inbox: `ANSWER_THE_REQUEST` | `lib/api/refusals.ts` | same |
| 14 | Print station: `JOB_TAKEN_BY_ANOTHER`; the lease | `lib/api/refusals.ts` | same |

## Decisions taken

- D1 Every conflict is settled as a union: no task, script or file any side held is dropped. Listed in `reports/proof/J1/phase1_merge_conflicts.txt`.
- D2 Pushes go at phase ends, not per commit. The router allows one an hour and three a day on this branch (as T15 D2).
- D3 No Redis container is started. The API reads no Redis setting (a search of `apps/api/src` for `REDIS` finds nothing), so `redis-j1` on 6304 would serve nothing.
- D4 T15's section 6 has 13 rows; "Stock count, delivery" holds two refusals on two screens, so it is read as two lines: 14.
- D5 The RF merge had dropped K12's plain `web-build` task (RF kept T12's :4200 build under that name). T14 had already renamed T12's to `web-build-4200`, so both are kept and K12's `web-build` is back: "every task from every side".
- D6 (rule 21) The token search. `invitationToken` and `_devOnlyDeliveryPreview` are gone from `apps/web/src`. `setupToken` stays only as the field name of the PIN path's own request and answer (`/api/auth/pin-setup`, `/api/auth/pin-setup/check`, the onboarding and reset answers): T15 D11 keeps the PIN setup code in those answers until T20 makes it device-bound. No screen shows, stores or logs it: it goes from the manager's answer to the person's PIN step in the tab's memory (`lib/auth/pin-handover.ts`), never on screen, in the address bar or in storage; the typed-code box and the `#token=` link are gone. The search output, with each remaining hit, is in `reports/proof/J1/token_search.txt`.
- D7 Frontline PIN onboarding has no "accept on till" route: T15 left the PIN code in the answer (D11). So "Open on this till" for a PIN hands the screen to the PIN step with the code in memory; the password routes (`accept-on-till`, `complete-on-till`) serve invitations and password resets.
- D8 A mobile-money refund agreed with no reference stays `PENDING` with `approvedById` set and `metadata.awaitingReference: true`; that is "Money to send back". A later-day one approved by a manager stays in the same state (not `APPROVED`), so the Receipts screen, which counts `APPROVED` and `COMPLETED` as given back, never counts money not yet sent. Typing the reference (`POST /api/pos/refunds/:id/reference`, up to 64 characters) makes it `COMPLETED` under the payment's lock and audits `REFUND_REFERENCE_RECORDED`.
- D9 The legacy `components/manager/staff/ManagerInvitationsScreen.tsx` is no longer routed (the kit screen replaced it) but is kept: deletions are K3/K4's, not J1's.
- D10 T15's section 6 names `POST /api/pos/payments/:id/cancel-pending`; the controller has no prefix, so the route is `POST /api/payments/:id/cancel-pending`, and the web calls that.
- D11 The waste rows of transit loss come from the API already (T15 S18, `MISSING`/`TRANSIT_LOSS`); the web names them "Lost between stores" and totals them in a tile.
- D12 (T14 decision 14) A second open order on a table that has one is refused with 409 `TABLE_HAS_OPEN_ORDER`, under a row lock on the table so two waiters at once cannot both open one. "Unless the person says it is a second bill": the request says so with `secondBill: true` (kept in the `ORDER_CREATED` audit row), and a split (`split-items`, `split-by-guest`) still makes a second bill by its own route. No screen sends `secondBill` today (a second bill on the screens is a split); the API suites that keep many bills on one table on purpose, or reuse one table for a run of orders, now say it (rule 23, listed below). A bar tab has no table and is not touched.
- D13 "Stop waiting for this payment" sits on the pay pane. The manager reaches it on the back office's Floor (`/manager/operations/floor`, the order screen with Take payment, `rights.ts:55`), and the cashier at the till; the supervisor's order panel has no Take payment (`order/evening.spec.ts:126`). The route needs `pos:payment:cancel`, which the seed gives the owner, the manager, the supervisor and the cashier. The browser tests drive it as the manager (line 10, the night's third act) and the codes on the cashier's pane (line 9). (Corrected: an earlier note had the supervisor stopping it; the browser run showed the supervisor's panel never reaches the pay pane.)
- D22 The Owner opens Staff and Invitations. The till refuses a manager who opens a password for someone holding more rights (an accountant: "The Owner opens this one", `TARGET_HOLDS_MORE_RIGHTS`), but the Owner had no Staff screen, so that sentence led nowhere. `StaffScreen` and `InvitationsScreen` now admit the Owner (`role={["manager", "owner"]}`), and the Owner's More gains a "People" group with both. The browser test resets an accountant's password as the Owner (line 2).
- D23 Money to send back sits on the supervisor's Approvals (Waiting). Every refund route needs `pos:refund:create`, which the cashier no longer holds (T6), and the supervisor cannot open the cashier's Receipts; so the card on Receipts showed for no one at the venue. The supervisor refunds from the paid bill on the Floor (T1, T6) and finishes the refund in Approvals; the refund sheet's sentences now say "in Approvals". The card stays on Receipts for anyone who holds the right there.
- D24 `POST /hr/frontline-staff/onboard` without its `employee` part answered 500 (the service read `employee.positionId`). The DTO now marks it `@IsDefined`, so it answers 400; red then green in `j1-join.e2e-spec.ts` (`onboard_part_red.txt`, `onboard_part_green.txt`). The web's own Add-a-person sends the part; only a caller that leaves it out is affected.
- D25 Line 8 on the supervisor's paid bill: its Refund button followed only the order's server action list (`REFUND`), so a branch whose `/api/auth/me` lacks `pos:refund:create` still showed it (the browser test caught it). It now needs both, like the other buttons built from rights.
- D26 Keys kept when the answer is lost (D18) also hold for "It was not sent": the server's fingerprint holds the reason, so the card's key now carries the reason's words (the same words again send the same key; new words a new one), as "Stop waiting" does. `once()` reads the API's code where BG3 puts it (`details.code`) and also under `code`, and keeps the key for `IDEMPOTENCY_IN_FLIGHT` as well as `IDEMPOTENCY_OUTCOME_UNKNOWN`.
- D27 The two drawings `Receipts-Money-To-Send-Back*` (phase 2) show the card on Receipts. On the demo venue no one who opens Receipts holds `pos:refund:create` (T6 took it from the cashier; the generic seed still gives it to cashier and waiter), so the card shows there only on a venue whose cashier keeps the right. The drawings stay, marked for that case, and are not scored; the owner decides whether the Receipts card stays (owner list).
- D28 Forgot password, laptop. J1's first laptop drawing split the screen in two halves, from a sign-in "pattern" that does not exist in `design/screens` (no sign-in drawing is there at all). The live back-office sign-in, which this screen is reached from, is a band with one card under it, and the screen follows it. The code wins over J1's own unapproved drawing, so the drawing was redrawn in that frame. A split frame for sign-in and Forgot password together is listed for the owner.
- D29 The fresh reader's rounds (slow-qa: at most three). Round 1 (`fresh-reader-scores.md`) and round 2 (`fresh-reader-scores-2.md`) found a squashed button on the pay pane (the kit's `fill` is `flex-1`, so in a column it took height instead of width), refusals with no way forward, a header that did not count Money to send back, and test-made names on screen. Each was fixed in the code. The refusals in lines 12 to 14 are forced by the browser test (route fulfilled with the code), so their screens show a refusal the venue's state does not explain; line 11 is now a real refusal after a real delivery.
- D30 Phase 3, "an Idempotency-Key on … refunds": the API already refunded once for one key sent twice before J1 (the case "a refund sent twice with one key refunds once" passed in the red runs, `phase3_red_api_2.txt`, `phase3_red_seating.txt`), so it could not be red first. What was missing was the screens sending a key: the refund sheet and Money to send back now send one per intent (D18, D26). Split and seating moves were red first. Settled by this decision (rule 21).
- D31 Bill numbers follow T14's ruling (`shortNumber`, review round 2): a person says "bill 27"; the paper keeps "ORD-000027". The refund sheet opened from a bill, Money to send back and the print queue now say it so (the sheet showed the server's code "ORD-000026", a Blocker of round 3). The Receipts list and Approvals still show "000027" (T1's tests read that form); one form for both is listed for the owner and left as it is.
- D21 Waste: the back-office waste page (`WasteReportScreen`) built its own tiles and dropped the report book's "Lost between stores" tile, so line 6 was missing on screen until the browser run caught it. The page now shows Thrown away, Lost between stores, Missing and Count differences (four tiles, the kit's laptop limit); staff meals, never waste (R21), move to their own side card with the same figure.
- D14 Lines 9 and 11 to 14 (the seven codes, and `PAYMENT_NOT_PENDING`): every screen says a refusal through one function, `refusalSentence` (used by `errorWords` and `boError`). The browser test proves it on a real screen: the server's answer to "Stop waiting" is made to be each code in turn (an emulation: nothing is written) and the pay pane must show the sentence and never the code. The codes' own routes keep their API e2e tests (T13, T15). Lines 11 to 14 are also proven on their own screens, each answer made to be its code: the store's Count (`ITEM_ON_OPEN_COUNT`), the manager's Receive (`PO_ALREADY_RECEIVED`), Approvals on an old discount (`ANSWER_THE_REQUEST`), the print queue (`JOB_TAKEN_BY_ANOTHER`). The one place that would print a code raw (`lib/supervisor/order-financials.ts` `approveDiscountErrorCopy`) belongs to two dialogs that no page imports.
- D15 The B4 probe of the reviewer (`rf-money`, "till expected cash") refunds a card payment, because closing a bill by mobile money needs a network-confirmed intent. Strict S16 changes only mobile-money refunds, so B4 needed no change; `rf-money` passes on the J1 tree (`reports/proof/J1/phase3_green_api.txt`).
- D16 "Money to send back" (`GET /api/pos/refunds/awaiting-reference`) is gated on `pos:refund:create`, not `pos:refund:read`: a waiter may read a bill's refunds but must not see the list of money owed to guests. Both new routes are in the rights matrix under `pos:refund:create`.
- D17 The mince question. The demo venue loads every dish `NOT_TRACKED` (`packages/db/demo-venue/load.ts` sets no `soldAs`), so a sent burger writes no stock movement and "Used against sold" has no mince row: the report and the recipe are right; the venue's own set-up is the cause. The loader is not changed: tracking the dishes would also need a stock kind and opening levels for every item, and T9's warn mode would then turn tiles to "check stock" across the demo, which changes what every browser suite sees. The probe (`e2e/j1/mince.probe.mjs`) proves both halves on the demo venue: untracked, no row; once the manager tracks the burger (weight, an opening level, sold by recipe), two burgers say 378 g (2 × 180 g × 1.05) used and left the store. Listed for the owner: whether the demo venue should load its dishes as tracked.
- D19 S16's way out. A mobile-money refund agreed but never sent (the guest left, the number was wrong) comes off "Money to send back" with a reason: `POST /api/pos/refunds/:id/not-sent` (`pos:refund:create`) marks it `DECLINED`, audits `REFUND_NOT_SENT`, and the bill's refundable balance is free again. One still waiting for a manager is declined in Approvals (the existing decline effect does the same). A wrong reference typed by mistake has no undo route: it is listed for the owner.
- D20 A refund left waiting overnight does not stop the day closing. It never counted as money given back (only `COMPLETED` refunds count, in the receipt, Sales by waiter and the payment's state), so the day's figures are true without it; it stays under "Money to send back" (the supervisor's Approvals, D23), with no date limit, until its reference is typed or it is marked not sent. Listed for the owner: whether day close should list it as a loose end (that needs a new kind on the Day-Close screen).
- D18 Seating writes keep one Idempotency-Key per intent (what, on which tables, lines or amounts) for up to two minutes: a lost answer (no connection, a time-out, 502/503/504, `IDEMPOTENCY_OUTCOME_UNKNOWN`) and a tap again send the same key, so people move once; any other answer drops it. T14's print and ask keys are left as T14 made them.

## Tests outside J1's own that J1 updated (rule 23)

- `apps/web/e2e/t10/journeys.spec.ts` journey 3: the code card became the hand-over card; she now sets her PIN through "Open on this till".
- `apps/web/e2e/t10/screens.proof.ts`: the reset shows the hand-over card.
- `apps/web/e2e/t8/shift.spec.ts`: the `#token=` link is gone; the manager opens the PIN step from Staff (`managerOpensPinStep`).
- `apps/web/e2e/t5/menu.spec.ts` (S23): an `afterEach` voids the case's orders.
- `apps/api/src/modules/client-onboarding/client-onboarding.service.spec.ts`: the invitation list names each row's role.
- `apps/api/src/modules/refunds/refunds.service.spec.ts`: the strict S16 cases.
- `apps/api/test/t6-rights-matrix.e2e-spec.ts`: the S22 row and the two till routes.
- The reviewer's B4 probe (`apps/api/test/rf-money.e2e-spec.ts`) refunds a card payment, which S16 does not touch: it needed no change (D15).
- `apps/api/test/t15-phase1.e2e-spec.ts` (d): a reservation's day is now the business day, so the 01:30 guest is listed on the day before.
- `apps/api/src/modules/reservations/reservations.service.spec.ts`: the mock answers `orgSettings` (the business day's end hour).
- D12's `secondBill: true` in the order calls of `e1-review.probes` (P8, P9: two bills on a table on purpose), `e1f-review-probes` (the same), `order-truth` ("two open orders on one table"), and the suites that reuse one table for a run of orders: `rt6-stock`, `t6-stock`, `t6-stores`, `t9-mince-runs-out`, `support/t6-helpers.ts` (`paidOrder`, used by `t9-contract`). Found by the first full API run on the J1 tree (`reports/proof/J1/api_e2e_full_1.txt`: 17 failed, every one a 409 `TABLE_HAS_OPEN_ORDER` or the 404 that followed it).

- Found by the suites' shakedown (`suites/shake-run1-*.txt`), D12 again: `apps/web/e2e/order/waiter.spec.ts` "race: two waiters send on the same free table at once" now proves one bill is made and the other waiter is told in words (it proved two orders); `apps/web/e2e/t1/left-out.spec.ts` (3), `t1/receipts-till.spec.ts` and `t1/approvals.spec.ts` reuse terrace tables on purpose and say `secondBill: true`.
- `apps/web/e2e/t8/kitchen.spec.ts` reuses T09 on purpose and says `secondBill: true` (D12).
- `apps/web/e2e/t10/journeys.spec.ts` journey 3: the PIN she chooses is made at run time (it was a literal in the file), and the page's one filled button while the hand-over is open is "Open on this till" ("Add a person" steps down to tonal).
- The Staff button for a person who never set a PIN reads "Let … choose a PIN" (round 2 of the fresh reader): the regex in `apps/web/e2e/t8/shift.spec.ts` (`managerOpensPinStep`) takes either word.

## Left out, and why

(none yet)

## Next

Implement S16 strict and the phase-3 fixes after their red runs; browser tests for the 14 lines; then phase 4.
