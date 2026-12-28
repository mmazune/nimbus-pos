# K4 gaps (anticipate-gaps, small mode)

Only one new thing is built in K4: five reports moved into `report-book`. The rest removes code or grants keys the rulings already name.

## Grid: the five ported reports, states by actors

| Situation | Manager / Owner | Accountant | Supervisor and below | No data |
|---|---|---|---|---|
| Range with rows | Sees rows and totals that add up | Only if the report's key is held | 403 by key (the old route's key) | — |
| Range with no rows | Empty rows, zero totals, a note saying why | same | 403 | Totals are 0, never blank |
| Other branch's event or booking | Never shown (branch filter) | same | — | — |
| Cancelled booking with a deposit | Listed with its status; deposit counted once | same | — | — |
| Event with no ticket class | Shown with 0 sold | same | — | — |
| CSV | Same rows as the JSON answer | same | 403 | Header line only |

## Word check

"No-show" is a reservation whose status is NO_SHOW, as the old report counted it. "Deposit" is the deposit amount stored on the reservation (or its payment rows, whichever the old report summed: copied, not reinvented). "Checked in" is a ticket or booking with a check-in time in the range.

## Four closing questions

1. What changes: nothing is written; the reports read rows only.
2. Who is told: nobody; these are read on demand.
3. Where it shows: `GET /api/report-book/<key>` and its CSV; the web Reports screen lists the book (K3/S3 may add the five there; web is not K4's).
4. Which report: these are the reports.

## Gaps found while reading

- G1. The old cross-source inbox (`unified-approvals`) listed leave, shift swaps, vendor bills and branch transfers next to discounts and refunds. `approval-requests` has none of the first four. No screen calls the inbox, so no person misses it today; the "needs me" list of C14 is the place it belongs (T40 per `13_WHOLE_APPLICATION.md` line 189).
- G2. With the old generators gone, `GET /api/reports` and the exports can show only runs made before. New runs come from the report book's CSV.
- G3. `docs/NIMBUS_POS_FOR_HMS_INTEGRATION_SPEC.md` line 66 still names `Bg3ReliabilityService`. It is outside K4's files; the class is now `WriteGuardService` in `modules/write-guard`.
- G4. No seed makes a Nimbus plan or a subscription. On a fresh database, billing refuses every new API key, branch and webhook ("No active subscription"). Plan prices are Nimbus's to set; the specs bring a test plan of their own (D15).
- G5. `accounts-receivable.controller.ts` imports `Req` and never uses it (eslint error, there since before K4). It was left alone, because K4 only renamed the write guard in that file.
