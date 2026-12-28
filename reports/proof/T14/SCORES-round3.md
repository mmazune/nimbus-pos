# T14 phase 5 — fresh review, round 3 (the last round)

Reviewer: a third fresh subagent (Opus 5.5) that built nothing, read only, not the round-1 or round-2 reviewer; given `REVIEW-BRIEF.md` (section "Round 3") and the slow-qa rubric. Pictures from the re-shoot on 7b361f30. Saved by the builder unchanged below.

After this round the builder fixed one High that is a fault of behaviour, not of look: a stale request stayed counted as waiting (see the report, decision 32). Approvals-Stale's picture changed with it; its round-3 score stands as scored.

## Round 3: scores

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Bill-Printed | 19 | 5 surfaces (1), 10 numbers (1), 11 words (1), 12 finish (1) | Put table, waiter and date/time back in the bill head like Bill-Phone, take away the grey box inside the white sheet, and drop "Version 1" and the explaining sentence. |
| Bill-Printed-Phone | 19 | 5 surfaces (1), 7 spacing (1), 11 words (1), 12 finish (1) | Same as the laptop. Also put "Save as PDF" on the action row, not alone on a line above the buttons. |
| Pay-Paid-Receipt | 20 | 7 spacing (1), 8 navigation (1), 11 words (1), 12 finish (1) | The back button should say "Floor" (it says "M10", a table now free). Remove the right-hand Bill pane that repeats the receipt, and give the receipt card venue, time and cashier as in Pay-Paid. |
| Pay-Paid-Receipt-Phone | 20 | 7 spacing (1), 8 navigation (1), 11 words (1), 12 finish (1) | Dock "Print receipt" and "Back to the floor" in a bottom bar as in Pay-Paid-Phone, and fill out the receipt head (venue, time, waiter). |
| Pay-Lost-Answer | 21 | 7 spacing (1), 8 navigation (1), 12 finish (1) | Same as Pay-Paid-Receipt: back button "Floor" (it says "M17"), no repeated Bill pane, full receipt head. |
| Approvals-Stale | 19 | 1 one action (1), 5 surfaces (1), 10 numbers (1), 11 words (1), 12 finish (1) | Give the stale request one action that takes it out of Waiting, cut the amber box to one line, and name the table instead of "bill 000026". |
| Print-Queue | 18 | 3 squeezed/stretched (1), 5 surfaces (1), 7 spacing (1), 9 rows (1), 10 numbers (1), 12 finish (1) | Build the drawing's two-pane layout: the list on the left, a detail pane on the right with Print here, and the amount on each row. |
| Print-Queue-Phone | 20 | 5 surfaces (1), 9 rows (1), 10 numbers (1), 12 finish (1) | Show the amount on each row and take the tabs out of the list card so they sit on the page as in the drawing. |

**Two lowest:** Print-Queue (18) and Approvals-Stale (19). Bill-Printed and Bill-Printed-Phone are also at 19. Four screens are under the pass mark of 20: Print-Queue, Approvals-Stale, Bill-Printed and Bill-Printed-Phone.

**Blockers: none.** No Floor item is clearly visible in these pictures. Two come close and are listed as High below: the stale request that offers no action, and the "Save as PDF" target size.

## Other findings

**High**
- Approvals-Stale.png, right pane: the request is marked out of date but gives no control. It stays in "Waiting · 1" and on the tab-bar badge, so the supervisor cannot clear it and the count stays wrong. This is close to the Floor item "an error has no way forward".
- Print-Queue.png: it differs a lot from reports/T14-drawings/Print-Queue.png.
  - The detail pane is missing, and with it the per-bill "Print here".
  - Rows have no amount and no Failed or Printed states.
  - The rows stretch across the full 1280 width and the screen is about 60% empty.
- Pay-Paid-Receipt.png and Pay-Lost-Answer.png, top bar: the back button reads "M10" / "M17" although the screen says the table "is free again". The drawing uses "Floor", so where Back goes is unclear.
- Bill-Printed-Phone.png: "Save as PDF" is a bare text link on its own line. I cannot confirm it meets the 44 px phone target from the picture; check it by measuring.

**Medium**
- The same blurred shadow band shows under the list card in Approvals-Stale.png (y ≈ 225–250) and Print-Queue.png (y ≈ 296–325). It looks like a rendering artefact, not a designed edge. It probably comes from one shared kit or shell rule.
- Approvals-Stale.png:
  - The amber box says "nothing was changed" twice, inside a three-line paragraph.
  - "Asked of: Supervisor" adds nothing.
  - The heading names "bill 000026" (a zero-padded number) where the drawing names the table.
- Pay-Paid-Receipt.png: the right-hand "Bill" pane repeats the receipt card in the centre. The layout is top-heavy, with the lower half empty, where the drawing is centred.
- Pay-Paid-Receipt*.png: the receipt card has no venue, no time and no waiter or cashier. The drawing's receipt has all three.
- Bill-Printed.png and Bill-Printed-Phone.png:
  - The bill head says "Bill 1 · M10 · Version 1". "Version" reads as an internal term.
  - Table, guests, waiter and date are missing compared with Bill-Phone.
- Bill-Printed*.png: the grey bill box sits inside the white sheet (a box in a box). Line amounts are 14 px and lighter than the drawing's bold figures.
- Print-Queue.png and Print-Queue-Phone.png:
  - Two entries for the same bill ("M10 · print 2 of 2" and "print 1 of 2", both Waiting) with nothing to tell them apart except the counter.
  - The tabs sit inside the list card, where the drawing has them on the page.
- Print-Queue-Phone.png: each row has a pill and a chevron on the right, two things where the rubric asks for one.
- Pay-Paid-Receipt-Phone.png: the actions float mid-screen. The drawing docks them in a bottom bar.
