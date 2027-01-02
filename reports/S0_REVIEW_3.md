# S0 fresh review 3, the last round: the gallery beside the drawing (Done-when 11)

Reviewer: a new fresh Opus subagent that built none of it. It got the same brief as review 2, plus the rubric (slow-qa `references/rubric.md`) and the request for per-group scores. Its pictures were new ones, taken from the gallery built at b1fbb082 plus the sheet fix (`scratchpad/review3/`, 116 pictures). The drawing side has four more screens than before: the kitchen wall at 1280, the manager laptop, the cashier floor and the bar phone.

The reviewer was cut off once by a network error and resumed from where it stopped. Its reply, as given:

```
MARK: 5/10
WHY: The case frames (floor, board, wall) and the chart card follow the drawing closely: the same colours, tile and ticket shapes, columns and footer. But two phone sheets fail the Floor list: the words inside the option boxes are cut off, and one button runs out of its sheet. The frames (manager laptop, waiter) look very little like the drawing. The drawing's status headline, logo, search and name with lock are gone. In their place are a plain title, a strip of pills, one lonely "Details" button and rows of sample text sitting straight on the page. Long names are not handled in the table tiles, and the state panels break words onto their own lines. I opened every case, stage, sheet, frame, header and state picture at both widths, and at least one of each bar and tab bar. The rest of the bar and tab-bar variants I took to match the ones I opened, so I have not looked at each of them.
WORST: sheet-wide @390, sheet-middle @390, frame-manager-laptop @1366
SCORES:
- case-floor: phone 18, laptop 19
- case-board: phone 19, laptop 20
- case-wall: laptop 20
- stage-tickets: phone 19, laptop 17
- stage-tables: phone 16, laptop 17
- page-parts: phone 18, laptop 21
- frame-manager-laptop: laptop 12 (phone 10 if that width is in its range)
- frame-waiter (phone/tablet): phone 15, laptop 14
- frame-states: phone 17, laptop 16
- sheets: bottom phone 20; middle phone 8 (Blocker), laptop 19; wide phone 8 (Blocker), laptop 19; side phone 18, laptop 18
- bars (terminal, 1024 and up): laptop 19
- tabbars (phone): phone 19
- band / order-header / touch-header: phone 16, laptop 16
- wall-roomy / wall-compact: laptop 14 (probably decided)
```

The faults, one line each, with what was done. "Fixed" means changed after b1fbb082 and seen again on the final gallery build: real case 510 looks 0 faults, keys 1,921 controls 0 faults, contrast 0 under, drawing pairs 23/23 found.

| # | Fault as given (severity) | What was done |
|---|---|---|
| 1 | sheet-wide @390: the button runs past the sheet; the Evenly box cuts its lines (Blocker) | Out of its range: middle and wide are terminal sheets, ranged from 1024 (`e2e/s0/ranges.mjs`; a phone uses the bottom sheet). Fixed anyway, because a part must not break at any width. A button is one line where it fits and wraps inside its container where it does not (`max-w-full`, a minimum height in place of a fixed one). An option tile grows with its words. |
| 2 | sheet-middle @390: the action tile words are cut at the top and bottom (Blocker) | The same range, and fixed the same way: an action tile has a minimum height and grows. |
| 3 | frame-manager-laptop @1366: the body does not look like the manager drawing; the side panel has an X and a filled Close (High) | Body: decided, S0-D27. The frame part is the shell (bars, panes, panel); the headline, chart card and "Needs you" card are the manager's home screen, built in S1 from the parts in page-parts. Panel: fixed. The sample panel's one filled button is now an action ("Print the bill"), and the X is the only way out. |
| 4 | frame-waiter-phone, -tablet: a plain title where the drawing has the status headline, logo, search and name with lock (High) | S0-D27: the waiter head's headline is the floor screen's content, in S1. |
| 5 | stage-tables: the long tab name makes its tile taller; "Tab / 203" split (High) | The split is fixed: a tab's word and number never part (a no-break space). The taller tile stays, by decision S0-D24: nothing may be cut, and the drawing's line clamp with an ellipsis cuts the name. |
| 6 | frame-manager-laptop @390: the menu runs off (High) | Out of its range (the laptop frame runs from 800). Not changed. |
| 7 | case-floor @390: the chips wrap 3 + 2; the section tabs drop their counts (Medium) | Decided, S0-D29: a row that scrolls sideways is refused by check:ui, so the chips wrap. The counts give way on a phone by the shortening order. |
| 8 | case-floor @1366: the chips are uneven widths (Medium) | Kept: each chip is sized to its words plus the same padding. That is the drawing's rule, and the words differ in length. |
| 9 | stage-tickets: tickets 24 to 28 have no wait bar; the late ones read "34 min" (Medium) | Fixed: every sample ticket carries its wait bar, and the late ones read "14 min late" and "11 min late". |
| 10 | page-parts @390: "861K" floats above its bar; no "2.3M" peak on the phone (Medium) | Kept from the review-2 fix. A value label stands clear of every bar under its width, so on a narrow chart it sits above the tallest neighbour, or is not drawn. That is the trade made to keep labels off other marks. |
| 11 | frame-states: words left alone on a line; loading has no skeleton; the empty state shows a tick (Medium) | Fixed: titles are balanced and the words flow evenly. The empty state uses the search icon, not a tick. Loading without a skeleton is the frame's own state; each screen's skeleton is its S1 layout. |
| 12 | frame-waiter-tablet @390: "31" drops onto its own line in the ask pill (Medium) | In range (the tablet frame has no range). The real case finds no cut or overlap there: in the narrow pill the time wraps below the name. Listed, not changed. |
| 13 | case-wall: "Tab 204" breaks over two lines in the Ready tile (Medium) | Kept: the kit shows the tab's word with its number (a tab has no table number), and the tile grows. Listed. |
| 14 | band, touch-header: a plain title; the touch header's name and role on one line (Medium) | S0-D27 (U0 touch header, replaced in S1). The band's headline is screen content, in S1. |
| 15 | wall-roomy, wall-compact: the older look (Medium, probably decided) | S0-D27. |
| 16 | stage-tables-phone: "Food late 1 h 5m" has no gap; "Booked 20:30" repeats the time (Medium) | The gap: tried at 8 px, but in the largest text size that pushed the minutes 2 px out of the tile (the real case found 22 faults), so it went back to 4 and 5 px. The repeat is sample data. |
| 17 | tabbar-accountant: the badge covers the icon (Nit) | Listed. The badge sits on the icon's corner, as the drawing's `.tb .n`. |
| 18 | case-board: column split; no waiter name on late tickets (Nit) | The split is the board's fit. No name on a late ticket, as `board.js hd()`. |
| 19 | case-wall 23:48: table 27 twice in the "and 11 more" chips (Nit) | Sample data. Listed. |
| 20 | sheet-side @390: a sliver at the corner; scrims differ (Nit) | In range (the side sheet has no range); the real case finds no fault there. The light scrim is the drawing's (`shell.css .scrim`). Listed. |
| 21 | page-parts @390: the figures wrap 2 + 1 (Nit) | Listed. |
| 22 | stage-tickets: "Do not make" on its own line (Nit) | Fixed: beside the struck dish, as the wall drawing. |

Rounds: three, the cap (slow-qa: at most three review rounds in one prompt). Marks as given: 4/10, 5/10, 5/10. Every Blocker is closed. Three screens stay under the pass mark of 20/24, with a named rewrite (S1, by S0-D27):
- frame-manager-laptop (12);
- frame-waiter (15 and 14);
- wall-roomy and wall-compact (14).
