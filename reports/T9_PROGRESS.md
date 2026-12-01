# T9 progress (phase 0 review of T6, then engines 3)

Branch `t9/engines-3`, cut from `origin/t6/engines-2` (92dc83a). Folder `~/Code/nimbus-t9`.
Rules: `docs/prompts/LONG-RUN-RULES.md`, `docs/prompts/LOCAL-RUN.md` (T9 reviews T6 as phase 0).

| phase | state | last commit |
|---|---|---|
| 0 review of T6 (RT6 steps 2-8) | in progress: first version pushed (code reading) | (this commit) |
| 1 order numbers and split | not started | |
| 2 sold out from stock, alerts | not started | |
| 3 cost | not started | |
| 4 reports and day close | not started | |
| 5 money exceptions | not started | |

## Next
Install deps, make throwaway db `nimbus_event_t9_*` on 127.0.0.1:55432, write `rt6-*.e2e-spec.ts` probes for R1-R22 plus steps 3-7, run them, update the review with results.

## Decisions taken
- D0 Database names are `nimbus_event_t9_<x>`: the existing guard (`apps/api/test/support/event-db-guard.ts`) refuses any name not starting `nimbus_event_`, and LOCAL-RUN wants the track first. `nimbus_event_t9_` keeps the guard unchanged and is unique to T9.
- D0b `origin/t4/review-and-data` is not downloaded here; T6 alone is judged as `1604419..origin/t6/engines-2` (1604419 is T6's merge of T4).

## Left out
