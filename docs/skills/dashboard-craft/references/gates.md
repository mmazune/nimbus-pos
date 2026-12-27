# Dashboard craft: automated checks

Each gate is shown red on a planted fault, then green. Each prints its route count and fails on 0. **What exists today (26 Dec 2026, evening):** `kit/check.js` and `kit/plant.sh`. `check.js` opens every page and mode at 15 widths, in the laptop and phone views and through a live resize, presses every control and follows it inwards, and fails on: sideways scroll · text or marks outside their card · text on text, words under things · cut labels · a chart whose width is not its holder's · a phone chart over its height, or a first picture that starts too low · section names hidden under the bottom bar · an empty area over 175 px · a block with no name · a small or nameless control, a control that changes nothing · two measures that open the same page · two lead cards · an outside request · broken words · keyboard, Escape and Back · what one act changes elsewhere · every sum (19,218 of them). `plant.sh` plants eight faults and shows each red. **What no script finds:** a sentence that is untrue, a panel that opens on another number, two alerts that share an id across pages. Those took people.

The gates below are for the product's own repository and do not exist yet: a project's first dashboard prompt writes them, and until one is written its rule is checked by hand and the report says so.

| Gate | Fails when |
|---|---|
| `check:registry` · `test:figure-rows` | A number with no `data-measure`; a figure that is not the sum of its rows |
| `check:money-format` · `check:num-align` | A money string off D23 or D24; a compact value in a `td`; a numeric cell not right-aligned in even-width figures; a hero in even-width figures |
| `check:series-colours` · `check:dash-contrast` | Over 2 hues in a chart or 3 on a screen; text under 4.5:1; a mark under 3:1 with no printed value |
| `check:forms` · `check:axis-zero` · `check:no-gradient` | A banned form or import; a bar axis not from zero; two y-axes; any gradient; a `filter` on a mark |
| `check:blocks` | Over one lead card; a span outside the set; two neighbouring cards with the same chart form; two pages with the same lead picture |
| `check:fresh` · `check:states` | A tile or chart with no parsable `[data-as-of]`; a block missing any of the ten states in the gallery |
| `check:table-twin` | A chart with no "View as table", or a table whose rows do not equal the marks |
| `check:url-state` · `test:drill-back` | A control that does not change the query string; a reload that changes the hero; Esc or Back that loses scroll or filters; `target="_blank"` |
| `check:motion` | An animation over 280 ms (460 ms for a page's first picture); `transition: all`; a running animation 50 ms after load under reduced motion; an infinite animation; a number that changes over more than one frame |
| `check:dash-overflow` · `check:tap` · `test:clip` | Sideways scroll at any of the 15 widths; a chart card that scrolls inside itself; a target under 44 px; clipped text at 360 or at 130% text |
| `check:budget` | Data or code over D87; over 1,500 nodes in a chart; over 1 data request before the hero paints |
| `test:panel-matches` | A pressed figure and its panel's heading differ |
| `test:alert-ids` | Two alerts in the product share an id |
| `test:one-action` · `test:golden` · `review:dash` | Two filled buttons; a screen that differs from its approved drawing; an open fault in the reader's list |

