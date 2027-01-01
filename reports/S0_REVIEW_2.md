# S0 fresh review 2: the gallery beside the drawing (Done-when 11)

Reviewer: a new fresh Opus subagent that built none of it and was not told what changed since review 1. Same brief as review 1 (the pictures, the part pairs with their numbers, the drawing's files, read only), with two facts added so it would not fault on them: the pairs are like for like (the kit part is given the drawing part's width, and the sample content differs between the two sides), and each part's screen range (S0-D23). Pictures taken from the gallery built at 8b718feb. Its reply, as given:

```
MARK: 5/10
WHY: Much of the kit matches the drawing closely: table tiles, the floor case, tile bands (the muted bands on other waiters' tables match the drawing's CSS and pass contrast), phone tab bars, the heat grid, the sales lead card, pad keys and lane heads. But the ticket family fails in several places. Waiter names break in the middle of the word on the board, the wall and the stage. The pace bar on Waiting and Almost-late tickets is close to invisible. The stage squeezes tickets until every line wraps. The wall shrinks tickets while the lane is still half empty. The terminal tile walls (wall-roomy and wall-compact) use a light, pill-marked, greyish style that the drawing does not use. Tab words differ from the drawing's role map for five roles.
WORST: stage-tickets, wall-roomy / wall-compact, case-wall
```

The faults, in the reviewer's order, one line each, with what was done. "Fixed" means changed at 9433f3d6 and seen again: real case 510 looks 0 faults, keys 1,921 controls 0 faults, contrast 0 under, drawing pairs re-measured.

| # | Fault as given (severity) | What was done |
|---|---|---|
| 1 | stage-tickets @1366: tickets squeezed to about 157 px; names break mid-word; tags wrap (High) | Fixed: the sample lays tickets at the drawing's board lane width (211 px min). The name no longer breaks: it stays on one line and gives way when the head is short (step 1), and only then may the minutes take a second line (step 2). |
| 2 | stage-tickets @390: the name still breaks mid-word (High) | Fixed with 1. The drawing's ellipsis is not used: the kit never cuts a name (app-kit rule 3), it leaves it out of the head and keeps it in the ticket's spoken name. |
| 3 | case-wall: late tickets show the name, and break it (High) | Fixed: no name on a late ticket, as `board.js hd()`. |
| 4 | case-board: the same mid-word break (High) | Fixed with 1. |
| 5 | case-board: the wait bar almost invisible on Waiting and Almost late (High) | Fixed: each lane's track and fill as `.pace`, `.g-soon .pace`, `.g-wait .pace`: blue `#2452FF` on navy at 16 % for Waiting, the lane's dark ink on dark amber at 20 % for Almost late, white on white at 32 % for Late and New. |
| 6 | case-wall: every ticket after the first goes compact while the lane is half empty (High) | Fixed: a wall column starts with every ticket large and, measured on the rendered column, moves the lowest one down a step only when they do not fit. |
| 7, 8 | wall-roomy, wall-compact: a different, greyish language (High) | Decided, S0-D27 (unchanged since review 1): U0 tile walls of today's terminals, replaced by the stage floor in S1. The reviewer found the same: they follow the older design/screens Floor-1024, not design/venue. Listed in "Left out". |
| 9 | page-parts @390: "861K" over the 19:00 and 21:00 bars (High) | Fixed: a value label stands above the tallest bar under its whole width, or is not drawn. |
| 10, 11 | stage-tables: the long tab name wraps to five lines, "Tab / 203" splits; the band wraps "Food / late" (High) | Band fixed: it stays on one line and gives way (the sign, then the minutes) before its words may wrap. The name: decided, S0-D24: a card grows for a long name rather than clamping it to two lines with an ellipsis (the drawing's `-webkit-line-clamp`), because nothing may be cut; it breaks only between words. |
| 12 | bar-kitchen: Tickets / Done / Sold out / Store, no Me (High) | Decided, S0-D30: the bars name today's routes for each role; what a screen does stays in S0. The drawing's role map (Menu, Stock, Me for the chef) needs new routes and the nav map; listed for S1. |
| 13, 14 | bar-waiter, bar-supervisor: "Reservations" where the drawing says "Bookings" (Medium) | Decided, S0-D30 (the words of today's routes; the supervisor's bar already shows the short "Bookings"). |
| 15–17 | tabbar-manager, -accountant, -owner: tab sets differ from the drawing's role map (Medium) | Decided, S0-D30. |
| 18 | stage-tickets: a removed line strikes everything, note included (Medium) | Fixed: the count in red, only the dish struck and grey, "Do not make" in red, not struck. |
| 19 | frame-manager-laptop: name and role on one line; orange underline; filled bell with orange badge; 17 px words; Approvals for Stock (Medium) | Fixed to `shell.css .m-sh .top`: name over role, right aligned; a white 3 px rule; a bare bell with a white badge and navy figures; words 15 px with 14 px sides. Approvals: S0-D30. |
| 20, 21 | touch-header, band: a plain title where the drawing has the late-and-ready headline (Medium) | The touch header: S0-D27. The band shows the title a screen gives it; the headline sentence is the screen's content, which S1 writes for each screen. Listed. |
| 22 | sheet-wide pinned to the left edge (Medium) | Fixed: read in the drawing, the wide sheet is centred like the middle one, 660 px wide (app.css `.sheet.wide`). The middle sheet, which review 1 had faulted for sitting on the bottom edge, was wrong the same way and is now centred at 500 px. |
| 23 | sheet-wide: 3 x 32,667 = 98,001 (Medium) | Fixed: "UGX 32,700, 32,700, 32,600". |
| 24 | sheet-bottom: header 28,000, button 31,000 (Medium) | Fixed: the button says UGX 28,000. |
| 25 | waffle: Samuel's 7 unnamed, Free in mid-blue (Medium) | Kept: the block colours are the drawing's m1–m4; a block too small to name goes to the "too thin to name" line as the drawing does. Listed. |
| 26 | lead-card: hour labels every other hour (Medium) | Kept: labels are placed only where they touch no other word; at the gallery's widths some give way. Listed. |
| 27 | field 44 against 52 (Medium) | Fixed: the laptop field is 52, as the drawing's `.fld input` (the kit's rule said 44; the approved drawing wins). |
| 28–39 | Nits: chips 3 + 2; forecast not bold; tile 18 px shorter; wall inset and pad glyphs; board tag wording and arrow; band weight 900; badge 18 px and weight 800; filled grid icon; states columns; side-sheet sliver; 1.2B sample | Listed, not changed: each is within taste or sample data; the band weight and badge were measured within 1 px of the drawing in drawing-vs-kit. |
| 40 | Parts in the drawing the gallery never shows (Do now list, the phone's ready strip, the chef's pass pill and lane filters, the minutes question, change marks, "Now table 3, was 1") (Medium) | Listed in "Left out": they belong to the screens S1 builds (floor, kitchen), not to S0's kit of parts. |

Round cap: three review rounds at most in one prompt (slow-qa). Rounds run: two. The faults above are closed or decided; the mark is reported as given (4/10, then 5/10).
