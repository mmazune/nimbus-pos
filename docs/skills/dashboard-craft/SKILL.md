---
name: dashboard-craft
description: Rulebook and working kit for any dashboard, analytics page, KPI tile row, report with a chart, or owner or management home, in any product. Load before drawing or building one, together with dataviz, ui-sources and moses-build-standards. It starts from a prototype that the owner rated 7 and that, ten rounds later, fresh readers marked 8.7 on average, and gives the method that got it there, checkable rules, a slop list, page patterns for a phone, a side panel and a laptop, the brief for a fresh reader, and a script that checks the page at 15 widths.
---

# Dashboard craft

*In this repository the `kit/` folder is `design/dashboards/` (open `index.html`; check with `node check.js`). The example pictures are not copied: open the page.*

**The owner's words, 26 Dec 2026.** Morning: "It has to feel really, really premium… you shouldn't pop out of that dashboard… if it is not award winning, don't ship it." Afternoon, of the first version made with this skill: "I'll rate it a solid 7 out of 10, but I want a 10 out of 10… This information is boring… I don't like that black stick… The graphs look weird on phone. They're too big… The first thing I saw under sales was one boring chart that I wasn't understanding with 2 lines. Just make it easy." Evening: "Bottles and saucepans… no. Let's just keep it entirely minimalistic, like what you have done with the rest."

- **What this is for.** How a number, a chart or a report is shown, in any product. Which numbers matter comes from the product's own research. This file owns how they are shown.
- **Load with** `moses-build-standards` (sections 5 and 5A), `dataviz` and `ui-sources`. Their base rules stand: tokens only, no gradient, glass, glow or spring, one curve, 44 px targets, text 12 px or more. Where this file differs from them it says so in `references/notes.md`.
- **When rules conflict:** the owner's own words, then the project's ADR, then this file, then the three above.
- **Start from the kit, never from a blank page.** `kit/` is a working prototype of four dashboards on simulated records. Copy it, change the tokens, the records and the questions. The next dashboard begins at the level this one ended at.

## Read this first: why the first two versions failed
| Version | What the skill had said | What the owner saw | The rule now |
|---|---|---|---|
| 1, morning | Draw two frames, 1440 and 390. Score screenshots | "Pictures don't open. Things are slipping out. The whole artifact is a mess" | One page that fits any width, opened as a page (section N) |
| 2, noon: "a solid 7" | Two grey lines as the first chart, 8 px bars, a tick mark for "last time", 7 blocks, one chart form for everything, a 230 px phone chart with an axis | "Boring." "I don't like that black stick." "Too big on phone" | The twelve moves below |
| 3, evening | "Pictures of things the reader knows": bottles and pans that empty | "No. Keep it minimalistic" | A picture is made of plain shapes: bars, squares, dots, lines, areas. **Never a drawing of an object** |

A rulebook that only forbids gives a page that is correct and dull. **Correct is the floor. The twelve moves are what the owner is paying for.**

## The twelve moves: what took it from 7 to 8.7
1. **Look at the best first, with your own eyes.** Before drawing, open a hundred or more (Dribbble, Mobbin, shipped apps, the product the owner names), throw out the junk (rings, faces, 3D, glow, fake "+12.5%"), keep six pictures in a folder, and write `GAPS_VS_THE_BEST.md`: what the best do, what ours does, what it becomes. The six pictures go to every reader.
2. **The page title is the answer.** One short sentence worked out from the figures: the good news in ink, then the one thing that is wrong **in red, as a button**: "A strong Saturday, UGX 1.5M ahead. **The kitchen is slow ›**". Never typed by hand. It stays on one line on a laptop and two on a phone. When somebody has been asked it says so in grey, in words that say who asked whom: "You asked Peter at 21:42".
3. **One dark lead card a page, and each page's lead picture is its own.** No two pages of a product open on the same picture. The brand's darkest colour, one number at 800 weight, one picture, two to four small facts at its top right on a laptop. Section "Lead pictures" has six that worked.
4. **The comparison lives inside the mark.** Solid up to the smaller of the two; above that a **bright tip** is what is more than usual, a **hatched end** is what is missing. Under 5% of difference draws nothing. No tick, no stick, no second line, no ghost beside it. The same two words, "Above usual" and "Below", everywhere.
5. **What has not happened yet is drawn too.** Now has one warm colour. The rest of the night is a flat dim shape at our own forecast, and the bars and the sentence give the same total. The page says where tonight, this week or this month should end, against the target, on one road.
6. **Colour has a job.** One cool ramp for amounts, one warm family for the second thing in a pair (food beside drinks, cash beside mobile money), one hot colour that only ever means *now*, red that only ever means *a problem*. A thing keeps its colour on every page. One extra family is enough: the all-blue version was called tiring by three readers in a row, and more than one was called too many.
7. **Neighbours never share a form.** Four tiles in a row are four different small pictures: an area, three bars, a split block, a row of dots. Below them a map of tables, a time line, a ribbon, a grid of squares, countable blocks. Each form is chosen by the question, and it is quiet.
8. **Measures only this business has.** At least five that no template would hold. For a restaurant: order to plate this hour, each 1,000 shillings, tables shaded by what they earned, what runs out and when, clean nights, where tonight will end. Find the owner's equivalent of a streak: one word he will ask about in the morning.
9. **One dense table for the person who wants everything.** "Every number": measures down, periods across (yesterday, 7, 14, 28 days, the month), each with its change and a tiny picture; for a group, periods × branches. Lending systems have this and owners miss it when it is not there.
10. **The phone is another design, not a narrow laptop.** Its first screen is the answer, the period, the number, one short picture and the section names. See "Three devices".
11. **What needs him says what to do.** "Needs you" sits beside the lead picture: what cannot wait first (by the clock), then the largest. The first one is open, with one black button that names the person: "Ask Peter", "Call Sarah". Pressing it moves the item to "waiting", never out of sight.
12. **Every number opens on itself.** The panel's heading is the figure that was pressed, then what it is made of, down to the single record. Drag along a chart and the big number becomes that hour, and goes back when the finger lifts.

## The method, in order
1. **Questions.** Write the long list first: every number that moves money, time, stock or risk, grouped as sales, cost, money, loss, people, customers, speed and data health, each with what must be captured for it to be true. Then `QUESTIONS.md`: the question in the reader's words · the measure · its comparison · the path to its rows · how often it is asked. Aim for 30 or more real statistics on a home and its sections, not 12. A question with no path to rows is cut.
2. **Look at the best and write the gaps** (move 1). If the owner named a product, open it signed in and list its measures, read only, and never copy a real person's data into a note.
3. **The measure registry.** One entry per number: `id · name · unit · formula · base · upIsGood · compare · floorForPercent · opens · permission · definition · from`. One function per figure and one per its rows; the tile, the panel, the export and the tests import those two and nothing else.
4. **Records before pictures.** Make a simulated set of records (bills with lines, invoices, devices) and let every figure be a sum of them. No typed totals. Then live with the records for a minute: a table opened one minute ago has no large bill; an unfinished night is never compared with a finished one.
5. **Choose the lead picture of each page**, then the cards, by the tables below.
6. **Compose three times** from one code: phone, side panel, laptop (section "Three devices").
7. **Build on the kit**, `node build.js`, then `node check.js` until "no faults", then `./plant.sh` once so that each planted fault is seen red.
8. **Look at every page yourself**, first screen and full length, at 390, 760 and 1440, before anyone else does. Read every sentence against its rows.
9. **The rating loop** (its own section). It is not optional and it is not quick: this one took ten rounds.
10. **The owner opens it where he works**, presses it, and says yes. Only then is code written. The same method and gates then hold the built page to the prototype.

## Lead pictures that worked
| Page | The picture | Why it holds |
|---|---|---|
| A venue's day | Thick bars by hour with tips and hatching, now in orange, the rest of the night dim, and under it one road to tonight's target | Past, now and forecast in one glance |
| Sales over weeks, laptop | One bar a day in week groups, food below and drinks on it, one tip for the day | The total can be read and the mix seen. A mirrored version (drinks up, food down) looked richer and was dropped: nobody could read a day's total |
| Sales over weeks, phone | A month calendar: the amount in each square, shaded in **equal steps of money, never by rank**, a small arrow for above or below | 28 bars on a phone say nothing |
| Several branches | Hills: each branch a silhouette through the same hours, one under the other, **on one scale**, with now and still to come; the branch that is short says so in red on its own line | Three readers in a row named it the best thing in the set |
| A vendor's or lender's clients | A wall: a line for each client from the month it joined, one brick a month, blue paid on time, gold late, red not paid, the month's total under each column | Growth and payment behaviour in one picture. Equal lines: thickness by price was read as a fault |
| One section or item | The same bars as the day, for that part only | The reader already knows how to read it |

For another trade, look for its own shape before reaching for bars: rooms by night (occupied, arriving, empty), a loan book as squares by age, a building floor by floor.

## Cards that earned their place
| Question | Form |
|---|---|
| Will tonight or the week reach the target? | A road: sold, still to come, a small pointer for the target, one sentence with the forecast |
| Where does each 1,000 shillings go? | One ribbon in four parts, to scale, each with its amount and its usual. On a laptop it lies on the page itself, with no card, so the run of white cards breathes |
| Which tables earn? | The floor: a square or circle a table, shaded by takings, a dot if taken now; three facts under each room |
| What runs out, and when? | One shared line of time from now to closing, a plain bar a thing, the time at its end; strong if it is soon, red only if there is nothing behind it. What lasts goes in one sentence |
| Is it all there every night? | A run of nights as squares, the current run strong, the broken ones with the amount |
| How do guests pay? | A hundred squares, one per cent each, above its rows |
| Who sold it? | Countable blocks, each worth the same round amount |
| Every bill | A dot a bill, time across and size up; say so when the scale tightens |
| When is it busy? | Heat grid; on a phone it stands up, 20 px rows, the day names pinned, the bills of the pressed hour under it |
| Which dishes to push? | Four corners. The dishes named on the picture are the same ones listed under "Promote", "Raise the price" and "Rethink" |
| Which client is at risk? | Three signs a line: does it pay, does it sell, is it online. Worst first |
| What is coming? | Dates as small tiles with amounts: deliveries, rent, tax |
| Side by side | A bar in each branch's own colour, a "Best" tag, "lower is better" in words |

General choices: a number alone is a tile. Trend over 8 points or more: bars or an area; a thin line on its own is the last choice, never the first thing on a page. A ranked list: at most 10. Exact values: a table, and every chart has one behind a button. Never: pie, ring, gauge, speedometer, radar, 3D, bubble, two axes, stacked area over 3 parts, a legend for one series.

## Three devices
`M` is worked out from the container's width, never the device's name: under 640 a phone, 640 to 1079 a side panel or tablet, 1080 and over a laptop. A live change from one to another re-arranges the page.

| | Phone | Side panel | Laptop |
|---|---|---|---|
| First screen | Answer in two lines, period, lead card, section names; the first card shows its head | The same, with the comparison beside the period | Answer in one line, lead card 8 of 12, "Needs you" 4 of 12, section names, the top of the tiles |
| Lead picture | 140 to 170 px high, no value axis, 4 or 5 labels, best and now printed | 200 to 250 px | 210 to 310 px, grows to its neighbour's height |
| Below | **Names that swap the content** (Main, Floor, Stock, Money, Menu), pinned; never one endless scroll | The same names | One page; the same names, pinned, take you to the part and light up as you scroll |
| Order | Needs you, four tiles two by two, what is happening now | Tiles, then two columns | Tiles, then each named part starts its own row |
| Tables | At most three figures; a period switch chooses the rest; nothing dropped in silence | Compact figures | Everything |
| Main menu | Bottom bar, five places. Every word opens a page | Top bar | Top bar. Every word opens a page here too: a menu that only scrolls on one screen and opens on another was a fault |
| Detail | A sheet from below, as tall as its content | A panel at the right, the page lightly dimmed | The same |
| Titles | 23 px | 26 px | 30 px |

- The strip of names is quiet text with a 3 px line under the chosen one, on the page's own ground, full width. A floating dark pill hid the figures that scrolled under it.
- The name just pressed stays lit until the reader scrolls away, because two cards can share a row.
- No two menus on one screen say the same word.

## Colour, exactly
| Role | On white | On the lead card |
|---|---|---|
| Amounts, main series, the first of two things | One blue ramp, five steps | The same hue, two steps brighter |
| More than usual | The next lighter step | Pale blue |
| Less than usual, closed, waiting | Hatching in the light neutral | Hatching bright enough to see: 2:1 or more against the card. Bad news must not be the faintest mark |
| The second of two things (food, cash, branch two, late) | A soft gold family, 4 steps | Champagne |
| Now | Orange, and nothing else is orange | Bright orange |
| Still to come | A flat pale fill | A flat dim fill |
| A problem | Red, and nothing else is red: overdue, short, out with nothing behind it | Soft red |
| Better or worse | Green and red **text** with a sign and an arrow, by `upIsGood`, never by the sign | Their pale versions |

Every value that sits on a pale mark is also printed. Brand colours stay the brand's; the blue ramp and the gold are chart tokens, recorded in the project's design file as such.

## The rules
Each is a must. Numbers are kept from earlier versions so that prompts that cite them still work; the ones missing were folded into the sections above.

**Content.** **D1** One reader and one question a page. **D2** No number outside the registry. **D3** Every figure is the sum of its own rows. **D4** Every number has a comparison, a target or a plain "of n". A main number with no comparison is a fault, even on a vendor's page ("79% collected; by this day in November it was 77%"). **D5** Every tile, mark and row opens its rows in two presses or fewer. **D6** The first screen holds two things: the lead card and what needs him. Below it there are as many cards as there are questions, in named parts. **D7** No illustration, object, logo or icon in the data. **D8** Three marks or more, or it is a tile. **D9** No invented figure in a build; a figure the system lacks is left out and listed. **D10** Each measure has a one-sentence definition in its panel.

**Order and words.** **D11** First what can still be changed tonight, then what is counted later. **D13** A card title is a few plain words ("Running out", "Who sold it"); the line under it is a reading worked out from the figures. **D14** A measure keeps its name, colour and format everywhere. **D15** An alert says what, how much or by when, and against what usual. "The slowest of three" is not an alert, somebody always is: alert when a thing is worse than its own usual. **D99** Somebody reads every sentence against its rows. A person is named only when he stands well apart, and the words say it proves nothing. **D100** No builder's words: no "phase", "planned", "not drawn yet", rule number or file name. What is not built is not in the menu; at most one quiet "Coming later" line. **D101** Words a stranger understands at once: "Earning most" if it is ranked by money, "Selling most" only if by count. "Days, Items, Hours", not "What, When". "45K short", not "45K out". **D102** A tag must be true beside everything else on the screen: "The weakest day" under a calendar with 21 weaker days was a fault; "Furthest below usual" was not.

**Grid.** **D16** 12 columns on a laptop, 6 in a side panel, 2 on a phone; content stops at 1440. **D17** Spans: 8 + 4, 7 + 5, 5 + 7, 4 × 3, 3 × 4, 12. **D18** A row shares one height and a chart grows into it. An empty area over about 120 px is filled with something true or the row is re-cut. **D19** Padding 22, 20 and 16 px; gaps 16, 14 and 12; corners 24 and 20. **D20** Title left, one control right, picture, foot. **D21** No card in a card (a tinted block for the open alert is allowed). Each named part starts its own row. **D22** One filled button on the page.

**Numbers.** **D23** Full money: `UGX 12,400,000`, no decimals, built in one formatter. **D24** Compact: `18.5K`, `12.4M`, locale `en-UG`. **D25** Compact in tiles, labels and dense grids; full in the lead number, panels and anything signed or paid from. **D26** Changes come from the full figures, then are formatted. **D27** Sign, one decimal, then against what: "+10.3% vs a usual Saturday by 21:42". **D28** Ratios change in points; no per cent on a tiny base. **D29** Under 20 things say "n of m". **D31** Columns right-aligned, the unit in the heading, and the heading true for every row. **D32** One display size, 34 to 60 px by the card's width, weight 800, the currency small beside it. **D34** Missing, zero and "not yet" read differently. **D35** 24-hour time, dates with the month in words.

**Honesty.** **D42** Bars start at zero. Blocks that stand for shares are to scale; if a part is too thin for its name, the name goes under the picture, the part is not widened. **D47** The unfinished bucket is the now colour and is compared with the same minutes of the usual one. Never draw it at its pace: it made one Saturday look like the peak of the week. **D48** The best and the latest value are printed. A label sits on its own mark; if the mark is below usual the label goes inside it or on the axis, never on a neighbour. **D50** The usual same weekday, the average of the last three or four, holidays left out. One day has one main comparison across the product. **D51** Like for like, to the same time, and named. **D52** Branches share one scale. **D53** Averages, not medians, so parts add up. **D56** The venue's trading day, not midnight. **D69** A total says what is missing from it. **D70** Old figures say how old. **D103** The colour of a heat cell or calendar day follows the money in equal steps, not the rank.

**Pressing.** **D44** One reading at a time. **D45** The lead number follows the finger; on touch it goes back three seconds after release, and on any scroll. **D58** What is chosen lives in the address. **D61** The panel is 440 px beside a laptop page; the page stays where it was. **D62** Three levels, then "open". Esc, Back and the browser's own Back close it first. **D65** Every chart has its table; a table with more rows than fit says how many. **D96** Every control does something. **D104** Asking somebody changes the count, the headline and the card together, on every page that shows it, and the page does not jump: the title keeps to its line and the lead card keeps its height. **D105** Each alert has an id of its own across the whole product. Two that shared one closed each other.

**States.** Ten for every block: loaded, first load, reloading (held and dimmed), nothing yet with the reason, a true zero, partial, old, failed with the last good copy, offline, not allowed. **D67** to **D72** as drawn in the kit's "Ten situations".

**Motion.** **D73** The first picture of a page draws once in at most 460 ms, left to right; a change of period moves marks in 240 ms; a panel slides in 240 to 280 ms; a press answers in 100 to 160 ms. **D74** Numbers never roll, nothing loops, nothing pulses. **D77** Reduced motion shows the final state at once.

**Phone and access.** **D79** A bar is never thinner than 4 px, a target never under 40 px in a lone control. **D81** Nothing scrolls sideways from 320 to 1920. **D83** Each chart has a name and is read with the arrow keys. **D85** Holds at 200% zoom.

**Performance and export**, for the built product: **D86** the server adds up, never the browser. **D87** first number in 1.5 s on a mid-range Android phone on slow 4G; 60 KB of data and 70 KB of chart code for a home. **D88** roll-ups, not raw lines. **D89** prints on A4. **D90** CSV with full figures, the period and the stamp.

**N. It holds anywhere, and it is real.** **D91** One page, arranged by its container. **D92** A chart draws into the width it is given and draws again when it changes. **D93** A label is measured before it is placed, and left out if it would touch something. **D94** Columns leave a table in a chosen order, and what leaves is offered another way. **D95** Nothing outside the file; the delivered copy is what is opened. **D97** One simulated set of records behind every figure. **D98** `check.js` at 15 widths, three device views, a live resize and every control pressed.

## The rating loop
The builder never rates his own work. Each round is a **new** reader who has seen nothing: the page, the owner's words exactly, the six reference pictures, the anchors, and nothing about earlier scores. The brief to paste is in `references/rating.md`.

1. Anchors: 5 a decent template · 7 good, solid work · 8 clearly better than most shipped products · 9 I would show it to other designers · 10 I cannot name one thing to change. Four marks for each page on each device: first look, easy, informative, made for the device.
2. The reader opens the page, presses, drags and changes periods, and gives **faults** and **taste** apart.
3. **Every fault is fixed.** A taste note is acted on when two readers make it, or when the owner does. The owner's word beats every reader.
4. After the fixes: build, `check.js`, look at every page yourself, then the next reader.
5. **The gate is 9.** Strangers who are asked for ten problems will always find ten, so the mark flattens near 8.5 to 9. When two rounds in a row bring only words and small marks, stop, and tell the owner plainly: the average, the lowest mark, what still separates it from 9, and that a 10 is his to give. Never report a 9 or a 10 that no reader gave.

| Round | Whole set | What it was about |
|---|---|---|
| Owner, noon | 7 | Boring first chart, sticks, phone charts too big |
| 1 to 3 | 7.5, 8, 8.3 | Every number its own rows; slivers; one hot colour; like for like |
| 4 to 6 | 8, 8.5, 8.5 | All one blue; the floating pill; the headline must carry the problem; a chart drawn at its pace |
| 7 and 8 | 8.5, 8.5 | Two alerts with one id; a panel that opened another number; menus that behave differently |
| 9 | 8.5, and 8.7 as the average of its 32 marks | Words, labels, small marks. All fifteen fixed in round 10 |

## The slop list: fails on sight
| Pattern | Instead |
|---|---|
| A ring, gauge, pie, radar or 3D | A road, a ribbon, a hundred squares |
| **A drawing of a thing**: bottle, pan, cup, building, face | Plain shapes that carry the figure |
| **A tick, stick or line for "last time"** on a bar | Bright tip, hatched end |
| **Two thin lines as the first thing on a page** | Thick bars, hills, a calendar, a wall |
| The same picture on two pages, or on two cards side by side | Move 3, move 7 |
| Everything one colour; or a colour for each bar | Move 6 |
| A row of equal white cards with one number each and nothing else | Each with its own small picture and a line that says something |
| A gradient, glass, glow, a coloured edge, an icon in a circle | Flat |
| Every tile with a green "+12.5%" | Real comparisons |
| "Trending up this month", or any typed claim | A computed reading, or nothing |
| "No data", a spinner, a blank box | The ten states |
| A number that goes nowhere, or opens on another number | Move 12 |
| The laptop shrunk to a phone; a phone chart over 170 px (300 for a scatter) | Three devices |
| A dark pill floating over the content | The quiet strip |
| Builder's words on the owner's screen | D100 |

## What is in this folder
| File | What it holds |
|---|---|
| `kit/` | The working prototype: a venue's home, sales, three branches, a vendor console, ten states. `sim.js` and `data.js` (records), `charts.js` (bars, two-part bars, hills, wall, area, range, dots a bill, four corners), `ui.js` (the parts), `home.js`, `screens.js`, `panels.js`, `app.js`, `app.css` (tokens and the three arrangements), `brand.json`, `check.js`, `plant.sh`. Copy the folder, change tokens, records and screens, then `node build.js && node check.js && ./plant.sh`. The quick check takes about four minutes, the full one about eight. It needs Playwright |
| `examples/` | The kit's own pages at 390, 760 and 1440 after the tenth round, one open panel, and `GAPS_VS_THE_BEST.md`, the note this set was built from |
| `references/patterns.md` | The page frames for the three devices, as built. **Read before arranging a page** |
| `references/rating.md` | The brief for a fresh reader, and what each round taught |
| `references/gates.md` | What `check.js` looks for, and the gates to write in the product's own repository |
| `references/per-product.md` | What leads the page for a restaurant, a group, a vendor, a property, a lender and an asset manager |
| `references/sources.md` | Chart libraries and parts, their licences, what to take and leave |
| `references/notes.md` | Where this file departs from the house skills, and why |

## Done when
- [ ] `GAPS_VS_THE_BEST.md` and `QUESTIONS.md` exist, and six reference pictures were looked at.
- [ ] Each page has its own lead picture and its own title sentence, computed.
- [ ] The phone, the side panel and the laptop were each composed, and each was looked at, first screen and full length.
- [ ] `check.js` prints "no faults" on the delivered file, and `plant.sh` shows each planted fault red.
- [ ] Somebody read every sentence and pressed the ten most important numbers, and each opened on itself.
- [ ] Fresh readers rated it, every fault is closed, and the owner was given the average, the lowest mark and what separates it from the next one.
- [ ] The owner opened it where he works and said yes, before any product code.
- [ ] In the built product: figures equal their rows for every measure, the budgets in D87 were measured on a real phone, and the page matches the prototype.
