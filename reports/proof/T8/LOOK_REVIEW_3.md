# T8 look review 3 (fresh reviewer, 2026-12-01)

I compared each screen with its drawing at every size supplied, using the twelve-point look review (each point 0, 1 or 2; a screen passes at 20/24 with no zero). Differences that DRAWING_DIFF.md puts down to missing data are not counted as faults. The Supervisor-PIN-Pad drawing was read from `design/screens/png/` because there is no copy in `drawings/`.

| Drawing | Score /24 | Result | Points that lost marks |
|---|---|---|---|
| Lock-PIN | 22 | pass | Controls (1): the disabled Sign in looks like an empty field, and the two text links have equal weight. Spacing (1): at 1280 the clock block sits against the left edge (x≈34) with the card on the far right, leaving a dead centre. The drawing pairs them in the middle. |
| Lock-Wrong-PIN | 21 | pass | Controls (1): all six dots stay filled while Sign in is disabled, so the state reads as "ready". Colour (1): the red dots stay filled after the error instead of clearing. Spacing (1): same left-edge clock as Lock-PIN. |
| PIN-Set-Own | 19 | fail | Cut (1): at 390 the keypad card runs past the bottom, with Start over at the edge and the card's foot cut. Type (1): the step list lost its Done and Now pills, and "· Now" is a weak plain-text marker. Colour (1): no green for done or navy tint for now. Spacing (1): at 1280 the steps card stretches to about 760 px against the left edge. On the code step a lone paragraph floats mid-left. Few words (1): the code step says "nobody else sees it" both beside and inside the card. |
| Shift-Start | 22 | pass | Spacing (1): the card is about 760 px wide for one "Now" row, so there are long empty gaps. Navigation (1): there is no "Not Felix T.? Lock the screen" and no header lock, so a wrong person has no way out but the idle timer. |
| Floor-Shift-Not-Started | 20 | pass | One action (1): Start my shift is a pale lavender secondary button. In the drawing it is filled navy, and it now looks weaker than the navy zone chip. Colour (1): the banner lost its clock icon. Lists (1): the "B" prefix sits above every number, and open tables read "0 min" with no guest count. Few words (1): at 390 the banner keeps the full long sentence (drawing: "Shift not started / Look only."). |
| Supervisor-PIN-Pad (till sign-off + after reload) | 20 | pass | Cut (1): the sheet runs flush to the bottom of the viewport, and Send to Approvals sits on the edge with no foot padding. Surfaces (1): Counted, Expected and Short are a bare list, not the drawing's grouped summary panel. Colour (1): Short UGX 20,000 is not marked as a shortfall. Spacing (1): the lower-left half of the sheet is empty. Also unclear: there is no visible submit next to the 8-dot row. The reload state shows only a banner and a button. |
| Pay-Bill-Changed | 19 | fail | Type (1): the "Bill changed" heading is about 20 px, and the new total does not dominate as the drawing's TO PAY figure does. Surfaces (1): a small cluster floats in an empty pane with no warning banner. Spacing (1): large voids above and below. Lists (1): the bill shows no "added after the bill was printed" group, only two identical "SENT 15:36 Chips" groups. Brand (1): the warning icon is gone, the printed total is not struck through, and at 390 there is no Print the new bill and no bill at all. |
| Pay-Mobile-Money | 20 | pass | Controls (1): the selected method, the selected share and the primary button are the same navy block, so the primary does not stand out. Cut (1): at 390 the Mobile money tile is squeezed, with its label wrapping and the subline on the tile's bottom edge. Numbers (1): share chips show bare "8,000" or "24,000", and the phone number is ungrouped. Few words (1): two helper sentences plus "· Required". |
| Pay-Mobile-Pending | 17 | **fail (capped)** | Cut (0): the code field is hidden behind the sticky footer. At 390 only its label shows; at 1280 Their phone is cut at the footer. With the submit disabled until the code is typed, this breaks use. Controls (1): the disabled grey "Take UGX 16,000" does not say why it is disabled. Surfaces (1): the pending state reads like the normal form, with only a small floating amber pill. Spacing (1). Numbers (1): bare amounts on the share chips. Few words (1). |
| Pay-Card | 17 | **fail (capped)** | Cut (0): at 390 the focused Approval code field is overlapped by the "Mobile money not yet checked" pill and footer, and the top banner slides under the header with half a line cut. Controls (1): three navy blocks (method, share, primary). Colour (1): an amber "mobile money not yet checked" pill on a card payment, with no clear meaning here. Spacing (1). Numbers (1): bare chip amounts. Few words (1). |
| Pay-Split-Part | 17 | **fail (capped)** | Cut (0): at 390 the Approval code field is fully covered by the footer, with only the label visible. Colour (1): a paid part shown in amber reads as a warning. The drawing uses a green "Paid" line per part. Controls (1): three navy blocks. Spacing (1): at 1280 there is a dead band between the field and the footer pill. Numbers (1): bare chip amounts. Few words (1). |
| Pay-Paid | 19 | fail | Navigation (1): the header still says "Take payment" with a back arrow to T01, where the drawing says "Paid · receipt". Colour (1): there is no green success mark or check, only grey "PAID" caps. Type (1): receipt lines are small, about 14 px with tight leading. Spacing (1): the receipt is cramped and the pane below is empty. Brand (1): the right pane still shows the live Bill with a "Print bill" button after payment, and the 390 view has no Print again. |
| Refund-Supervisor | 18 | fail | One action (1): nothing on the sheet says how the refund is sent. There are 8 dots, no button, and Send to Approvals is the only labelled action. Cut (1): the sheet is flush to the viewport bottom. Surfaces (1): refund and reason sit as a bare two-row list. Colour (1). Spacing (1): the left half is empty below three lines. Lists (1): no line of what goes back. The header behind reads "B02 · open 0 min" for a paid bill. |
| Supervisor-Team (+ move) | 18 | fail | Cut (1): at 1280 the scrolled move panel cuts its top tiles, which carry no person header. At 390 "sold UGX / 306,000 today" breaks across lines. Surfaces (1): the move panel is a square-cornered strip, and an odd shadow band runs under the list card. Spacing (1). Navigation (1): once the panel scrolls, the 1280 view no longer says whose tables are moving and has no Cancel. Lists (1): the To wall has 23 chips with two identical "Esther L." you cannot tell apart. Numbers (1): money wraps mid-figure on the phone. |
| Supervisor-Me | 22 | pass | Spacing (1): tall cards hold two or three rows and a lone button at the foot. Few words (1): "On shift" next to "Attendance · not clocked in yet / Clock in" contradicts itself without explanation. |

## Fixes for screens under 20

**PIN-Set-Own (19)**
1. Put the Done (green) and Now (navy tint) pills back on the step list, and dim step 2 with a muted number, not just grey text.
2. At 1280, centre the explainer column and the keypad card as one pair, with the steps card no wider than about 440 px. On the code step, drop the floating left paragraph or move it under the card's heading.
3. At 390, reduce the keypad card's top gap or the key height so the card and Start over end inside 844 px.

**Pay-Bill-Changed (19)**
1. Restore the layout: an amber banner with a warning icon at the top, then the Printed (struck through) and To pay now figures, with To pay now at headline size.
2. Keep the method tiles and a "Print the new bill" secondary on this screen at 1280 and 390, so the cashier is not handed a bare "Take UGX 24,000".
3. In the Bill pane, group what changed under "Added after the bill was printed" or "Taken off", with the time.

**Pay-Mobile-Pending, Pay-Card, Pay-Split-Part (17, use broken)**
1. Make the content pane scroll above the footer: add bottom padding equal to the footer's height and scroll the focused field into view, so no input sits under the footer pill or button.
2. Move "Mobile money not yet checked" off the footer, into the amber paid-part line or the bill pane, and show it only on the mobile-money part.
3. Show money on share chips as "UGX 8,000". Show each paid part as a green "Paid" row with method, time and code (the drawing's Split-Part list), not an amber warning line.

**Pay-Paid (19)**
1. Change the header to "Paid · receipt …" with Floor as the way back, and add a green check and a green "Paid" line (plus change due when cash is given).
2. Replace the live Bill pane and Print bill with the receipt itself, set at drawing size (16 px lines, bold amounts). Offer Print again next to Back to the floor at both sizes.
3. Make "Taken by card" read from the payments, e.g. "Mobile money UGX 8,000 + card UGX 16,000".

**Refund-Supervisor (18)**
1. Show the refund line or lines (item, quantity, UGX) and the "money goes back by" choice in a grouped panel on the left, as drawn.
2. Give the sheet an explicit end action: a "Refund UGX 8,000" button that is disabled until the PIN is complete, with Cancel beside it. Send to Approvals stays a text button.
3. Inset the sheet from the viewport bottom (or let it scroll) so the foot has padding, and fix the header behind it so it does not read "open 0 min" for a paid bill.

**Supervisor-Team (18)**
1. Keep the person header (name, tables open) and a Cancel pinned at the top of the move panel while its body scrolls, and round and inset the panel like the list card.
2. Tell identical names apart in the To grid (role or area under the name, e.g. "Esther L. · Terrace"). Show people on shift first and collapse the rest behind "Everyone".
3. On the phone, put money on its own line or right-align "UGX 306,000" so a figure never breaks.
