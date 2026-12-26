# T14 gaps — small mode (anticipate-gaps) for requests, held orders and printing

Written before the first code of phases 2–4, by the builder (Opus 5.5). The rating at the end is a fresh
reader's, added when one has read this file. Grades: [V] read in the code, [P] our proposal, UNKNOWN.

## The promise

- "Even a waiter can print a bill actually." (Moses, 25 Nov 2026)
- "Supervisor… taps on the same table… void." (Moses, 25 Nov 2026)
- T14 phase 4: "when the line drops, the terminal keeps the order, marks it held, and sends it once when the line is back; a payment whose answer was lost is checked, never taken twice."

## 1. A request for approval (void of a sent line, discount)

States (rows) × actors (columns). Cell = what happens today [V T13] and on screen [P].

| State | Waiter / cashier (asker) | Supervisor on the same device | Supervisor / manager in Approvals | Timer | The line or bill changes |
|---|---|---|---|---|---|
| none | sees Ask instead of Void/Discount where `allowedActions` has `REQUEST_*` [P] | — | — | — | — |
| asked (PENDING) | sheet shows the PIN pad: "A supervisor's PIN is needed", Send to Approvals instead [P] | types own PIN → approve once (double tap safe) [V] | row in the waiting list [V] | climbs to managers after the venue's wait [V] | answer → 409 `REQUEST_STALE`, request CANCELLED [V]; screen says "This request is out of date: …" [P] |
| asked again (same line) | `alreadyAsked: true` → same request reopens, never a second one [V] | as above | one row only [V] | — | — |
| answered APPROVED | the line shows voided / the discount on the bill; a banner "Grace N. approved" arrives by poll while the order is open [P] | done | row leaves Waiting [V] | — | — |
| answered DECLINED | banner "Declined by …", line unchanged [P] | — | — | — | — |
| asker gone (screen closed) | the answer shows when the order is next opened (line state is the truth) [P] | — | answer still possible [V] | climbs [V] | — |
| own request | — | "You cannot approve your own request" [V words exist] | refused [V] | — | — |
| five wrong PINs | — | "Too many wrong PINs. It waits in Approvals now." [V] | answer from Approvals [V] | — | — |

Word check: "Ask" = a request is created; never says "voided" until the server's line says `voidedAt`. "Approved" shown only after the request reads APPROVED. "Out of date" for `REQUEST_STALE` (never "someone already answered").

## 2. Held orders (a dropped connection)

| State | Waiter on the terminal | The terminal (store on the device) | The API | Another waiter / device |
|---|---|---|---|---|
| online | normal | nothing kept | — | — |
| line drops before Send | "Not connected" bar; Send keeps the order on this terminal, tile marked Held [P] | the action list (open, add ×n, send) with one key each and `takenAt`, per user and branch [P] | never saw it | sees nothing (truth: not sent) |
| line drops after the request left (answer lost) | same as above | the same keys are kept, so the replay answers as the first time [V T13 store] | did it once | sees the order |
| line back | "Sending held orders…" then the banner clears; one ticket [P] | replays in order, byte-identical bodies, then forgets [P] | same key → same answer, once [V] | sees it |
| replay refused (`DAY_CLOSED`, sold out, `TAKEN_AT_OUT_OF_RANGE`, 409 mismatch) | the held tile says why, with Remove / Keep [P] | keeps the record, stops retrying that action [P] | refusal [V] | — |
| other person signs in on this terminal | their screen does not replay someone else's keys [P] | store is keyed by user + branch [P] | key of another person is refused [V] | — |
| payment with lost answer | "Checking the payment…", read `/payments` first; only if nothing landed, try again with the same key [P] | key kept per payment attempt [P] | same key → same payment [V] | — |
| sign-in while down | left out unless the API allows it (it does not: PIN sign-in is a server call) [V] | — | — | — |

Word check: "Held" here means "kept on this terminal, not sent" (T7's drawing). It must not collide with "held main" (Hold and fire). The tile says "1 item held on this terminal"; the order line says "Not sent — held on this terminal". "Sent" only after the server's 201.

## 3. Printing

| State | Waiter / cashier / supervisor | Station's print queue | API |
|---|---|---|---|
| never printed | Print bill → BIL- number, version 1 [V] | job QUEUED [V] | — |
| printed, nothing changed | Print again → same version again ("made: AGAIN") [V] | new job | — |
| a round added after print | "Bill changed" on the order and the pay pane, printed total beside the new one; Print → version 2 [V `bill.changed`] [P screen] | job | `BILL_CHANGED` alert [V] |
| paid | Print receipt [V NOT_PAID otherwise] | job | — |
| printer jammed | queue row FAILED with its reason; Retry; Print again [V] | — | — |
| no printer set up | the bill opens as a page to print or save as PDF (fetched with the token, shown in the app) [P] | — | UNKNOWN: how the API says "no printer" — to read before building |
| another waiter's table | refused for a waiter (`mine`) [V]; the screen does not offer it | — | — |

## The four closing questions

- **Nobody there for a night:** held orders stay in the terminal's storage across a reload; they never send themselves for a person who has signed out (they wait for that person). A request left PENDING climbs and stays in Approvals; Day close lists it? UNKNOWN — check whether Day close counts waiting requests (T12 loose ends list does not name them) → list.
- **Twice, and twice at once:** every write carries a key; a second Ask returns the same request; PIN tapped twice applies once [V]; the replay and a manual Send at once share keys [P].
- **Left half way:** open done, add not done: the order exists with no lines; the replay continues from the action it stopped at [P].
- **What we switched off:** nothing. The PIN never leaves component state; no PIN in storage. Held storage holds no PIN, no token.

## Rating

(pending a fresh reader)
