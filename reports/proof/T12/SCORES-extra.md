# T12 extra screens: fresh design review

Reviewer: a separate reviewer who built none of this. Each screen is scored from `reports/proof/T12/beside/<name>.png` against `design/screens/README.md`.
Twelve points, 0–2 each: action · controls · nothing cut · type · surfaces · colour · spacing · navigation · lists · numbers · few words · brand finish. A screen passes at 20/24 with no zero.
Where the drawing shows a different screen, the built screen is scored against that drawing's layout. Demo figures that differ from the drawing are not counted against a screen. Capture artifacts are not counted either: the sticky bars partway down full-page phone shots, and the sheet and dim layer sitting low on the full-page desktop shots.

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Owner-Branch | 17 | brand 0, action 1, colour 1, spacing 1, lists 1, numbers 1 | Put back the week bars, "How it was paid", staff on today and the "Day report so far" button. "Paid today 0 · 8 bills paid" reads as a contradiction, so say what was paid. |
| Owner-Branch-Phone | 19 | action 1, colour 1, lists 1, numbers 1, brand 1 | Add the drawing's "This week" day list, and fix the "0 paid · 8 bills paid" line in the same way. |
| Owner-Branches-Phone | 20 | colour 1, lists 1, numbers 1, brand 1 | Give the row its status chip and label the bare "0" as UGX. Add "as at" and the "Closed yesterday" card. |
| Owner-Alerts-Phone | 18 | action 1, controls 1, colour 1, lists 1, numbers 1, words 1 | Write "7 days", not "168 h". Drop the "To you straight away, on Today and here" repeated on every row. Show whether a row opens. "0 need you" disagrees with Owner Today, which lists a sold-out item. |
| Manager-Item | 15 | controls 0, action 1, colour 1, spacing 1, lists 1, numbers 1, words 1, brand 1 | Turn the choice groups into rows with chevrons, as drawn: four filled navy tiles plus a filled "No offer" break the one-filled-button rule and don't say whether a group is attached. Show one cost: the recipe says 11,184 at 67% while the card says 10,420 at 69%. |
| Manager-Item-Phone | 14 | controls 0, action 1, surfaces 1, colour 1, spacing 1, lists 1, numbers 1, words 1, brand 1 | Make each ingredient one row (name, amount and unit, cost) instead of a three-field card, and make the 12 choice tiles rows. The page is about 10,600 px. Fix the two costs, and "0 left" next to "Mark sold out". |
| Accountant-Today-Phone | 21 | colour 1, navigation 1, numbers 1 | Put the count badge on Costs. Don't headline "UGX 0" while 142 of 149 items have no cost. |
| Report-Choose-Dates | 21 | spacing 1, numbers 1, brand 1 | Add the quick ranges the phone sheet has and use the empty sheet height. Show dates as "Wed 2 Dec", not "02/12/2026". |
| Report-Other-Dates-Phone | 23 | numbers 1 | Show "Wed 2 Dec" instead of "02/12/2026", which can be read two ways. |
| Day-Close-Count | 18 | action 1, controls 1, colour 1, spacing 1, lists 1, numbers 1 | 17 rows of the same three buttons: give each group one way out ("Carry all open tables"). The sheet is mostly empty. "Tills 0 · difference UGX 0" hides that Till 1 is not counted. |
| Day-Close-Reference | 18 | action 1, controls 1, colour 1, spacing 1, lists 1, numbers 1 | Same as Day-Close-Count: fewer repeated buttons, a shorter sheet, and an honest till line. |
| Day-Close-Carry | 19 | controls 1, colour 1, spacing 1, lists 1, numbers 1 | Same fix for the repeated buttons and the till line. The sheet itself reads well. |
| Day-Close-Carry-Phone | 20 | colour 1, lists 1, numbers 1, words 1 | Add the group headings the desktop has, so the 31 three-line rows can be scanned. Show "Till 1 not counted" in The day so far. |
| Day-Close | 22 | colour 1, numbers 1 | Show the uncounted till instead of "0 · difference UGX 0". Mark voids quietly when they are larger than sales. |
| Day-Close-Phone | 21 | colour 1, spacing 1, numbers 1 | Make the bottom "Close the day" button full width with even margins (it stops short on the right), and fix the till line. |
| Manager-Today | 22 | colour 1, words 1 | Shorten the footnote under the chart ("Lines sent, at their price before a bill discount…"). |
| Manager-Today-Phone | 22 | colour 1, words 1 | Fix the one-word "on" widow in the sold-out row. |
| Owner-Phone-Today | 22 | colour 1, lists 1 | With one branch, the full-width bar means nothing: drop it or compare with yesterday. Give the branch row a chevron. |
| Owner-Today-Laptop | 18 | action 1, colour 1, spacing 1, lists 1, words 1, brand 1 | The day closed at 05:32 but the main button still says "Day report so far". Fill the canvas with the drawing's branch table and closed-yesterday card. "Nothing needs you" disagrees with the phone's sold-out alert. |
| Owner-Branches | 19 | action 1, colour 1, spacing 1, lists 1, brand 1 | Add the "Now" status column, Download, and "as at". Show that a row opens its branch. |
| Report-Till | 21 | lists 1, numbers 1, brand 1 | "No till was open in this period" while Day-Close lists Till 1 as opened 00:26 today: make the two agree, or say "no till closed yet". Add the When / What / Who timeline when there is data. |
| Report-Till-Phone | 21 | colour 1, numbers 1, brand 1 | Same contradiction with Day-Close. Show "Not counted yet" in a warning tone. |
| Settings-Stations | 22 | lists 1, brand 1 | Bring back the drawing's "Takes stock from" and "If the screen is down" columns, or say where they live now. |
| Settings-Stations-Phone | 21 | navigation 1, spacing 1, lists 1 | Use the drawing's one-line rows with chevrons ("Amber 10 · red 20 · Kitchen store") instead of four stacked form blocks. Keep the branch name in the header. |
| Settings-Limits | 22 | controls 1, brand 1 | Editable rows and "fixed for now" rows look the same apart from the field: mark the fixed ones. The drawing's discount cap (%) and blind-count rows are missing. |
| Settings-Money | 22 | spacing 1, numbers 1 | The left list says "No service charge · tips off" while the form shows 10 and On. Mark the unsaved state, or update the subtitle. The page is very sparse. |
| Settings-Stock | 22 | spacing 1, numbers 1 | The left list says "Warn for the venue" while Block is selected. Same unsaved-state signal as Settings-Money. |

## Screens under 20 (10)

- **Manager-Item-Phone: 14, with a zero (controls).** The page is very long. Each ingredient is a stacked card. The 12 choice groups are full-width tiles, some filled navy and some tonal, with no meaning given. There are two cost figures.
- **Manager-Item: 15, with a zero (controls).** Filled navy choice tiles, a filled "No offer" and "Made from a recipe" all compete with "Save item". The page shows two costs and two margins (10,420 at 69% and 11,184 at 67%).
- **Owner-Branch: 17, with a zero (brand).** Three of the drawing's five blocks and the day-report button are missing, and "Paid today 0 · 8 bills paid" contradicts itself.
- **Owner-Alerts-Phone: 18.** It shows "168 h", repeats the same subline on every row, and doesn't show whether rows open. Its "0 need you" disagrees with Owner Today.
- **Day-Close-Count: 18.** 51 identical buttons, a mostly empty sheet, and a till line that hides the uncounted till.
- **Day-Close-Reference: 18.** Same as Day-Close-Count.
- **Owner-Today-Laptop: 18.** It is sparse against the drawing, keeps "Day report so far" after the day closed, and its "Needs you" disagrees with the phone.
- **Owner-Branch-Phone: 19.** The week list is missing and the "paid 0 · 8 bills paid" line contradicts itself.
- **Day-Close-Carry: 19.** The repeated-button wall and the till line.
- **Owner-Branches: 19.** No status column, no Download, and no sign that a row opens.

## Findings that break use

- **Manager-Item (desktop and phone): the choice groups.** Filled navy and tonal tiles sit side by side with no legend, so a manager can't tell which choice groups the guest gets on this item, or whether tapping a tile toggles it. This caps both screens until the groups become labelled rows (or show "On"/"Off" explicitly).

Close to breaking use (verify before calling done):
- **Report-Till** says "No till was open in this period" for Wed 2 Dec, while Day-Close shows Till 1 opened at 00:26 the same business day and still not counted. A manager reconciling cash would get two answers.
- **"Tills 0 · difference UGX 0"** on every Day-Close screen reads as "all balanced" while a till is uncounted.
- **Settings-Money and Settings-Stock:** the left-list subtitles contradict the values on screen (the unsaved state isn't shown).

Nothing is clipped, nothing scrolls sideways, and every main action can be reached.
