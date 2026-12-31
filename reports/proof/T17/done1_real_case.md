# T17 Done-when 1: the real case, three runs in a row

Each run below is one run of `test/t17-real-case.e2e-spec.ts` on a fresh venue of `nimbus_event_t17_after`. The run appends its own block.

The four bills of Saturday 26 December 2026:

| Bill | Covers | Lines | Paid |
|---|---|---|---|
| A, 19:10 | 4 | a tilapia and two juices | cash |
| B, 22:40 | none | two paellas and a juice; printed, then one paella taken off after the print (made) | card |
| C, 23:55 | none | a tilapia | card |
| D, 01:10 on Sunday's clock, still Saturday's business day | none | two juices | mobile money the cashier did not see |

On Sunday a juice of bill A is given back. Then a raw SQL change to bill A's payment. Monday 02:00 is the nightly check on two servers.

