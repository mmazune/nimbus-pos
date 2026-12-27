# The kit

One page with everything inside it: no server, no library, no outside address. `node build.js pos` makes `index.html`. `sample` is the small one to copy.

## First run
```
cp -r kit my-reports && cd my-reports
export NODE_PATH=$(npm root -g)          # the check needs Playwright; check_files.py needs openpyxl, qpdf and pdftotext
node build.js sample && node check.js --quick     # about 20 seconds: "no faults"
cp sample.js shop.js; cp sample-hand.js shop-hand.js; cp sample.css shop.css
node logos.js shop=path/to/their-logo.svg         # outlines only, M L C Z; it writes logos.json (keep the entries you need)
# in the three files change `sample` to `shop`, then the records, the reports, the forms
node build.js shop && node check.js          # every form of yours is written, sent, sent back and checked by its own people
```
Give the page to the owner as an artifact with the downloads capability, or as one file. `PAGE=other.html node check.js` checks another copy. `bash plant.sh` builds the restaurant beside your page and plants twelve faults, about 7 minutes; run it once if you change the engine. **"No faults" does not read sentences and does not know your trade:** live the bad night before you believe it. `--quick` looks at three widths and a part of the files; the full run looks at twelve.

## What is in it
| File | What it does |
|---|---|
| `core.js` | Periods, types, totals, changes, running a report. One function per figure |
| `hand.js` | The chain: states, who checks, what is left, what cannot wait, freezing, registers |
| `paper.js`, `file.js` | Fonts, outlines, PDF, Excel, CSV, slip, packs. No library |
| `ui.js`, `hand-ui.js`, `app.js`, `app.css` | The page. No product name in them |
| `sample.js`, `sample-hand.js`, `sample.css` | A garage: 5 reports, 6 forms, 4 roles. **Copy this one.** Every law is in it once |
| `sim.js`, `pos.js`, `pos-hand.js` | The restaurant: records, 48 reports, 27 forms, 9 roles. Look things up in it |
| `GAPS-restaurant.md` | What that example does not do. Yours starts empty |
| `check.js`, `check_files.py`, `plant.sh` | The check, the files opened by other programs, planted faults |

Use this kit for the **drawing** and as the exact statement of the rules. The product itself is built in the project's own stack; `core.js`, `hand.js` and `file.js` are short enough to port, and their behaviour is the acceptance test.

## A report
```
{ id, n: 'Till report', q: 'Does every drawer match?', p: ['day','week','month','range'] or ['now'], start: 'month' (which period opens first),
  cols: ['key|Heading|type|flags', ...], rows: P => [...], top: (rows, P) => [['Name', value, type, good, note], ...up to 4], lead: 2 (which of the four is shown in the library),
  say: (rows, P, before) => 'One sentence.', pic: rows => ({ t: 'bars' | 'rank' | 'share', n: 'Title', f: type, d: [{ l, v, b, full }] }),
  parts: P => [{ h, cols, rows, say, go: ['report id'] }]  // instead of one table
  by: 'key' (grouped by), filter: 'key', sort: ['key', -1], main: 'key' and facts: ['key', ...] (what a phone line shows), recs: row => [[title, small, amount], ...], recN: 'item',
  kw: 'words people search', star: 1, nocmp: 1 (no comparison), noTotal, noSort, receipt: true (till slip), note: ['How it is counted', ...], unit: 'person|people' }
```
Types: `t` words, `n` count, `u` first currency, `x` dollars, `p` share, `q` quantity, `m` minutes, `d` day, `h` time, `i` number of a paper, `w` a state written `+Right`, `~Waiting`, `!Wrong`.
Flags: `s` adds up · `b` the main figure · `c` compare · `g` may be grouped by · `h` hidden at first · `-` more is worse · `l` long words · `r:a/b` a ratio worked out from two other columns.
Fourth place in `top`: leave out when more is better, `false` when more is worse, `0` when no comparison makes sense. A row may carry `bold: 1` and `_up: false`.

## A form
```
{ id, code: 'DC', g: 'Every shift', n, q, by: ['cashier'], to: 'supervisor', tell: ['owner'], due: 'When you leave the till',
  top, say, pic, parts   // filled in by the system, frozen at signing. A part may have go: ['report', { q, k, end }]
  need: h => [{ id, t, d, why: ['ready', 'reasons'], go | hand, state, open }]   // what must be explained. With state it stands on its own and the writer only adds words
  ask: [{ id, n, k, must, ... } or h => ({...}) or null] }
```
Words like "Every shift", "Every day", "Every week", "Every month" and "When it happens" in `g` decide how often one may be written.

| Switch | What it does |
|---|---|
| `per: [['Mercy', 1294]]`, `shOf(who)`, `sh` | Who must hand it in, by which minute, on which shift. This is what makes silence show in the register |
| `on: 5`, `off: day => bool` | On which day of the week or month it is due; days it is not |
| `team: ['w','c']`, `sameShift: 1` | It waits for these reports from below |
| `above: h => bool`, `aboveTo` | One step up. With `early: 1` the limit is known before it is sent (a request, a complaint about the manager) |
| `red: h => ['A sentence that stands alone']` | What cannot wait. It becomes the headline |
| `rank: 0, 1, 2` or `h => n`, `amount: h => n` | People, safety, money; then by size |
| `past: h => ''` | What happened before, shown to the one who checks |
| `blind: h => bool`, `topB`, `sayB` | What the one who counted sees until it is accepted |
| `decide: { n, opts }` | A decision beside the job that is given out (who carries the loss). With `only: 1` the form is a request: answered, and the answer goes back |
| `stop: h => [{ t, d, go }]` | What must be true before it can be sent |
| `secret: 1` | Known only to the writer and the one it goes to |
| `init: before => ({...})`, `onSend: h => {}` | Fills a new one; writes something at signing |
| `line: h => ''` | What a row in a list says instead of the name of the form |
| `askH`, `lab` (on a record), `whole: 1` | The heading over the answers; the period in words; "the whole day" though it is written on a shift |
| `from: day => [[who, minute, about]]`, `pastTo(day, who, about)` | Days already past come from another register, and who checked them |
| `quiet: 1`, `once: 1` | Not in the made-up past; one for a period |

| Question `k` | Answer | Also |
|---|---|---|
| `one`, `pick` | One, several | `opts`, `none` (said when there is nothing to choose) |
| `check` | Yes, or No with a reason, line by line | `opts`, `crit`: a No to these cannot wait |
| `cash` | Notes and coins, or "There is nothing in it" | `cur: 'usd'` |
| `units` | A number for each thing | `of: [['Tilapia', 'pieces']]` |
| `map` | Each open thing to a person | `of: [[id, 'Table 5']]`, `opts`, `to: ': '` for the word between |
| `num` | A reading | `min`, `max`, `safe`, `unit`; out of range asks what was done |
| `money`, `text`, `note` | | `ph`; a `note` that is `must` needs a few words |

Any of them: `must: 1`, `priv: 1` (private box), and on `one`: `conf: () => 'Did you count UGX 5,000 with Grace?'`, a sentence the named person answers on their own screen.

**Not there yet:** a choice and a day for each line of a list (a collector's round: use `map` with "Paid, Promised tomorrow, Not found"), photographs, picking one of hundreds. Say so in `GAPS.md`.

## The product object, `APPS.name`
In the first file: `id, n, tab, place, sub, addr, logo, logoH, now, at, cut, open, first, week, by, start, shut, live, nav, asks, ans, R, packs, sched, theme, dark, K`. In the hand file: `shifts, hands, log, roles`, then what you need of these.

| Part | What it does |
|---|---|
| `roles` | The order is the ladder, the first is the top. `see: '*'` or a list · `own: { report: ['key','Name'] }` · `noCost` · `noMoney: [reports]` · `mask: { report: row => row }` · `hideTop: /words/` · `only: { report: row => bool }` · `crew` · `stars` · `lead: 1` (may send) |
| `mine: { report: rows => 'sentence' }`, `mineTop` | The sentence and figures for somebody who sees own lines, or when a cost is taken out |
| `duty(role, h)` | Who holds that role when this was written, or null |
| `subs: { Musa: ['Peace'] }` | Who stands in |
| `acts: ['i']` | Kinds that are never finished by accepting |
| `watch(role) => [{ t, d, go }]` | What the system finds by itself, for "Look at this first" |
| `after()` | Runs whenever something is signed, sent back or accepted. Here a form moves the registers |
| `when: ['Tonight', ...]`, `leads(QQ, DAY1)` | The days a job can be due; where a line leads on to |
| `syn, units, many, cost` | Your trade's synonyms for search (`{ arrears: 'late' }`), what a line is called by its first heading, the word for "all", and the words that mean cost (`/interest|cost/i`) |
| `K.away(name, day)`, `K.crewOf`, `K.onNow` | The rota. The check fails if somebody signs on a day off |
| `packs: [{ off: 1 }]` | 1 means yesterday |

`registers(A, { inc, fault })` makes "Everything handed in", "What went wrong" and "What is broken". Call it last.

## Make the records believable first
One generator with a seed. One rota behind hours, sales and signatures. Three or four things that went wrong, on named days, that show in every report they should. Prices, wages and shares a person in the trade would believe. People and phones invented (`+256 700 000 xxx`). Weak records are the first thing an owner notices.

## When the check complains
- "text leaves its box", "words leave their button": shorten the words before you shrink the letters.
- "the records behind … make …": two functions for one figure.
- "would check their own": the ladder or `duty` sends a form back to its writer.
- "has no letter for": add the letter to `fonts.py` and run it.
- "the page does not start": the page's own error stands behind it.
- "logos.json has no …": run `logos.js` for that name. The outline may hold only M, L, C and Z.
