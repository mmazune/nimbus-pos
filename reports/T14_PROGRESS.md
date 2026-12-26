Skills loaded first: build-start, app-shell, app-kit, interaction-details, data-money, slow-qa, draw-first (all from ~/.claude-x5/skills, loaded before any code was opened); anticipate-gaps and connected-systems read as files (`git show rebuild/main:docs/skills/...`). Not listed here: none missing.

# T14 progress: screens final

Branch `t14/screens-final` (from `t11/touch-2` 53d4bf6d; t12 96326de2 and t13 a94ea307 verified before the merge).
Ports: web 3100, API 4100, Redis 6300 (not started unless needed). Databases `nimbus_event_t14_*` / `nimbus_event_t8_*` (the loader refuses other names).

## State

| Phase | Status | Last commit |
|---|---|---|
| 1 One branch that works | final run 1 on e24b9202 all green; runs 2–3 hit the 23:45 booking and the midnight fault, both fixed (decisions 27, 28); the 3 final runs go on the final HEAD | f5cd4012 |
| 2 Asking for permission | screens spec 8/8 [live]: void ask + PIN at 1280 and 390, discount via Approvals, stale said, Team on shift | d355cd87 |
| 3 Printing | screens spec [live]: Print bill v1, Bill changed v2, Print receipt, print queue with Print again | c901cfef |
| 4 A dropped connection | screens spec [live]: held order sent once; a held order for a table opened meanwhile refused (decision 14); lost pay answer taken once | d355cd87 |
| 5 Every screen to the mark | round 1: 59 scored, 17 pass, 6 Blockers; all Blockers and the cheap lifts fixed (f5cd4012), screens + pay + chains 13/13 with the new hit-test; round 2 re-shoot running | f5cd4012 |
| 6 A whole night at Tapas Downtown | 8/8 once on d355cd87; 3 in a row in the final chain | 69a695c1 |

Next: review round 2 (a new reviewer), decisions for any screen under 20, the final chain (suites ×3 one run each, screens, night ×3, beside), gates, report, push.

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
