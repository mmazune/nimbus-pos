Model: the work ran on Opus (claude-opus-5-5), as the prompt names.

# J1 report: the join, the screens T15 changed, what T14 asked, and the proof

Branch `j1/join`, from `t14/screens-final` (854764f9). Web :3400, API :4400, databases `nimbus_event_j1_*` (all dropped at the end). Decisions D1 to D40 are in `reports/J1_PROGRESS.md`; each is referred to here by number. The tests outside J1's own that J1 updated (rule 23) are listed there too.

Evidence grades: [live] driven on the running stack as the real person; [emulation] driven on the running stack with one outside party stood in for (the mobile-money network); [code] read in the code or proved by a unit test; [asserted] said without a check in this session.

**To go back:** `854764f9` (the base, before the merges).

## Done when, line by line

| # | Done when | Result | Proof |
|---|---|---|---|
| 1 | The four branches are ancestors, every conflict listed | **done**. 854764f9, 317d42b7, 411db22d and aedd9747 are ancestors of the last commit (`git merge-base --is-ancestor`, run on HEAD at the end, `final_gates.txt`); 28 lines of conflicts, hunk by hunk, with how each was settled | `phase1_merge_conflicts.txt` [code] |
| 2 | Every phase-1 gate green on the last commit | **done** on cd770b0f (code 4dcf858a, then report commits only): every task of `phase1_gates.txt` run again. api-typecheck, api-build, api-unit (1,358 passed), web-typecheck, check-event, check-repo, check-secrets, check-secrets-test (14 passed) and check-ui all passed | `final_gates.txt`, block "final end gates" [code] |
| 3 | All 14 lines on screen, each with a browser test; the token search finds nothing | **done**. `e2e/j1/section6.spec.ts` with the screens and night acts: 23/23 (`j1_specs_run_12.txt`), and in every counted suite run. The token search (`invitationToken`, `_devOnlyDeliveryPreview`) finds nothing in `apps/web/src`; the API keeps them as its own internals (D6) | PROGRESS "Section 6, read as 14 lines" [live] |
| 4 | Every phase-3 line red first or settled by a numbered decision | **done**. The table below: 11 lines red then green; three settled by D17, D30, D32 | below [live]/[code] |
| 5a | Both API orders 0 failed | **done** (on ee935814; no API or database code has changed since, `git diff --stat ee935814..HEAD -- apps/api packages` is empty). Order A (`api-e2e`) and order B (`api-e2e-jest-order`), each on its own fresh database: 101 suites passed, 1 skipped; 1,547 tests passed, 6 skipped, **0 failed** | `phase4_api_e2e_order_a.txt`, `_b.txt` [live] |
| 5b | Probes 20/20 in three runs | **done**. rf-momo, rf-money, rf-rights, rf-stock: 20 passed of 20, three runs, three databases | `phase4_probes_three.txt` [live] |
| 5c | Browser suites three runs | **done** on the final code (4dcf858a): three runs, each its own call (a call over 45 minutes is cancelled, D38), all green, 137 of 137 each (A 86, B 20, C 8, D 13, E 10). The runs before it found two more faults and were fixed, not retried: T8 timing in its tests (D38 to D40) and the day-close sheet in T12 (D36, a real fault in the screen). Earlier runs: 268f0227 (D39), d4daabe1 (D40), 7daaa851 (T12 failed in runs 1 and 3, which is how D36 was caught) | `phase4_suites_last_run1..3.txt`, `suites/last6r*` [live] |
| 5d | The night three runs | **done** on cd770b0f (run again after the day-close fix, since the night closes the day): whole night and J1's night acts, 11 passed, three runs, a fresh venue each. Earlier on ee935814: the same, 11 passed three times | `phase4_night_final_run1..3.txt`, `phase4_night_run1..3.txt` [emulation] |
| 5e | The two D23 load cases ten runs alone and once beside a web build | **not held alone: settled by D37**. Beside a web build: 14/14, and the build passed. Alone: 3 of 10 runs passed, on a machine where 2.7 to 7.3 of 10 cores were busy with other sessions' jobs (500s from Prisma's "Unable to start a transaction in the given time", and an 8-line send of 3.1 to 5.0 s). The rights read the prompt asks about is `jwt.strategy.ts:128`: it runs in the guard, before any transaction is open, so there is no open transaction to read it in. J1 changed nothing there; an A/B on a quiet machine is on the owner's list | `phase4_d23_alone.txt`, `phase4_d23_beside_build.txt` [live] |
| 5f | A fresh reader scores each changed screen 20/24 or more | **not met for 8 of 23 screens: settled by the rewrite prompts R1 to R8** (slow-qa: three rounds, then a rewrite, never a fourth round). No Blocker is open | below; `J1_REWRITE_PROMPTS.md` |
| 6 | Connection rows for a MoMo refund and for letting a person in | **done** | below |
| 7 | `pnpm verify`, `pnpm verify:web`, the web build green | **done** on cd770b0f: `pnpm verify` through `ccr ci` (check-secrets, check-repo, check-event) passed; `pnpm verify:web` (web-verify #22322: web lint, web typecheck, check-ui) passed; the web build (#22324) passed | `final_gates.txt` [code] |

Rule 26, the flakes met on the way (each in PROGRESS):

- T14 held case, strict mode: fixed in the test (D34a), ten runs.
- T14 print at phone size: scoped to the Order sheet (D34b).
- The waiter race "1 sent, 0 told": a real fault, fixed in the screen (D35); 28/28.
- T8 store keeper, and T8 kitchen Done and Sold out: hit-tested before the page was drawn. Fixed in the tests (D38, D39); the kitchen case passed ten runs alone (`t8_kitchen_ten.txt`).
- T12 "carry to tomorrow": two real faults in the day-close screen, both fixed (D36). A refetch threw the open sheet away; a finished "Remove it" closed the next sheet the manager had opened. 10 of 10 runs after the fix (`t12_ten_after_fix.txt`).

## Phase 3: each line red first, then green

| Line | Red | Green |
|---|---|---|
| Idempotency-Key on split | `phase3_red_api_2.txt`, `phase3_red_seating.txt`: "a split by guest sent twice with one key splits once" ✕ | `phase3_green_j1.txt` (10/10) |
| Idempotency-Key on seating moves | the same files: "moving a table twice with one key moves it once" ✕ | the same |
| Idempotency-Key on refunds | no red: the API already refunded once for one key before J1, and the red run passed (D30). Settled by D30; the screens now send their keys (D18, D26) | `phase3_green_j1.txt` |
| A print job carries its bill number, version and total | `phase3_red_api.txt`: "the queue shows which bill the paper was, its version and its total" ✕ | `phase3_green_j1.txt` |
| A second open order on a table is refused unless it is a second bill | `phase3_red_api.txt`: "a new order on a table with an open bill answers 409 TABLE_HAS_OPEN_ORDER" ✕ | `phase3_green_j1.txt`; D12 |
| A reservation's day is the branch business day | `phase3_red_api.txt`: "a booking at 01:30 belongs to the business day before" ✕ | `phase3_green_j1.txt` |
| `CreateRefundDto.amount` accepts a string | `phase3_red_api.txt`: "a refund of "2500" (a decimal string) is taken as 2,500 exactly" ✕ | `phase3_green_j1.txt` |
| The mince finding | `mince_red.txt` and `mince_finding.txt`: the demo venue tracks no dish, so no mince row (D17) | settled by D17: the report and recipe are right; the venue's set-up is the owner's call |
| S22: a matrix row for `pos:menu:availability:write` and the two till routes | `s22_red.txt`: "the matrix file has a row for pos:menu:availability:write" ✕ | `rights_matrix_and_j1.txt` (19/19) |
| S23: the menu case voids its own orders and passes ten times on one database | `s23_red.txt`: T11's file (6a2351a2) ten times on one venue, 8 failed | `s23_green.txt`: 20 of 20 |
| ARCHITECTURE.md says how access tokens are signed | a document line, no test to fail: settled by reading it (D32) | `docs/ARCHITECTURE.md:100` (ES256 key pair with a key id, never a shared secret) |
| S16 strict (a MoMo refund waits for its reference) | `phase3_red_api.txt`: "without a reference it stays PENDING …" ✕; "It was not sent": `s16_not_sent_red.txt` | `s16_unit_green.txt` (21/21), `s16_not_sent_green.txt`, `phase3_green_j1.txt` |
| D24, onboarding without its job part | `onboard_part_red.txt` (500) | `onboard_part_green.txt` (400) |

(`s16_red.txt` is a run cancelled in the queue before it ran; it is not cited.)

## Connection rows

### A mobile-money refund

| Step | Where | Proof |
|---|---|---|
| Born | The supervisor's paid bill on the Floor (`/supervisor/floor?orderId=…`, "Refund"), `POST /api/pos/orders/:id/refunds` (`pos:refund:create`). With no network reference it is `PENDING`, `metadata.awaitingReference: true` (D8). A refund for an earlier day goes to a manager first (an approval request) | section6 line 4, night act B [emulation] |
| Shown | "Money to send back" on the supervisor's Approvals, Waiting (D23), from `GET /api/pos/refunds/awaiting-reference`; the bill's receipt shows refunds given and what was kept (line 7) | section6 line 4, night act B; `MoneyToSendBack.tsx` [emulation] |
| Counted | Only `COMPLETED` refunds count as given back: the receipt, Sales by waiter (`report-book.service.ts`), the payment's own state. The refundable balance holds `PENDING`, so the same money is not refunded twice while it waits (D19, D20) | `j1-join.e2e-spec.ts` S16 cases [live]; night act B asserts `PENDING` then `COMPLETED` |
| Told | No message leaves the venue. The person who asked sees "Saved. Send the money from the venue's phone, then type the network's reference under Money to send back, in Approvals."; a refund for an earlier day reaches the manager's Approvals inbox as a request | `ReceiptsScreen.tsx` refund sheet [code] |
| Corrected | The reference typed → `COMPLETED`; never sent → "It was not sent" with a reason, `POST /api/pos/refunds/:id/not-sent` → `DECLINED`, audited `REFUND_NOT_SENT`, the bill refundable again (D19). Every write carries an Idempotency-Key. A wrong reference typed by mistake has no undo route (owner list) | `j1-join.e2e-spec.ts` not-sent case (red `s16_not_sent_red.txt`, green `s16_not_sent_green.txt`); night act B [emulation] |

### Letting a person in

| Step | Where | Proof |
|---|---|---|
| Born | A manager or accountant: Invitations (`POST /api/onboarding/invitations`), opened on the till (`accept-on-till`), where the person types their own password. A frontline person: Staff, "Add a person" (`POST /api/hr/frontline-staff/onboard`, now refusing a body without its job part with 400, D24) | Invitations: section6 line 1, driven on screen [live]. Frontline: night act A and section6's frontline case add the person through the API route itself (the Staff "Add a person" form that calls it is [code], `staff-context.ts:324`), then open the PIN step on Staff and let her choose her PIN on the till, on screen [live] |
| Shown | The Invitations list (Waiting, In) and Staff (the person's record, PIN or password status); the PIN hand-over card, with no code on screen | section6 lines 1, 2; token search [live] |
| Counted | The person is on Staff and in the branch's people from the moment they are added; on shift only once they open one (`/shifts/on-now`) | night act A signs the new cashier in [live] |
| Told | No email is sent (D6, D7). The manager opens the step on this till and hands the screen over; the forgot-password screen says "Ask your manager at the till" | section6 line 3 [live] |
| Corrected | `PATCH invitations/:id/revoke`; a password reset started on Staff and finished on the till (`complete-on-till`); "Send … a PIN reset" for a PIN person. A password for someone holding more than the manager is the Owner's to open (`TARGET_HOLDS_MORE_RIGHTS`); the Owner now reaches Staff and Invitations from More (D22) | section6 lines 1, 2 [live] |

## The fresh reader

Three full rounds and one narrow re-read, each by a reviewer that built nothing (Opus), from production-build screenshots beside the drawings (`fresh-reader-scores.md`, `-2.md`, `-3.md`, `-3b.md`). After round 3, 15 of 23 screens pass (20 or more, no zero, no Blocker). Round 3's two Blockers were fixed and re-read in 3b, which found no Blocker left:

- the refund sheet now says "bill 26";
- after the refusal on the discount, Approve steps down.

The eight screens still under the mark each have a rewrite prompt, R1 to R8 in `reports/J1_REWRITE_PROMPTS.md`, because slow-qa allows three rounds and then rewrites rather than a fourth:

| Screen | Score | Prompt |
|---|---|---|
| Print queue, refused | 14 | R1 (no drawing: draw it first) |
| Receive a delivery, refused | 15 | R7 |
| Approvals, discount refused | 16 | R8 |
| Refund sheet, network reference | 17 | R4 |
| Staff, PIN hand-over (1280) | 17 | R3 |
| Waste and sold out (1280) | 18 | R5 |
| Store count, refused | 19 | R6 |
| Pay pane, stop waiting | 19 | R2 |

The two lowest are the Print queue (14) and Receive a delivery (15).

One change came after the last read: the "Your line was not sent" banner on the waiter's order screen (D35), the fix for the slower waiter in a race. No reader has scored it; it is on the owner's list. Drawings made in J1 (21, all measured clean, `drawings_measured.txt`) wait for the owner's look; no reviewer score stands in for that.

## For the owner

1. Approve or change J1's drawings (`reports/drawings/J1/`), and decide on the Receipts card drawings (D27) and the sign-in shape (D28).
2. Run or reword the rewrite prompts R1 to R8 (`reports/J1_REWRITE_PROMPTS.md`).
3. D17: whether the demo venue should track its dishes (then mince shows in "Used against sold").
4. D20: a refund left waiting overnight does not stop the day closing. Confirm.
5. D13: the manager reaches "Stop waiting" on the Floor.
6. D37: an A/B of the branch-rights read under load, on a quiet machine.
7. D36: J1 fixed two faults in the day-close screen that it did not write: a refetch threw the open sheet away, and a finished "Remove it" closed the next one. Look at the day close once more.
8. A wrong network reference typed by mistake has no undo route.
9. Bill numbers: Receipts and Approvals still show "000027" where the rest says "27" (D31).
10. The DTO file's prettier formatting, which predates J1.
11. The waiter's "Your line was not sent" banner (D35) has not been scored by a fresh reader.
12. `reports/proof/T14/*-run.json` now hold the latest T14 run on the J1 tree (each run rewrites them).

Lessons and skill notes:

- A loadmaster call longer than 45 minutes is cancelled from outside. Split long suites into one call per run.
- A Playwright evidence folder is cleared by the next passing run. Copy it out when a flake shows.
