# T17 connections: each new record, job and message, what it changes, who is told, where they see it, which report it lands in

There is one row for each record, job and message that T17 adds. The columns mean:

- **Changes**: what the write does.
- **Told**: who learns of it. Every write to a table below also lands in `change_log` (`t16a_change_line`, same transaction). Where the row says so, it also lands in `audit_logs`, and from there in `the_trail`.
- **Seen**: the screen or API answer where somebody sees it.
- **Report**: the report it lands in, or the run that brings it in.

Evidence grades: [code] means read in the code or proved by a unit test. [emulation] means driven by an API e2e on a local database.

## New records

| Record | Changes | Told | Seen | Report |
|---|---|---|---|---|
| `jobs` (8 jobs, seeded by the migration) | Each job's code, scope (whole house, company or venue), when it is due (`every_minutes` or `at_local`), catch-up rule (`EACH_DAY` or `ONCE`), lease and tries [code] | change_log | `GET /api/jobs` (each job, its last run and its next run; C-GAP-025) | The register "what is broken" (`GET /api/registers/broken`) |
| `job_runs` | One row per due time and scope. A run is claimed under a lease and a token, finished only under its own token, and moves through three tries to `GAVE_UP` [emulation: t17-clock] | change_log; `JOB_GAVE_UP` alert and audit line when it gives up; audit `JOB_RUN_ASKED` when run by hand | `GET /api/jobs`; `POST /api/jobs/:code/runs` | "What is broken" lists runs that gave up and late runs |
| `outbox_messages` | Every mail, SMS or Slack message is written first, in the writer's transaction, with a key (10 calls give one row). The link is made at send time. Status goes `WAITING` → `SENT`, or `FAILED` after 3 tries; with no key it is `NEVER_SENT` [emulation: t17-outbox] | change_log; the failed list | `GET /api/outbox-messages/failed`; `POST /api/outbox-messages/:id/retry` (resent by hand) | "What went wrong" lists failed messages |
| `alert_deliveries.outbox_message_id` | An alert's delivery points at the message that carries it [code] | – | the delivery row | – |
| `users.previous_email`, `email_changed_at`, `email_changed_by_id` | An address changed by someone else is held for 24 hours. A reset asked in that time sends its link to neither address, and the old address is told [emulation: t17-account-doors, door 5] | audit `ACCOUNT_ADDRESS_CHANGED`; a NOTICE to the old address at once, and again with any reset asked in the 24 hours | the person's own mail | the trail |
| `journal_entries.declined_at`, `declined_by_id`, `declined_why` | The owner's "no" to an entry above the limit is kept, with the reason; the draft stays and is never posted [emulation: t17-part0] | audit `JOURNAL_DECLINED`; `BOOKS_WAITS_FOR_YES` cleared | `GET /api/accounting/journals?status=DRAFT` | the trail; the books |
| `day_totals` | The kept figure of each simple measure, per venue, business day, section, hour, person, item and method. Built in the day close's own transaction. A closed day changed later is built again by `totals.refresh` [emulation: t17-register] | change_log; `MEASURES_DIFFER` (late) for each figure that moved; audit `MEASURES_CHANGED_AFTER_CLOSE` | Every figure page reads it for closed days (T17-D30) | The owner's home, the manager's home, report 1, the sales, payment, void, refund, till and count reports |
| `day_total_builds` | One row per build: which day, why (`OPEN`, `CLOSE`, `LATE`, `REBUILD`), when, how many rows [code] | change_log | `GET /api/measures/:id` says "kept at …" | the register "what is broken" (a closed day never built) |
| `day_flags` | A day marked as not like the others (a power cut, a private party). Put away with a reason, never deleted [emulation: t17-register] | audit `DAY_FLAG_SET` and `DAY_FLAG_PUT_AWAY` | `GET /api/day-flags`; the measure answer names the flag | Comparisons over days leave flagged days out and say so |
| `measure_checks` | Each night, for each closed day of the last 35 and each measure: the figure, the sum of its rows, the kept total and the day-tax, and whether they differ [emulation: t17-register, t17-real-case] | `MEASURES_DIFFER`, once per measure and day | `GET /api/registers/broken` | "What is broken" |
| `the_trail` (view) | One trail: audit lines, change_log lines and money writes in one shape, filtered and exported. Pay is masked unless the reader holds `pos:hr:compensation:read`; the whole company only for owner and accountant (T17-D27) [emulation: t17-register] | – | `GET /api/trail`, `GET /api/trail/records/:type/:id` | It is the report |
| `change_log_at_idx`, `audit_logs_entity_id_idx` (indexes) | Late facts are read by time, and a voided bill's trail line by its order, without a scan [code] | – | – | – |

## Jobs (the clock: one runner, one beat, nothing else keeps time; `pnpm check:register` proves it)

| Job | Scope, when | Changes | Told | Seen | Report |
|---|---|---|---|---|---|
| `alerts.climb` | whole house, every minute | An alert nobody answered climbs to its next people (T15 rules) and is mailed where its kind says `climbed` | the people it climbs to; a mail through the outbox | `GET /api/alerts/mine`, `needs-you` | "What went wrong" (open alerts) |
| `books.nightly-check` | company, 02:00, each missed day | L1's nightly sum of the lines against the kept balances | `BOOKS_DIFFER` to the accountant and the owner | `GET /api/alerts/mine` | the books |
| `digests.due` | whole house, every 5 minutes | Digests whose time has come are written and sent as DIGEST messages | the subscriber | their mail; Nimbus | – |
| `kpi.snapshots` | venue, every 15 minutes | Today's figures kept (`kpi_snapshots`), from the register, in the run's transaction (T17-D22) | – | `GET /api/dash/snapshots` | the owner's home trend |
| `measures.compare` | venue, 02:00, each missed day | `measure_checks` for the closed days before today | `MEASURES_DIFFER`, once per measure and day | `GET /api/registers/broken` | "What is broken" |
| `outbox.send` | whole house, every minute | Sends what waits. Retries, then `FAILED`. Nothing leaves with no key | the address; `FAILED` in the failed list | `GET /api/outbox-messages/failed` | "What went wrong" |
| `payments.waiting` | venue, every 5 minutes | A payment still PENDING after the limit raises `PAYMENT_PENDING` if nothing raised it | the cashier and the supervisor (T15 kind) | `GET /api/alerts/mine` | report 1 "payments pending"; day close (a loose end) |
| `totals.refresh` | venue, every 5 minutes, 10 days a beat | Kept totals of a closed day changed after close are built again; a closed day never built is caught up | `MEASURES_DIFFER` (late) and audit `MEASURES_CHANGED_AFTER_CLOSE` | the trail; `GET /api/measures/:id` | every figure page |

A job that gives up raises `JOB_GAVE_UP` for the manager, which climbs to the owner after 60 minutes and is mailed when it climbs.

## Messages (all through `outbox_messages`; none is sent without a key; tests send only to 127.0.0.1)

| Message | Kind | Written by | To | Says | Lands in |
|---|---|---|---|---|---|
| Invitation | INVITATION | onboarding: a new person, or an invitation sent again | the new person | a link made at send time (a token valid for its hours) | the trail (`ONBOARDING_INVITATION_CREATED`, `_RESENT`) |
| Password reset | PASSWORD_RESET | the person (forgotten), or HR or the owner (reset for them) | the person | a link made at send time | the trail |
| Reset-held notice | NOTICE | a reset asked within 24 hours of someone else changing the address | the old address | "A new password was asked for your Nimbus account" | the trail |
| Address changed notice | NOTICE | HR or the owner changes a person's address | the old address | that the address was changed, and when | the trail (`ACCOUNT_ADDRESS_CHANGED`) |
| Alert mail | ALERT | an alert kind with `mail: raised` (when raised) or `mail: climbed` (when it climbs) | the people told | the figure and the day; never an amount in the subject (T17-D29) | "What went wrong" if it fails |
| Digest | DIGEST | `digests.due` | the subscriber | "Your digest is ready"; no amounts in the mail | – |

## New alert kinds

| Kind | Told first | Climbs | Where | Clears |
|---|---|---|---|---|
| `BOOKS_WAITS_FOR_YES` | owner | – | Approvals | when the entry is posted or declined |
| `BOOKS_SECOND_PERSON` | owner, accountant (never the asker) | – | Approvals | when the month is opened again, or the first day is accepted or dropped |
| `JOB_GAVE_UP` | manager | owner after 60 minutes, mailed | Today | when somebody marks it seen (`POST /api/alerts/:id/seen`) |
| `MEASURES_DIFFER` | owner, accountant, mailed | – | Today | when somebody marks it seen |

## L1's walls

| Wall | L1 said | T17 closes it with | Proof |
|---|---|---|---|
| W1 | A hand entry waiting for the owner's yes, and a month waiting for a second person to open it again, tell nobody; only a list shows them | `BOOKS_WAITS_FOR_YES` (owner) and `BOOKS_SECOND_PERSON` (owner and accountant), raised on the wait and cleared on the answer, seen in `GET /api/alerts/needs-you` | `t17-part0.e2e-spec.ts`, repair d (`reports/proof/T17/part0_red.txt`, `part0_green.txt`) [emulation] |
| W2 | A first day waiting to be accepted tells the second person nothing | `BOOKS_SECOND_PERSON` raised when the opening draft is made and cleared on accept or drop | the same spec, the first-day case [emulation] |

Both walls are closed: the wait is told in the app's own "needs you" list. The question record that T19/S4 will add (stand-ins, answering from the phone) is not needed for the telling, and stays T19's work.
