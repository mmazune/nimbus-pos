# dashboard-craft: notes for the owner and the next editor

26 Dec 2026. Companion to `SKILL.md` and `patterns.md`. Most of this file describes the first version, of the morning; the last section says what the evening changed, and it wins. The frames, sources, gates and per-product notes were moved out of the main file so that it loads lighter.

## What was read
- W9 in full; W3 sections 3, 4, 5, 9 and 10.1; W8 sections 0, 1.6 and 7; D2 and D3 by the named phrases; `ui-sources` in full; `moses-build-standards` sections 5 and 5A, plus 14.5 and the money rules in 6.
- `dataviz`: its folder holds `references/` and `scripts/` but no `SKILL.md` on disk. The skill body was read by loading the skill. Read in full: marks-and-anatomy, interaction, choosing-a-form, components, palette. Read by headings only: anti-patterns. Not opened: color-formula.
- When the rules were written nothing had been rendered. Seven fixed-width screens were then drawn with them. A fresh reviewer passed three from screenshots; the owner opened them in a side panel and they were broken. They were replaced the same day by the working prototype in `kit/`, and section N was added. Bklit prop names in D75 and D77 (`animationDuration`, `hoverTransition`, `animate`) come from W9's reading of Bklit's own skill files, not from a running chart.

## Left out of W9, and why
| W9 item | Why it is not in the skill |
|---|---|
| The 150 rules as written | Merged to 90 one-line rules. Nothing that prevents a machine-made look was dropped; W9 1.U became X1 to X17 |
| Frames 2.6 (exceptions inbox) and 2.4 (the panel alone) | Six frames were asked for. The inbox row rule is D15 and its layout is the house list-and-detail; the panel is folded into P3 |
| R134 (say a change without motion) | Covered by the range line (D57) and the stamp (D72) |
| Section 10: wall mode, share as a picture, scheduled email, a "can I trust this" page, a view-and-export audit trail | Product decisions, not craft rules. They need the owner's yes per product (question 9) |
| Sections 6 and 9, and the long licence quotations in section 3 | Evidence, not rules. They stay in W9; the skill keeps first choices only |
| W9 8.8, eight separate ADRs | The skill asks for one ADR, "Dashboard exceptions", for its departures. Trading-day cut-off, comparison defaults, staleness limits and budgets are still worth an ADR each in a project |

## Corrections made to the research while writing
- **CLS.** W9 R143 allows 0.1. The house standard says 0.05, always. D87 uses 0.05.
- **Colour count.** W9 R51 (2 data colours) clashes with its own R60 (4-part stacks), R55 (5-step heat map) and R67 (3 scatter colours). D37 counts hues: 2 a chart, steps of one ramp count as one, scatter cut to 2.
- **Minus sign.** W9 R40 shows a typographic minus. `Intl` in `en-UG` prints `-UGX 3,200,000` (run today). D23 follows the formatter.
- **Default comparison.** W9 says last week's same weekday; W3 says the median of the last 4. Ruling: the named comparison is last week's weekday (D50); "usual" in alerts is the median of 4 (D53).
- **Panel geometry.** W9 says the main area is 940 px in 8 columns, but 8 columns of 100 px with 16 px gutters is 912 px. D61 keeps 940 px with fluid columns; the Sales drawing uses it.
- **Not adopted.** W8 rules 11 and 13 (the number "rolls"; no axes at all): rolling digits are banned by the house and D48 needs printed values. The lender's 8-week line prints first, last, high and low, not a value on every point (`dataviz`).

## Where the skill overrides or tightens the house skills
| Skill | Rule | What changes |
|---|---|---|
| `dataviz` | D37 | 2 hues a chart and 3 a screen, against 8 categorical slots |
| `dataviz` | D43 | A line key in the title row replaces the legend box for current against previous |
| `dataviz` | D45 | On a phone the header readout replaces the floating tooltip |
| `dataviz` | D47 | A hatch marks the unfinished bucket by default; `dataviz` keeps texture for accessibility and print only |
| `dataviz` | D32 | The phone hero is 40 px, under its 48 px floor; the laptop hero shows the full value, not auto-compact |
| `dataviz` | D49, step 5 | Donut and meter-as-gauge are banned, not just deprioritised; stacks stop at 4 parts, not 6; sparklines run 12 to 30 points, not 12 |
| `dataviz` | D38, vendor note | Status is a word with a sign or arrow, no icon in a badge. Light theme only unless an ADR adds dark; `dataviz` wants both modes selected |
| `ui-sources` | D75, Sources | Bklit stays first choice but only through the one wrapper; "ring" and "candlestick" move from Take to Leave; seven corrections are listed in the skill. New approved parts: uPlot, visx, TanStack Table and Virtual, nuqs, cmdk, react-day-picker |
| `moses-build-standards` | D30 (ADR) | Proportional figures on hero and tile values, against "even-width figures" |
| `moses-build-standards` | D32 (ADR) | An eighth type style (display, 48/52 and 40/44) beyond the seven-style scale |
| `moses-build-standards` | D68 (ADR) | No 72 px icon in an empty chart block; the frame stays and one line explains |
| `moses-build-standards` | D82 (ADR) | 48 px ranked-list rows and a 44 px "Compact rows" toggle, under the 56 px table row and 64 px kit row |
| `moses-build-standards` | Step 13, vendor note (ADR) | Fourteen kit additions beyond the twelve components; five range pills in a row on a laptop, against the three-chip cap |
| `moses-build-standards` | Step 14 | Adds a 10-point dashboard review (pass 9, no zero) on top of the 20 of 24 look review |
| `moses-build-standards` | D36 | The comparison series is one neutral token; the house says "the dark and the tint". A brand tint is allowed if it holds 3:1 on the card |

Every ADR-marked rule falls back to the house value until the project signs the ADR, so nothing in the house standard is contradicted silently.

## Open questions for the owner
1. **Dark theme for the vendor console?** It needs an ADR and a dark palette that passes the validator. The skill ships light only.
2. **An eighth type size for hero numbers** (48/52 on a laptop, 40/44 on a phone)? Without it the hero is 28/34. Also unchecked: whether each brand font has even-width figures.
3. **Denser rows on laptop analysis pages** (48 px lists, a 44 px compact toggle), or every row at 56 px?
4. **Five range pills** on the vendor console, or three with "More"?
5. **Hatch or a lighter tint** for the unfinished "so far" bucket?
6. **Targets not yet measured:** staleness limits (2, 15 and 60 minutes), budgets (15, 60 and 70 KB; first number in 1.5 s). Confirm after a test on a real phone in Kampala.
7. **Per cent floors** (UGX 50,000 or 5 orders) are restaurant values. The lender and the asset manager need their own.
8. **Owner-arranged dashboards** (drag to arrange, choose your tiles) are left out of version 1. Agree?
9. **Which products get** a wall mode, share-as-picture for WhatsApp, and a scheduled email of the home?
10. **One file or a folder?** W9 proposed `SKILL.md` plus four reference files and scripts. This is one file, as asked, and near the line limit. The gates are named but not yet written as scripts.
11. **Unverified notes.** The group note was written without reading W4. "Returns under 12 months are not annualised" in the asset manager note is our proposal, to be checked with the client's compliance wording.

## Changed on 26 Dec 2026 after the owner's review
- D16, D17, D18, D32, D79, D80 and D81 were rewritten for a page that follows its container. The 7 + 5 pair is now allowed.
- "Usual" is an average, not a median (D50, D53), so that parts add up to the whole. A project whose documents say median should change them or say why not.
- Comparison columns use the light neutral (1.67:1). It is allowed because the values are in the reading, the table and the panel. A project that must hold 3:1 on every mark uses the comparison-line token.
- The prototype keeps the screen in the address, not the range or the panel. The product must keep all of them (D54 to D59).

## Changed on the evening of 26 Dec 2026, after the owner rated it 7 and nine readers rated it again
- **Taken out because they made it dull:** the budget of 7 blocks (D6), one chart form for each job (D14), tick marks on bullets, 8 px ranked bars, a line as the usual first chart, the neutral grey comparison series (D36), 2 hues a chart as a hard limit (D37), axes and gridlines on page charts (D41), phone plots of 180 to 230 px (D79), sparklines of 12 to 30 points as the only small picture.
- **Changed:** D22 (one filled button, in "Needs you"), D32 (34 to 60 px, by the card), D33 (four tiles, two by two), D50 (three or four weekdays), D61 (440 px, page lightly dimmed; a sheet as tall as its content), D73 (460 ms for the first picture only).
- **Overrides `dataviz`:** no legend for current against previous, because tip and hatching carry it; the second series is a tip inside the bar, not a bar beside it; heat steps are equal in value.
- **Overrides `moses-build-standards`:** the section strip instead of facet chips on a dashboard; tiles carry pictures.
- **Navigation words.** The first place in the bar is "Home", not "Today", because the page also shows yesterday and the week. A project that ruled otherwise changes its ruling or says why not.
- **Chart tokens beyond the brand.** The blue ramp, the gold family and the orange are product tokens. Write them in the project's design file with the owner's yes.
- **Still open:** a dark theme; the gates that run in the product's repository; budgets measured on a real phone in Kampala; the same treatment for a property system, a lender and an asset manager, whose lead pictures in `per-product.md` are proposals nobody has drawn.
