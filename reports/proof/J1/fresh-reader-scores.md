reviewer_model: opus
built_by_reviewer: no
reviewed_commit: 1b142828 (working tree; screenshots as listed in fresh-reader-pairs.md)
screens: 23   screenshots: reports/proof/J1/section6/ and reports/proof/J1/screens/
rubric: ~/.claude-shared/skills/slow-qa/references/rubric.md (12 points, 0-2 each; pass 20 with no zero and no Blocker)

All 46 images (23 screenshots, 22 drawings) opened and looked at. Scores are from the screenshots only, judged beside the drawing; no source read.

## Scores

| # | Screen | Size | Score /24 | Lowest point and why | Blocker / High | Pass |
|---|---|---|---|---|---|---|
| 1 | Invitations | 1280×800 | 18 | 1, 2, 9 (1 each): the drawing's per-row "Open on this till" button is gone; the row ends in grey text "Open it to let them in" that does not look tappable | High: row action not a control; test-made name "Graceoqnfd · j1-my5al5di-iy9e@demo.local" on screen | no |
| 2 | Invitations | 390×844 | 20 | 3 (1): email "j1-my5al76h-kilu@demo.local" breaks over two lines mid-word in the row title | High: test-made names (shared cause A) | yes on score; High open |
| 3 | Till password step | 1280×800 | 21 | 10, 11, 12 (1): no clock top right (drawing has "17:40 · Sun 27 Dec"); "Now" chip moved right and the "Next" chip is missing | none | yes |
| 4 | Till password step | 390×844 | 21 | 12 (1): Save sits inside a mid-screen card, the drawing docks it at the foot; heading moved inside the card | none | yes |
| 5 | Till password, refused | 1280×800 | 19 | 3, 4, 11 (1): the sentence reads "Only someone who holds every right j1-my5al76h-kilu@demo.local will have can open…": the email is pasted where the drawing says "she"; the email breaks at a hyphen and renders with spaced hyphens | High: broken sentence (template fills the email into the pronoun slot) | no |
| 6 | Forgot password, asked | 1280×800 | 19 | 12 (0): the drawing is a split screen (brand panel left, form right); the shot is the phone layout stretched: dark band with the card hanging off it, title pinned top-left | High: laptop layout not built to its drawing | no (a zero) |
| 7 | Forgot password, asked | 390×844 | 21 | 5, 12 (1): card overlapping the dark band; the drawing is flat on the canvas | none | yes |
| 8 | Staff, PIN hand-over | 1280×800 | 15 | 1 (0) and 12 (0): no filled action: "Open on this till" and "Send Amani a PIN reset" are the same light secondary button; the drawing's list + detail with a filled "Open on this till" is not what was built | High: no primary; High: banner says the old PIN "has stopped working" while the PIN card says "Amani has not set a PIN yet" and still offers "Send Amani a PIN reset"; High: last name "J705" | no (two zeros) |
| 9 | Staff, PIN hand-over | 390×844 | 20 | 1 (1): "Open on this till" is a light secondary button; the drawing makes it the filled one | High: last name "S606" (shared cause A) | yes on score; High open |
| 10 | Staff, password reset done | 1280×800 | 21 | 3 (1): "faith.nansubuga@tapas-downtown.test" breaks at the hyphen across two lines; 10 (1): no clock | none | yes |
| 11 | Pay pane, stop waiting | 1280×800 | 14 | 3 (0): "Stop waiting for UGX 8,000" is squashed to a ~20 px strip, its label spills past the button's top and bottom; 1 (0) and 2 (0): seven buttons in four looks (grey filled, white card, disabled grey, header pills) and no filled action | **Blocker**: the main action of the step is squeezed and under 44 px | no |
| 12 | Refund sheet, network reference | 1280×800 | 17 | 2, 3, 6, 10 (1): the selected "Mobile money" tile is brand-dark and reads as a second primary beside "Ask for the refund"; the focused "Why" field's ring is cut at the sheet's right edge (x ≈ 996); amount shows "8000" ungrouped; "ORD-000026" with spaced hyphen | none | no |
| 13 | Approvals, money to send back | 1280×800 | 19 | 1, 5, 10 (1): header "Nothing waiting", tab "Waiting · 0" and "Nothing is waiting for you." while a money-to-send-back item is plainly waiting above; grey band behind the cards | High: counts contradict what is on screen | no |
| 14 | Approvals, money to send back | 390×844 | 19 | 3 (1): three tabs crammed, "Done today · 0" touches its neighbours; same "Nothing waiting / Waiting · 0" contradiction | High: counts contradict the list | no |
| 15 | Waste and sold out | 1280×800 | 20 | 3, 9 (1): "Lost between stores, UGX" wraps so the four figures sit on two baselines; captured empty (all 0), so the rows the drawing shows are not seen | none | yes |
| 16 | Waste and sold out | 390×844 | 20 | 1 (1): Download is not on screen (drawing has it under the cards); 9 (1): empty capture, rows not seen | none | yes |
| 17 | Sales by waiter | 1280×800 | 21 | 10 (1): headers "Paid, UGX" and "Kept, UGX" carry the currency but "Given back" and "Usual bill" do not; 12 (1): right column is only a note card | none | yes |
| 18 | Owner's More | 1440×900 | 23 | 12 (1): icons, chevrons and a Sign out card added beyond the drawing (consistent with the kit; no harm) | none | yes |
| 19 | Owner's More | 390×844 | 22 | 3 (1): with the icon circles added, "Staff" subtitle and "Invite a manager or accountant" wrap to two lines where the drawing fits one | none | yes |
| 20 | Store count, refused in words | 1280×800 | 20 | 12 (1), 9 (1): a bare "Start a count" card on an empty screen; refusal "This item is already on a count that is still open. Finish or close that count first." with no link to that count; the only button repeats the refused action | **Blocker**: an error with no way forward on the screen | no |
| 21 | Receive a delivery, refused | 1280×800 | 19 | 1, 2, 9, 10, 12 (1): after "This order was already received" the filled "Receive · UGX 2,000" stays live; no order is shown anywhere on the form; native select chevron unlike the kit fields; price "1000" ungrouped; supplier "Demo Supplier" | High: refusal names an order the screen never showed, and offers no link to "the store's stock" | no |
| 22 | Print queue, refused (no drawing: scored against the kit) | 1280×800 | 19 | 1 (1): the only button is a disabled "Nothing waiting" stranded bottom-right; 2 (1): tabs are dark-filled chips where Approvals uses the segmented control; 5 (1): error band inside the card and a grey band under it; header "Bills · 0 waiting" beside tab "Bills 1" | none | no |
| 23 | Approvals, discount refused | 1280×800 | 19 | 1, 11 (1): the refusal says "Answer it in Approvals, on its request." while the user is on that request in Approvals, and "Approve the discount" stays filled; reason "J1 words check" on screen | High: circular refusal with the refused action still primary; High: test string as the reason | no |

Passing on score with no zero and no Blocker: 2, 3, 4, 7, 9, 10, 15, 16, 17, 18, 19 (11 of 23). Rows 2 and 9 still carry the shared High A.

## Lowest two

1. **#11 Pay pane, stop waiting** (14/24): `reports/proof/J1/section6/Pay-Stop-Waiting.png`
2. **#8 Staff, PIN hand-over, laptop** (15/24): `reports/proof/J1/section6/Staff-Pin-Handover.png`

## Findings by severity

### Blocker
- `section6/Pay-Stop-Waiting.png`: "Stop waiting for UGX 8,000" is drawn as a thin bar about 20 px tall directly under the "Why stop waiting" field; its label overflows the bar. The main action of this step is squeezed and under 44 px (Floor: text cut/overlapping a control). Drawing has a full 52 px button with Keep waiting under it.
- `section6/Store-Count-Refused.png`: the refusal tells the store keeper to finish or close an open count, but no open count is listed or linked, and the only button ("Count the Main store") is the action just refused (Floor: an error has no way forward). Judged from the screenshot only.

### High
- Shared cause A, test-made data on screen (Floor wording: placeholder or internal code). The proof shots carry e2e fixture strings in place of the fictional cast: "Graceoqnfd", "Graceqisga", "j1-my5al5di-iy9e@demo.local", "j1-my5al76h-kilu@demo.local" (`section6/Manager-Invitations.png`, `section6/Manager-Invitations-Phone.png`, `section6/Till-Password.png`, `section6/Till-Password-Phone.png`, `section6/Till-Password-Refused.png`), last names "J705" and "S606" (`section6/Staff-Pin-Handover.png`, `screens/Staff-Pin-Handover-Phone.png`), reason "J1 words check" (`section6/Approvals-Discount-Refused.png`), "Demo Supplier" (`section6/Manager-Receive-Refused.png`). Recapture with the cast before the owner sees them; these hide how real names wrap.
- `section6/Manager-Invitations.png`: the waiting row ends in grey text "Open it to let them in" instead of the drawing's "Open on this till" button. The action does not look tappable.
- `section6/Till-Password-Refused.png`: the sentence "Only someone who holds every right j1-my5al76h-kilu@demo.local will have can open the account" is broken: the email replaces the pronoun ("she" in the drawing).
- `section6/Forgot-Password.png`: laptop layout is the phone layout widened (dark band, overlapping card, title at top-left); the drawing is a half-and-half split with the form centred on the right.
- `section6/Staff-Pin-Handover.png`: no filled action; "Open on this till" and "Send Amani a PIN reset" look the same. The banner ("old PIN has stopped working") and the PIN card ("has not set a PIN yet", still offering a reset) contradict each other. The layout is a record page, not the drawing's list + detail.
- `screens/Supervisor-Approvals-Money-To-Send-Back.png`, `screens/Supervisor-Approvals-Money-To-Send-Back-Phone.png`: header "Nothing waiting", tab "Waiting · 0" and the card "Nothing is waiting for you." all sit beside a money-to-send-back item that is waiting. The drawing counts it ("2 waiting", "Waiting · 2").
- `section6/Manager-Receive-Refused.png`: "This order was already received" on a form that shows no order; "Look at the store's stock" has no link; the filled Receive button stays live, inviting the same refused tap.
- `section6/Approvals-Discount-Refused.png`: "This discount was asked on a terminal. Answer it in Approvals, on its request." The user is already on that request in Approvals, and "Approve the discount" stays the filled action. The message gives no usable way forward.

### Medium
- Shared cause B, till header clock missing: the drawings show "17:40 · Sun 27 Dec" top right; the shots have none (`section6/Till-Password.png`, `section6/Till-Password-Refused.png`, `section6/Staff-Reset-Done.png`).
- Shared cause C, emails and codes with hyphens render with wide, spaced hyphens and break at them across lines ("j1-my5al76h-/kilu", "tapas-/downtown.test", "ORD - 000026"): `section6/Till-Password-Refused.png`, `section6/Staff-Reset-Done.png`, `section6/Manager-Invitations-Phone.png`, `section6/Refund-Momo-Reference.png`. Looks like a mono or tabular feature applied to running text.
- Shared cause D, a darker grey band sits under the last card of a list column, like a box behind the cards: `screens/Supervisor-Approvals-Money-To-Send-Back.png`, `section6/Approvals-Discount-Refused.png`, `section6/Print-Queue-Refused.png`.
- Shared cause E, bill numbers zero-padded ("Bill 000025", "bill 000031", "ORD-000026") where the drawings use "0412" / "0418": `screens/Supervisor-Approvals-Money-To-Send-Back*.png`, `section6/Approvals-Discount-Refused.png`, `section6/Refund-Momo-Reference.png`.
- `section6/Refund-Momo-Reference.png`: the single, selected "Mobile money" tile is brand-dark and competes with "Ask for the refund"; the focus ring of "Why" is cut at the sheet's right edge; amount "8000" ungrouped; free-text reason instead of the drawing's reason chips.
- `section6/Pay-Stop-Waiting.png`: besides the Blocker, seven buttons in four looks (Move table, Split bill, Discount, ···, Cash needs your till open, Keep waiting as a white card, Record the code, Print bill); "Keep waiting" in the drawing is a plain text action.
- `section6/Staff-Pin-Handover.png`: the Status card runs off the bottom edge at 800 ("Suspend stops the PIN at once…" cut by the frame); phone "+256700000705" ungrouped (also the phone shot).
- `section6/Print-Queue-Refused.png` (no drawing): disabled "Nothing waiting" button stranded bottom-right; header "Bills · 0 waiting" against tab "Bills 1"; tabs use dark-filled chips where Approvals uses the segmented control; error band boxed inside the card; row title "Bill · M11 · bill 1 · UGX 8,000" says bill twice.
- `section6/Report-Waste.png`, `screens/Manager-Waste-Report-Lost-Phone.png`: captured in the empty state, so the list rows the drawing is about are not shown; "Lost between stores, UGX" wraps and breaks the figures' baseline; extra explanatory cards ("By reason", "Cost is what…"); on the phone Download is not on screen.
- `section6/Manager-Receive-Refused.png`: native select arrow in "Almonds · kg" unlike the kit fields; price "1000" ungrouped; layout is a bare one-line form, far from the Store-Receive pattern.
- `screens/Supervisor-Approvals-Money-To-Send-Back-Phone.png`: three tabs at 390 crowd; "Done today · 0" has no padding to its neighbours.

### Nit
- `section6/Till-Password.png`: "Now" chip on the right of the step and no "Next" chip; the drawing has both, on the left.
- `section6/Till-Password-Phone.png`: Save sits mid-screen inside the card; the drawing docks it at the foot.
- `section6/Forgot-Password-Phone.png`: card overlaps the band; the drawing is flat.
- `section6/Report-Sales-By-Waiter.png`: "Given back" and "Usual bill" headers lack ", UGX"; Download lacks the icon the pattern has; the right column is only a note card.
- `screens/Owner-More-People-Phone.png`: icon circles push "Invite a manager or accountant" and the Staff subtitle to two lines; Sign out is a card where the drawing has a red text link.
- `screens/Owner-More-People.png`: icons and chevrons added beyond the drawing; consistent with the kit.
- `section6/Staff-Reset-Done.png`: "faith.nansubuga" uses a full surname; check that it belongs to the fictional cast.

## What holds the scores down
Mostly design (shell or kit rules: squeezed button, missing primary, laptop layout of Forgot password, grey band, chip tabs) and copy (contradictory counts, circular refusals, broken template sentence). Assets: none. Capture: shared cause A (fixture names) and the empty-state captures of Waste.

## What I could not judge from screenshots
Scrolling (whether the document or the pane scrolls on #8 and #16), keyboard and focus order, the keyboard open on phone for #4, #12 sheet behaviour, whether the open count in #20 is reachable from another tab, and the brand font's computed family (it looks like Inter throughout, except the spaced-hyphen runs in cause C).
