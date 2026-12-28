# K3 part 4: a fresh reader checks twenty rows of design/screens/INVENTORY.md

Reader: a session that built nothing in K3. Rows picked first (below, fixed before any test was written), then each was pressed in Playwright's Chromium on a fresh demo venue (`apps/web/e2e/k3/reader.spec.ts`, project vp-1440x900, web :3500, API :4500) as the person the row names.

## The twenty picks

Line = line number in design/screens/INVENTORY.md at commit 9873ea92.

| # | Line | Person | Page | Says | Does | Call | Kind |
|---|---|---|---|---|---|---|---|
| 1 | 178 | Waiter | /shift/start | Start my shift | sends it | POST /api/shifts/open | seen, Call |
| 2 | 197 | Waiter | /lock | Forgot your PIN? | runs: setForgot(true) | — | seen |
| 3 | 2382 | Waiter (shared) | /waiter/ready | Collected | sends it | POST /api/kds/tickets/:/collected | shared, seen, Call |
| 4 | 284 | Cashier | /cashier/till | Open the drawer | runs: { setFailure(null); setNoSaleWhy(""); setPending("noSale"); } | — | seen |
| 5 | 288 | Cashier | /cashier/till | Saving… / Open the drawer | sends it | POST /api/tills/:/no-sale | code only (behind the "Open the drawer" step), Call |
| 6 | 2192 | Supervisor (shared: Supervisor, Waiter) | /supervisor/reservations | Confirm booking | sends it | PATCH /api/reservations/:/confirm | shared, code only (behind a booking's sheet), Call |
| 7 | 509 | Kitchen (chef) | /kitchen | Lock the screen | runs: setLine(l) | — | seen |
| 8 | 527 | Kitchen (chef) | /kitchen/store | Take out of stock | runs: { setNotice(null); setTakingOut(true); } | — | seen |
| 9 | 580 | Bar (bartender) | /kitchen/sold-out | Mark sold out | sends it | POST /api/menu/items/:/sold-out | code only (behind "Which items": all), Call |
| 10 | 609 | Store | /store/count | Count the Main store | sends it | POST /api/stock-counts | seen, Call |
| 11 | 602 | Store | /store/stock | To buy | goes to "/store/to-buy" | — | seen |
| 12 | 670 | Accountant | /accounting/costs | Show 15 more | setShownCount(shownCount + 15) | — | seen |
| 13 | 703 | Accountant | every page with the bar | Samuel B., my account | opens /accounting/more | — | seen |
| 14 | 925 | Manager | /manager/staff/directory | Add a person | runs: { setSaid(null); setAdding(true); } | — | old screen, seen |
| 15 | 954 | Manager | /manager/staff/directory | Suspend | setActive(person) | GET /api/hr/frontline-staff/:/quick-pin-status | old screen, code only (behind a person's panel), Call |
| 16 | 965 | Manager | /manager/staff/invitations | Invite someone | runs: { setSaid(null); setInviting(true); } | — | old screen, seen |
| 17 | 1218 | Manager | /manager/accounting/dashboard | 0 | opens /manager/accounting/journals | — | old screen, seen |
| 18 | 2008 | Owner | /owner/today | Day report so far | goes to "/owner/reports/day" | — | seen |
| 19 | 2089 | Signed out | /owner/sign-in | Sign in on a terminal instead | goes to "/login" | — | seen |
| 20 | 2102 | Owner (shared: Accountant, Manager, Owner) | /owner/more | Sign out | sends it | POST /api/auth/logout | shared, code only, Call |

Spread: 10 people (waiter, cashier, supervisor, chef, bartender, store, accountant, manager, owner, signed out); code only: 5, 6, 9, 15, 20; old screens: 14, 15, 16, 17; rows naming a Call: 1, 3, 5, 6, 9, 10, 15, 20; Shared screens section: 3, 6, 20.

## Results (first run: loadmaster #22636, 14 tests passed, 1 failed by design on row 7)

Each line: what was pressed, as whom, and what the browser saw (ids shown as ":", calls from recordApi with their status).

1. **true.** waiter1, /shift/start: "Start my shift" is there; pressing it sent POST /api/shifts/open (answered 409, the shift was already open on the venue) and the screen went on to /waiter/floor.
2. **true.** waiter1, /lock: "Forgot your PIN?" is there; pressing it swaps the two links for the text "A manager sends you a new setup code…" (setForgot(true)).
3. **true.** waiter1, /waiter/ready: each ticket has "Collected"; pressing the first sent POST /api/kds/tickets/:/collected (200) and the list went from 10 tickets to 9.
4. **true.** cashier1, /cashier/till (till open): "Open the drawer" opens the sheet "Open the drawer, no sale" with a Why field; no call is sent.
5. **true.** cashier1, the same sheet: with a reason typed, the sheet's "Open the drawer" sent POST /api/tills/:/no-sale (200) and the screen said "The drawer was opened. The reason is saved."
6. **true.** supervisor1, /supervisor/reservations: a "Not confirmed" booking opens its panel; "Confirm booking" sent PATCH /api/reservations/:/confirm (200).
7. **false.** chef1, /kitchen: the one "Lock the screen" control is the header's lock button. Pressing it locks the terminal (lands on /lock with the lock screen); it does not run setLine(l) (that is the remake sheet's line chooser at KitchenExtras.tsx:227). The row's Does and Source are wrong, and the same mistake repeats on /kitchen/sold-out and in the Bar section (line 544).
8. **true.** chef1, /kitchen/store: "Take out of stock" opens the sheet "Take out of stock".
9. **true.** bartender1, /kitchen/sold-out: after "All N items", a drink row's "Mark sold out" sent POST /api/menu/items/:/sold-out (200) and the row (African spiced tea) then said Sold out.
10. **false.** store1, /store/count: the control says "Count the store", not "Count the Main store" (no store name: the screen had no store loaded). Pressed, it sent POST /api/stock-counts, which the API refused with 400; no count opened (no counting view). The row says it starts a count of the Main store; on this venue it does not.
11. **true.** store1, /store/stock: "To buy" goes to /store/to-buy.
12. **true.** accountant1, /accounting/costs: "Show 15 more" is there; pressing it added 15 rows (controls on the page 21 to 36).
13. **true.** accountant1: the bar's "Samuel B., my account" opens /accounting/more.
14. **true.** manager1, /manager/staff/directory: "Add a person" opens the sheet "Add a person" (Cancel closes it).
15. **true, with a note.** manager1: at 1440 the list row opens /manager/staff/directory/: and "Suspend" is there (not on the list page itself). Pressing it sent PATCH /api/hr/employees/: (200), then the GET the row names, GET /api/hr/frontline-staff/:/quick-pin-status (200), then PATCH /api/hr/frontline-staff/:/quick-pin/disable (200), and said the person is suspended. True by the brief's rule (the named call was seen), but the row leaves out the two writes that do the work; "Make active again" put the person back.
16. **true.** manager1, /manager/staff/invitations: "Invite someone" opens the sheet "Invite someone".
17. **true.** manager1, /manager/accounting/dashboard: one link says "0" and points at journals; pressing it opened /manager/accounting/journals.
18. **true.** owner1, /owner/today: "Day report so far" goes to /owner/reports/day.
19. **true.** signed out, /owner/sign-in: "Sign in on a terminal instead" goes to /login.
20. **true.** owner1, /owner/more: "Sign out" sent POST /api/auth/logout (201) and landed on /owner/sign-in.

## Score

**18 of 20 true** (first run). False: row 7 (line 509, chef /kitchen "Lock the screen": it locks the screen, not setLine) and row 10 (line 609, store /store/count "Count the Main store": says "Count the store" and the count does not start, POST /api/stock-counts 400).

## Second run

Only row 10 was run again (loadmaster #22637, `--grep "10, 11"`), to rule out my own timing: run 1 read the button's words before the page settled. The second run waited for the network to go quiet and logged the API's answer. The button still said "Count the store" and stayed disabled the whole time (no store loaded for store1), so the click timed out. That confirms the fault is in the page or the venue's data, not my locator. The score above is from run 1 and is unchanged. Row 11 was not reached in run 2; its run-1 result stands. No other check was run again. The picks did not change.
