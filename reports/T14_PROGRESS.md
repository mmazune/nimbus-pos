Skills loaded first: build-start, app-shell, app-kit, interaction-details, data-money, slow-qa, draw-first (all from ~/.claude-x5/skills, loaded before any code was opened); anticipate-gaps and connected-systems read as files (`git show rebuild/main:docs/skills/...`). Not listed here: none missing.

# T14 progress: screens final

Branch `t14/screens-final` (from `t11/touch-2` 53d4bf6d; t12 96326de2 and t13 a94ea307 verified before the merge).
Ports: web 3100, API 4100, Redis 6300 (not started unless needed). Databases `nimbus_event_t14_*` / `nimbus_event_t8_*` (the loader refuses other names).

## State

| Phase | Status | Last commit |
|---|---|---|
| 1 One branch that works | first pass on the old build: part A green (86 passed, 12 skipped); B, C red only where the specs already expect the new screens; final 3 runs wait for the new build | 6a77cef1 |
| 2 Asking for permission | written: void and discount asks, PIN on the asking device, Approvals master-detail, stale said, the asker told, Team on shift now | c901cfef |
| 3 Printing | written: bill versions, Bill changed in the pay workspace, receipt, print queue per station, the bill as a page with no printer | c901cfef |
| 4 A dropped connection | written: line signal, Held tiles and bar, plans replayed once, Idempotency-Key on every keyed write, lost pay answer retried with its key | c901cfef |
| 5 Every screen to the mark | D18 copy and layout fixes and T11 D28 lifts written; the fresh review waits for the new build's pictures | c901cfef |
| 6 A whole night at Tapas Downtown | `e2e/t14/whole-night.spec.ts` written (8 steps), not yet run | c901cfef |

Next: web typecheck (queued), check-ui, check-event, eslint on changed files; web rebuild; e2e/t14 specs; every earlier suite 3 runs on the new build; the review; the whole night 3 runs.

## RF findings for T14 (`rf/final-review`, v1 provisional, 26 Dec ~17:50)

| Finding | Answer |
|---|---|
| S10 no Idempotency-Key | Fixed: a key on every write the API keys (open, add, send, void line, void order, pay and close, tip, pending, confirm, change method, reference pay, give, walk-out, open item, price, no-sale). Split, seating moves, refunds keep no key: the API does not key them (T15). |
| S11 supervisor order screen mounts twice | Fixed: keyed on the order when one is shown, kept mounted while its table resolves. |
| S12 Approvals badge counts a discount twice | Fixed: one source, the Approvals list (queue + device requests, a discount asked on a device once); APPROVAL_WAITING and TILL_DIFFERENCE alerts no longer add to it. |
| S13 T13 routes and refusals not used | Fixed: void-request, discount request, bill/print, receipt/print, print-jobs used (phases 2–3); `lib/api/refusals.ts` maps each T13 code to a sentence and a way forward, read by errorWords, boError and the order screen. |
| S14 waiter cannot void a sent line | Fixed in phase 2: REQUEST_VOID_LINE opens the VoidSheet, posts void-request, then the PIN sheet. |
| S17 Kept after refunds goes negative | Fixed: what was taken counts COMPLETED, REFUNDED and PARTIALLY_REFUNDED payments; the money given back comes off once. |
| N5 refund amount as a number; first pending only | Answered: the API's CreateRefundDto is `@IsNumber` (a string is refused, T15); the screen sends whole shillings parsed from typed digits, no float arithmetic. Pending: settled one after the other, the pay pane now says "1 of N waiting". |
| Decision 35 flaky approvals spec | Fixed: the spec never opens T5's tables (as T8 did). |

## Decisions taken

(numbered in the report)

## Left out

(listed in the report)
