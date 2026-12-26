# T14 phase 5 — fresh review, round 2

Reviewer: a new fresh subagent (Opus 5.5) that built nothing, read only, not the round-1 reviewer; given `REVIEW-BRIEF.md` (section "Round 2"), the slow-qa rubric and T12's D18 list, and not the round-1 scores. Pictures from the re-shoot on 09ee85a9. Saved by the builder unchanged below.

Round 2 scores for 37 screen sizes from 34 pictures (Pay-Bill-Changed and Supervisor-Approvals are scored once, in group 1). I looked at each picture and its drawing myself. Pay-Lost-Answer is scored because it has a pair; Held-Table-Taken has no drawing and is not scored. **9 pass** (20 or more with no Blocker). **5 pictures have a Blocker**, all of them the same fault: an internal code on screen. In group 2, three D18 faults are fixed (and the two to-buy screens), three are partly fixed.

### 1. T11 decision 28 (touch screens)

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Pay-Bill-Changed (laptop) | 20 | lists, words, finish | Keypad and "Change to give" now fit. Still missing: the drawing's Split, the printed / to-pay pair and an "Added after the bill was printed" group in the Bill pane (both lines read "SENT 01:17"). |
| Pay-Bill-Changed-Phone | 18 | cut, words, finish | The "Change to give" card is clipped under the take-payment bar. "Notes and coins" and "Mobile money" wrap. Banner is three lines plus a button where the drawing has two. Split is missing. |
| Supervisor-Approvals (laptop) | 21 | words, finish | The blocker is fixed: "Approve the discount" sits inside the pane, and "Asked by" is "Brian O. · 01:17". The row says "bill 000024" where the drawing shows the table and the waiter. |
| Supervisor-Approvals-Phone | 20 | words, finish | "Discount" appears three times (sheet title, subtitle, row label). Show the table, not "bill 000025". |
| Kitchen-Store | 18 | lists, numbers, surfaces, finish | The on-hand figure still sits in the subtitle ("11 pieces · asked for") instead of a right-hand column. The row is a grey box inside a white card. The drawing's banner is missing and the canvas is mostly empty. |
| Store-Count (laptop) | 18 | one action, surfaces, finish | The save button is grey ("Type the count to save") although 0 is a valid count. One grey row inside a mostly empty card. No "spot count" title. |
| Store-Count-Phone | 17 | navigation, surfaces, one action | No back arrow and no "Previous item". The keypad is a box inside a card. Save looks disabled. A second card peeks under the tab bar. |

### 2. T12 D18 (back office)

| Screen | Score /24 | Lowest points | What would lift it (one line) | D18 fault |
|---|---|---|---|---|
| Report-sales-by-hour | 21 | finish, surfaces | The repeating panel is gone. The side card holds one sentence. The tile sublabel "lines sent, before bill discounts" wraps. | Fixed |
| Report-sales-by-hour-Phone | 21 | finish | Clean. Only the note card and Download remain under the list. | Fixed |
| Report-sales-by-waiter | 21 | numbers, surfaces | Tile and column now both say "Paid", and the repeating panel is gone. The "Usual bill" header has no UGX. The side card is a two-line note. | Fixed |
| Report-sales-by-waiter-Phone | 21 | surfaces | Same; reads well. | Fixed |
| Report-to-buy | 20 | surfaces, words | Period chips and the "To fill…" sentence are gone. The note card "On hand is as at now." repeats "As at 01:02". The empty state uses a generic document icon. | Fixed |
| Report-to-buy-Phone | 20 | surfaces, words | Same. | Fixed |
| Manager-Waste-Report | 19 | cut, spacing | "Guest changed mind" still wraps in Why (two rows). Cost "13,254" butts against "Daudi M." with no gap. | Partly |
| Report-stock-movements | 19 | navigation, words | "Out 4 kg" is fixed and the side panel no longer repeats. The Item picker is still a loose native select above the tiles, outside the control bar. The Why cell wraps to three lines. | Partly |

### 3. T14 new screens

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Supervisor-Void | 21 | words, finish | The "How many" stepper from the drawing is missing. The footer sentence repeats the amount. |
| Supervisor-Void-Phone | 20 | words, finish | The footer runs three lines and ends "(UGX 8,000)" again. "Keep the item" is missing. |
| Ask-Void-Pin (laptop) | 19 | one action, surfaces, finish | The REQ code is gone. Eight dots and a grey "Approve" where the drawing has four dots that approve on the last digit. The keypad sits in a grey tray, a box inside a box. |
| Ask-Void-Pin-Phone | 18 | words, finish | The blocker is fixed: the keypad fits. The subtitle is three lines of run-on data; the drawing's summary card ("Void… / Asked by") is missing. Eight dots and a grey Approve. |
| Ask-Waiting (laptop) | 20 | cut, finish | One short banner now. The "Starters and soups" chip wraps. There is no drawing of its own (paired with Discount). |
| Ask-Waiting-Phone | 20 | cut, finish | Same. Two-line chip. |
| Discount (laptop) | 17 | finish, controls, surfaces | Still percentage chips, not the drawing's named discounts. No "Whole bill / One line". "Back" sits beside the close button. The selected chips are filled brand-dark like the primary button. |
| Discount-Phone | 18 | finish, words | Same. The footer is three lines. |
| Approvals-Stale | 17 | one action, words, colour | The old blocker is fixed (nothing spills or scrolls). But the red box says the request is out of date while "Approve the discount" is still the filled main button. The row on the left shows no stale mark. The red box is three bold lines. |
| Supervisor-Team (laptop) | 17 | surfaces, numbers, finish | The right pane is still an empty "Tap a person" card. Figures sit inside sentences, not the drawing's columns. Gloria has "6 tables open · sold UGX 0". The move flow is missing. |
| Supervisor-Team-Phone | 17 | cut, words | Subtitles wrap to two or three lines. "Tables · 3" and "All" where the drawing has "Later · 3" and "Off". |
| Bill (laptop) | 18 | finish, lists | The Printer and "Split this bill" rows from the drawing are gone altogether. The sheet text is small. |
| Bill-Phone | 18 | finish | Same. Printer and Split are missing. |
| Bill-Printed (laptop) | 17 | words, finish | The cut preview is fixed. The title "Bill BIL-000001" is an internal code. No lines from the drawing beyond one item. Three actions. |
| Bill-Printed-Phone | 17 | words, finish | Same "BIL-000002". "Done" is missing, so "Print here" becomes the primary button after the bill was already sent. |
| Pay-Paid-Receipt (laptop) | 18 | words, finish | "RECEIPT ORD-000027" is an internal code. The receipt card repeats the Bill pane beside it. No venue name and no "taken by" line as drawn. "Print receipt" where it should be "Print again". |
| Pay-Paid-Receipt-Phone | 19 | words | Same ORD code. Otherwise close to the drawing. |
| Pay-Lost-Answer | 18 | words, finish | "ORD-000032" is an internal code. It shows the paid screen, while its pair is the Cashier-Pay drawing. |
| Print-Queue (laptop) | 15 | lists, surfaces, one action | Two identical rows ("Bill · M10 · UGX 12,000 · Asked 01:17") with no version to tell them apart. No detail pane. The only button floats bottom-right on an empty canvas. The filled "Bills" tab looks like a button. |
| Print-Queue-Phone | 16 | lists, finish | Rows are still near-identical pairs (M11 twice, M10 twice) with no version. Same filled tab. |
| Order-Held (laptop) | 20 | lists, finish | The banner is now red, as on Floor. The held line reads "NOT SENT", not "held". |
| Order-Held-Phone | 20 | words | The banner is three lines. |
| Offline-Held (laptop) | 19 | finish, words | The drawing's red "Not connected" chip in the header is still missing. The banner is one long line. Tiny "M" prefix above the table number. |
| Offline-Held-Phone | 18 | words | The banner runs five lines (the drawing has two). |

### The two lowest
1. Print-Queue (laptop), 15
2. Print-Queue-Phone, 16

### Blockers (Floor item: an internal code on screen)
- `reports/proof/T14/Bill-Printed.png`: title "Bill BIL-000001"
- `reports/proof/T14/Bill-Printed-Phone.png`: title "Bill BIL-000002"
- `reports/proof/T14/Pay-Paid-Receipt.png`: "RECEIPT ORD-000027"
- `reports/proof/T14/Pay-Paid-Receipt-Phone.png`: "RECEIPT ORD-000028"
- `reports/proof/T14/Pay-Lost-Answer.png`: "RECEIPT ORD-000032"

All round-1 cut-off and overlap blockers are fixed: Supervisor-Approvals, Pay-Bill-Changed, Ask-Void-Pin-Phone, Approvals-Stale, and the cut preview on both Bill-Printed pictures.

### Other findings
**High**
- Approvals-Stale.png: an out-of-date request still offers "Approve the discount" as the main button. Either disable it or make "Decline" / "Ask again" the action.
- Bill.png, Bill-Phone.png: the Printer and "Split this bill" rows are gone entirely; in round 1 a Printer label was there. If either was a working control, this is a Lost feature, which is on the Floor list. I cannot tell from the pictures.
- Print-Queue.png, Print-Queue-Phone.png: rows cannot be told apart (same table, amount and time, no version number). A cashier cannot pick the right bill.
- Shared cause, the PIN pad (Ask-Void-Pin, Ask-Void-Pin-Phone): eight dots and a grey Approve, where the drawing has four dots that approve on the last digit.

**Medium**
- Pay-Bill-Changed-Phone.png: the "Change to give" card is clipped under the take-payment bar.
- Kitchen-Store and Store-Count (both sizes): a grey row inside a white card (box in a box), and the save button looks disabled at 0.
- Supervisor-Team (both sizes): "sold UGX 0 today" for Gloria N. with 6 tables open. The figures sit inside sentences.
- Discount (both sizes): selected chips are filled brand-dark, competing with the main button.
- Offline-Held (both sizes): banners stay long and the header "Not connected" chip is missing.
- Manager-Waste-Report.png: the Why column wraps, and Cost and Who touch.
- Report-stock-movements.png: the Item picker sits outside the control bar.

What I could not judge from pictures: whether the removed Bill rows (Printer, Split) can still be reached another way, whether the Pay-Bill-Changed-Phone pane scrolls the clipped card into view, and focus, touch and keyboard behaviour.
