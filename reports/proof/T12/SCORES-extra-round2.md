# T12 extra screens: fresh design review

Reviewer: a separate reviewer who did not build any of this. Each screen is scored from `reports/proof/T12/beside/<name>.png` against `design/screens/README.md`.
Twelve points, 0–2 each: action · controls · nothing cut · type · surfaces · colour · spacing · navigation · lists · numbers · few words · brand finish. A screen passes at 20/24 with no zero.
Where the drawing shows a different screen, I scored the built screen against that drawing's layout. The demo data differs from the drawing, and I did not count that against any screen.

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Owner-Branch | 19 | brand 0, action 1, colour 1, lists 1 | Put back the week bars, "How it was paid", staff on today and the "Day report so far" button. The built screen has two of the drawing's five blocks. |
| Owner-Branch-Phone | 20 | action 1, colour 1, lists 1, brand 1 | Add the "This week" day list from the drawing under the four tiles. |
| Owner-Branches-Phone | 22 | colour 1, brand 1 | Give the branch row its status chip (Open, Till over, voids) and add the "Closed yesterday" card. |
| Owner-Alerts-Phone | 19 | action 1, controls 1, colour 1, numbers 1, words 1 | Show times as people say them ("7 days", not "168 h") and shorten the repeated "To you straight away, on Today and here". Make it clear whether these rows can be tapped. |
| Manager-Item | 16 | action 1, controls 1, cut 1, colour 1, spacing 1, lists 1, numbers 1, brand 1 | Show "Choices the guest can make" as rows with chevrons, as drawn, instead of filled navy tiles. Put a real figure or "No cost" where the cost cells show "…". Bring the long right column back to the drawing's height. |
| Manager-Item-Phone | 15 | cut 1, surfaces 1, spacing 1, lists 1, numbers 1, brand 1 | Make each ingredient a one- or two-line row (name, amount and unit, cost) instead of a three-field form card. Use rows for the 12 choice buttons and remove the "…" costs. |
| Accountant-Today-Phone | 22 | colour 1, numbers 1 | Put a count badge on Costs, as the drawing does. Drop the bare "UGX 0" headline while 142 items have no cost. |
| Report-Choose-Dates | 22 | spacing 1, brand 1 | Add the quick ranges (Yesterday / Last week / This month) to the desktop panel, as the phone has, and use the empty space below the date fields. |
| Report-Other-Dates-Phone | 23 | numbers 1 | Show dates as "Tue 1 Dec", not "01/12/2026", which can be read two ways. |
| Day-Close-Count | 20 | controls 1, colour 1, spacing 1, lists 1 | Fold the 17 rows of three identical buttons into one way out per group (for example "Carry all open tables"). Shorten the sheet so it doesn't sit mostly empty. |
| Day-Close-Reference | 20 | controls 1, colour 1, spacing 1, lists 1 | Same as Day-Close-Count: fewer repeated buttons and a shorter sheet. |
| Day-Close-Carry | 20 | controls 1, colour 1, spacing 1, lists 1 | Same: fewer repeated buttons. The sheet itself reads well. |
| Day-Close-Carry-Phone | 21 | colour 1, lists 1, words 1 | Add the group headings the desktop has (Open tables · Lines never sent · Tills · Payments) so 31 three-line rows can be scanned. |
| Day-Close | 23 | colour 1 | Very close to the drawing. Mark a non-zero void total quietly so it stands out. |
| Day-Close-Phone | 22 | colour 1, spacing 1 | Make the bottom "Close the day" button full width, with even side margins as in the drawing. It currently ends short of the right edge. |
| Manager-Today | 22 | colour 1, words 1 | Shorten the footnote under the chart ("Lines sent, at their price before a bill discount…"). |
| Manager-Today-Phone | 22 | colour 1, words 1 | Fix the one-word line break in "…back on". |
| Owner-Phone-Today | 22 | colour 1, lists 1 | With one branch, the full-width bar carries no meaning. Drop it or compare against yesterday, and give the branch row a chevron. |
| Owner-Today-Laptop | 19 | colour 1, spacing 1, lists 1, words 1, brand 1 | Fill the empty canvas with the branch table and the closed-yesterday card from the drawing. Rename "Day report so far" after the day has closed. The branch row needs a chevron. |
| Owner-Branches | 19 | action 1, colour 1, lists 1, brand 1 | Add the "Now" status column, the Download action and "as at" in the header, and show that the row opens the branch. |
| Report-Till | 21 | lists 1, numbers 1, brand 1 | Add the drawing's When / What / Who timeline of drawer events. Show "Not counted" rather than "—" or "None" for Difference. |
| Report-Till-Phone | 21 | colour 1, numbers 1, brand 1 | Show "Not counted yet" for Difference, not "None", which reads as "no difference". Mark "Not counted" in a warning tone. |

## Screens under 20

- **Manager-Item-Phone: 15.** The page is very long (about 10,600 px). Each ingredient is a stacked three-field card, the 12 choices are full-width buttons, and two cost cells show "…".
- **Manager-Item: 16.** Most of the "Choices the guest can make" are filled navy tiles, and "No offer" is too, so "Save item" is no longer the only filled button. That breaks README rule 3, and filled does not clearly mean selected. Costs show "…", which rule 3 bans and which hides a figure.
- **Owner-Branch: 19.** It has a zero on brand finish: the week bars, payments, staff and the "Day report so far" button are all missing.
- **Owner-Alerts-Phone: 19.** It uses "168 h", the same subline repeats on every row, and it is unclear whether the rows can be tapped.
- **Owner-Today-Laptop: 19.** The page is sparse against the drawing, and "Day report so far" still shows after the day has closed.
- **Owner-Branches: 19.** It has no status column and no Download, and the row does not show that it opens the branch.

## Findings that break use

None found. Nothing is clipped, nothing scrolls sideways, and every main action can be reached.

Closest to breaking use: on Manager-Item (desktop and phone), the filled navy choice tiles do not say whether they are selected, attached or a button. Someone editing the item could misread which choices the guest gets. Fix this before calling Manager-Item done.
