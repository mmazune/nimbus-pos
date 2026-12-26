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
| 2b secrets and reset tokens | (d) and (e) red then green; (a)(b)(c) written in scratch, waiting for the red run of t15-tokens before they go in | |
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
- D12 The reviewer's rf-money probe closed a bill with MOMO with no succeeded intent, which an older API rule refuses (400), so the probe could not reach its assertion. Its setup plants the intent [emulation]; the assertions are unchanged.

## Left out (and which milestone brings it)
- `Branch.timezone` defaults to `UTC` in the schema and in tenancy (branch create). A venue made outside the demo loader starts as UTC until set. A default change touches the currency default too: owner ruling.
- Staff bank details: no such field exists in the schema, so none is stored or shown.

## Screens must change (Done-when 6)
- Happy hour: a serving picker when setting a window (`menuItemServingId`).
- Payroll (manager): show "withheld" where `payWithheld` is true, never 0.
- Open item: a seat picker (`guest`).
- Reservations: may show `localDay`; the date sent is already the local day, so nothing breaks.
