# T13 progress (engines 4: independent review of T9, then approvals, numbering, dropped connection, printing)

Branch `t13/engines-4`, cut from `t9/engines-3` (3cf8f80). Folder `~/Code/nimbus-t9`. API port 4300 (no server needed so far).
Rules: `rebuild/main:docs/prompts/{T13-engines-4,LONG-RUN-RULES,LOCAL-RUN}.md`.

| phase | state | last commit |
|---|---|---|
| 0 review of T9 | review pushed `7505a2d` (before any fix); fixes `7305607`..`dcf2ae3` + follow-up (F25/F30, D1 carried bill, F8 close, F12/F15/F18 rest) | see git log |
| 1 asking for permission | not started | — |
| 2 no number clashes | not started | — |
| 3 dropped connection | not started | — |
| 4 printing | not started | — |

## Next
Commit the phase-0 follow-up once rt9/rt6/t9 probes are green; record T9 answer shapes at 7505a2d (`T13_RECORD=1 … t13-contract`); push; then phase 1.

## Decisions taken
- D0 Throwaway databases are `nimbus_event_t13_<x>` (`tools/t13-fresh-db.sh`): the e2e guard refuses names not starting `nimbus_event_`; `t13_` marks the track (LOCAL-RUN rule 4).
- D1 A closed business day takes no new orders, lines, sends or payments (409 `DAY_CLOSED` with `day`, `closedAt`, `nextDayStartsAt`). Way out, from `docs/direction/02-life-cycles.md` §11 ("carry it to tomorrow (guests past midnight)"): a bill carried over keeps taking lines, sends and its payment after the close. Its payments land in the closed day's time window, so the live day report differs from the kept report by exactly those; the kept report is the record as closed. Corrections that are not sales (line voids, refunds, waste, walk-outs) are not refused after the close and likewise show only in the live report. The close takes a per-branch day lock exclusive; every writer takes it shared, first in its transaction (before row locks, so a queued close cannot deadlock them). Seating's join/unjoin order splits re-cut an existing bill and are not gated.
- D2 Fixes are grouped by area into `fix(rt9f)` commits naming their findings (several findings share a file; splitting hunks by hand risked commits that do not build), as T9's D16. Each finding maps to its commit in `docs/reviews/t9-engines-3.md`.

## Left out
- Cash tips in the till's expected cash (F12): the venue's rule; no tip pay-out route.
- F23, F27, F29: answered in the review, not changed.
