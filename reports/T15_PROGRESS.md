Skills loaded first: build-start, data-money, pipeline, slow-qa (loaded with the Skill tool before any code was opened); docs/skills/anticipate-gaps/SKILL.md and docs/skills/connected-systems/SKILL.md read as files. Not listed here: none missing.

# T15 progress (engines final: the four gaps, R29, the reach register, secrets and reset tokens, ready to deploy, the final engine run)

Branch `t15/engines-final`, cut from `t13/engines-4` (`a94ea307`), `rebuild/main` (`3c9b026f`) merged in.
Folder `~/Code/nimbus-t15`. API port 4300, Redis `redis-t15` on 6301 (only if needed). Databases `nimbus_event_t15_*`.
Rules: `rebuild/main:docs/prompts/{T15-engines-final,LONG-RUN-RULES,LOCAL-RUN}.md`.

Preflight [live, 26 Dec 2026]: `t11/touch-2` 53d4bf6d, `t12/back-office-2` 96326de2, `t13/engines-4` a94ea307 — all match.

RF review (`rf/final-review:docs/reviews/final-review.md`):
- Not there at phase 1 start.
- Read after phase 1 was built: v1 at `6eb52494`, the local, unpushed ref of RF's own worktree. The pushed `origin/rf/final-review` (`1e890085`) is still v0 ("none yet").
- v1 gives T15 blockers B1-B4, should-fix S1-S9, S15, S16 and S18, and notes N1-N4 and N6-N8. Every finding is graded [code].
- Probes `apps/api/test/rf-{momo,money,stock,rights}.e2e-spec.ts` were copied in unchanged.
- Re-read the review before each phase.

| phase | state | last commit |
|---|---|---|
| 0 merge rebuild/main, proof pictures out of git | done; `.loadmaster.toml` conflict kept both sides; check:repo green (2097 files) | `625c851c` |
| 1 four gaps + R29 | done: `t15-phase1` 41 cases, plus 11 related specs green under TZ=UTC | `9e264158` |
| RF fixes | probes red first (15 of 20 red), then green: the 4 rf-* specs plus t6-stores, t13-numbers, t13-printing, t13-followups, t15-rf-fixes (61 cases); fixed: B1–B4, S1–S9, S15, S18, and three rf-rights probes with no row; S16 answered (D-S16); S9/S15 race test running | `b43a4f89` |
| 2 reach register | done: nothing removed | `08c60851` |
| 3 image, stack, restore, RUNBOOK | done: 78 migrations in the image, health 200/503/200, production refusals, restore counts equal | `b6ff8077`, `1815c6fc` |
| 4 both orders, real cases x3, contract | done: 1,533/0 in both orders on fresh databases, real cases 387/387 third run, contract green; the fire/undo fault found and fixed | `e77153be`, `8a2cd5f2` |
| 2b secrets and reset tokens (see also e599d2df, cbfa0af6) | (d) and (e) red then green (`d86549d2`); (a)(b)(c) and RF R1/R2 red first (12 of 13 red on their own assertion), applied, green run going | `d86549d2` |
| 3 ready to deploy | todo | |
| 4 final engine run | todo | |

## Phase 1 in short
- **(a)** `PATCH /api/settings` with `stockAvailabilityMode` sends `stock.venue-mode.changed`. The stock service re-reads ITEM_SOLD_OUT and ITEM_LOW for every tracked item that follows the venue's mode. It does this one branch at a time, under an advisory lock, before the answer returns.
- **(b)** A happy-hour window may name one serving (`menuItemServingId`, new column). A serving line takes its own serving's happy price.
- **(c)** `POST /api/pos/orders/:id/open-item` takes `guest` (1-50). Split by seat carries the open item.
- **(d)** Reservations and events read and write times in the branch's zone (`common/day/branch-time.ts`). A time with no offset is read as the branch's wall clock. Lists by `date` use the branch's day. Reservation rows gain `localDay`.
- **R29**:
  - Slip, run and adjustment amounts are withheld (null, plus `payWithheld: true`) from anyone without `pos:hr:compensation:read`, which means everyone but Owner and Accountant. This includes the slip's nested run.
  - `/my-slips` stays whole.
  - People in payroll answers are reduced to the colleague projection.
  - Pay amounts are out of new audit rows.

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
- D22 Phase 4's first attempt is void for the Jest-order run: it reused the database run 1 had written (a manual reference already used, a posting already posted, a pay run already built), where T13 ran each order on a fresh database. The second attempt gives each run its own fresh database. The first attempt's default-order run did find one real fault, the fire/undo race, fixed in `e77153be` and passed alone ten times.
- D23 Two cases failed only at high load (23-35). `t9-self-review`'s 2.5 s limit also fails on the code before T15 under load (`phase4_timing_ab.txt`); HEAD 10/10 alone. `t13-numbers` failed on HEAD at load 23-35 (a pool wait in `receiveDelivery`), then passed 10/10 alone and 3/3 against base 3/3 at load 9-19 (`phase4_flaky_x10.txt`). Base was never run at load 23-35, so it is not shown to be older than T15; R1's extra query per branch-named request adds pool pressure. Not loosened; a load risk for the owner.
- D19 `main.ts` runs the start-up guard and reads the key ring before it loads the application module, so a refused production start opens no database and no listener.

## Left out (and which milestone brings it)
- `Branch.timezone` defaults to `UTC` in the schema and in tenancy (branch create). A venue made outside the demo loader starts as UTC until set. A default change touches the currency default too: owner ruling.
- Staff bank details: no such field exists in the schema, so none is stored or shown.

## Screens must change (Done-when 6)
- Happy hour: a serving picker when setting a window (`menuItemServingId`).
- Payroll (manager): show "withheld" where `payWithheld` is true, never 0.
- Open item: a seat picker (`guest`).
- Reservations: may show `localDay`; the date sent is already the local day, so nothing breaks.
