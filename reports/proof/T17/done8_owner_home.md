# T17 Done-when 8: the owner's home on 400 days × 600 bills

Written by `apps/api/test/t17-perf.e2e-spec.ts` on 2026-12-31T13:04:42.222Z.

- Loaded: 240000 bills, 480000 lines, 240000 payments in 1005.4 s; 399 days closed and built (6384 kept rows) in 6.5 s.
- Today 2026-12-31: open, read from its 600 bills' rows; the month so far: 30 kept days and today.
- `GET /api/dash/owner`, 30 calls after 5 warm-up calls: p50 **68.1 ms**, p95 **90.0 ms**, slowest 95.6 ms (the bar: 300 ms).
- The answer: today 600 bills, net 22372800; month so far 18600 bills, net 693556800 (equal to the register read from rows alone).

All 30 times (ms): 60.0, 60.8, 60.9, 61.1, 61.7, 62.7, 62.8, 63.2, 64.2, 64.6, 64.6, 65.3, 65.9, 66.0, 68.1, 68.3, 68.9, 70.4, 71.0, 71.8, 72.3, 74.1, 74.3, 75.9, 76.7, 77.2, 83.4, 88.9, 90.0, 95.6

On what load: one 10-core Mac (Apple M5), 16 GB, Postgres 16 in Docker on the same machine; load average 4.3 / 5.3 / 8.0 (1, 5, 15 min) while timing; the API in this test process, calls one after another (one owner, no other traffic); other sessions' checks were running beside it under loadmaster.
