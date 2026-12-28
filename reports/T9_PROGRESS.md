# T9 progress (phase 0 review of T6, then engines 3)

Branch `t9/engines-3`, cut from `origin/t6/engines-2` (92dc83a). Folder `~/Code/nimbus-t9`.
Rules: `docs/prompts/LONG-RUN-RULES.md`, `docs/prompts/LOCAL-RUN.md` (T9 reviews T6 as phase 0).

| phase | state | last commit |
|---|---|---|
| 0 review of T6 (RT6 steps 2-8) | done: verdict blockers, 37 probes; all fixed or answered | 2f97c00 |
| 1 order numbers and split | done | 38f732d |
| 2 sold out from stock, alerts | done | 971d34d |
| 3 cost | done | 950e973 |
| 4 reports and day close | done | 7b576d7 |
| 5 money exceptions | done | 893811f |

## Next
All phases and gates done; report written (reports/T9_REPORT.md); branch pushed.

## Decisions taken
- D0 Database names are `nimbus_event_t9_<x>`: the existing guard (`apps/api/test/support/event-db-guard.ts`) refuses any name not starting `nimbus_event_`, and LOCAL-RUN wants the track first. `nimbus_event_t9_` keeps the guard unchanged and is unique to T9.
- D0b `origin/t4/review-and-data` is not downloaded here; T6 alone is judged as `1604419..origin/t6/engines-2` (1604419 is T6's merge of T4).

- D0c `.loadmaster.toml` added at the repo root: this Mac's hook refuses jest/tsc unless run through loadmaster, and loadmaster needs the file. Tasks: api-e2e, api-e2e-jest-order, api-unit, api-typecheck, api-build, api-eslint, check-event. `tools/t9-fresh-db.sh <suffix>` makes a fresh migrated, seeded `nimbus_event_t9_<suffix>`.

## Left out
