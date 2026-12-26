# T8 look review 1 (fresh reviewer)

Each drawing was scored once, using its 1280×800 and 390×844 screenshots together, against `drawings/<Drawing>.png` / `-Phone.png`. I read DRAWING_DIFF.md, and a difference it gives a reason for was not scored as a fault. Points: A one obvious action · B controls told apart · C nothing cut · D type · E surfaces · F colour · G spacing · H navigation · I lists · J numbers · K few words · L brand finish. To pass, a screen needs 20/24 with no zero.

**Findings on every screen (they cost L on all of them):** the brand tile at top left is an empty white square. On the built screens, the header lock icon has become a padlock with a tall shackle that reads as a shopping bag (Floor, Team, Me, Reservations).

**Evidence problems (found by the review itself):**
- `phase3-Pay-Mobile-Pending-*` and `phase3-Pay-Split-Part-*` are **byte-identical files** (same md5). Neither pending state nor split-part state was captured.
- `phase6-Booking-History-1280x800.png` shows the **Attention** tab. `phase6-Booking-Attention-*` shows the **Arriving** tab.
- These screenshots are missing: `phase6-Booking-History-390x844.png`, `phase3-Refund-Supervisor-390x844.png`, the 390 PIN-pad step of PIN-Set-Own, and **Booking-No-Show at both sizes** (listed in DRAWING_DIFF but not on disk).
- `phase2-Floor-Shift-Not-Started-1280x800.png` was taken while the floor was still loading ("Reading the floor...").

| Drawing | Score /24 | Result | Points that lost marks |
|---|---|---|---|
| Lock-PIN | 20 | pass | D1 (Clear bigger and heavier than the digits), G1 (clock pinned at x=34 and card at the right edge, 440 px dead gap; drawing centres the pair), K1 (two text links side by side), L1 |
| Lock-Wrong-PIN | 20 | pass | D1, G1, K1, L1 (same as Lock-PIN) |
| PIN-Set-Own | 14 | **fail** | H0 (code step has no Back/Cancel to the lock screen), B1 (Done/Now step chips lost, steps are bare text), D1 ("Set your own PIN" twice on the code step, page title and card title), E1 (left column holds only a lone heading), G1, K1, L1 |
| Shift-Start | 21 | pass | G1 (card stretched to 760 px for three lines of content), H1 (lock icon gone from header), L1 |
| Floor-Shift-Not-Started | 14 | **fail** | I0 (1280 shows no tables, loading capture), A1 (Start my shift is lavender, not the drawn navy fill), C1 (phone banner text squeezed to 4 lines beside the button), D1 (title run inline with body), E1, H1 (bag glyph), L1 |
| Cashier-Floor | 20 | pass | D1 / I1 (table number split into a tiny "B" above "01"; on phone "B 01" sits on mismatched baselines), H1 (bag glyph), L1 |
| Tab-Name | 19 | **fail** | B1 ("Or pick one" chips are white on the white sheet and read as text rows), E1 (shadowed chip cards inside the sheet), G1, K1 (header "Tabs · 0 of 0 tables open", phone "Tabs · 0 free"), L1 |
| Pay-Bill-Changed | 16 | **fail** | A1 ("Take UGX 24,000" with no method chosen), B1 (Printed/Now tiles look like buttons), D1 (no "To pay" hierarchy), E1 / G1 (small island floating mid-pane, top half empty), H1 (phone has no bill, so you cannot see what changed), I1 ("Chips" under two identical "SENT 15:02" headings, no "added after printing" group), L1 |
| Pay-Mobile-Money | 17 | **fail** | A1 / F1 (three navy blocks: method, share and button), B1 (mobile money shows a desktop-computer glyph, card shows a cash register), C1 (phone tile "Mobile money" wraps to 3 lines), I1, J1 (share chips lack UGX), L1 |
| Pay-Mobile-Pending | 14 | **fail** (cut) | C0 (submit sliced by the 800 px edge on 1280, below the fold on phone), state not captured (same file as Split-Part), A1, B1, D1, F1 (amber "Mobile money not yet checked" pill floating over a disabled button), G1, I1, K1, L1 |
| Pay-Card | 16 | **fail** | A1 / F1 (three navy fills), B1 (wrong icons), C1 (phone button half below the fold), E1 (the drawn two-step card is gone), I1, K1 (mobile-money warning on the card screen), L1 |
| Pay-Split-Part | 14 | **fail** (cut) | C0 (same file as Pending: button sliced), paid-parts card and progress bar missing, A1, B1, D1, F1, G1, I1, K1, L1 |
| Pay-Paid | 17 | **fail** | D1 (only a tiny "PAID" eyebrow, no check mark), E1 / I1 (stale bill rail with "Print bill" repeats the receipt), F1 (no green success signal), H1 (header still "Take payment", back says "T01"), K1 ("Taken by card" on a mobile money + card bill), L1 |
| Refund-Supervisor | 13 | **fail** (breaks use) | A0 (no Refund button anywhere), C0 (sheet runs off the bottom edge, no Cancel), B1, D1 (Clear heavier than the digits), E1, G1, H1 (header "open 0 min" on a paid bill), I1 (what goes back is not shown), L1. No 390 screenshot |
| Supervisor-Team | 15 | **fail** (breaks use) | C0 (move panel: the Move button is below the panel edge and the note text is cut mid-line, at 1280 and 390), A1 / F1 (navy selected tiles beside the navy button), B1, E1 (empty "Tap a person" card; segmented control boxed inside a card), G1, H1 (phone "Back to the team" is a full-width card), L1 |
| Supervisor-Me | 21 | pass | E1 (three tall cards, mostly empty), K1 ("On shift" beside "not clocked in yet"), L1 |
| Booking-New | 19 | **fail** (overlap) | C0 (1280: the Time field's focus ring is sliced by the sheet footer), B1 (every field is the same grey box; no time chips, guest stepper or table pick), J1 (raw "2026-12-01"), L1 |
| Booking-Edit | 17 | **fail** | A1 / F1 (Change-table sheet: navy selected tile and a navy button), B1, D1 (phone sheet shows the name twice as two headings), E1 (detail panel about 70 % empty), L1 |
| Booking-Cancel | 20 | pass | B1 (reason chips replaced by a free-text box), F1 (Cancel is navy in the sheet but red on the panel behind), I1 (phone rows wrap names to 3 lines), L1 |
| Booking-History | 19 | **fail** (zero) | H0 (capture shows the Attention tab with a "Today" header over history rows, so you cannot tell where you are), E1 (empty right panel), I1 (no day/time/guests columns or day filter, unlike the drawing), L1. No 390 screenshot |
| Booking-Attention | 17 | **fail** (zero) | H0 (both captures are the Arriving tab), C1 (phone segmented control drops History; names wrap to 3 lines), E1, I1, K1 (test names "R. Atim 34784"), L1 |
| Booking-No-Show | — | **missing** | no screenshot exists |

**Result: 7 pass (Lock-PIN, Lock-Wrong-PIN, Shift-Start, Cashier-Floor, Supervisor-Me, Booking-Cancel at 20–21) and 14 fail. No screen reaches 22.**

## Fixes for every screen under 22

**Every screen (L):** put the steering-wheel logomark in the white header tile, and use the lock glyph from the drawings in place of the bag-shaped one.

**Lock-PIN / Lock-Wrong-PIN**
1. Centre the clock column and the PIN card as one pair with a ~64 px gap, as drawn. Do not pin the clock to the left gutter and the card to the right edge.
2. Set "Clear" to the drawn size (~17 px semibold), smaller than the digits.
3. Stack "Set your own PIN" under "Forgot your PIN?", or move it off the lock card.

**PIN-Set-Own**
1. Add "Back to the lock screen" as a text button under Continue on the setup-code card, and under Start over on the PIN pad.
2. Drop the duplicate left "Set your own PIN" heading on the code step; put the steps card there (Done/Now chips in a white card, as drawn).
3. Capture the 390 PIN-pad step.

**Shift-Start**
1. Cap the card at the drawn ~560 px width.
2. Put the lock button back at the header's right end.

**Floor-Shift-Not-Started**
1. Re-take the 1280 capture after the tables load.
2. Make "Start my shift" the navy filled button in the banner, as drawn.
3. On phone, put the button under the banner text at full width so the text is not squeezed to 4 lines.

**Cashier-Floor**
1. Show the table code on one line ("B01", or the area prefix as a small inline label on the number's baseline). It should not be a tiny letter stacked above the number.
2. Fix the header lock glyph.

**Tab-Name**
1. Make the "Or pick one" options grey chips (the drawn 4-across row), not white shadowed cards on the white sheet.
2. Header subtitle: "Tabs · none open". Phone: drop "0 free" for tabs.
3. Restore the Guests stepper, or record in DRAWING_DIFF why it is gone.

**Pay-Bill-Changed**
1. Put the amber "The bill changed after it was printed" banner at the top of the left pane, then the Printed (struck through) and To pay now cards, then the method tiles. Do not centre an island mid-pane.
2. Group the bill rail as "Added after the bill was printed" vs "Sent 15:02", not two identical "Sent 15:02" headings.
3. On phone, keep a collapsible bill below the totals so the change is visible.

**Pay-Mobile-Money / Pay-Card**
1. Mark selected method and share tiles with a navy outline and check mark, not a navy fill, so the action button is the only filled navy.
2. Swap the icons to the drawn phone and card glyphs (currently a desktop and a cash register).
3. Card: restore the white two-step instruction card. Drop the amber "Mobile money not yet checked" pill on the card screen. On phone, keep the submit pinned to the bottom.

**Pay-Mobile-Pending / Pay-Split-Part**
1. Pin the submit bar to the pane bottom (sticky footer) so it is never sliced by the 800 px edge or pushed below the phone fold.
2. Capture each state on its own (the two files are identical). Pending needs its amber "Recorded, not yet checked" card. Split-part needs the paid-parts card with Paid chips and the progress bar.
3. Hide the Share 1/Share 2 chips once their amounts no longer match what is left.

**Pay-Paid**
1. Rename the header to "Paid" and point back at "Floor". Remove or empty the right bill rail and its "Print bill".
2. Add the drawn green check circle and "Paid · UGX 24,000" headline; put Print again beside Back to the floor.
3. Say "Taken by mobile money and card" when there were two methods.

**Refund-Supervisor**
1. Add a bottom row inside the sheet: "Cancel" text and a "Refund UGX 8,000 · after the PIN" button (disabled until the PIN is full). Fit the sheet within 800 px.
2. Show the refunded line(s) and reason above the PIN pad, as in the drawing's left column.
3. Capture the 390 version. Fix the header "open 0 min" on a paid bill.

**Supervisor-Team**
1. Make the right panel scroll with a sticky "Move N tables to <name>" button at its bottom (1280 and phone).
2. Mark picked tables and the chosen waiter with outline and check, not navy fill.
3. On phone, make "Back to the team" a header back arrow, not a full-width card.

**Supervisor-Me**
1. Size the My shift and My day cards to their content, or fill the space with the drawn rows. They should not be tall empty white columns.
2. Say "On shift · not clocked in" in one place so the two do not seem to contradict.

**Booking-New**
1. Give the form a scroll area that ends above the footer, so the Time field and its focus ring are never sliced.
2. Use the drawn controls: Today/Tomorrow/Pick a day segment, time chips, guests stepper and table chips, in place of identical text boxes.
3. Show the day as "Today, 1 Dec", not "2026-12-01".

**Booking-Edit**
1. In the Change-table sheet, mark the chosen table with outline and check so "Move to B04" is the only navy fill.
2. On the phone sheet, show the name once.
3. Fill the detail panel with the drawn rows (time, guests, table, phone, note), or shrink it to its content.

**Booking-Cancel**
1. Restore the four reason chips (Guest called, Booked twice, Cannot seat, Something else), with free text only under "Something else".
2. Keep one colour for cancelling: the panel's red "Cancel booking" and the sheet's navy button should agree.
3. On phone, cap guest names at 2 lines with an ellipsis.

**Booking-History**
1. Re-take with the History tab active and the header "History · last 7 days".
2. Use the drawn table (Day, Time, Name, Guests, Table, What happened) with the Yesterday / Last 7 days / This month filter.
3. Capture the 390 version.

**Booking-Attention**
1. Re-take with the Attention tab active, a late booking selected, and the drawn "What now" choices.
2. Keep History reachable in the phone segmented control.
3. Use realistic guest names in the proof data, not "R. Atim 34784".

**Booking-No-Show:** capture it at 1280 and 390 (offered only once a booking is late).
