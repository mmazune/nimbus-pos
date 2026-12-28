Model: Opus 5.5 (claude-opus-5-5). Skills loaded first: build-start, data-money, slow-qa, pipeline; draw-first, app-shell, app-kit, interaction-details before the first screen-file edit.

# K5 report: the code becomes cheap to read

Branch `k5/cheap-to-read`, base `f5502b32` (the commit to go back to). Folder `~/Code/nimbus-k5`, web 3700, API 4700, databases `nimbus_event_k5_*` (D1).
Grades: [live] driven on a running stack in a browser or against a database; [code] read in the code or diffed; [asserted] said without a check here.

## Commits

| Part | Commit | What |
|---|---|---|
| 1 | `e357f421` | the schema by subject in `packages/db/prisma/models/` (13 files and a head); `tools/build-schema.mjs` builds `schema.prisma`; `check:schema` in `verify` |
| 2 | `56f618bf`, `93600c0e` | `packages/db/prisma/rights.ts`, one line a key (417 lines); the seed and three tests read it; the JSON matrix, `rights-rulings.ts`, `ROLE_PERM_MATRIX` and the revoke list are gone; then the reviewer's findings |
| 3 | `52bbad98` | `demo-import.ts` and `demo-data/` out of the tree; the scripts, runbook and fixtures name the demo venue |
| 4 | `6d972d91`, `5be80509` | milestone names out of comments and test titles (api, web; then e2e, db, tools, deploy); the first pass's damage repaired |
| 5 | `9457a524` | five READMEs of 25 to 28 lines, `docs/MODULES.md` rewritten, one set of browser tasks |
| 6 | `d32e43f3` | the Main store can be counted; a test plan and subscription; the staff spec; `Req`; the HMS doc |
| end | `e3745a29`, `436aab9d`, then the report commit | the old-folder fixes and the measure proof; 13 comments repaired (D18); proof files; this report |

## Done when

### 1. Baseline, and no worse at the end
Baseline on `f5502b32` (part 0):
- verify: check-secrets #22994, check-repo #22995, check-event #22996 green; verify:web #22997 green. [live]
- API e2e, T4 order (#22987): 1,589 passed, 7 skipped, 1 failed: `t9-self-review` "8 lines … under 2.5 s" took 3,209 ms with the machine's load near 28. Jest's order (#22993): 1,590 passed, 7 skipped, 0 failed. [live]
- The reviewer's 20 probes (#23027): 20 of 20 (`reports/proof/K5/rf_probes_base.txt`). [live]
- Browser, every suite (#23003): A 86 (+12 skipped by design), B 20, C 8, D 13, E 10: 137 of 137 (`reports/proof/K5/suites/base-run1-*.txt`). [live]

At the end (`e3745a29`, and again on `436aab9d` where noted below):

| Check | Baseline (`f5502b32`) | End |
|---|---|---|
| check-secrets, check-repo, check-event | green | green (#23170, #23175, #23180); `check-schema` (new) green #23184; `check-ui` green #23187 |
| verify:web | green | green (#23189) |
| api-typecheck, web-typecheck | green | green (#23200, #23212) |
| API unit tests | n/a | 77 suites, 1,308 passed (#23171) |
| API build, web build | green | green (`api-build`, `web-rebuild` in the suite run) |
| API e2e, T4 order | 1,589 passed, 7 skipped, 1 failed (timing) | 1,592 passed, 7 skipped, **0 failed** (#23255, fresh database) |
| API e2e, Jest's order | 1,590 passed, 7 skipped, 0 failed | 1,592 passed, 7 skipped, **0 failed** (#23391, fresh database, on `436aab9d`) |
| `t9-self-review` alone (rule 26) | failed once under load | 10 runs, 8 of 8 each |
| The reviewer's 20 probes | 20 of 20 | 20 of 20 (#23185, fresh database) |
| Browser, every suite | 137 of 137 | A 86 (+12 skipped), B 20, C 8, D 13, E 10 = **137 of 137** |

Part D went red once in the end run (1 of 13: the measure proof, D17), was fixed in the test, and passed 13 of 13 on a fresh venue (`suites/k5-end-d-run1-D.txt`). The two more API e2e tests at the end are part 2's, in `k4-keys-guard`: every key a route or the seed asks for has its line in `rights.ts`, and the file holds 329 keys (321 with a row, 8 without, 31 retired). [live]

On `436aab9d` (the 13 comment repairs, D18, and the `t9-contract` title) these were run again and passed: check-secrets #23355, check-repo #23356, check-event #23357, check-schema #23358, check-ui #23359, api-typecheck #23360, web-typecheck #23377, verify:web #23385, and the API e2e in Jest's order #23391.

### 2. Prisma validate, migrate diff, client types, migrate deploy (shell and image)
`reports/proof/K5/part1_schema.txt`, `reports/proof/K5/part1_docker.txt`. [live]
- `prisma validate` exit 0. `migrate diff` old file → new set and new set → old file: empty, exit 0 both ways; seen red with a planted default (exit 2).
- The generated client: identical to the one generated at `f5502b32` (628,910 lines of types compared, models in any order); seen red with a planted type change.
- `migrate deploy` on an empty database from the shell (#23033): 78 of 78. From the image built at `5be80509` (`api-image` #23151, `docker run … nimbus-api:k5 migrate`): "All migrations have been successfully applied", 78 rows in `_prisma_migrations`. The image's `rights` command then gives 1,074 pairs, byte-identical to the before list.
- Way taken (D9): the fallback, not the folder flag. With `prismaSchemaFolder`, `migrate deploy --schema prisma` printed "No migration found" and exited 0 on an empty database (#23032): a release would have applied nothing. So the parts live in `prisma/models/`, `tools/build-schema.mjs` builds `schema.prisma`, and `pnpm check:schema` (in `verify`) fails when they differ; seen red on an unbuilt line. No Prisma upgrade.

### 3. No models file over 1,100 lines
The largest is `platform.prisma`, 1,028 lines; then `books-and-tax` 952, `reports-and-alerts` 931, `venue-and-people` 854. Thirteen subject files and an 11-line head. [code]

### 4. (role, key) before and after identical; a missing-key test seen red
`reports/proof/K5/part2_rights.txt`, `rights_before_*.txt`, `rights_after_*.txt`. [live]
- Fresh database, the new seed (#23041): pairs 1,074, keys 321, roles 11 and every description identical to `f5502b32`'s seed (`diff` exit 0). The same from the Docker image (above).
- `pos:hr:compensation:read`: Owner and Accountant only; Manager does not hold it. The eight `ops:*` keys: no holder.
- Seen red: `pos:stock:count` removed from `rights.ts` → `k4-keys-guard` fails and names every route and the seeded row that asks for it (#23047, `part2_missing_line_red.txt`). The count test seen red with a retired line removed (#23059).
- The new seed over a database seeded by the old one: granted 0, revoked 0. A grant planted on Waiter is taken back; a role a venue made itself keeps its key (#23043).

### 5. No readers of demo-data, demo-import, rights-rulings, rights-matrix.json
`git grep -l -E "demo-data|demo-import|rights-rulings|rights-matrix\.json" -- . ':(exclude)reports/' ':(exclude)docs/direction/' ':(exclude)docs/prompts/'` finds 3 files: `docs/DECISIONS.md`, `docs/reviews/final-review.md`, `docs/reviews/t6-engines-2.md`. They are a locked owner decision and dated review findings: records of what was, not readers (D5). Outside records: 0. [code] (`part3_grep.txt`)

### 6. The compiled comparison of part 4
`reports/proof/K5/part4_compiled_compare.txt`. [live]
`loadmaster run api-js-nocomments -- <root> <out>` runs `tsc -p apps/api/tsconfig.build.json --removeComments --sourceMap false --declaration false --incremental false --outDir <out>` once on an archive of `f5502b32` and once on the tree; then `diff -r`.
- After the comment commit (`6d972d91`): 563 files, `diff -r` exit 0. A planted change shows (#23021).
- On the final tree (#23118): one file differs, `stock/stores.service.js`, and only by part 6's code change (the refusal gains `code: 'NOTHING_TO_COUNT'`). No comment change reaches the compiled code.

### 7. The storekeeper counts the Main store, 1280 × 800 and 390 × 844
`apps/web/e2e/k5/store-count.spec.ts`, `reports/proof/K5/part6_store_count_browser.txt` (#23082): 3 passed. At each size the storekeeper signs in, opens the Main store, counts all 149 items and closes the count (`{"status":"CLOSED","lines":149,"counted":149}`). The third test makes an empty store and sees the words that say why nothing can be counted. [live]

### 8. Lines a session loads

| Question | Before (`f5502b32`) | After (HEAD) |
|---|---|---|
| A database change | `schema.prisma`, 8,083 lines, read whole | `packages/db/README.md` 26, then the one subject file: 310 to 1,028 (median 604) |
| A rights question | `rights-matrix.json` 3,826 + `rights-rulings.ts` 357 + the seed's rights section about 1,745 = about 5,928 | `rights.ts` 417 |
| At the door (API or web) | `CLAUDE.md` 108 + `README.md` 35 + `apps/web/README.md` 371 = 514 (the API, `packages/db`, `tools` and `deploy` had no README) | `CLAUDE.md` 107 + `README.md` 35 + the folder's README 25 to 28 = 167 to 170 |
| The module map | `docs/MODULES.md` 64 lines, the plan of August | 65 lines, one line for each module that exists |

`seed.ts` went from 8,606 to 6,900 lines. [code]

## Parts not named in Done when

- **Part 3, the two web folders that used the August demo.** `supervisor-prompt3` runs on the demo venue: 8 started, 0 failed. `manager-accounting` is listed with its reason (D14): 133 tests, 27 failures, all on the August back office's words and its second branch. K5 changed no element they look at. `reports/proof/K5/part3_old_folders.txt` has each failure, its first error and the reason. The other old folders whose fixtures K5 touched (rule 23) run green: cashier-floor, manager-staff, supervisor-approvals, supervisor-reservations: 85 tests, 71 passed, 14 skipped, 0 failed. [live]
- **Part 4, what is left.** `reports/proof/K5/part4_names_left.txt` counts comment lines and test titles that still name a milestone. In `apps/api/src`, comment lines went from 524 to 143 and test titles from 41 to 10; in `apps/web/src`, comment lines went from 818 to 378. What is left is a name inside a sentence ("T8's stack", "since T6"), which needs the sentence rewritten by hand, and 13 lines the tool refused because a rewrite would have left them damaged (D13). A last search of every line K5 added, for the shapes a dropped name leaves ("the (and the)", "Surfaced by.", "menu (,", a test title ending "had at"), found 13 more broken by a dropped possessive ("T6's"). They are repaired by hand in `436aab9d`; one was a test title (`t9-contract`: "…keep every field they had when they were recorded"). [code]
- **Part 5.** READMEs: `apps/api` 26, `apps/web` 26, `packages/db` 26, `tools` 28, `deploy` 25. `.loadmaster.toml` keeps one set of browser tasks (`web-rebuild`, `web-stop`, `browser`, `browser-suites`, `browser-probe`); each refuses to start without `STACK_API_PORT`, `STACK_WEB_PORT` and `STACK_TRACK` in the shell. [code]
- **Part 6.** The venue loader makes a Main store holding every stock item at zero; a refusal on an empty store has the code `NOTHING_TO_COUNT`, and the screen says in amber words why there is nothing to count (D7). The demo venue brings the plan "Demo venue test plan, not a Nimbus price" at 0 and an active 30-day subscription, with no real prices. The staff spec asks for its heading `exact` (D8). `Req` is gone. The HMS doc no longer names `Bg3ReliabilityService`. [live]/[code]

## What is left in seed.ts, and what splitting it would take
6,900 lines and 47 `seed*` functions. The rights section is now about 140 lines (131 to 267) reading `rights.ts`. The rest is the small demo organisation the API e2e relies on: app config, roles, users, organisation, branches and memberships, quick PINs, org settings and exchange rate, floor plans and tables, the menu catalogue (categories, tax, items, browse groups, servings, choices), stock items and recipes, stock batches, orders, kitchen tickets, discounts, payments, shifts and tills, reservations, events and ticketing, analytics rules, accounting foundation, general ledger, alerts and digests, flags and maintenance windows. Splitting it would take: one file per subject under `prisma/seed/` exporting its `seed*` function; `main()` kept as the order of calls (the order matters, because later parts read ids the earlier ones made); the shared helpers (`prisma`, the fixed ids, `D()`) in one module; and then one run of every e2e order to prove the rows are the same. It is not done here (Not in it).

## Rule 23: tests outside the prompt's folders that tested what K5 replaced
- `apps/api/test/k4-keys-guard.e2e-spec.ts`, `t6-rights-matrix.e2e-spec.ts`, `rt6-privacy.e2e-spec.ts`, `apps/api/src/modules/hr/hr.service.spec.ts`: read `rights.ts` in place of the JSON matrix and the rulings (D3, D4).
- `apps/web/e2e/supervisor-prompt3/fixtures.ts`, `supervisor-approvals/approvals-fixtures.ts`, `supervisor-reservations/fixtures.ts` and `arriving-actions.spec.ts`: no August ids; they take the venue's tables, items and people.
- `apps/web/e2e/manager-staff/leave-and-shift-swaps.spec.ts`: `exact` headings (D8) and the notice's current words.
- `apps/web/e2e/manager-accounting/*`: comments name the demo venue; the folder is listed (D14).
- `apps/web/e2e/t10/screens.proof.ts`: the "sold by measure" proof changed a litre item's kind. Since part 6 the Main store holds every item, so journey 6's count moves them all, and the API (rightly) refuses to change the kind of stock that has moved (`KIND_LOCKED`). It was seen red in the end run (D17). The proof now makes its own poured item, sets it to volume and reloads the page.

## Decisions taken
D1 to D18 are in `reports/K5_PROGRESS.md`; D14 to D17 are also here. D18: the 13 comments repaired at the end (part 4 above).
- **D14** `manager-accounting` is listed, not rewritten: it asserts the August back office (two branches, finding codes on screen, old empty-state headings), which the kit screens replaced before K5; rewriting it is a new task.
- **D15** Lint: K5's 323 changed API files give 11,772 findings at HEAD against 11,774 at `f5502b32`, almost all prettier indentation in files that already used four spaces. No new finding (`api-eslint-at`, a new task that lints at another root, #23149/#23157). The web files: `web-eslint` on the 301 web files K5 changed (#23199) gives 1 error and 1 warning, both on lines that are the same at `f5502b32`: `e2e/t12/0-shots.spec.ts:15` disables a rule the web config does not load, and `e2e/k3/old-suites.config.ts:30` exports an object without a name. K5 changed only comments in those files.
- **D17** A suite that went red at the end because of part 6 is fixed in the test, not by taking items back out of the Main store: the store is meant to be countable, and the kind lock is right. Only the failed part (D) was run again, on a fresh venue; parts A, B, C and E had passed on the same HEAD code.
- **D16** Postgres (`nimbus-pg`) stopped once during the run (exit 255, about 18:15) and was started again with `docker start nimbus-pg`, as `CLAUDE.md` says; the browser run it broke was run again in full.

## Found and not fixed
- The demo venue's stock items carry no `stockKind`, so the count screen calls kilogram items "pieces" (D12).
- After a refusal on an empty store, the "Count the …" button stays filled.
- Before the first rights seed of this version on a real database, list its (role, key) pairs: a grant someone added by hand to one of the eleven roles would be taken back (D2, D10, `docs/deploy/RUNBOOK.md`).

## Go back
`git reset --hard f5502b32` on a copy of the branch, or merge nothing: `rebuild/main` is untouched.
