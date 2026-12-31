# T19 read-back

Model: Opus 5.5 (claude-opus-5-5). Branch `t19/rights`, cut from `rebuild/main` at `708e0bdd` (T17 merged). Skills loaded first: build-start, data-money, slow-qa, pipeline; read as files: connected-systems, anticipate-gaps (small mode, grid in `reports/T19_GAPS.md`).

Preflight: `reports/T17_REPORT.md` exists; `nimbus_event_t19_e2e` made, migrated and seeded; the baseline `loadmaster run api-e2e` is in `reports/proof/T19/baseline_e2e.txt`. The demo copy `nimbus_event_t19_democopy` was loaded by `demo-venue/run.sh` at `708e0bdd` before any change (Done-when 9).

## What I am asked, in my words

0. **T17 read again, five repairs, each red first.** (a) While a day is open, sales, guests, units and cost count what was sent and not voided, on open bills too, and the answer says how much is not paid yet; a closed day and day-tax do not change. (b) A refund of an amount, and a void after close, are shared over the bill's lines by value, each line giving back the tax it kept; day-tax, the register, the receipt and the refund paper agree; old line-less refunds get lines from a migration that says how many. (c) A job lease and an outbox lock count from the moment of taking, not the start of the beat. (d) `job_runs`, `day_totals`, `day_total_builds` write no change line; they stand on one named list with the reason, and the check refuses any other table without the trigger. (e) The owner holds the books' writing keys again; what he writes alone is marked "owner acted alone"; the exception leaves `covers-target.ts`. Then three attacks on each of T17's five places.
1. **Roles a business owns.** A business gets its own copy of each shipped role: rename, change, copy, put away. A person holds a role at one branch, with a first and last day. A `UserRole` with no organisation takes its organisation and branch from the membership that names the same role; where it cannot be told it is listed and counts nowhere. Extras and removals for one person, with giver, why, from and until; a removal beats everything.
2. **Giving too much is refused.** Not what you do not hold here today, not above your own limit, not for longer than you hold it, not to yourself, not to your own level or above. The RS7 wall; no pay below the owner; never `pos:hr:compensation:read` to a manager; RS10's six acts cannot be given. A right on money, pay, people or a locked month waits for a second person. The last owner cannot be removed. Two duties that must be apart are named before the save (B-RGT-011).
3. **Timed rights and stand-ins.** A timed right ends by itself (12 h from a supervisor, 30 days from a manager, 90 from the owner) and is never passed on. A stand-in has dates and says yes; gets the other's rights except pay, personal details and giving rights; each entry carries both names; the two never ask and answer each other.
4. **Limits that add up**: per act, per person's evening, and the supervisor's own word plus her yes to others (S-15). Ten small are one large. Two at once cannot both pass. Settings of the venue, starting at S-12, S-14, S-15.
5. **One way to ask.** `ApprovalRequest` for every kind; leave and shift swaps in the same list. The answerer holds the right here, is not the asker, and is on shift. After 3 minutes: the next person up, or the stand-in; after that a supervisor holding a till acts alone up to 50,000 in the evening, said (V3-62). One answer for one ask, one amount, one version, once; a change asks again. The asker sees the answer.
6. **The drawer.** Take over a till (two count, the old closes with its own difference, a new one opens in the new name with what was counted, somebody else checks it). A count without warning. A second name with a PIN on the safe, on a pay-out above 20,000, on pay-outs with one name above 60,000 in an evening, on a deposit and on a till's change money. A count's answer never says what should have been there.
7. **Out at once.** Stopped, let go, role changed, right taken back: the next press refused within 5 seconds on every device, open sign-ins end; their tables, asks and till go to the supervisor, who is told.
8. **"May I?"**: one endpoint answers go / ask (and who) / no (and why); a person's rights with where each came from; a rights log nobody can alter.
9. **What still stands open tonight**: one list (open bills, tills, asks, goods not signed for, orders not sent, people on shift, lone acts unchecked), each with its person and its page.

## Decisions taken before code (numbered T19-Dn, continued in the progress file)

- **T19-D1 Names.** Databases `nimbus_event_t19_*`; API 5200, web 4100. Routes stay under `/api` with the codebase's nouns (as L1-D2 and T17-D1): `/api/rights/...`, `/api/people/:id/grants`, `/api/stand-ins`, `/api/approvals/...`, `/api/tills/:id/take-over`, `/api/tills/:id/checks`, `/api/day/open-tonight`.
- **T19-D2 Roles stay in `roles`.** A business's copy is a `roles` row with `org_id` set and `copied_from_id`; ours keep `org_id` null. `name` stops being unique across the system: one shipped name (partial unique where `org_id IS NULL`) and one name per business. Copies are made for every existing business by the migration, and for a business that has none on its first rights act. A `UserRole` or `Membership` that names a shipped role in a business that has copies counts as that business's copy.
- **T19-D3 One resolver.** `rightsHere` becomes the one place that answers "which rights does this person hold here, now, and from where": roles held at this branch today, extras, removals, stand-ins, with the source of each. The token's list no longer decides anything: the sign-in check reads the live answer on every request (with or without a branch), so a change counts at the next press.
- **T19-D4 On shift** means an OPEN `shifts` row opened by the person at this branch (the record that exists; P6 brings the rota). The owner needs none (RS5).
- **T19-D5 The evening** is the venue's business day (its cut-off hour), the day every other T17 figure uses.
- **T19-D6 Stand-in exclusions**: pay (`pos:hr:compensation:*`, payroll), personal details (`pos:hr:personal:*`, `hr:*` reads of a person), and giving rights (`pos:perm:*`, `identity:*`, `tenancy:roles:*`) never pass to a stand-in.

## What I will not do

Screens (S1, S3, T22); passkeys, devices, lost machines (T20); the states of a day (T21); mirror and "under review" (T33); several branches (T50); WhatsApp or push. No new package. No real name, phone or venue data.

## First steps

Part 0 (a to e, each red first), then the three attacks on each of T17's five places, then parts 1 to 9 in order.
