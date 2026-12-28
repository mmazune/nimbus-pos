# T14 phase 5 — fresh review, round 1

Reviewer: a fresh subagent (Opus 5.5) that built nothing, read only; given `REVIEW-BRIEF.md`, the slow-qa rubric and T12's D18 list. Pictures from the final runs on e24b9202 (screens spec, T12 journeys, T8 suites). Saved by the builder unchanged below.

Scored 59 screens (group 1: 7, group 2: 25, group 3: 27). Pass (20+ with no Blocker): **17**. Blockers: 6 lines (8 pictures named, overlapping).
Pay-Bill-Changed and Supervisor-Approvals belong to groups 1 and 3: scored once, in group 1. Pay-Lost-Answer scored as well (it has a pair). Held-Table-Taken has no pair: not scored.
D18 faults: 7 fixed, 10 partly, 8 not.

### 1. T11 decision 28 (touch screens)

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Pay-Bill-Changed (laptop) | 15 | cut (0), one action, finish | Keypad's last row (000, 0, ⌫) and "Change to give" cut off by the take-payment bar: fit the keypad above it. Two print buttons ("Print version 2" and "Print bill"): drop one. Split from the drawing missing. |
| Pay-Bill-Changed-Phone | 19 | few words, finish | Banner runs four lines; "PRINTED BILL · VERSION 1" wraps. Use the drawing's short banner and printed / to-pay pair of rows. Split missing. |
| Supervisor-Approvals (laptop) | 14 | one action (0), cut, words | "Approve the discount" cut off under the tab bar: keep it inside the pane. "Asked by 00:10" shows a time where the drawing has the waiter's name; "REQ-000003" is an internal code. |
| Supervisor-Approvals-Phone | 18 | words, numbers, finish | "Asked by" only a time. Drop the REQ code. Show the table, not "bill 000025". Cut the hand-the-terminal sentence. |
| Kitchen-Store | 17 | lists, few words, finish | On-hand figure on the right as drawn; drop the two-line explanation under "Ask the Main store"; the left card is mostly empty. |
| Store-Count (laptop) | 18 | surfaces, few words, finish | "You do not see what the books say…" above one row; the keypad a box inside a box; "Save 0 and next" looks disabled though zero is a valid count. |
| Store-Count-Phone | 18 | navigation, finish | Back arrow and "Previous item" missing; save looks disabled at 0; name the store in the title ("Spot count"). |

### 2. T12 D18 (back office)

| Screen | Score /24 | Lowest points | What would lift it (one line) | D18 fault |
|---|---|---|---|---|
| Manager-Item-Phone | 16 | lists, cut, finish | Each ingredient still a five-part card; "As saved, with each line's waste" runs into "UGX 11,184 ·". | Not fixed |
| Accountant-Phone-Costs | 20 | finish | Built as the item-cost detail, not the drawn list; "Beef burger" now full width with its value line under. | Fixed |
| Owner-Today-Laptop | 17 | one action, finish, surfaces | Day report "closed 00:00" but the button still "Day report so far"; canvas mostly empty: add the branch table and closed-yesterday card. | Not fixed |
| Owner-Alerts-Phone | 20 | lists | "1 day" replaces "168 h", repeated line gone; rows still give no sign whether they open. | Fixed |
| Manager-Item | 18 | lists, numbers, finish | Recipe rows always fields; no "Cost, UGX" header; "Pick one · N choices · tap to …" repeats; right column twice the left. | Not fixed |
| Day-Close-Count | 19 | lists, surfaces | "Carry all 17" and "1 not counted" done; 8 never-sent rows still repeat Send/Remove; sheet mostly empty. | Partly |
| Day-Close-Reference | 19 | lists, surfaces | Same as Day-Close-Count. | Partly |
| Day-Close-Change-Method | 20 | surfaces | Field padded like the others; sheet mostly empty below it. | Fixed |
| Manager-Waste-Report | 19 | cut, few words | "Cost, UGX" one line, but "Guest changed mind" wraps in Why; cut the "sales a waste would have made…" note. | Partly |
| Owner-Branches | 19 | finish, lists | "Now" and "as at" added; Download missing; rows give no sign they open; page repeats Today. | Partly |
| Report-Ticket-Times | 20 | numbers | Side note fixed; all rows 14 min / 0 late (demo data allowed). | Fixed |
| Report-refunds | 20 | surfaces | Builder sentence gone; empty state clean. | Fixed |
| Report-refunds-Phone | 20 | surfaces | Same. | Fixed |
| Report-sales-by-hour | 18 | finish, numbers | "Busiest hours" became "Quiet hours", still repeats the table: drop the panel. | Not fixed |
| Report-sales-by-hour-Phone | 18 | finish | Same. | Not fixed |
| Report-sales-by-waiter | 19 | finish, words | "Highest usual bill" repeats the column; tile "Sales", column "Paid": one word. | Not fixed |
| Report-sales-by-waiter-Phone | 19 | finish | Same. | Not fixed |
| Report-sold-out | 20 | surfaces | Note now says what the screen shows. | Fixed |
| Report-sold-out-Phone | 20 | surfaces | Same. | Fixed |
| Report-stock-movements | 19 | navigation, numbers | Item picker loose in the page, not in the control bar; "Out −4 kg" a double negative. | Partly |
| Report-to-buy | 20 | few words | Period chips gone; "To fill is what brings each item back…" still there. | Partly |
| Report-to-buy-Phone | 20 | few words | Same. | Partly |
| Report-used-against-sold | 18 | numbers, finish | "Recipes say 0 kg" for beef mince though burgers sold; "Biggest gaps" repeats the only row. | Partly |
| Report-used-against-sold-Phone | 18 | numbers | Same. | Partly |
| Day-Close-Carry | 20 | lists | Carry sheet reads well; never-sent rows still repeat their buttons. | Partly |

### 3. T14 new screens

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Supervisor-Void | 21 | few words | Close to the drawing; footer sentence could be shorter. |
| Supervisor-Void-Phone | 20 | few words, finish | The drawing's "How many" stepper and "Keep the item" gone; footer sentence three lines. |
| Ask-Void-Pin (laptop) | 19 | words, finish | Drop "REQ-000001"; the drawing approves on the fourth digit with four dots, not eight and a grey "Approve". |
| Ask-Void-Pin-Phone | 14 | one action (0), cut, spacing | Keypad bottom row (Clear, 0, ⌫) hidden behind the footer; title wraps; "Approve" 11 px from the right edge against 32 px left. |
| Discount (laptop) | 17 | finish, surfaces | Percentage chips, not named discounts; no "Whole bill / One line"; "Back" beside the close button. |
| Discount-Phone | 18 | finish, few words | Same; three-line footer sentence. |
| Ask-Waiting (laptop) | 17 | few words, colour | Two yellow banners say the same: merge; drop the REQ code. |
| Ask-Waiting-Phone | 17 | few words | The two banners take a third of the screen. |
| Approvals-Stale | 14 | cut (0), navigation, words | Page scrolled under the header; hand-the-terminal text spills past the card; "ask again" twice. |
| Supervisor-Team (laptop) | 17 | surfaces, numbers, finish | Right pane an empty "Tap a person" card; every row "sold UGX 0 today"; drawing's table and move flow missing. |
| Supervisor-Team-Phone | 18 | cut, words | Subtitles wrap to two lines; "Tables · 3" and "All" vague (drawing: "Later · 3", "Off"). |
| Bill (laptop) | 18 | lists, finish | "Printer / The bill printer's queue" a label, not a row; "Split this bill" missing; small text. |
| Bill-Phone | 18 | lists, finish | Same. |
| Bill-Printed (laptop) | 13 | cut (0), words, finish | Preview cut at "Made-up address for demos: 1 Dem", repeats "Tapas Downtown", no lines or total; "BIL-000001" internal; three actions. |
| Bill-Printed-Phone | 12 | cut (0), one action, words | Same cut text; three buttons crowd one row. |
| Cashier-Receipts (laptop) | 14 | finish (0), words | The paid screen, not the drawn Receipts list; "Receipt ORD-000027" internal; big green "UGX 0 change". |
| Cashier-Receipts-Phone | 15 | finish, words | Same. |
| Pay-Lost-Answer | 18 | words, surfaces | "ORD-000032" internal; big green "No change UGX 0". |
| Print-Queue (laptop) | 13 | lists (0), finish, surfaces | Rows only "Bill · Asked 00:10": no number, table, amount; no detail pane; primary button on an empty canvas. |
| Print-Queue-Phone | 14 | lists, finish | Four identical rows. |
| Order-Held (laptop) | 19 | colour, few words | Banner amber here, red on Floor for the same state; shorter banner. |
| Order-Held-Phone | 19 | few words | Banner three lines. |
| Offline-Held (laptop) | 18 | finish, words | The drawing's red "Not connected" chip in the header missing; banner one long line. |
| Offline-Held-Phone | 18 | few words | Banner five lines (drawing two). |

### The two lowest
1. Bill-Printed-Phone (12)
2. Bill-Printed (13), tied with Print-Queue (13)

### Blockers
- `Supervisor-Approvals.png`: "Approve the discount", the main action, cut off by the bottom tab bar.
- `Pay-Bill-Changed.png`, `t8/phase3-Pay-Bill-Changed-1280x800.png`: the keypad's bottom row (000, 0, ⌫) and "Change to give" cut off by the take-payment bar.
- `Ask-Void-Pin-Phone.png`: the keypad's bottom row (Clear, 0, ⌫) hidden behind the footer.
- `Approvals-Stale.png`: hand-the-terminal text spills past the card; the page scrolled under the header.
- `Bill-Printed.png`: preview text cut ("Made-up address for demos: 1 Dem").
- `Bill-Printed-Phone.png`: the same.

### Other findings
- Internal codes (REQ-, BIL-, ORD-) on Ask-Void-Pin, Ask-Waiting, Supervisor-Approvals, Approvals-Stale, Bill-Printed, Cashier-Receipts, Pay-Lost-Answer.
- "Asked by" shows a time, not the person, on the Approvals screens.
- Figures that disagree (High): Report-to-buy "Nothing below its minimum" vs Kitchen-Store low buns (different moments possible); Team "sold UGX 0 today" for every waiter; used-against-sold "Recipes say 0 kg" for mince.
