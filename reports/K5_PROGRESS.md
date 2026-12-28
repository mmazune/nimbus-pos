Skills loaded first: build-start, data-money, slow-qa, pipeline (loaded with the Skill tool before any code was opened); `docs/skills/connected-systems/SKILL.md` read as a file. Later, before the first screen-file edit (part 3): draw-first, app-shell, app-kit, interaction-details. Model: Opus (claude-opus-5-5).

# K5 progress

Branch `k5/cheap-to-read`, folder `~/Code/nimbus-k5`, base `f5502b32` (K3 `a7ee0693` and K4 `e0975a3d` both ancestors: checked with `git merge-base --is-ancestor`, both succeeded). Ports web 3700, API 4700. Databases `nimbus_event_k5_*` (the e2e guard and the venue loader refuse other names).

## Where the work is

| Part | State | Commit |
|---|---|---|
| 0 Baseline | done: browser A 86 (+12 skipped by design), B 20, C 8, D 13, E 10 = 137; e2e both orders; 20 probes | (no code) |
| 1 Schema by subject | done | `e357f421` |
| 2 One rights file | done, then the review's findings | `56f618bf`, `93600c0e` |
| 3 August demo out | done | `52bbad98` |
| 4 Comments | api and web; then e2e, packages/db, tools, deploy, and the first pass's damage repaired | `6d972d91`, `5be80509`, `436aab9d` (D18) |
| 5 Maps at each door | done | `9457a524` |
| 6 Small faults | done | `d32e43f3` |
| Final gates and report | done: see `reports/K5_REPORT.md` | `e3745a29`, the report commit |

## Before-copies (taken on `f5502b32`, before any change)

- (role, key) pairs of a freshly seeded database: `reports/proof/K5/rights_before_pairs.txt` (1,074 pairs, 321 keys, 11 roles).
- The generated Prisma client and the old `schema.prisma`: in the session scratchpad.

## Baseline (part 0)

- API e2e, T4 order (`api-e2e` #22987): 107 of 108 suites, 1,589 passed, 7 skipped, 1 failed: `t9-self-review` "8 lines … under 2.5 s" took 3,209 ms with the machine's load near 28 (rule 26 owed).
- API e2e, Jest's order (#22993): 107 passed, 1 skipped; 1,590 passed, 7 skipped, 0 failed.
- The reviewer's probes (#23027): rf-momo 4, rf-money 5, rf-rights 7, rf-stock 4: 20 of 20 (`reports/proof/K5/rf_probes_base.txt`).
- verify (check-secrets #22994, check-repo #22995, check-event #22996) green; verify:web (#22997) green.
- Browser, `t14-suites 1 base` (#23003) on the API built at `f5502b32`: A 86 (+12 skipped by design), B 20, C 8, D 13, E 10: 137 of 137.

## Decisions taken

- **D1** Every database is named `nimbus_event_k5_*`: `apps/api/test/support/event-db-guard.ts` refuses any other name, and the prompt allows it "where a script insists".
- **D2** The seed sets each right's holders exactly from `rights.ts` (grant the missing, take the key from the others), but only among the eleven roles the file names and only for keys it lists. Before, the seed only inserted, plus a revoke list and the rulings; on a database seeded by the old seed the two give the same rows (proved by running the new seed over an old-seeded database). A role a venue made itself is never touched.
- **D3** `t6-rights-matrix`'s check that the JSON file *names* the two till routes under their keys becomes a check that the routes *ask for* those keys (read from Nest's route metadata). The one-line file has no endpoints column; the route itself is the truth (rule 21).
- **D4** The "missing from the one file" test is anchored outside the file: `k4-keys-guard` collects every key a route, a code check or a report asks for, and every seeded key, and fails on one without its line. A deleted line also stops the seed making the row, so a file-against-database test would stay green; this one does not.
- **D5** Done-when 5: `docs/reviews/*` and `docs/DECISIONS.md` still name `demo-data`, `demo-import`, `rights-rulings` or `rights-matrix.json`. They are dated review findings and a locked owner decision: records of what was, not readers. They are not rewritten.
- **D6** The two web e2e folders that used the August demo: `supervisor-prompt3` already ran on the demo venue through K3's `e2e/k3/old-suites.config.ts`; its unused August ids and API helpers are removed. `manager-accounting` signs in through the same mapping and makes its own rows; its comments now name the demo venue.
- **D7** "Count the Main store": the venue loader creates the Main store with every stock item on its list at zero (the books say nothing has come in; a level moves only by a movement), so the first blind count is how opening stock gets in. The API's refusal gains the code `NOTHING_TO_COUNT`, and the screen says why in words. No API fallback that counts items a store never held (that would be new behaviour for every venue).
- **D8** The duplicate heading in `leave-and-shift-swaps.spec.ts` is the spec's: on an empty branch the page draws "Leave requests" and the empty state "No leave requests", and Playwright matches heading names by substring. The spec now asks for `exact`.
- **D9** Part 1 uses the fallback: `tools/build-schema.mjs` joins `prisma/models/*.prisma` into the one `schema.prisma` every tool reads, and `check:schema` (in `verify`) fails when the two drift. Prisma 5.22's folder flag made `migrate deploy --schema prisma` print "No migration found" and exit 0 on an empty database: a silent no-op in production is worse than a built file.
- **D10** The rights seed's wider reach (D2) is written into `docs/deploy/RUNBOOK.md`: before the first seed of this version on a real database, list the (role, key) pairs and compare them with `reports/proof/K5/rights_after_pairs.txt`, since a grant a person added by hand to one of the eleven roles would be taken away.
- **D11** The store-count browser test waits on the counted figure ("· n counted"), not the item number: the screen moves a saved line to the end of the list, so "Item n" is not in order.
- **D12** The Main store holds every stock item at zero; the loader does not set `InventoryItem.stockKind`, so the count screen calls kilogram items "pieces". Setting it would change the stock sums the suites prove; it is listed, not fixed.
- **D13** Part 4's scope. Taken out: a milestone name that opens or closes a comment or a test title, with its date, when the rest of the line still says something; a comment line that says nothing without it. Left: a name in the middle of a sentence ("T8's stack", "since T6"), where taking it out needs the sentence rewritten by hand; a rewrite the tool would have left damaged (a dangling "by", empty brackets, an empty bold); the `///` comments in `prisma/models/` (they reach the generated client, whose types part 1 proves identical); `reports/`, file names and `docs/direction/`. Three test titles in `query-dtos.spec.ts` (AP twice, AR once) now read the same in two `describe` blocks: Jest names a test by its blocks and title, so the full names stay distinct. The first pass (`6d972d91`) also squeezed runs of spaces on lines it touched; part 4 (rest) puts the old spacing back on 681 lines and repairs 11 damaged comments by hand.
- **D14** `e2e/manager-accounting` is listed, not rewritten: it asserts the August back office (a second branch, finding codes on screen, the old empty-state headings), which the kit screens replaced before K5. 27 of its 133 runs fail on that; K5 changed no element they look at (`reports/proof/K5/part3_old_folders.txt`).
- **D15** Lint is compared, not cleaned: K5's changed API files give 11,772 findings at HEAD and 11,774 at `f5502b32` (almost all prettier indentation in files that already used four spaces); the 301 changed web files give 1 error and 1 warning, both on lines unchanged since `f5502b32`.
- **D16** `nimbus-pg` stopped once (exit 255) and was started again; the browser run it broke was run again in full.
- **D17** The end run's one red test (the t10 measure proof, `KIND_LOCKED`) came from part 6: the Main store's count now moves every item. The test makes its own poured item; the store stays countable and the lock stays. Only part D was run again, on a fresh venue: 13 of 13.
- **D18** A last search of K5's added lines found 13 comments broken by a dropped possessive ("T6's") that D13's guard missed; repaired by hand, one of them a test title in `t9-contract`.

## Left out, and why

- `InventoryItem.stockKind` on the demo venue (D12).
- Milestone names in the middle of a sentence (D13), counted in the report.
