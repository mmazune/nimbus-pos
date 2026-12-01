# T12 report: back office 2 — reports, day close, alerts on Today, settings, costs

Track T12, branch `t12/back-office-2`, cut from `t10/back-office` (`bb9392d`), then `t8/touch-screens` (`a235254`) and `t9/engines-3` (`1d921c6`, the last merge commit) merged in. Run on the owner's Mac (LOCAL-RUN.md): throwaway Postgres 16 on 127.0.0.1:55432, databases `nimbus_event_t12_<random>`, API on :4200, web on :3290 (D2). `moses-build-standards` was loaded late, at the proof phase (D14). The advisor was asked once, at the phase 5/6 boundary (D15).

Grades: **[live]** run here and seen · **[emulation]** headless Chromium at a set size · **[code]** read · **[asserted]** stated.

## Verdict

__VERDICT__

## The merges (phase 1)

| merge | result |
|---|---|
| `t8/touch-screens` into the branch | one conflict, `design/screens/SCREENS-2.md` §7: every row kept; per row the status further along kept (T8's eleven store rows "built (T8) …", T10's two `Stores-Setup` rows "built · scored …") |
| `t9/engines-3` | clean |
| other conflicts | none; lockfile unchanged; the Prisma client was regenerated so the API build sees T9's schema (no file changed) |

T10's journeys against T9's API on the demo venue, nothing changed on screen first: 9/9 in each of three runs (`reports/proof/T12/phase1_t10_journeys_run{1,2,3}.txt`), T10's proof spec 4/4 (`phase1_t10_proof_spec.txt`) [live]. On the final build they pass again: __T10FINAL__.

## Per phase

**2. Reports.** `lib/backoffice/reports.ts` (periods by the venue's business-day hour, plain words for every value, the server's CSV fetched with the token), `screens/backoffice/report-book.ts` (each of the 24 reports: its tiles, its columns in plain words, its side panel, its note), `ReportScreen` (the drawn report layout: control panel with Today, Yesterday, This week, Last week, This month, Choose dates and Download; four tiles; one table; a side panel; on a phone Today, This week, Other dates, two tiles, rows, Download at the foot), `DayReportScreen` (Report-Day), the waste report rebuilt on the book (Manager-Waste-Report). Routes `/manager/reports/<key>`, `/owner/reports/<key>`, `/accounting/reports/<key>` (`cost-margin` answers too). The list shows the reports the person's rights open, 05's readers first (D6). A report not the person's says so and offers their own list. Estimates appear only with their label (sold-out "sales it probably cost", "No estimate yet") [live].

**3. Day close.** `/manager/overview/close` (Day-Close, Day-Close-Phone): every loose end with its ways out — Take payment (the floor on that table), Carry to tomorrow, Walk-out with what happened, Send it, Remove it, Count and close (blind), Enter the reference, Change the method, Receive it / Mark not arrived (the receiver's own PIN) — Close refused while any is left (the button says how many, and the server answers 409), then the day report. The owner's Today lists each branch's last closed day, one tap to its day report. The business day hour comes from Settings (D7, D9) [live].

**4. Alerts, Today and settings.** "Needs you" on the manager's, owner's and accountant's Today = approvals waiting + the alert engine's open alerts, each with when it came and what clears it; the bell and the phone bars carry the counts (D10). Manager Today adds voids, pending payments, sent by hour, Day report so far and Close the day; the owner gets voids per branch, this week and the day reports. Settings adds Sold out from stock (off, warn, block for the venue; per item with its low mark), the open-item cap, service charge and tip, happy hours, and the day's end hour as a time; waste and count limits are shown, not changed (D11). R27 (payslip amounts for a manager): nothing built [live].

**5. Costs complete.** The accountant's Item costs read T9's cost per serving: sells for and margin for items sold as bought or by measure, "Used in N items", "Where it goes" (each dish, amount, cost, margin), "No cost yet", "Cost changed", "Margin under 30%", and a Dishes view (each dish and serving with cost, left over and margin), on a laptop and a phone. The item screen adds the saved cost with waste allowed, labelled apart from its exact sum. T10's D21 is lifted: the accountant now reads price and margin through the cost routes (D12). What the accountant still may not read: the menu itself (`/api/menu/workspace` answers 403), happy hours, day close and the day report, approvals, and the reports outside the accountant's rights (05) [live].

**6. Look and proof.** See Done when 5 and 6.

## Done when

1. **Merges done, conflicts listed; T10's journeys pass against T9's API, three runs.** Table above [live].
2. **Every drawn report beside its drawing; all 24 open, filter by date, download CSV.** `reports/proof/T12/BESIDE.md` and `beside/` (52 pairs: the eight drawn reports and Manager-Waste-Report at both sizes, day close, Today, settings, costs). Test "every report opens on its answer, filters by date and downloads its CSV": for each of the 24 the screen opens on its tiles, Yesterday sends that business day's `from` and lands in the address, Today comes back, Download saves the server's CSV named after the report; each is measured at 1440 × 900 and 390 × 844 [live].
3. **Day close works as drawn and refuses with a loose end left; the owner's phone shows the day report.** Test "a day that will not close": three loose ends (an open table, pending mobile money, an uncounted till), Close disabled at "3 loose ends left" and the server refusing (409); the walk-out (bill read back VOIDED), the blind count (till read back counted), the reference (payment read back COMPLETED), each its own way; Close; the day report says "closed hh:mm by …"; the kept report has the walk-out; the owner on a phone taps the day from Today and reads it. Test "the other ways out" clicks Send, Remove, Carry to tomorrow and Change the method (read back CASH), and the phone's ways-out sheet. Receive it / Mark not arrived are [code] (they need a request issued from another store and the receiver's PIN; the routes were probed in T9's own cases) [live].
4. **Alerts that clear by themselves; settings saved and read back.** Test "Today and the bars show alerts that clear by themselves": an item marked sold out appears in the manager's (laptop and phone) and owner's Needs you with the bell count; put back on, it is gone everywhere and the Floor badge is 0, nobody dismissed it. Tests "stock mode to block" and "the other settings": stock mode BLOCK and an item's low mark 4, the open-item cap 25,000, service charge 10% and tips on, the day ending at 04:00, a happy hour — each read back from `GET /api/settings`, `/api/menu/availability/stock` or `/api/happy-hours`, and Block still chosen after a reload [live].
5. **Every screen scored 20 or more, or settled.** `reports/proof/T12/SCORES.md` (round 3), `SCORES-round1.md`, `SCORES-round2.md`: a fresh reviewer subagent each round, 82 screens (52 beside pairs and the 30 shots of the reports in the shared layout). __SCORES__
6. **The four journeys pass three runs in a row.** __THREERUNS__
7. **Rule 10 at both sizes; verify and build green.** Every screen the T12 spec shows is measured (sideways scroll, clipped text, targets under 44 px, text under 12 px, at most one filled button, banned words) with soft assertions that fail the test, all 24 reports at both sizes [emulation]. Gates below.
8. **`git diff --stat 1d921c6` inside what T12 owns.** Outside T10's folders (which T12 owns) and `reports/`, only `.loadmaster.toml` (T12's tasks) [live].

## Gates

__GATES__

## Decisions taken

__DECISIONS__

## Left out, and which milestone brings it

| Left out | Why | Brought by |
|---|---|---|
| Changing the waste limit and the count limit | the settings route has no field for them | T13 (settings) |
| Taking a happy hour off | no route | T13 |
| Report figures the answer does not hold: voids "a usual day", ticket "ready, not collected" and slowest dishes, "not sold today", the till's line-by-line drawer movements | no events or fields behind them | T13 (report book) |
| Purchases' value column (the screen works it out exactly: amount × cost per base unit) | the answer's `value` is empty: `DeliveryLine` has no value field | T13 |
| A mobile-money request still waiting at the guest (payment intent) as a way out on day close | no route to cancel it from the back office | E13 |
| Receive it / Mark not arrived driven in the browser | needs an issued request and the receiver's PIN on the stack | later proof |
| Alert history (cleared alerts) | `needs-you` lists open alerts only | T13 |
| Payslip amounts for a manager (R27) | owner decision pending | owner |
| Station table on Settings-Stations (stock from, fallback printer) | no route for a printer; stores set-up lives on its own screen | E12 / printers |

## For other tracks

- **T13 (API):** `report-book/purchases` `value` is always empty (no field on `DeliveryLine`); `report-book/till` `cashIn` counts manual cash-in only, so the screen shows cash from bills as expected − float + out; the waste report's voided-made rows give a dish count as `amount` and a negative `value`; `used-against-sold` showed "recipes say 0" for mince while burgers sold on the demo venue (worth a look); no route to change `wasteValueLimit`, `countVariancePct/Value`, or to end a happy hour.
- **T8:** no download glyph in the icon registry (D13); `Segmented`, `Chip` and `Button fill` are squeezed to their text height inside a flex column unless wrapped — T12 wraps them.
- **Router:** fractional `LOADMASTER_MAX_WAIT` (r3de1b934).

## In short

```
__SHORT__
```
