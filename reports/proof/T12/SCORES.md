# T12 design review, round 3 (last)

Fresh reviewer; nothing here was built by me. I looked at the 52 side-by-side images in `beside/` (drawing on the left, built screen on the right) and the 30 report screens that have no drawing, `Report-<key>.png` and `Report-<key>-Phone.png`. Each screen gets twelve points scored 0–2. A screen passes at 20/24 with no zero.

Allowances, as briefed: demo figures and row counts may differ from the drawing. Two screens captured at different moments may show different figures. On full-page phone captures the bottom bar sits over content mid-page. "Paid" and "Sent" are different figures by design. Screens with no drawing of their own (Accountant-Today, Owner-Alerts, Reports-List, the lowercase reports) score 1 on brand finish unless they follow the shared report layout closely.

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Accountant-Costs | 21 | lists 1, numbers 1 | Fill or drop the empty Margin cells on ingredient rows; write "2 Dec", not "2 Dec 2026". |
| Accountant-Costs-Dishes | 20 | brand 1, surfaces 1 | Open the selected dish in the side panel, as the drawing does, instead of leaving a bare one-row page. |
| Accountant-Phone-Costs | 18 | nothing cut 1, lists 1, numbers 1, brand 1 | "Beef burger" breaks onto two lines and "margin" drops to a line of its own: give the label its full width and put the value line under it. |
| Accountant-Phone-Costs-Dishes | 20 | brand 1, numbers 1 | Put the counts back in the segmented control ("No cost · 142"), as drawn. |
| Accountant-Report-Cost-Margin | 20 | numbers 1, brand 1 | Say plainly that the tiles count dishes, not stock items (142 items have no cost on Costs, yet this shows 0). |
| Accountant-Today | 20 | brand 1, spacing 1 | Use the empty width: list the items with no cost under the tiles. |
| Day-Close | 22 | brand 1 | — |
| Day-Close-Change-Method | 19 | nothing cut 1, spacing 1, obvious action 1 | The reason field runs into the sheet's right edge: pad it like the other fields and shrink the empty sheet. |
| Day-Close-Phone | 20 | spacing 1, brand 1 | Stretch the footer button to the full gutter width, as drawn. |
| Day-Close-Phone-Ways-Out | 20 | lists 1, spacing 1 | — (sheet is clear; a long list of 23 rows is data) |
| Day-Close-Ready | 22 | brand 1 | — |
| Day-Close-Walk-Out | 20 | spacing 1, nothing cut 1 | Same field-to-edge squeeze as Change the method; trim the empty sheet height. |
| Manager-Today | 18 | numbers 1, lists 1, few words 1 | The header reads "Wed 2 Dec" while the business day is still Tue 1 Dec (Day close says so); "Sent by hour" lists 00:00 above 20:00; "Sales UGX 0" sits beside UGX 15,000 already paid with no word why. |
| Manager-Today-Phone | 20 | spacing 1, few words 1 | Keep the subline to one line ("clears when back on") so "on" is not left alone. |
| Manager-Waste-Report | 19 | nothing cut 1, numbers 1, spacing 1 | Widen the cost column so "Cost, UGX" does not break over two lines. |
| Manager-Waste-Report-Phone | 20 | brand 1 | — |
| Owner-Alerts | 20 | brand 1 | — |
| Owner-Branches | 19 | numbers 1, brand 1, lists 1 | "Voids today UGX 116,000" repeats the closed day's 5 voids; bring back the drawing's "Now" status column and the Download. |
| Owner-Phone-Report-Day | 20 | navigation 1, numbers 1 | "Today" is selected on a report for a day that has already closed: select the date shown, or label it "Last day". |
| Owner-Phone-Today | 20 | numbers 1 | — |
| Owner-Phone-Today-Day-Report | 20 | numbers 1, surfaces 1 | Drop the empty share bar when there is one branch; on the day-report card write "Paid UGX 417,000", as the report itself does. |
| Owner-Today-Laptop | 19 | numbers 1, lists 1, brand 1 | The branch row is a lone "0" over an empty bar; voids for the new day carry the closed day's 116,000. |
| Report-Cost-Margin | 20 | brand 1, numbers 1 | — |
| Report-Cost-Margin-Phone | 21 | brand 1 | — |
| Report-Count-Differences | 20 | lists 1, spacing 1 | The note column breaks into three lines: give it more width. |
| Report-Count-Differences-Phone | 21 | brand 1 | — |
| Report-Day | 20 | numbers 1, brand 1 | "Pending at the end 0 · —": use one empty mark. |
| Report-Day-Closed | 21 | brand 1 | — |
| Report-Day-Phone | 21 | brand 1 | — |
| Report-Sales-By-Item | 20 | numbers 1, brand 1 | Share bars are slivers at 2–3%: scale bars to the largest row. |
| Report-Sales-By-Item-Phone | 20 | few words 1 | — |
| Report-Stock-On-Hand | 20 | brand 1 | — |
| Report-Stock-On-Hand-Phone | 21 | brand 1 | — |
| Report-Ticket-Times | 19 | few words 1, numbers 1, brand 1 | The side note lists features still to come ("comes later", "left out until…"): cut it to what the screen shows. |
| Report-Ticket-Times-Phone | 20 | few words 1 | Same note as the laptop screen. |
| Report-Till | 20 | brand 1 | — |
| Report-Till-Phone | 21 | brand 1 | — |
| Report-Voids | 20 | lists 1, brand 1 | "Why" breaks over two lines: widen it, or narrow "When"; the fourth tile (usual day) is gone. |
| Report-Voids-Phone | 21 | brand 1 | — |
| Reports-List | 20 | controls 1, brand 1 | "Reports made before" is a blue text link, a third control style: make it a tonal button. |
| Reports-List-Phone | 20 | controls 1 | Same link. |
| Settings-Business-Day | 20 | obvious action 1 | Fill Save only when there is something to save; after "Saved" it still shouts. |
| Settings-Business-Day-Phone | 21 | brand 1 | — |
| Settings-Happy-Hours | 20 | controls 1 | Selected day chips and the filled button are the same navy: let the button alone carry the fill. |
| Settings-Happy-Hours-Phone | 20 | controls 1 | Same. |
| Settings-Limits | 20 | controls 1 | The fixed rows ("fixed for now") look like the editable ones: mark them as read-only. |
| Settings-Limits-Phone | 20 | few words 1 | Same. |
| Settings-Money | 20 | numbers 1 | The side summary "No service charge · tips off" disagrees with the 10% / On being edited: tag it "unsaved". |
| Settings-Money-Phone | 21 | brand 1 | — |
| Settings-Stations | 19 | lists 1, brand 1, few words 1 | "Getting late, min / Late, min" repeat on every row: one header row, as drawn; the drawing's stock and fallback-printer columns are missing. |
| Settings-Stock | 20 | numbers 1 | Same unsaved-summary mismatch (venue Block, menu says Warn). |
| Settings-Stock-Phone | 20 | few words 1 | Keep the hint to one line so "in" is not left alone. |
| Report-approvals | 20 | brand 1, surfaces 1 | — |
| Report-approvals-Phone | 20 | brand 1 | — |
| Report-bookings | 20 | numbers 1, brand 1 | The "No-shows" tile carries "1 cancelled" underneath: give each figure its own place. |
| Report-bookings-Phone | 20 | brand 1 | — |
| Report-discounts | 20 | brand 1 | — |
| Report-discounts-Phone | 20 | brand 1 | — |
| Report-exceptions | 20 | few words 1 | — |
| Report-exceptions-Phone | 20 | few words 1 | — |
| Report-payments-by-method | 20 | lists 1 | The "State" column says "Paid" on every row: drop it until another state exists. |
| Report-payments-by-method-Phone | 21 | brand 1 | — |
| Report-purchases | 21 | brand 1 | — |
| Report-purchases-Phone | 21 | brand 1 | — |
| Report-refunds | 19 | few words 1, brand 1, surfaces 1 | "There is no way to reopen a paid bill yet" is builder talk: say what the report counts. |
| Report-refunds-Phone | 19 | few words 1, brand 1, surfaces 1 | Same. |
| Report-requests | 20 | brand 1 | — |
| Report-requests-Phone | 20 | brand 1 | — |
| Report-sales-by-hour | 19 | lists 1, few words 1, numbers 1 | The "Busiest hours" panel repeats the table in another order: replace it with something new, or drop it. |
| Report-sales-by-hour-Phone | 19 | lists 1, few words 1 | Same repeat. |
| Report-sales-by-waiter | 19 | lists 1, numbers 1 | The "Most sold" panel repeats the table; "Sales, UGX" here is "Paid" on the Day report: use one word. |
| Report-sales-by-waiter-Phone | 19 | lists 1, numbers 1 | Same. |
| Report-sold-out | 19 | few words 1, surfaces 1 | The note explains "the sales it probably cost", a figure that is not on the screen. |
| Report-sold-out-Phone | 19 | few words 1, surfaces 1 | Same. |
| Report-staff-meals | 20 | spacing 1 | "0.2 kg" (right-aligned) touches "Daudi M." (left-aligned): add a gutter. |
| Report-staff-meals-Phone | 20 | brand 1 | — |
| Report-stock-movements | 19 | navigation 1, spacing 1, lists 1 | The Item picker sits above the banner, outside the control panel; the side panel reads "1 movement" four times. |
| Report-stock-movements-Phone | 20 | spacing 1 | — |
| Report-to-buy | 19 | controls 1, numbers 1, few words 1 | Period chips on a "now" list mean nothing: drop them; rewrite "To fill brings each item back…". |
| Report-to-buy-Phone | 19 | controls 1, few words 1 | Same. |
| Report-used-against-sold | 19 | numbers 1, few words 1 | "Recipes say 0 kg" for beef mince while beef burgers sold; the note says "after count corrections", yet the 4 kg includes the 3.3 kg correction. |
| Report-used-against-sold-Phone | 19 | numbers 1, few words 1 | Same. |

## Screens under 20 (21 of 82)

| Screen | Score |
|---|---|
| Accountant-Phone-Costs | 18 |
| Manager-Today | 18 |
| Day-Close-Change-Method | 19 |
| Manager-Waste-Report | 19 |
| Owner-Branches | 19 |
| Owner-Today-Laptop | 19 |
| Report-Ticket-Times | 19 |
| Settings-Stations | 19 |
| Report-refunds, Report-refunds-Phone | 19, 19 |
| Report-sales-by-hour, -Phone | 19, 19 |
| Report-sales-by-waiter, -Phone | 19, 19 |
| Report-sold-out, -Phone | 19, 19 |
| Report-stock-movements | 19 |
| Report-to-buy, -Phone | 19, 19 |
| Report-used-against-sold, -Phone | 19, 19 |

No screen has a zero. 61 of 82 pass.

## Findings that break use

None. Nothing stops a person from completing a task. The closest is Manager-Today: its header names the calendar date (Wed 2 Dec) while the business day, and so the Close the day action it offers, is still Tue 1 Dec. A manager could read the screen as already being the new day.

## Most common faults

1. **Words that don't belong on the screen.** Side notes describe features not built yet ("comes later", "there is no way to reopen… yet", a figure the screen doesn't show), and side panels repeat the table (Busiest hours, Most sold, By what happened).
2. **Figures and labels that don't agree.** The same money is called Sales on one screen and Paid on another. Voids from the closed day show under "today". The calendar date is used for a business day. The summaries in the settings menu disagree with values being edited.
3. **Squeezed narrow columns.** Headers and cells break over two lines ("Cost, UGX", Why, Manager's note, "Beef burger" on the phone cost detail), and sheet fields have no padding on the right.
