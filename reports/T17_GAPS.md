# T17 gaps (anticipate-gaps, small mode), written before the first code

Model: Opus 5.5. Read from the prompt, `02` parts 1–3, 7, 8, `12_REPORTS.md`, the four T17 rows of `actions.json`, L1's report and the code at `b6d05834`. Nothing here is built yet; each row says where it is ruled.

## The promise

"I told you I do not want no dead ends." A figure opens its rows and every page gives the same figure; something wakes on a clock exactly once; nothing is called sent that did not leave.

## Grid 1: a job run (states × actors)

| State ↓ / actor → | Runner on server A | Runner on server B | A server killed or asleep | The clock (power cut, catch-up) | A person (manager, owner) | Code changes (deploy) |
|---|---|---|---|---|---|---|
| Due | claims it with `FOR UPDATE SKIP LOCKED`; B skips the locked row | same; never both (the claim is one UPDATE … RETURNING) | nothing claims for it; the next live server does | a PER_DAY job gets one row per missed day (key job + venue + due); a NOW job one row for the latest due time only | "run it again" inserts a run due now with its own key (C-GAP-025) | a job unknown to the new code stays Due and is listed as "no handler" |
| Running (lease held) | renews nothing: one lease per try (lease longer than the slowest handler, stated) | skips it until the lease ends | lease runs out → B takes it over, the fencing token goes up by one | – | sees "running since, on server" | – |
| Running (lease ended) | A's finish is refused (stale token) and its transaction rolls back: its work is not kept | takes it over, runs to the end | – | – | – | – |
| Failed (try < 3) | due again after a back-off; the error kept | same | – | – | sees the error | – |
| Gave up (3 tries) | stops; raises one alert to owner and manager ("a job gave up") | – | – | – | sees it, runs it again by hand | – |
| Done | – | – | – | a second plan of the same due time does nothing (unique key) | sees last and next run | – |

Unknown cells: 0. Rule for the lease length: part 1 decision T17-D6.

## Grid 2: a message in `outbox_messages`

| State ↓ / actor → | The act that writes it (invite, reset, digest, alert) | The sender (runner) | The provider | No key set | The same key again | A person |
|---|---|---|---|---|---|---|
| Waiting | written in the same transaction as the act; no link or token stored | takes it, mints the link at send time, calls the provider | – | stays Waiting, reason "No sender is set"; never Sent | the second write finds the first by key; nothing new | sees it in "messages that never arrived" |
| Sent | – | keeps the provider's id; body kept without the link | answered 2xx with an id | – | a send of a Sent key does nothing | sees sent time and provider id |
| Failed (try < 3) | – | due again | 5xx or no answer | – | – | sees the error |
| Failed (3 tries) | – | stops; the alert row that asked for mail says "not delivered" | – | – | – | "send it again" (B-ALR-008) puts it back to Waiting with tries 0 |
| Dropped | the act was undone before it left (an invitation revoked, a reset used) | skips it | – | – | – | sees why |

Old `alert_deliveries` marked SENT by the pretend sender: marked as never sent by a migration (part 3).

## Grid 3: a kept daily total

| State ↓ / actor → | Runner while the day is open | Day close | A late fact (payment of a carried bill, a reopen, a refund that lands later) | Somebody changing a row in SQL | The nightly comparison |
|---|---|---|---|---|---|
| Open | rebuilt from the lines every few minutes ("so far, may change") | rebuilt once more and marked Final | rebuilt for its own day | absorbed at the next refresh of an open day (it is still open: nothing is final) | figure = rows = kept, or one alert |
| Final | not touched | – | rebuilt for that day by the app's own call, marked "changed after close", the old value kept | **not** absorbed: only the app's own late-fact call rebuilds a closed day | finds rows ≠ kept, tells owner and accountant with measure and day |

## The word check

| Word | What it must mean here |
|---|---|
| net sales | the frozen `net_amount` of unvoided lines of closed bills of the trading day, less the net of refunds completed on that trading day; the same rows as `GET /api/money/day-tax` (decision T17-D3) |
| sent (a message) | the provider answered with its own id. Never "the code ran" |
| ran once | the run's work committed once, in the same transaction that finished it under its own lease token |
| late | one function, `lateness()`, for every place that says a line or a ticket is late (part 4) |
| day | the trading day by the branch's cut-off hour, stored on the fact (OM-1); never worked out from a clock time again |
| as at | the time the figure was read, and what is missing from it ("2 of 3 tills") |

## The four closing questions

- **Nobody there for a night:** the runner climbs unanswered alerts, refreshes the open day's totals, closes nothing by itself, runs the comparison at 02:00 venue time and sends what waits. A failed job raises one alert, not one per minute.
- **Twice, and twice at once:** a run's key is job + venue + due time, unique in the table; a message's key is unique; two servers take one run with SKIP LOCKED; the fencing token refuses the slower finish.
- **Stopped half way:** a run's work and its finish are one transaction; a killed server leaves a Running run whose lease ends, and the next server does it again from the start. A message is Sent only after the provider's answer is written.
- **What was switched off:** the pretend sender's "ok" is gone (it hid that nothing left). The 5-second undo of a fire keeps its `setTimeout` (decision in part 2). L1's `setTimeout` nightly check is gone (moved to the runner).

## Gap rows found by this sweep

| No. | How bad | What happens | Evidence | Where it is fixed |
|---|---|---|---|---|
| T17-G1 | money | The day-tax counts bills by the bill's trading day and refunds by their own; `02` OM-2 dates a line by its Send time. Two pages could disagree by a bill open across the cut-off | `money-capture.service.ts` `dayTax` | T17-D3: the register follows the day-tax; OM-3's "carried in / out" is left for T21's day |
| T17-G2 | service | A manager can invite an accountant at his own address once a mailer exists; the check today runs only at acceptance on a till | `invitation-lifecycle.service.ts:66` | part 3, five tests |
| T17-G3 | money | `merge()` in the books posts a hand entry of any size with no yes | `books-journals.service.ts` merge | part 0, same rule as 0a |
| T17-G4 | service | A link in a mail body stored in the outbox would stay readable after send | the outbox design | T17-D5: the link is made at send time and never stored |
| T17-G5 | money | A closed day's kept total that a trigger rebuilt on every write would also rebuild after a change in SQL, so the comparison would never see it | grid 3 | T17-D8: closed days are rebuilt only by the app's own late-fact call |
| T17-G6 | service | 129 e2e files boot the whole app; a runner that polls by itself in each would race the tests | `test/support/t2-helpers.ts` bootWorld | T17-D6: no loop under `NODE_ENV=test`; tests call `tick(at)` |

## Rating

Not rated here: a builder does not rate his own work (anticipate-gaps §5). The report names it for a second reader.
