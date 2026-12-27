Skills loaded first: build-start, data-money, pipeline, slow-qa. `docs/skills/anticipate-gaps/SKILL.md` and `docs/skills/connected-systems/SKILL.md` were read as files.

# T15 report: engines final

Branch `t15/engines-final`, cut from `t13/engines-4` (`a94ea307`), with `rebuild/main` merged in. Folder `~/Code/nimbus-t15`. Every claim is graded [live] (run here, on this Mac, against a throwaway database or container), [emulation] (run, with one condition set by hand), [code] (read, or proved by a unit test) or [asserted] (not checked in this run).

Review read: `rf/final-review`, review **v2** at `f98992c2` (26 Dec 18:55 EAT), then **v3** at `71d33c66`, read again before the push. It gives T15:
- the blockers B1–B4;
- the rights findings R1 and R2;
- the should-fix S1–S9, S15, S16 and S18–S22.

v3 adds S22. It also shows B1's four-identical-callbacks race red in 2 runs of 3. T15's fix covers that race (the order lock and the unique index), and `rf-momo` is green in every run here.

**Verdict: done.** Every Done-when line is proven below or settled by a numbered decision. Every gate is green [live]. The owner's items are in the closing block.

| Gate | At | Result | Proof |
|---|---|---|---|
| API typecheck | `e5c36dbe` | 0 errors | #21236 [live] |
| API build | `e5c36dbe` | 0 | #21239 [live] |
| API unit | `e5c36dbe` | 78 suites, 1,353 passed, 0 failed | #21237 [live] |
| Default e2e, T4 order, fresh database | `e77153be` | 100 suites, 1,533 passed, 0 failed, 6 skipped | `phase4_e2e_default.txt` [live] |
| Default e2e, Jest's order, fresh database | `e77153be` | 1,533 passed, 0 failed, 6 skipped | `phase4_e2e_jest_order.txt` [live] |
| Real cases from E1 onwards (D13), runs 3, 4, 5, fresh database each | `e77153be`, `e5c36dbe`, `e5c36dbe` | 387/387, 388/388, 388/388 (S22 added one) | `phase4_e2e_real_cases_run{3,4,5}.txt` [live] |
| eslint on the changed `apps/api` files (no `--fix`) | `4abbceeb`, then `orders.service.ts` and `t6-rights-matrix` after it | 0 errors (warnings `no-explicit-any` only) | `eslint_changed_files.txt`, #21175, #21199 [live] |
| `pnpm check:event` | `e77153be` | green | #21189 [live] |
| `check:secrets` / `check:repo` | `e77153be` | green, 2,083 / 2,153 files | #21190, #21191 [live] |
| Image, stack, health 200/503/200, production refusals | `e5c36dbe` | passed; image `9c7578ba…` | `phase3_stack_health.txt` [live] |

`e5c36dbe` (S22) changed one e2e check and the rights rulings, nothing under `apps/api/src`. The two full runs are at `e77153be`, and the three real-case runs cover the T6 rights suite on both commits.



## Done when, line by line

### 1. Every RF finding owned by T15 is fixed with its probe passing, or answered

| finding | what was wrong | fix | probe | red first | green |
|---|---|---|---|---|---|
| B1 | the mobile-money callback moved money on its body: a voided bill was paid, an intent above the balance was accepted | the status is fetched from MTN server to server when the adapter is on; the callback runs under the order lock and then the intent lock; it moves only from PENDING/REQUIRES_ACTION, records the intent's own amount capped at the balance, and writes nothing on a voided or closed bill (audit `PAYMENT_UNAPPLIED`). An intent above the balance is refused (409 `INTENT_ABOVE_BALANCE`). New partial unique index: one MOMO payment per bill and reference. A repeated reference on the close is a 409 `MOMO_REFERENCE_USED`, not a 500 | `rf-momo` (2 of 4) | yes [live] | yes [live] |
| B2 | a part-move of a sent line left the stock lineage | `moveLine` copies `partMetadata(line)` | `rf-stock` | yes | yes |
| B3 | a booking cancelled twice at once freed its seats twice | cancel under `FOR UPDATE`, guarded update, seats freed only if the row changed; `issueTickets` re-reads the status under its lock | `rf-stock` | yes | yes |
| B4 | expected cash subtracted every refund in the branch, and lost fully refunded cash sales | cash COMPLETED + REFUNDED of this till; only refunds of this till's cash payments; the shift figure the same | `rf-money` ×2 (the card probe is the reviewer's v2 form) | yes | yes |
| R1 | a token's rights were the union over every branch | a request that names a branch (`X-Branch-Id`) carries only the roles that apply there (no scope, this organisation, this branch), for the permission guard and the waiter-only rules alike | `t15-rf-r1r2` (written before the fix, as the review asks) | yes [emulation: the second branch's role set by Prisma] | yes [live] |
| R2 | an owner of another organisation was an owner here | the owner reach counts only organisations where the Owner role applies; a PIN setup also needs `identity:user:write` by the roles of that branch | `t15-rf-r1r2` | yes [emulation] | yes [live] |
| S1 | a line void below a pending payment left the payment stuck | total-lowering writes refused while a payment is PENDING; `POST /api/pos/payments/:id/cancel-pending` | `rf-money` | yes | yes |
| S2 | a post-close void wrote no Refund rows | one COMPLETED Refund per payment, in the same transaction | `rf-money` | yes | yes |
| S3 | three meanings of "paid" | one `TAKEN_STATUSES`; sales-by-waiter gains refunded and net | `rf-money` | yes | yes |
| S4 | two open counts of one item | refused under the store's advisory lock (409 `ITEM_ON_OPEN_COUNT`) | `rf-stock` | yes | yes |
| S5 | a PO received twice | PO locked, RECEIVED refused (409 `PO_ALREADY_RECEIVED`), the route keyed | `rf-stock` | yes | yes |
| S6 | the close's limit check used lines read before the lock | the limit and the manager's note are read again under the lock | `stores.count-close.spec.ts` (unit) | yes, against the code before the fix (`rf_s6_red_then_green.txt`) [code] | yes [code] |
| S7 | anyone could mark a queued job printed; a dead taker held a job for ever | printed/failed only by the taker (or the asker of a queued job), in the write's where clause; a 2-minute lease | `rf-rights` + `t15-rf-fixes` | yes | yes |
| S8 | refunds misled on the receipt | each refund under its payment, "Kept after refunds", "Still to pay" only for what was never taken | `t15-rf-fixes` | — (no probe given) | yes |
| S9 | the send locked stock in recipe order | every level the send writes is locked in one sorted pass; a fault on a BLOCK-checked line refuses the send | `t15-rf-races` (10 sends at once, opposite recipe orders) | — (no probe given) | yes [live] |
| S15 | the "not made" give-back ran after the void | in the void's own transaction | `t15-rf-races` (same transaction id) | — | yes [live] |
| S16 | **answered, not done as asked** (decision D-S16) | | | | |
| S18 | stock lost in transit vanished | the issued amount arrives; what did not arrive leaves as `MISSING` (`TRANSIT_LOSS`), and counts as waste | `t6-stores` updated | — | yes |
| S19 | the old discount route went round the stale check | 409 `ANSWER_THE_REQUEST` on approve and reject (also from the unified inbox, which calls the same methods) | `rf-rights` | yes | yes |
| S20 | a key that ended in a 5xx answered 409 with no code | `IDEMPOTENCY_OUTCOME_UNKNOWN` | `rf-rights` | yes | yes |
| S21 | "print again" of an old bill gave the old version | a changed bill printed again is a new version | `rf-rights` | yes | yes |
| S22 (review v3, `71d33c66`) | `pos:menu:availability:write` is seeded but has no matrix row, so T6's rights walk is red once a screen calls those routes; the seed check only walked the file's keys | a new T6 check: every key the seed grants to a matrix role has expected holders. The key gets a ruling with the five holders the seed already gives, so nobody's rights change. The matrix row itself is outside T15 (Left out) | `t6-rights-matrix` (the reviewer's evidence is that suite red on the merged tree) | yes, on exactly that key (`rf_s22_red_first.txt`) | yes, 6/6 (`rf_s22_green.txt`) |

Proofs: `reports/proof/T15/rf_probes_red_first.txt` (15 of 20 red, v1 probes), `rf_probes_green.txt`, `rf_probes_green_2.txt`, `rf_races.txt`, `rf_s6_red_then_green.txt`, `phase2b_abc_rf_r1r2_red_first.txt`, `phase2b_abc_rf_r1r2_green.txt` (19 suites, 142 passed).

**S16, answered (D-S16).** The review asks that a mobile-money refund wait PENDING until a reference is given. The reviewer's own B4 probe and the touch screens make a MoMo refund with no reference and expect it COMPLETED, so holding it would break both. Instead it keeps a `reference` when one is sent and otherwise records `awaitingReference: true`. The refund sheet (T14) must ask for the reference; then the rule can tighten. The cash part needs no new row: the Refund row of this till's cash payment is the drawer movement (B4).

Notes N1–N8 are the reviewer's notes, not given to T15 as fixes; they are left for the milestone the review names.

### 2. The four gaps and R29 are fixed with tests

Done in phase 1 (`9e264158`): `t15-phase1.e2e-spec.ts`, 41 cases, every seeded role for R29 and a race for (a); with 11 related specs 194/194 green under `TZ=UTC` [live]. Phase 4 ran it again three times, each on a fresh database, all green [live].

### 3. The register is filled and no module was removed; 2b's five points each have a test that was red first

- Register: `docs/direction/keep-park-remove.md`, from the reach scripts run again (`reports/proof/T15/phase2_reach_register.json`); nothing removed (`08c60851`).
- 2b, each red first:

| point | test | red first | green |
|---|---|---|---|
| (a) key pair with a kid; a retired kid refused | `t15-tokens` (a): ES256 with `kid`; a forged HS256 with the old secret, an unknown, missing or retired kid, a wrong algorithm and no signature are 401; a kid still listed for rotation is 200 | yes: the old code signed HS256 and accepted the forged token (200) [live] | yes [live] |
| (b) production refuses to start unsafe | `t15-tokens` (b): three production starts of `src/main.ts`: `NIMBUS_EXPOSE_RESET_TOKENS=true` and a sandbox MTN target exit 1 with `refusing to start: …`; sound settings start | yes: the old code started with the switch on [live] | yes [live]; also in the image (phase 3) |
| (c) no token in an answer; spent on the till | `t15-tokens` (c): forgot-password, invitation create and resend, frontline onboarding and a started reset carry no `inv_`/`prt_`; the invitation is accepted on the till by id; a first password and a reset are set on the till; a waiter is refused; a manager cannot open an Accountant's account (403 `TARGET_HOLDS_MORE_RIGHTS`), the Owner can | yes: tokens in the answers; the till routes missing [live] | yes [live] |
| (d) lint loses `--fix` | `check:repo` fails on a lint script that rewrites files | yes (`phase2b_d_red_first.txt`) | yes (`check:repo` green) |
| (e) a secret scan on every change | `tools/check-secrets.test.mjs`, 14 tests, each planted fake red | yes (`phase2b_e_red_first.txt`) | yes (`phase2b_e_green.txt`; the tree: green, 2072 files) |

The gaps register for 2b is `reports/T15_GAPS.md` (the anticipate-gaps small mode).

### 4. Image, stack, health 200/503, restore; the RUNBOOK names every variable and no value

- Image: `deploy/api.Dockerfile` builds `nimbus-api:t15` for linux/arm64 built again at HEAD `e5c36dbe` (`loadmaster run api-image`, passed; image `9c7578ba…` in the proof) [live]. The proof below is from that image; the earlier run on `ee8b4955…` gave the same results.
- Stack: `reports/proof/T15/phase3_stack_health.txt` [live]. From `deploy/compose.yml`, every value made in the shell for the run and never written: postgres and redis up; `migrate` (prisma migrate deploy in the image) applied all 78 migrations, the T15 one included; the API answered `GET /api/health` **200** `{"status":"ok","db":"ok"}`, then **503** `{"status":"error","db":"error"}` with postgres stopped, then **200** again after it started. The same image in production refused to start with `NIMBUS_EXPOSE_RESET_TOKENS=true` and with a sandbox MTN target (exit 1, `refusing to start: …`, the setting named, never its value). The stack and its volumes were taken down after.
- A missing `QUICK_PIN_PEPPER` also stops a production start; the first stack run found that compose did not pass it, so `compose.yml` now requires it.
- Restore: `reports/proof/T15/phase3_restore_counts.txt` [live]: `deploy/backup.sh` dumped a migrated, seeded database, restored it into an empty one, and every table's count matched (193 tables, 4,018 rows). Restoring into a database that has tables is refused (exit 65).
- RUNBOOK: `tools/check-runbook-env.mjs` checks that every setting the code reads is named in `docs/deploy/RUNBOOK.md` and that no value is written there (red first: `phase3_runbook_env_red.txt`).

### 5. Phase 4

- **0 failed in both orders** [live]. Each run had its own fresh database, migrated and seeded:
  - T4 order: 1,533 passed, 6 skipped (`phase4_e2e_default.txt`).
  - Jest's order: 1,533 passed, 6 skipped (`phase4_e2e_jest_order.txt`).
- **Every real case from E1 onwards (D13), three runs in a row, all green** [live]. The 49 real-case suites ran alone three times in a row, each on a fresh database: run 3 387/387 at `e77153be`, runs 4 and 5 388/388 at `e5c36dbe` (`phase4_e2e_real_cases_run{3,4,5}.txt`). They are also inside both full runs, so five runs green in all. The flaky rule: `t13-numbers` and `t9-self-review` ten of ten alone each (`phase4_flaky_x10.txt`, D23).
- **Contract test** `t15-contract` [live]:
  - Green in all three runs.
  - 21 answers are compared with their shapes recorded on the code before T15 (`test/fixtures/t13-answer-shapes.json`, D18). No answer lost a field, except where a finding required it: the three token fields 2b (c) removes (`invitations[].invitationToken`, resend `invitationToken`, frontline `passwordSetup.setupToken`).
  - Controls: the same set of answers on both sides, and no empty shape.
- **First attempt, and what it found** (D22):
  - The default-order run failed T2's fire/undo race: the undo answered "gone to the kitchen" before the fire had gone. That was a real fault, fixed in `e77153be`. The race then passed alone ten times in a row (`phase4_fire_undo_race_x10.txt`). The red evidence is that first run only. Its log was overwritten by the second attempt, and the failure text is quoted here as it was read then: `Expected [409, true, 1]`, `Received [409, false, 0]` at `t2-starters-mains.e2e-spec.ts:306` [asserted: read in this session, file gone].
  - The Jest-order run had reused run 1's database and is void.
  - Two load-sensitive cases (`t9-self-review` 2.5 s, `t13-numbers` 50 at once) also fail on the code before T15 at high load (D23, `phase4_timing_ab.txt`). Both passed in all three final runs.
- Engines and races: each of T15's engines has its real case plus a race test. These are `t15-phase1` (with the (a) race), `t15-rf-races` (S9, S15) and `rf-*`, all inside the three runs above.

### 6. Screens that must change

T15 touched no screen (`apps/web/**` is not T15's). These must change because of T15's answers [code: read in `apps/web/src`]:

| screen / file | why | what to do |
|---|---|---|
| Manager invitations (`apps/web/src/lib/manager/invitations-api.ts`, `-types.ts`, `-context.ts`) | the create and resend answers have no `invitationToken`; they carry `acceptOn: 'TILL'` | drop the token display; on the venue till, open the invitation and let the person type their password: `POST /api/onboarding/invitations/:id/accept-on-till` `{newPassword, firstName?, lastName?}`. A 403 `TARGET_HOLDS_MORE_RIGHTS` means the Owner must open it |
| Manager staff, password login (`staff-api.ts`, `staff-context.ts`, `ManagerCredentialResetAction.tsx`) | frontline onboarding's `passwordSetup` is `{pending, acceptOn:'TILL', expiresAt, singleUse}`, no `setupToken`; the reset answers `{ok, userId, expiresAt}`, no `_devOnlyDeliveryPreview` | after "start reset" (or onboarding), a till step where the person types the password: `POST /api/hr/employees/:id/credential-reset/complete-on-till` `{newPassword}`; 409 `NO_LIVE_RESET` means start one first |
| Forgot-password page | the answer never carries a token | show only the generic message, and "ask your manager at the till" |
| Refund sheet (T14) | S16, D-S16 | ask for the mobile-money reference (`reference`, up to 64 characters) on a MoMo refund |
| Sales by waiter (report book) | S3 | may show the new `refunded` and `net` columns |
| Waste report | S18 | rows of type `MISSING` with reason `TRANSIT_LOSS` now appear |
| Receipt print | S8 | the receipt lists refunds and "Kept after refunds"; nothing to change unless the screen re-renders the receipt itself |
| Any screen that sends `X-Branch-Id` | R1 | rights now follow the branch named: a person with roles in two branches sees in each branch only what that branch's roles allow. Menus built from the token's union may show an action that answers 403; build them from `/api/auth/me` for the branch |
| Payment intent (MoMo prompt) | B1 | an intent above the bill's balance answers 409 `INTENT_ABOVE_BALANCE`; a repeated reference on a close answers 409 `MOMO_REFERENCE_USED` |
| Pending payment | S1 | while a payment is pending, void/discount/open-item answers 409; the manager's way out is `POST /api/pos/payments/:id/cancel-pending` |
| Stock count, delivery | S4, S5 | 409 `ITEM_ON_OPEN_COUNT`, 409 `PO_ALREADY_RECEIVED`; the delivery route takes an `Idempotency-Key` |
| Old discount approve/reject, unified inbox | S19 | a discount asked on the device answers 409 `ANSWER_THE_REQUEST`: answer it on its approval request |
| Print station | S7 | "printed"/"failed" only by the station that took the job (403/409 `JOB_TAKEN_BY_ANOTHER` otherwise); a job whose taker went quiet for 2 minutes comes back to the queue |

Phase 1's own screen notes are in `reports/T15_PROGRESS.md` (happy hour per serving, payroll "withheld", open-item seat, reservations `localDay`).

## Decisions taken

- D1 Throwaway databases are named `nimbus_event_t15_<x>` (`tools/t15-fresh-db.sh`, a copy of T13's, with `--empty` for restore drills).
- D2 The router allows one push an hour and three a day on this branch. The branch is pushed at phase ends, not per commit.
- D3 Happy hour per serving: a window is for the item (no serving) or for one serving, each with its own price. An item-level window does not price a serving line: a bottle and a jug cannot share one happy price. A serving with no window of its own keeps its normal price. The price is fixed when the line is added (the locked offer base), and an edit keeps it.
- D4 Reservations and events use the calendar day in the branch's own zone; an unknown zone falls back to Africa/Kampala. `Branch.timezone`'s schema default of `UTC` and the tenancy default are left alone; that is listed under Left out.
- D5 The phase-0 baseline e2e (`reports/proof/T15/phase0_baseline_e2e.log`) is void: source was edited while it ran, so ts-jest compiled half-made files and 21 suites did not compile. T13's 0 failed at `a94ea307` (1,451 passed) is the pre-merge baseline. Rule kept since: no source edit while a run is in this folder.
- D6 R29 gates on the existing `pos:hr:compensation:read` (Owner and Accountant), not a new right. Rule 18 (Manager has every right but that one) then holds as it is.
- D7 R29 covers payroll adjustments (bonus, advance, penalty, deduction): a named person's amount is pay.
- D8 The venue's mode event is sent whenever the field is sent, even unchanged. With two managers switching at once, the last evaluation, run under the lock, then always reads the winning mode. The cost is one re-read of the tracked items on each save of the settings form (6 items in the seeded venue).
- D9 RF findings that share a file are one commit naming each finding and its probe (`git add -p` is not available here); every other finding is its own `fix(rf)` commit.
- D10 Three rf-rights probes had no row in the review's table (print-again of an old bill, the replay code after a 500, the old discount route). They are in `apps/api`, so they were fixed, not left red.
- D11 The PIN setup token (`pst_`) stays in the issue-quick-pin answer: it is spent on the same device by the person, 15-minute TTL, single use. Recorded as the weakest link in `reports/T15_GAPS.md`.
- D-S16 A mobile-money refund is not held PENDING: the reviewer's own B4 probe and the touch screens make one with no reference and expect COMPLETED. It keeps a `reference` when one is sent and otherwise records `awaitingReference: true`. The refund sheet (T14) must ask for the reference. Cash: the Refund row of a cash payment on this till is the drawer movement (B4); `REFUND_PAYOUT` stays for manual payouts, so nothing is subtracted twice.
- D12 The reviewer's rf-money probe closed a bill with MOMO with no succeeded intent, which an older API rule refuses (400). Superseded: review v2 (`f98992c2`) changed that probe to a card refund itself, and the tree now carries the reviewer's v2 file unchanged.
- D13 "Every real case from E1 onwards" is read as the engine-track specs: `e1*`, `e1f*`, `t2*`, `t6*`, `t9*`, `t13*`, `rt6*`, `rt9*`, `rf-*`, `t15-*`. They run three times in a row in phase 4.
- D14 The root `package.json` (outside T15's folders) gains `check:secrets` and `verify`. 2b (e) asks for a scan on every change, and the router's `ccr ci` runs `pnpm verify` before every push; there is no other door with Actions off. Additive; listed for the owner.
- D15 A password set on a till is opened only by someone who already holds every right the account will have in that branch (`assertActorCoversTarget`). Without it, the in-person path would let a Manager set the Owner's or the Accountant's password, and so read pay (rule 18, R29). So t6-private and t9-self-review, which had a Manager accept an Accountant's invitation, now have the Owner open it.
- D16 Waste counts `MISSING` movements only when the reason is `TRANSIT_LOSS` (S18). A `MISSING` take-out by hand opens a count task and an alert, as before T15, and is not called waste until the count says so.
- D17 Review v2 arrived mid-run (`f98992c2`) with R1 and R2 for T15, graded [code], "probe to write before the fix". Both probes were written and run red first (`t15-rf-r1r2`), then fixed. v2's S19, S20 and S21 are the three probes D10 called rowless.
- D18 The contract test's baseline was recorded on the pre-T15 code: an export of `d21d847f` (`git archive`, not a worktree) in the scratchpad, on its own database `nimbus_event_t15_base`, with the T15 spec copied in. Every question must answer 2xx in both runs.
- D20 "eslint clean on changed files" is read as T13 read it: 0 errors, warnings allowed (`no-explicit-any`, as around them). The 435 prettier errors in the changed files, most older than T15, were fixed by running the repository's own prettier on exactly those files; no lint script with `--fix`.
- D21 The reviewer's four probe files (`rf-momo`, `rf-money`, `rf-rights`, `rf-stock`) are kept byte-identical to `rf/final-review` and left out of formatting and of the eslint set, so that what passes is the reviewer's own probe.
- D22 Phase 4's first attempt is void for the Jest-order run: it reused the database run 1 had written, where T13 ran each order on a fresh database. The second attempt gives each run its own. The first attempt's default-order run found one real fault, the fire/undo race, fixed in `e77153be` and passed alone ten times (`phase4_fire_undo_race_x10.txt`).
- D23 Two cases failed only at high load (23-35, from other sessions). Neither is loosened. Per suite, what was shown:
  - `t9-self-review`, a send under 2.5 s: the code before T15 fails the same limit under load (2,882 ms, `phase4_timing_ab.txt`). HEAD then passed ten of ten alone at load 8-20 (`phase4_flaky_x10.txt`). Older than T15.
  - `t13-numbers`, 50 deliveries at once: it failed on HEAD twice. Once was in the void reused-database run. Once was alone at load 23-35, with "Unable to start a transaction in the given time" in `receiveDelivery` (a pool wait). It then passed ten of ten alone on HEAD at load 9-14. Base against HEAD, alternated, passed three of three each at load 14-19.
  - The code before T15 was never run at load 23-35, so it is **not shown** that this failure is older than T15.
  - The T15 change that adds pool pressure there is R1: a request naming a branch makes one more query, to read that branch's roles.
  - These deliveries name no purchase order, so S5's lock is not on their path.
  - Listed for the owner as a load risk.
- D19 `main.ts` runs the start-up guard and reads the key ring before it loads the application module, so a refused production start opens no database and no listener.

## Left out, and which milestone brings it

| Left out | Why | Brought by |
|---|---|---|
| S16 strict: a MoMo refund held PENDING until its reference is typed | the reviewer's B4 probe and the T14 sheet expect COMPLETED with no reference (D-S16) | J1, once T14's refund sheet asks for the reference |
| The PIN setup token (`pst_`) in `issue-quick-pin`'s answer | the PIN is typed on the till by its owner in the same visit; the token never leaves the device that asked (D11, GAPS weakest link) | T20 (sign-in and devices: a device-bound setup) |
| A branch time zone default other than Africa/Kampala for a new branch | needs the owner's ruling for venues outside Uganda | T16 (the company behind each branch) |
| Staff bank details for the payroll file | no field exists; nothing was invented | T17 or the payroll run that follows it |
| The `rights-matrix.json` row for `pos:menu:availability:write` (S22) | the file is not in T15's folders; the ruling in `packages/db/prisma/rights-rulings.ts` holds its holders until then | owner or K4 |
| Rights-matrix rows for the two new till routes | the matrix document is not in T15's folders; the routes are guarded by existing rights (`onboarding:invitation:write`, `auth:credential-reset:write`) | K4 (every right guards something) |
| Print-queue read routes are wider than the matrix (minor, in the review) | not a blocker; widening or narrowing is a rights decision | K4 / T19 |
| `docs/ARCHITECTURE.md:100` still says access tokens are HS256 with `JWT_ACCESS_SECRET`; `CLAUDE.md`'s lint line names the old `--fix` script | outside T15's folders | owner, or K3 |
| Removing `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` from the environment | the first release with key pairs must run first | owner, after J1 deploys |
| Off-site copies of the nightly backup | needs a bucket and a token that only the owner can make | owner (RUNBOOK §5) |

## What another track must know

- **T14 / J1 (screens):** the till routes `accept-on-till` and `complete-on-till` replace every token link; the web libraries under `apps/web/src/lib/manager/invitations-*` and `staff-*` still read `invitationToken`, `setupToken` and `_devOnlyDeliveryPreview` and will show nothing there. See section 6.
- **Every caller:** `X-Branch-Id` now narrows the rights to that branch (R1). A test or screen that relied on a role in another branch now gets 403.
- **Every e2e:** `JWT_SIGNING_KEY`/`JWT_SIGNING_KID` are made in memory when unset outside production; nothing to set for tests. Production refuses to start without them, without `QUICK_PIN_PEPPER`, with `NIMBUS_EXPOSE_RESET_TOKENS` on, or with a sandbox payment target.
- **Migrations:** one new migration, `20261226120000_t15_rf_momo_one_payment` (a partial unique index). Before it is deployed, run the duplicate check in RUNBOOK §3: it fails on a database that already holds two MOMO payments with one reference on one bill.
- **Root `package.json`** gains `check:secrets` and `verify` (D14); `ccr ci` runs it before every push.
- **Tests outside T15's own new specs that T15 updated** (they read tokens T15 removed, or had a Manager open an Accountant's account): `bg1-onboarding`, `bg1.1-frontline-pin-admin`, `rt6-privacy`, `rt9-rights`, `t6-private`, `t9-self-review`, `t6-stores`, `t6-rights-matrix` (S22), `t13-numbers`, `app.e2e-spec`; unit specs `client-onboarding.service`, `password-lifecycle.service`, `quick-pin.service`, `app.controller`, `branch-time`, `discounts.service`, `events.service`, `payments.service`, `refunds.service`, `reservations.service`, `stores.count-close` (each changed beside the code it tests).
- **The reviewer's four probes** (`rf-momo`, `rf-money`, `rf-rights`, `rf-stock`) are byte-identical to `rf/final-review` and are not formatted (D21).
