# T8 look review 4: kitchen, bar, stock (phases 4 and 5)

A new reviewer scored these screens against `drawings/`. Gaps that `DRAWING_DIFF.md` puts down to missing data were not counted. Each drawing gets one score from all of its screenshot sizes.

Points: A one obvious action · B controls told apart · C nothing cut or squeezed · D type · E surfaces and depth · F colour with meaning · G spacing and edges · H navigation · I lists and rows · J numbers · K few words · L brand finish. To pass, a screen needs 20 or more with no zero.

| Drawing | Score /24 | Result | Points that lost marks |
|---|---|---|---|
| Kitchen-Low-Stock | 20 | pass | A1 no filled Ready on the oldest ticket (the drawing has one) · C1 on the phone the banner is squeezed into a 6-line column beside its button, and the station chips wrap · D1 "Rib‑eye" shows with spaced hyphens in the side list; the banner's title and detail run together on one line · E1 at 1280 a lighter grey slab sits under the side panel and grid |
| Kitchen-Remake | 22 | pass | K1 a three-sentence explainer in the sheet · J1 the sheet names the dish but not the ticket line (fine), and the phone button "Remake 1 Plain beef burger" barely fits |
| Kitchen-Opening | 18 | **fail (zero)** | B0 Still out and Back on are two identical grey buttons and neither shows the current or chosen state (the drawing has a segmented control with one side chosen) · C1 on the phone the item name wraps beside the two buttons · F1 the Sold out today card says "Nothing is sold out" while the card above says Lamb chops is still out · G1 the buttons sit 4 px apart; Done is a small pill tucked in the corner · I1 |
| Bar | 20 | pass | A1 no filled Ready on the oldest ticket · C1 at 1280 "Single malt whisky 12-" / "year" breaks at the hyphen · D1 "12 - year" with spaced hyphens in the To pour list · E1 a grey slab below the grid stops at the last card (1920, 1280) |
| Kitchen (tickets) | 19 | fail | A1 no primary Ready · C1 on the phone the Tickets badge sticks out of its tile; the chips wrap to two rows · D1 spaced hyphen in "Rib‑eye" · E1 the grey slab under the grid ends partway down the screen · K1 Sold out today says "Nothing is sold out" while the Still sold out? card lists Lamb chops |
| Kitchen-Store | 20 | pass | D1 "fill‑to" with spaced hyphen · G1 rows inside cards are indented 64 px while headings and notes sit at 48 · I1 the store list shows only the low item; the Requests card is empty · K1 "fill-to" is jargon |
| Chef-Request-Phone | 19 | fail | C1 "In the Kitchen store" wraps to three lines beside Take out of stock; the item's sub-line wraps · D1 that heading is broken across three lines · G1 inner rows are indented more than the card text · I1 · K1 "fill‑to" |
| Request-Received-Short | 17 | **fail (zero)** | C0 the Arrived field's bottom edge is cut off by the sheet's footer (1280 and 390), and the PIN pad's Clear/0/⌫ row is cut at its bottom (1280 and 390) · B1 the disabled Receive looks almost the same as the white keys and the grey fields · E1 white keys on a white sheet, shown only by a faint shadow · F1 no amber "short" cue in the sheet · G1 at 1280 the item name is far left and the field far right, with the label above the field out of line with the name · I1 · J1 "Received short" does not say by how much (12 pieces) |
| Chef-Waste-Phone | 22 | pass | C1 "Burnt, dropped or broken" wraps inside its tile · J1 no on-hand amount next to the chosen item |
| Store-Requests | 18 | fail | B1 the open request in the list is not shown as selected; it is a grey block inside a white card and reads like a button · D1 the detail sub-line "…asked 15:36 · the suggested request" is a wrapped fragment · E1 box inside box; half the screen is empty under a narrow detail panel · G1 · I1 the list row has no waiting-time pill; the detail has no in-store column · K1 "From the Main store" on a request *to* the Main store is confusing |
| Store-Stock | 17 | fail | B1 To buy and Take out of stock look like the store chips; on the phone the chips and both action buttons share one wrapping row · C1 that phone row wraps · D1 "fill‑to" · E1 a grey slab under the list card · G1 · H1 on the phone, "Back to the items" is a full-width white card, not a back control · I1 the below-zero amount is a red pill while every other amount is plain bold text |
| Take-Out-Terminal | 22 | pass | C1 on the phone one reason tile wraps to two lines · J1 at 1280 no on-hand amount for Tomatoes (the drawing shows "4 kg on hand") |
| Store-Receive | 16 | fail | A1 the submit bar stretches across 1216 px; the result screen ends on a disabled "Receive 0 lines" · B1 the chosen supplier field and the "Type to find it" search look identical, so it is unclear what the search finds · D1 the line's item name drops to the bottom, off the field labels' line · E1 · F1 the 1280 result shows only a green "Received" and loses the "Dearer" cue the phone shows · G1 the Amount and Price fields sit about 24 px apart vertically (the focused field shifts) · I1 no way to add or remove a line · J1 the 1280 result shows no amount, price or line value |
| Store-Count | 17 | **fail (zero)** | B0 the disabled Save and the enabled "Close the count · 1 not counted" are the same grey-lavender, so you cannot tell which one works · A1 the count screen has no clear primary · D1 the item name sits at the bottom of its row, below the field label's line · F1 · G1 at 1280 the field and Save fill a wide row while the left side holds only the name · I1 no counted/now state per row (the drawing has Counted / Now pills) |
| To-Buy | 20 | pass | C1 on the phone the sub-line wraps · F1 no amber below-minimum cue · G1 the row is indented 64 px, the note 48 · H1 "Back to Stock" is a white card, not the usual back control |

## Fixes for screens under 20 or with a zero

**Kitchen-Opening (18)**
1. Make Still out / Back on one segmented control per row and show the chosen side (kit: the chosen single option is filled navy), so the screen shows each item's state.
2. When an item is still out, show it in the Sold out today card. It must never say "Nothing is sold out" while the card above lists Lamb chops.
3. Give the footer the drawing's full-width "Done · N still out" button, with Not now as a link on the left.

**Kitchen tickets (19)**
1. Fill the Ready button on the oldest ticket navy (only that one), as the drawings do.
2. Remove the grey background slab behind the ticket grid and side column, and stop the phone Tickets badge sticking out of its tile.
3. Use a normal hyphen in item names ("Rib-eye", "12-year") and never break a name at its hyphen.

**Chef-Request-Phone (19)**
1. Stack "In the Kitchen store" above Take out of stock on the phone, or shorten it to "Kitchen store", so the heading stays on one line.
2. Indent card rows to the same 16 px as the card heading and note.
3. Replace "fill-to" with plain words ("tops each item up to its usual level").

**Request-Received-Short (17)**
1. Let the sheet scroll, or pin its footer below the content, so the Arrived field and the PIN pad's bottom row show in full at 1280 and 390.
2. In the sheet, state the gap ("12 pieces short") with the amber short pill, and put the amount in the button ("Receive · 12 short").
3. At 1280, put the item name and its Arrived field on one line with the label above the field, and give the keypad keys a visible tint or border.

**Store-Requests (18)**
1. Mark the selected request in the list (tint plus edge) and drop the grey block inside the card. Add the waiting-time pill to each row.
2. Show the request's lines as the drawing does (item, asked, in store, give), and widen the detail panel to fill the space.
3. Rewrite the sub-line as one short sentence: "Asked by Kitchen store at 15:36".

**Store-Stock (17)**
1. Separate the store chips from the actions: chips on the left, To buy / Take out of stock as text links or one secondary group on the right. On the phone, put them on their own row.
2. Show every amount the same way (bold text), and use a separate status pill for below zero or below minimum.
3. On the phone, use the standard back control in place of the "Back to the items" card, and remove the grey slab under the list.

**Store-Receive (16)**
1. Line up each line's item name, Amount and Price on one baseline, so focusing a field does not shift it. Add "Add a line" and a remove control.
2. Label the item search ("Add an item…") so it cannot be mistaken for the supplier field, and keep the submit no wider than the content column.
3. On the 1280 result, show each line's outcome (Dearer / Received, amount, UGX value) as the phone does, and drop the leftover disabled "Receive 0 lines".

**Store-Count (17)**
1. Make Close the count clearly different from the disabled Save: link-style until every item is counted, then filled navy (as `DRAWING_DIFF.md` says). Keep the disabled Save visibly flat.
2. Line the item name up with its field, and give each row a Counted / Now pill as drawn.
3. Make Save the row's primary action once the field holds a number.
