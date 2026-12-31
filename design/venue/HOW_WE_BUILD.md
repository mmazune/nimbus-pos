# How the drawing is built (28 Dec 2026, night). Read this first, whichever part is yours.

**Goal.** One self-contained page, `venue/index.html`: pick a person on the strip, see that person's whole app, every page and panel, on one evening and one past at Tapas Downtown. Moses: "a full mock-up of how each screen will look like. Whatever I see here will be identical to what will be programmed… I select a person, I see their UI… Every single thing that was designed and was accepted should be integrated."

**Read, in this order:** `/home/claude/direction-v3/research/w3/RULINGS.md` (R1 to R24 bind you) · `/home/claude/direction-v3/research/w3/X9_every_role_as_a_tree.md` parts 2, 3, 5, 7 (the register of pages, trees, the 23 look rules) · `/home/claude/direction-v3/research/w3/PAGES_ACCOUNTANT.md` (drawing briefs) for the pages that are yours · `venue/SCREENS.md` (house rules, S-1 to S-65) · `/home/claude/direction-v3/15_ACCOUNTING.md`.

**House rules.** Tokens only, no gradient, glass, glow or spring; one curve; nothing longer than 280 ms; 44 px targets (ledger rows on a laptop may be 36); text 12 px or more (13 in tables); one filled button a page; no sideways scroll at any width from 320 to 3840; no icon circles in the office; orange means "now" and nothing else; red only for a problem and with a word; no em dash on screen; money `UGX 12,000`; names invented; phones only `+256 700 000 xxx`; plain English; no URA/EFRIS on screen except the words "for the tax office" and "ask your adviser"; never a sentence that is not true in the drawing ("told", "asked", "sees").

**How the code is laid out.** Everything is concatenated by `venue/build.js` into one page, in one global scope: the old files declare plain `const`s, so names clash easily. **Every new file is one IIFE that exposes one global** (`PAST`, `SHELL`, `DASH`, `REP`, `PAPER`, `BOOKS`, `ACC`, `DESK`, `BOSS`, `NEED`). Its CSS is a file of its own whose rules all stand under one class (`.m-dash{ … }` with CSS nesting), so nothing leaks. `build.js` guards against a page and a part sharing a class.
- A page registers itself: `SHELL.page('A24', { title, draw(d), roles })`. The trees (which words, which pages under them) are data in `venue/tree.js`. A page that nobody has drawn yet shows its name, its question and "not drawn yet": at the end there must be none.
- A panel registers itself: `SHELL.panel('P1', …)` and opens with one call from anywhere: `SHELL.open(d, 'P1', { id })`. Laptop: at the right, 440 wide, the list stays in sight. Phone: a page of its own with a way back.
- Figures come from functions, never typed: `PAST` for the 56 days before tonight and tonight itself, the engine `N`/`E`/`H`/`S()` for the evening, `BOOKS` for the ledger. The same figure on two pages is the same call.
- New office pages are drawn and opened, not worked (R16): a press on a final button shows the state after it (a line, a pill, a toast), nothing stored beyond the page's own memory.

**Git.** One repository, `/home/claude/draw`; each of us has a folder of his own under `/home/claude/wt/` on his own branch. Commit often, with a clear line. Never touch another folder. Never rewrite history. The planner merges. Keep your changes in your own files; where you must touch a shared file, make the smallest change and list it in your report.
**Build to your own place:** `node build.js` writes `venue/index.html` in your folder.

**Check yourself before you hand over.** `node build.js && node check.js --money` with no faults (it takes under a minute); look with your own eyes at every page you made: Playwright and Chromium are installed, take screenshots at 1440×900, 1024×768 and 390×844 (deviceScaleFactor 1), open them one at a time, and fix what you would be ashamed to show an owner who has seen Stripe and Linear. Add tests for your own promises to `venue/check_<yours>.js`. Machine: two cores, shared by several of us: run one browser at a time and close it.

## Second round: who draws what (28 Dec, late)
The base stands on `main`: `past.js`, `books.js`, `shell.js`, `tree.js`, `dash.js`. Read the notes at the top of `shell.js`, `charts.js`, `tree.js`, and `BOOKS.md`. Call them; never copy a figure from a brief.

| Folder and branch | Global, files | Pages |
|---|---|---|
| `/home/claude/wt/books` `books` | `ACC`: acc.js, acc.css | A21 to A36, P8 |
| `/home/claude/wt/desk` `desk` | `DESK`: desk.js, desk.css | A1 to A20, P3, P4, P5, K4, K5, K6, K7, T12 |
| `/home/claude/wt/rep` `rep` | `REP`, `PAPER`: rep.js, paper.js, their css | O5, O6, O7, F16, F17, M5, M6, U1, every printed paper behind its button |
| `/home/claude/wt/boss` `boss` | `BOSS`, `NEED`: boss.js, need.js, their css | M1, P9, M2, M3, M4, M12, M13, M14, F11, F12, F15, F18, F19, F20, K11, K12, T1, T8, D1, D2, O9, and every page not named above |

**Every control says which act it is.** In `/home/claude/direction-v3/books/actions.json` each act of the product has an id, a page and a button. On your pages give the control `data-x="A-MNU-009"` (several ids: a space between). An act that has no place on your page is a hole: draw it, or write in your report why not. At the end a script will count.
**Links to a page that is somebody else's:** `SHELL.go(d, 'A24', {...})` works even when that page is not drawn yet. Agree on the argument: P1 `{no}`, P2 `{i}`, P3 `{i}` or `{m}` as shell.js says, P4 `{id}`, P5 `{id}` (supplier), P6 `{id}`, P7 `{no}`, P8 `{no}` (entry number), A8 `{id}` (money place), A14 `{id}`, A17 `{id}` (invoice), A24 `{no, from, to, section}`, O6 `{id}` (report), F17 `{id}` (paper).
**The look is the owner's Home.** An accountant's table may be dense; it may never be dull or broken. The first look at a page must answer its question. Rows, sums and columns must line up to the pixel. Show it to yourself at 1440, 1366, 1024 and 390 before you say it is done.
**When you hand back:** merge `main` into your branch first, build, run `check.js --money`, `check_shell.js`, and your own check.
