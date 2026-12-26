# RF gaps — anticipate-gaps, small mode, for the second read

Model: Opus 5.5 (claude-opus-5-5). Thing scanned: the money, rights and stock work of T9 and T13 as merged
with T11's touch screens and T12's back office (`rf/final-review`). Promise (Moses, 25 Nov 2026): "building
on a structure that is dependable" — so the question for each path is: can a person lose money, stock or a
right by doing the ordinary thing twice, late, at once, or from the wrong place?

## Grid: states of a bill × who can act on it

Rows are the bill's states; columns are the actors. A cell names the rule and where it is proven (probe) or
read ([code]); "?" is unknown until a probe or a reading rules it.

| state \ actor | waiter (own table) | cashier | supervisor (PIN on device) | manager | timer (climb, day roll) | outside (MoMo webhook) | offline device returning (key resend) |
|---|---|---|---|---|---|---|---|
| open, nothing sent | add/edit/delete lines | — | — | — | — | — | add with `takenAt` (T13 phase 3) |
| sent, unpaid | void-request / discount-request | pay, pending MoMo | answer request | void, discount | climb after the wait | — | resend Send with key |
| part paid | — | pay rest; pending capped `OVER_BALANCE` | — | — | — | confirm a pending one | resend pay with key |
| pending MoMo | — | confirm / change method | — | — | ? does pending ever time out (C28) | webhook confirms | ? |
| paid, closed | — | receipt print | — | refund, post-close void | day close | ? webhook for a payment already done | — |
| refunded (part / full) | — | — | — | refund the rest | — | — | — |
| walked out / voided | — | refused (`PAYMENT_PENDING`, voided) | — | — | — | ? webhook on a voided bill | — |
| day closed | refused `DAY_CLOSED` except carried bill | refused except carried bill | — | refunds, voids still allowed (D1) | next day starts | ? not gated (D1) | ? key replay after close |

## Word check

| word | meanings found | ruling used here |
|---|---|---|
| paid / taken | day `paidTotal` and payments-by-method `taken` = COMPLETED + REFUNDED; sales-by-waiter = COMPLETED only | one meaning per figure (connected-systems C16, C21); probe `rf-money` |
| expected cash | float + cash sales + paid-in − drops − every refund in the branch − pay-outs | cash refunds of this till only |
| stale (a request) | line voided/paid/closed; discount: bill fingerprint changed | — |

## The four closing questions

- What still happens here when nobody is there for a night? A pending mobile-money payment, a climbing request, an open print job, an idempotency key left in flight.
- What does this do the second time, and when asked twice at once? Every money write is probed twice and at once (`rf-*`).
- What is left behind when it stops half way? A key left in flight is never re-run (T13); what the client sees then is probed.
- What did we switch off to make this work? Nothing found so far.

## Gap register

| # | how bad | what happens | evidence | fixed where | state |
|---|---|---|---|---|---|
| B1 | blocker | a MoMo callback with no sign-in pays a voided bill; an intent can ask more than the balance; one delivery repeated pays two or three times | `rf-momo` [live], red 3 of 3 (race: 2 of 3) | T15, `payments.service.ts:642-813` | open |
| B2 | blocker | a seating part-move then a "not made" void returns served stock | `rf-stock` [live] 1,000 g, expected 850 | T15, `seating.service.ts:808` | open |
| B3 | blocker | two cancels of one booking free its seats twice | `rf-stock` [live] sold −2 | T15, `events.service.ts:575-616` | open |
| B4 | blocker | the drawer's expected cash counts a cash refund twice and subtracts card refunds | `rf-money` [live] 20,000 for 50,000; 60,000 for 80,000 | T15, `tills.service.ts:505-588`, `shifts.service.ts:293-362` | open |
| R1, R2 | blocker if proven | rights from another branch or organisation apply here | [code], probes to write | T15 | open |
| S1–S23 | should-fix | listed in the review, ten [live], S11 and S23 [emulation] | `docs/reviews/final-review.md` | T15 / T14 by row | open |
| N1–N8 | note | listed in the review | [code] | T15 / T14 | open |
