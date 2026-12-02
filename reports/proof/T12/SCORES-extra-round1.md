# T12 extra screens: fresh review scores

Reviewer: a fresh design reviewer who built none of this. Source: `reports/proof/T12/beside/<name>.png` (drawing left, built right). Scored against `design/screens/README.md`.
Twelve points, 0–2 each: action · controls apart · nothing cut · type · surfaces · colour · spacing · navigation · lists · numbers · few words · brand finish. Pass = 20/24 with no zero.
Not counted against a screen: sticky bars overlapping mid-page in full-page captures, sheets pinned to the lower part of a full-page capture, demo figures that differ from the drawing, Paid against Sent, and the dimmed page behind a sheet.

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Owner-Branch | 19 | action 1, colour 1, lists 1, numbers 1, brand 1 | Bring back the drawing's "Day report so far" action and the week and how-it-was-paid cards, and drop "0 voids" from the paid-this-week subline. |
| Owner-Branch-Phone | 16 | cut 1, type 1, spacing 1, numbers 1, brand 1 | Put "UGX" in the tile label as the drawing does so 402,000 fits on one line, and keep the four tiles the same height. |
| Owner-Branches-Phone | 21 | colour 1, lists 1, brand 1 | Add the Open or warning chip on the row, and the "Closed yesterday" card once a day has closed. |
| Owner-Alerts-Phone | 19 | action 1, controls 1, colour 1, lists 1, brand 1 | Show whether the alert-kind rows can be tapped (a chevron or a switch) and say who each kind goes to; ten plain rows look like text. |
| Manager-Item | 17 | controls 1, cut 1, colour 1, spacing 1, lists 1, numbers 1 | Replace the "…" cost cells with "No cost" chips, and show the choice groups as rows with chevrons (as drawn), not navy and grey buttons whose meaning is unexplained. |
| Manager-Item-Phone | 16 | controls 1, cut 1, surfaces 1, spacing 1, lists 1, numbers 1 | Make each ingredient one row (name, amount and unit, cost) instead of a three-field card inside a card; the page runs about five screens. Fix the "…" costs and the navy or grey choice buttons too. |
| Accountant-Today-Phone | 20 | colour 1, nav 1, numbers 1, brand 1 | Do not lead with "Stock value UGX 0" while 142 of 149 items have no cost; say "Not known yet" and put the 142 badge on Costs. |
| Report-Choose-Dates | 21 | spacing 1, numbers 1, brand 1 | Give the laptop sheet the phone's preset chips and dates with the day named ("Tue 1 Dec"), and close the empty gap above the buttons. |
| Report-Other-Dates-Phone | 22 | numbers 1, few words 1 | Show the From and To dates as "Tue 1 Dec 2026", not "01/12/2026". |
| Day-Close-Count | 18 | action 1, colour 1, spacing 1, lists 1, numbers 1, brand 1 | Give the count field a "UGX" prefix and a hint so the greyed button explains itself; group the 27 loose ends by kind so the wall of buttons reads. |
| Day-Close-Reference | 18 | action 1, colour 1, spacing 1, lists 1, numbers 1, brand 1 | Same as Count: put a placeholder in the field and say why the button is grey. The list needs grouping. |
| Day-Close-Carry | 20 | colour 1, spacing 1, lists 1, brand 1 | Group the open tables, the unsent lines and the money sections under headings; the sheet itself is right. |
| Day-Close-Carry-Phone | 21 | colour 1, lists 1, few words 1 | Drop "Take payment or Carry to tomorrow or Walk-out" from all 18 table sublines and say it once in a section header. |
| Manager-Today | 20 | action 1, colour 1, numbers 1, few words 1 | Make "Close the day" the one obvious action, and shorten the Sent-by-hour footnote so Paid 422,000 and Sent 2,932,000 do not puzzle a reader. |
| Manager-Today-Phone | 21 | action 1, cut 1, colour 1 | Shorten the sold-out subline so "on" does not sit alone on its own line, and give the two buttons a clear lead. |
| Owner-Phone-Today | 20 | cut 1, colour 1, numbers 1, few words 1 | Hide the branch bar when there is one branch (a full bar means nothing), stop "on" wrapping alone, and say "Paid", not "Sales", in the day-report line. |
| Owner-Today-Laptop | 17 | action 1, colour 1, spacing 1, lists 1, numbers 1, brand 1 | Drop "Day report so far" once the day report card says the day closed, hide the full-width single-branch bar, and fill the space with the drawing's branch table. |
| Owner-Branches | 20 | action 1, colour 1, spacing 1, brand 1 | Add the drawing's Download button and the "Now" status chip column. |
| Report-Till | 21 | lists 1, numbers 1, brand 1 | Show "Not counted yet" under Difference, not "None", and add the drawing's when, what and who timeline under the till row. |
| Report-Till-Phone | 21 | colour 1, numbers 1, brand 1 | Same "None" fix for Difference, and name the till and cashier in the header subline as drawn. |

## Screens under 20 (8)

- Owner-Branch-Phone 16: the money tiles break "UGX / 402,000" over two lines and the subline wraps, so the tiles are uneven and squeezed.
- Manager-Item-Phone 16: very long page made of nested cards; "…" stands in for missing costs (rule 3 bans "…"); a navy or grey choice button does not say what it means.
- Manager-Item 17: "…" costs, choice groups drawn as filled or tonal buttons instead of rows, and many navy fills on one screen.
- Owner-Today-Laptop 17: a "Day report so far" button sits beside a card saying the day is closed, the single-branch bar adds nothing, and most of the screen is empty.
- Day-Close-Count 18 and Day-Close-Reference 18: sheet fields have no prefix or hint, the greyed button gives no reason, and 27 ungrouped rows each carry two or three buttons.
- Owner-Branch 19: no action, and most of the drawing's content is missing.
- Owner-Alerts-Phone 19: the alert-kind rows give no sign that they can be tapped.

No screen has a zero point.

## Findings that break use

None found that stops a person finishing a task. Two need checking before they mislead someone:
- **Different "needs you" counts:** Owner-Alerts-Phone says "0 need you", but Owner-Phone-Today lists "Marinated olives is sold out" under Needs you, with a 1 badge on Alerts. Owner-Today-Laptop says "Nothing needs you at any branch". This may be capture timing; if it is not, the owner gets told different things on different screens.
- **Difference shows "None" before the till is counted** (Report-Till, Report-Till-Phone): this reads as "the drawer matched". It should say "Not counted yet".
