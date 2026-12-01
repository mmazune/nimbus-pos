# T13 progress (engines 4: independent review of T9, then approvals, numbering, dropped connection, printing)

Branch `t13/engines-4`, cut from `t9/engines-3` (3cf8f80). Folder `~/Code/nimbus-t9`. API port 4300 (no server needed so far).
Rules: `rebuild/main:docs/prompts/{T13-engines-4,LONG-RUN-RULES,LOCAL-RUN}.md`.

| phase | state | last commit |
|---|---|---|
| 0 review of T9 | in progress: baseline gates running, code reading | — |
| 1 asking for permission | not started | — |
| 2 no number clashes | not started | — |
| 3 dropped connection | not started | — |
| 4 printing | not started | — |

## Next
Finish phase-0 reading and probes (`apps/api/test/rt9-*.e2e-spec.ts`), write `docs/reviews/t9-engines-3.md`, commit and push it before any fix.

## Decisions taken
- D0 Throwaway databases are `nimbus_event_t13_<x>` (`tools/t13-fresh-db.sh`): the e2e guard refuses names not starting `nimbus_event_`; `t13_` marks the track (LOCAL-RUN rule 4).

## Left out
