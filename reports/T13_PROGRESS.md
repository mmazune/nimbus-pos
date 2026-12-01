# T13 progress (engines 4: independent review of T9, then approvals, numbering, dropped connection, printing)

Branch `t13/engines-4`, cut from `t9/engines-3` (3cf8f80). Folder `~/Code/nimbus-t9`. API port 4300 (no server needed so far).
Rules: `rebuild/main:docs/prompts/{T13-engines-4,LONG-RUN-RULES,LOCAL-RUN}.md`.

| phase | state | last commit |
|---|---|---|
| 0 review of T9 | done: review pushed `7505a2d` before any fix; all findings fixed or answered; 122 probes/cases green | `852c855` |
| 1 asking for permission | done: "Amina asks, Grace answers" green | `0b4081b` |
| 2 no number clashes | done: 50 of each at once green | `2bc9d3a` |
| 3 dropped connection | done: "The line drops at Send" green | `5b68a96` |
| 4 printing | done: printing case green | `3bfb921` |

## Next
All phases and gates done; report written (reports/T13_REPORT.md); branch pushed.

## Decisions taken
- D0 Throwaway databases are `nimbus_event_t13_<x>` (`tools/t13-fresh-db.sh`): the e2e guard refuses names not starting `nimbus_event_`; `t13_` marks the track (LOCAL-RUN rule 4).
- D1 A closed business day takes no new orders, lines, sends or payments (409 `DAY_CLOSED` with `day`, `closedAt`, `nextDayStartsAt`). Way out, from `docs/direction/02-life-cycles.md` §11 ("carry it to tomorrow (guests past midnight)"): a bill carried over keeps taking lines, sends and its payment after the close. Its payments land in the closed day's time window, so the live day report differs from the kept report by exactly those; the kept report is the record as closed. Corrections that are not sales (line voids, refunds, waste, walk-outs) are not refused after the close and likewise show only in the live report. The close takes a per-branch day lock exclusive; every writer takes it shared, first in its transaction (before row locks, so a queued close cannot deadlock them). Seating's join/unjoin order splits re-cut an existing bill and are not gated.
- D2 Fixes are grouped by area into `fix(rt9f)` commits naming their findings (several findings share a file; splitting hunks by hand risked commits that do not build), as T9's D16. Each finding maps to its commit in `docs/reviews/t9-engines-3.md`.

- D3 Phase 3 adds no migration (the idempotency store exists).
- D4 Numbering case: each kind's 50 at once, the kinds in turn (macOS listen queue resets 200 sockets).
- D5 Asking needs no new right (`pos:orders:write`; waiter on her own order).
- D6 Raw-SQL times written as UTC, as Prisma writes them.
- D7 Every e2e app listens once on a real port (shared-Mac stray 404s); t6-stores and rt9-reports made order- and clock-independent.

## Left out
- Cash tips in the till's expected cash (F12): the venue's rule; no tip pay-out route.
- F23, F27, F29: answered in the review, not changed.
