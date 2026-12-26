# Scores: Manager-Item (fresh reviewer, 2026-12-02)

Source: `reports/proof/T12/beside/Manager-Item.png` and `Manager-Item-Phone.png` (drawing left, built right). Scored against `design/screens/README.md`. The phone's sticky bar sitting mid-page is treated as a capture artifact.

| Screen | Score /24 | Lowest points | What would lift it (one line) |
|---|---|---|---|
| Manager-Item (laptop) | 18 | One obvious action 1, controls told apart 1, spacing and edges 1, lists and rows 1, numbers 1, few words 1 | Keep recipe rows as plain text rows that turn into fields only when tapped (as drawn), give the cost column its "Cost, UGX" header, cut the repeated "Pick one · N choices · tap to …" line to "Pick one · 5", and stop the right column running twice the height of the left. |
| Manager-Item-Phone | 16 | One obvious action 1, controls told apart 1, nothing cut or squeezed 1, surfaces and depth 1, spacing and edges 1, lists and rows 1, numbers 1, few words 1 | Put each ingredient on one compact row (name, amount + unit, cost) and not a five-part card, label the line cost "UGX", and put the "As saved…" line above its figure so they stop touching. |

No point scored 0 on either screen.

## Points in detail

| Point | Laptop | Phone | Note |
|---|---|---|---|
| One obvious action | 1 | 1 | Save item is the only real filled button, but the selected "Made from a recipe" tile and the selected "No offer" segment use the same solid navy, so three things on the screen look like the main action. |
| Controls told apart | 1 | 1 | Selected tiles and segments look like the Save button. The "On this item" / "Not on it" pills are statuses, not buttons; the row is what you tap, and only the small "tap to…" text says so. |
| Nothing cut or squeezed | 2 | 1 | Phone: "As saved, with each line's waste" runs into "UGX 11,184 ·" with no gap, and the figure wraps onto two lines. "tap to take / off" leaves one word on its own line in two choice rows. |
| Type | 2 | 2 | Stays on the seven-style scale. |
| Surfaces and depth | 2 | 1 | Phone: grey fields sit on grey ingredient cards inside a white card, so a field barely stands out from its card. |
| Colour with meaning | 2 | 2 | Green "On this item", grey "Not on it", amber "0 left", red sold-out action all mean one thing each. |
| Spacing and edges | 1 | 1 | Laptop: the left card ends around 700 px and the right column runs to about 1080 px, leaving a large empty canvas. Phone: seven ingredients take about five screens of scrolling. |
| Navigation | 2 | 2 | Breadcrumb and back arrow are clear. |
| Lists and rows | 1 | 1 | Drawing: plain recipe rows. Built: every row is three dropdown/input boxes, which reads as a heavy form. The choices list is 12 rows, not the drawing's 3 chevron rows. |
| Numbers | 1 | 1 | Laptop line costs have no "Cost, UGX" column header (the drawing has one). Phone line costs (3,240, 800…) have no label or currency. Margin reads 69% in Cost and margin and 67% under the recipe; they are labelled apart on purpose, but two percentages for one item still make you stop. |
| Few words | 1 | 1 | "Pick one · 5 choices · tap to take off" is repeated twelve times. On the phone, "Ingredient / Amount / Unit" labels repeat on every ingredient. |
| Brand finish | 2 | 2 | Navy header, logomark, radii and kit match. |
| **Total** | **18** | **16** | Both below the 20/24 pass. |

## Findings that break use

None. The phone text collision is ugly but still readable. One limit on this review: on the phone capture, the "Recipe for 1 …" heading and "Add an ingredient" sit under the sticky-bar artifact, so I could not confirm they are there.
