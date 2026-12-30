Skills loaded first: build-start, data-money, slow-qa, pipeline (Skill tool, first turn, before any code was opened). Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md. Not listed here: none missing.

Model: Opus 5.5 (claude-opus-5-5). Branch `l1/books-floor`, base `dca8f0d9` (rebuild/main after T16A was merged).

# L1 progress: the floor of the books

| Part | State | Last commit |
|---|---|---|
| Preflight | T16A report present; baseline e2e on fresh `nimbus_event_l1_p1`: 112 suites passed, 1 skipped; 1608 passed, 7 skipped, 0 failed (#24323) | – |
| 0 Second reading of T16A | done: 3 faults found and repaired (day tax), 1 fault + 1 gap repaired (change log); 6 tests, red then green | part 0 commit |
| 1 The chart | todo | – |
| 2 Years and months | todo | – |
| 3 The database refuses | todo | – |
| 4 One door | todo | – |
| 5 Reading | todo | – |
| 6 The first day | todo | – |
| 7 Who may | todo | – |
| Report | todo | – |

## Decisions taken

(numbered; the report repeats them)

- L1-D1 Databases are named `nimbus_event_l1_*`, not `l1_*`: the e2e suites (`order-truth`, the t2 and e1 suites, quick-sale) and `demo-venue/run.sh` refuse any other name. The first baseline on `l1_e2e` failed 11 suites on exactly that guard, so it was rerun on `nimbus_event_l1_p1`. T16A took the same decision (its D1).
- L1-D2 Paths: the code has no `/v1/` prefix; every route lives under `/api/` (main.ts `setGlobalPrefix('api')`), and the books under `/api/accounting/…`, as T16A's D18 kept `/api/money/…`. Each act of `actions.json` (run L1) is served at `/api/accounting/<its noun>` and the report maps one to the other.
- L1-D3 The demo copy for Done-when 9 is `nimbus_event_l1_democopy`, loaded by `demo-venue/run.sh` at `dca8f0d9` before any change. Each rehearsal uses a `CREATE DATABASE … TEMPLATE` clone of it, so the copy itself stays as it was made.

## Left out

(filled as the run goes)

## Next

Part 0.
