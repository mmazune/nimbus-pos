Model: Opus (claude-opus-5-5). The prompt names Opus; the whole run used it.

# K4 report: API and rights

Branch `k4/api-and-rights`, folder `~/Code/nimbus-k4`. The base is `d12ae04f` (J1 merged), which is also **the commit to go back to**.

Commits: `45fba774` (parts 0 and 1), `d77bc8ed` (part 2), `0c9fa62a` (part 3), `f3e17ab1` (part 4), `70722263` (part 5), `f2bce5a1` (part 6), then the report commit.

Grades: [live] means driven on the real running API with a real database. Here that is the local e2e and the demo venue, and nothing deployed. [code] means read in code or proved by a unit test. Every figure below was read from the named log in this run.

## Done when

| # | Line | Result | Proof |
|---|---|---|---|
| 1 | The part-1 table, a proof per line | Done. unified-approvals is dead and removed. staff-insights is parked: code at tag `archive/pre-cleanup-2026-12`, tables kept. hms-integration and `api-key-auth.guard.ts` are live and kept. The reports generators have no screen caller; the reports module is kept for list, get, export, download and the catalogue | `reports/K4_PART1_TABLE.md`; `reports/proof/K4/reach_before.md`, `part1_route_callers.md` [code] |
| 2 | Gates after each removal; both orders at the end, 0 failed; the 20 probes | Part 2: typecheck, build, unit 1,358, e2e 1,538 passed / 1 failed (an rf-races timeout, D7). Part 3: typecheck, build, unit 1,338, e2e 1,519 / 0 failed. Parts 4 to 6 checked together (D19): unit 1,308; e2e found 18 failures in 2 specs, all fixed. **Final tree: build pass; order A 1,590 passed, 0 failed, 7 skipped; jest order 1,590 passed, 0 failed, 7 skipped. The 20 probes (rf-momo 4, rf-money 5, rf-rights 7, rf-stock 4) pass in both orders.** `t15-rf-races` run ten times alone on the final tree (rule 26, D7): **10 of 10 passed**, 2 tests each | `reports/proof/K4/e2e_after_part2.txt`, `e2e_after_part3.txt`, `e2e_after_part6.txt`, `unit_after_part6.txt`, `build_final.txt`, `e2e_final_order_a.txt`, `e2e_final_order_b.txt`, `rf_races_ten_alone.txt` [live] |
| 3 | Every kept route's answer compared before and after: no field lost | Done. The test walks every GET route as the demo venue's owner on a freshly loaded venue (`nimbus_event_k4_shapes_final`; the red run before it walked the same venue), twice (D4), and compares the answers with the snapshot recorded on `d12ae04f`. 295 kept GET routes compared and 7 removed ones skipped (compared plus skipped equals the snapshot exactly): **0 fields lost**. 20 routes were refused with 403 before and answer now, opened by part 5; their "lost" fields were the error body, so they are listed as opened. 1 expected difference has its cause written in the test (`EXPECTED_BY_K4`): the audit timeline no longer shows `metadataPreview.returned/status/total`, the metadata of the audit event only the removed `GET /api/approvals` wrote. The test fails if that entry is not seen. Its first run on the final tree went red with 39 lines, before those two rules were written down. Also: every route registered before is either still there or on `REMOVED_BY_K4` (always-on test) | `apps/api/test/k4-route-shapes.e2e-spec.ts`; `route_shapes_before.json` (recorded on `d12ae04f`); `route_shapes_compare.txt`; control `route_shapes_control.txt` [live] |
| 4 | The five ported reports, each with a test that adds its rows up again | Done: event-summary, event-bookings, event-check-ins, reservation-deposits and no-shows at `GET /api/report-book/:key`. Each total is a Decimal sum of its rows, and each is guarded by its key (a waiter gets 403 `NO_RIGHT`). The other branch's rows stay out. CSV headers match the columns | `apps/api/test/k4-ported-reports.e2e-spec.ts`, passing in both final orders [live] |
| 5 | 0 keys that guard nothing; 0 keyless routes off the list; each check seen red once | Done. 321 seeded keys; 652 routes, 594 with a key, 58 without, every one of the 58 on the written list with a reason. 298 keys are checked by a guard, a code check or a report; 31 are retired in the matrix and kept in the database. 0 route keys without a row; 0 keyed routes without PermissionGuard. Seen red: a real planted seeded key turned the check red, and green again once it was taken out; the in-memory faults go red for all five checks (D20). `t6-rights-matrix` passes | `apps/api/test/k4-keys-guard.e2e-spec.ts`, `test/support/k4-rights-lists.ts`; `reports/proof/K4/part5_keys_walk.txt`, `keys_guard_seen_red.txt`, `part5_keys_before.txt` [live] |
| 6 | `pnpm verify` green | check-secrets green (3,131 files), check-repo green (3,420 files), check-event green (1 allowed hit), through loadmaster. `ccr ci` runs again on the final commit before the push | loadmaster jobs #22744 to #22746 [live] |

## What changed

- **Part 2.** The `unified-approvals` module is removed. Its 3 routes answer 404. Discounts and refunds keep their own approval routes. `bg2` was rewritten to test the audit timeline.
- **Part 3.** The `staff-insights` code leaves the tree. It is kept at tag `archive/pre-cleanup-2026-12`, and its tables stay. That removed 10 routes.
- **Part 4.**
  - Five reports were ported into the report book (D8, D10).
  - The 24 generator routes, their 18 DTO files and about 1,600 lines of generator code are gone.
  - The catalogue keeps all 37 entries. The 24 whose generator went show as `MOVED`, each with the report-book key that answers the same question (D9).
- **Part 5.**
  - 27 keys got rows and the holders §6 rules: Owner and Manager, plus Accountant for `franchise:analytics:read`, `franchise:consolidation:generate` and `merchant:payment:read`.
  - The 8 `ops:*` keys stay without a row (D5).
  - 31 keys that guard nothing are retired in the matrix.
  - The metrics stream now needs its key (D11).
  - `GET /api/branches/:id` now asks for a membership in the branch's organisation (D12).
  - The four quarantined specs are back and passing (D15).
- **Part 6.**
  - `bg3-reliability` is renamed `write-guard` (D18).
  - J1's DTO file is formatted (D14).
  - `@types/multer` stays, because the documents upload uses it (D13).

## Decisions taken

D1 to D21 are in `reports/K4_PROGRESS.md` under "Decisions taken". In short:
- **D1, D6:** the databases are named `nimbus_event_k4_*`.
- **D2:** J1's e2e is the baseline.
- **D3:** what "somebody" means in part 1.
- **D4:** the shapes walk runs twice.
- **D5:** the ops keys get no row.
- **D7:** rf-races runs ten times alone.
- **D8 to D10:** the ports, the MOVED catalogue and the undrawn list.
- **D11, D12:** the stream guard and the branch read.
- **D13:** multer stays.
- **D14:** the DTO formatting.
- **D15 to D17:** the quarantined specs and the test plan; the plan limit is not changed.
- **D18:** the rename.
- **D19:** parts 4 to 6 were gated together.
- **D20:** how each check was seen red.
- **D21:** the shapes compare lists opened routes and one expected difference.

## Tests outside K4's own files that K4 changed (rule 23)

- `test/bg2-approvals-and-audit.e2e-spec.ts`: rewritten as "BG2 Audit Timeline". The inbox it tested is gone; discounts are approved and rejected on their own routes.
- `test/staff-insights.e2e-spec.ts`: removed with the module (parked).
- `test/reports.e2e-spec.ts`: rewritten. It covers list, get, export and download from a run made through prisma, that the generator paths answer 404, and the MOVED catalogue.
- `src/modules/reports/reports.service.spec.ts`: the generator tests are cut; the catalogue test expects MOVED.
- `test/bg6-exports-and-downloads.e2e-spec.ts`: makes its report run through prisma.
- `test/billing.e2e-spec.ts`, `test/bg7-hms-integration.e2e-spec.ts`: bring a test plan and a subscription (D15). bg7's revoke now expects the route's 200.
- `test/franchise.e2e-spec.ts`: sends decimals as strings.
- `test/t6-rights-matrix.e2e-spec.ts`: skips streams in the walk and adds a stream test (D16).
- `test/rt6-privacy.e2e-spec.ts`: its D8 test now checks the K4 ruling, not "no holder".
- `test/jest-e2e.json`, `test/jest-e2e.jest-order.json`: the four specs are out of `testPathIgnorePatterns`.
- `t9-day-will-not-close` and `tenancy` were run and not changed.

## Left out and why

- **Screens for reports 25 to 29.** The web is K3's, and the screens need drawings first. The five are served under `undrawn` (D10).
- **The operator console (T57 to T62).** No Nimbus-operator role exists, so the `ops:*` routes stay closed (D5).
- **Gaps G1 to G5** (`reports/K4_GAPS.md`):
  - G1: the old inbox's leave, swaps, bills and transfers belong in the C14 "needs me" list.
  - G2: `/api/reports` shows only runs made before.
  - G3: the HMS spec doc still says `Bg3ReliabilityService`.
  - G4: no seed makes a plan or a subscription.
  - G5: an unused `Req` import that was there before K4.
- **Prettier** in files that already failed it at `d12ae04f` (bg2, bg6, and most controllers the rename touched) was left as it was, so the diffs stay readable (D14, D18).

## Databases

All 14 were throwaway and local on `127.0.0.1:55432`: twelve `nimbus_event_k4_*`, plus `k4_base` and `k4_e2e_base`. All were dropped at the end, and a count of databases named `%k4%` gives 0. No `.env*` file was read or written, Neon was not used, and no credential is in any file. Test PINs and passwords are made at load time.

## End

Verdict: K4 done. Every Done-when line is proven, and D1 to D21 settle the open points. `k4/api-and-rights` is pushed. The commit to go back to is `d12ae04f`.
You need to:
- review and merge `k4/api-and-rights`;
- set Nimbus's plan prices and seed them (G4);
- have K3 draw and build screens for reports 25 to 29 (D10);
- decide the Nimbus-operator role for the `ops:*` keys (D5).
