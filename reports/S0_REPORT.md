Model: Opus 5.5 (claude-opus-5-5).

# S0 report: the kit, the look, and an app that opens without a server

Branch `s0/kit`, cut from `rebuild/main` at `1838d639`. Go back to: `1838d639` (the base), or any part commit below. Evidence grades: [emulation] is a local production build driven by a browser; [code] is read in the code or a check; nothing here is [live].

## Commits, one per part

| Part | Commit |
|---|---|
| Read-back, gaps grid, before probe | ae206d61 |
| 1 The look | 96581f0d |
| 2 Letters, numbers, words | cb80a7ff |
| 3 The frame, 4 the stage parts | 04ca4114 |
| 5 The page parts | 1996971a |
| 6 It opens without a server | 9f0c0388, 0cf1af39 |
| Baseline and before probe on the base commit | e33c0931 |
| 7 The gallery: the real case | 079801ea |
| 7 The gallery: keys, the drawing | e0159053 |
| 7 The first review's faults closed; owner parts as drawn | 8b718feb |
| 7 The second review's faults (stage, frame, sheets) | 9433f3d6, b1fbb082, 53cb45c9 |
| 7 The third review's faults; parts grow with their words | c5cbc96d |
| 9 The first page no heavier: icons with three weights | d50883ad |
| 7 Back after every kind of step: nothing saved over the place, a reloaded page finds it by address | d881796a, 05ec596f |
| 8 Today's screens on the new tokens: what the colours broke, mended | fd508430, ecee84b8, 069f1471 |
| 10 The browser run: two faults it found, mended (the compact tile, wrapped words in tiles and buttons) | 0c2fda9e, 1f2bc6ef |
| 10 verify:web: check:reach follows the icon rewrite; the after proofs on the final build | b04b7cfc |

## Done when, line by line

Which build each proof ran on: the role run, the plain folder run, the Back walk and part 8's pictures on ecee84b8; the browser run and the weight on 1f2bc6ef; the four gallery probes (real case, drawing, contrast, keys) on the final gallery build, the report commit, with a `grounds` frame added for part 8's new states (chips on a card, fields on the page, the set-up tiles). Between ecee84b8 and 1f2bc6ef five files changed by six lines, each a class string or a `ground` value (`git diff --stat ecee84b8 1f2bc6ef -- apps/web/src`); after 1f2bc6ef the app's screens do not change (b04b7cfc is the reach check and proofs; the report commit adds the gallery frame and one check:ui pair, both gallery or check only).

| # | Line | Result | Proof |
|---|---|---|---|
| 1 | The real case on the gallery, both houses (20:12, 23:48): nothing cut, no text on text, no sideways scroll, five widths, three text sizes | **Met** [emulation] on the final kit: 525 looks (54 frames x 5 widths x 3 text sizes, parts outside their screens written n/a, S0-D23), 64,211 lines of text read, 0 faults (510 looks and 63,866 lines on 1f2bc6ef before the grounds frame). The probe was seen red first: 36 faults on sheet-side at 360/390 once it learned to see text past the left edge, then the page-parts, wall and laptop-menu regressions after the owner parts, each fixed. | `proof/S0/gallery-case-all.txt` |
| 2 | Each part against the drawing: place and size within 2 px, colour equal; the differences listed with reasons | **Met with a list** [emulation], re-run on the final kit with the same table as before (`diff` empty): 23 pairs, like for like (the kit part given the drawing part's width). The differences and their reasons are in "What differs from the drawing" below. | `proof/S0/drawing-vs-kit-final.tsv` (same as `-after`), pictures in `proof/S0/drawing/` (not in git) |
| 3 | The rules against grey, a server page, `fetch` and timers: each red on a planted fault, green after | **Met** [code]: grey (check:ui), server page, fetch and timer (check:plain), and the new token-name rule, each red on a plant and green after. | `proof/S0/rule-grey.txt`, `rule-plain.txt`, `rule-names.txt` |
| 4 | Every pair of text and ground measured by a script; the lowest in the report | **Met** [emulation] on the final kit: 10,935 lines of text in 54 frames at 1366 and 390, 69 pairs of ink and ground, 0 under the rule. **Lowest: 4.09 to 1**, white on the wall's late lane `rgb(221 70 101)`, large text (needs 3). Among body-size text the check:ui token pairs (57, the neutral badge's ink on the hairline tint added in part 8) give a lowest of 4.82 (late ink on late). | `proof/S0/contrast-final.txt` |
| 5 | Web server stopped: built files open from a plain folder server, a person signs in, the floor shows; the small file changed, the same build talks to another API | **Met** [emulation], first on the stack built at 8b718feb (27 checks, 0 failures), then again on ecee84b8: 27 checks, 0 failures. (A) 115 page files that are not open are only the quiet frame; (B) port 4300 is answered by the plain folder server `e2e/s0/serve-out.mjs`, no Next.js; (C) the waiter signs in through the page and lands on `/waiter/floor` with its tables, asking the API on :5400; (D) `nimbus.json` changed to :5499, the same build asks :5499 with no rebuild; the machine's own setting wins over the file; the file put back; (F) a page made per branch opened straight from its address. The probe was red twice first, both its own faults (the body tag's `>` read as text; the sign-in button is named Email), fixed before the run. | `proof/S0/plain-open.txt` |
| 6 | 17 roles: every address as before, or refuses as before; no page flashes what its person may not see (slowed line) | **Met** [emulation] on ecee84b8: 17 roles x every address, 2,074 rows, against the same run on the base build: 2,057 the same, 17 differ, 0 missing; every difference is `/kit` (before: an error page, there was no gallery; after: the quiet "no page here", the gallery is built only with its setting). The slowed line (plain run E): 7 pages each opened over the slow line by their own role (4 to 7 frames, each ending on the page), and 14 opened by a wrong role or nobody, every frame recorded: "no frame shows the page" on all 14 | `proof/S0/matrix-before-*.tsv`, `matrix-after-*.tsv`, `plain-open.txt` (E) | `proof/S0/matrix-after-*.tsv`, `plain-open.txt` (E) |
| 7 | Back: ten steps in, ten out, each at the line where it was left | **Met** [emulation] on 05ec596f and again on ecee84b8: two walks (manager at 1280 on the rail, owner at 390 on the bottom bar, whose plain links reload the page), 20 steps in, 20 out, 0 out of place; the owner's reports page left at 739 px and alerts at 167 px came back to 739 and 167 with the same line at the same height. The first run on d50883ad failed (two returns at 0): the leaving page shrank the document and its clamp to 0 was saved over the kept place, and a page reloaded by Back had no kept place at all; both mended in `lib/keep-place.ts` | `proof/S0/back-walk-after.txt` |
| 8 | Keys: every part reached and used with the keys, and seen; a reader names each | **Met** [emulation] on the final kit: 1,939 controls at 1366 and 390 (1,921 before the grounds frame): every one reached by Tab, its focus seen and in view, named by the accessibility tree; the 32 that are not native controls each answered Enter and Space (a click that works where the keys do not is a fault), 0 faults. | `proof/S0/keys-final.txt` |
| 9 | The waiter's first page on a cheap Android over slow 4G, before and after: not heavier | **Met** [emulation] on 1f2bc6ef: 305,989 bytes in 25 responses after, 306,763 in 25 before (774 fewer; 305,937 on 05ec596f, 305,966 on ecee84b8). On the way it was heavier twice and mended: 320,435 while the icons carried six weights (now three, `scripts/phosphor-lite.mjs`), and 308,786 while the bottom bar used Next links (reverted; Back is kept by address instead) | `proof/S0/weight-before.txt`, `weight-final.txt` |
| 10 | The browser run at least the baseline; `pnpm verify` and `verify:web` green | **Met** [emulation] on 1f2bc6ef, run 03:45 to 04:09, outside T12's hours (05:00 to 09:40): **137 passed, 0 failed, 12 skipped**, against the baseline's 136 passed, 1 failed (t8/pay at 390, an API 500 on the base commit), 12 skipped; part by part A 86, B 20, C 8, D 13, E 10. On the way two runs failed and were mended, each a real fault S0 made: t1/floor at 1024 (a compact tile 90 px, not 84, when its state word wrapped: 0c2fda9e) and t8/pay at 390 (the chosen payment choice pushed 12 px off screen by tiles and a button grown with wrapped words: 1f2bc6ef); no test was changed. `pnpm verify` through `ccr ci`: green on b04b7cfc (5 steps) and again on the report commit before the push; `verify:web` (web lint, web typecheck, check:ui, check:reach, check:plain): green, loadmaster #25704, after check:reach learned the icon rewrite (it was red on the 56 icon files) | `proof/S0/after/suites/`, `proof/S0/baseline/suites/` |
| 11 | A fresh session marks the gallery beside the drawing out of 10, every fault; faults closed; the mark as given | **Met as asked, with the mark as given**: three fresh Opus reviewers, each building nothing, marked the gallery 4/10, 5/10 and 5/10. Every fault is written down with what was done: fixed and seen again, or decided with a numbered reason. Every Blocker is closed. Three rounds is the cap. Three frame groups stay under the pass mark of 20/24 on review 3: frame-manager-laptop (12), frame-waiter (15 and 14), and the U0 tile walls (14). Their bodies are S1 screens (S0-D27), and S1 is their named rewrite. [emulation] | `S0_REVIEW_1.md`, `S0_REVIEW_2.md`, `S0_REVIEW_3.md` |

### What differs from the drawing

From `proof/S0/drawing-vs-kit-after.tsv` (23 pairs, each kit part given the drawing part's width). Measured on the final gallery build: ground and ink equal on 18 of 23; place, size and the first words within 2 px on 14.

| Part | Difference | Reason |
|---|---|---|
| table-mine, table-free, table-mine-phone, table-add, lane-head, pad-key, button-filled, ticket-head, ticket-tag, band-phone, tab-badge, field | within 2 px, colours equal | (the field size equal since S0-D31; its ink reads "not equal" because the probe takes the wrapper ink, the label colour; the typed text is #06062B in both) |
| jump | words 6 px further right | the words are centred in both; what follows the word differs in the sample (the drawing's owner jump says "Bar 11 free", the kit's floor count a dot, "Bar" and a count), so the centred start moves. Size, radius, type and colours equal. |
| button-filled-touch | words 20 px left | the gallery's button shows a short label ("filled · touch") where the drawing's says "I took it" in a centred button; the box is equal. |
| top-menu | none in the final run (was 8 px) | fixed after review 2: the mark and the place name stand 10 px apart and the name is 16 px bold, as `shell.css .m-sh .top .brand`. |
| ticket | 44 px taller | sample content: the kit's sample ticket carries two dishes and a choice, the drawing's one dish. The head, the tag and the wait bar are each within 2 px. |
| wall-ticket | 55 px taller | the same: more sample lines. |
| wall | ground differs | a probe artefact: the drawing's `.wall` element has no ground of its own (the light blue read is the drawing page around the device); its navy comes from the device frame around it, which is the kit wall's navy. Seen side by side in the pictures of review 3. |
| lead-card | 2 px shorter; the first words differ | the first text node is the legend in the drawing and the label line in the kit (the order in the markup differs, not on screen). |
| tile | 10 px shorter (was 18) | in the drawing the tile stands in a row beside the taller lead card and stretches to it (its chart has `margin-top:auto`); measured alone the kit tile is its content's height. The 8 px under the change line the kit lacked was added after review 2. |
| heat | 107 px taller, first ink differs | the kit's chart part includes its title, sentence and "Show the table" head; the drawing's `.heat` is the grid alone. |
| waffle (mosaic) | 130 px taller, first ink differs | the same: the kit part includes its head; the drawing's `.mosaic` is the blocks alone. |
| ticket-pace | ink differs | the bar holds no words: the probe compares the ink of an empty element (inherited), not a colour on screen; its track and fill are the drawing's for each lane (S0_REVIEW_2 #5). |

## Part 8: today's screens on the new tokens

The after role run pictures every page a role may open at 1280 and 390 (95 pages, 190 pictures; the 5 pages asked with a made-up id show "could not load" before and after alike and have no picture). Four fresh reviewers, each building nothing, looked at every picture for what the new colours broke. [emulation]

The first try was void: the two halves of the role run each pictured a page the first time any role reached it, so the second half (ending with the store keeper) overwrote the first's pictures with access cards, and 46 of 50 pictures per reviewer were the card. The picture step now skips an access card and never overwrites (fd508430, ecee84b8).

Mended (each a colour fault the new tokens made):

| Fault the reviewers saw | Where | Mend |
|---|---|---|
| The old second-rank button, white with a soft shadow, barely seen on the new white card | every lock card ("Return to login"), and 22 files of old screens | the old `secondary` button takes the kit's tonal ground (fd508430) |
| A kit chip inside a white card, white on white | print queue (cashier, supervisor) | `Chip ground="card"` takes the page colour |
| A kit search field on the page ground, its tint the page's own | receipts, sold out; menu and costs on a phone (on a laptop their field is in the white top bar and keeps the field tint, as drawn; the re-look caught the first mend making it white on white there) | `Field ground="page"`: white with the small shadow |
| "Read-only", "This branch" badges with no ground on the page | the manager's accounting pages | the neutral badge stands on the hairline tint |
| Floor set-up tiles white on their white card | manager settings, floor | the tile takes the page colour |
| Receive lines on a phone: fields in a block of their own tint | manager stock, receive | the lines are split by a hairline |
| A coloured edge bar on each card (the kit has no stripes) | manager accounting dashboard | the bar is gone; the accent stays as data |

Seen and not mended, with the reason (S0-D32):

- **Layout of the older manager and accounting pages at 390** (title cut beside chips and a button, the filter field squeezed to a stub, tables running off the right edge, a tab cut): S0 changed no size, spacing or code of these pages (`git diff 1838d639` on the old tokens and on `components/manager/accounting`, `manager/shell` is empty), so the crowding was there before; these pages were built for a laptop and are rebuilt in S3.
- **Older screens' own structure** on the accounting pages (the title on the page ground over a thin line, thin-bordered cards, tables with spaced capitals), the sign-in keypad's bordered keys and its branch box that shows the branch id: their shape, not their colour; carried to the screens' rebuilds. The sign-in screen's "Enter" in its disabled state is the old disabled look.
- **Pages asked with a made-up id** (`/waiter/orders/sample`, a person or branch "not here"): they answer with their refusal or "could not be found" as before; the wording of the old order page is its own.
- **The soft shadow under a card** read by three reviewers as "a clipped band" or "a pale band": it is the kit card's shadow, not clipped.
- **The store keeper's six pages**, pictured again once the picture step skipped the store keeper's card: a sixth fresh reviewer found no colour fault (12 pictures).
- **From the re-look of the mended pages** (a fifth fresh reviewer, 22 pictures): mends 1 and 3 to 6 read right; carried as medium: the accounting pages' old "Filter by" field (an old part's own look), the chosen area row on floor set-up (the kit row's chosen tint, faint on white), "Add a line" and "Put this area away" in link blue (the kit's text rank, as drawn), and the "Organisation data" badge in the info colours (it says something different from the neutral ones).

## Decisions taken

S0-D1 to S0-D9 are in `reports/S0_READ_BACK.md`.

- **S0-D3a. Which server the app asks.** The machine's own setting first (localStorage `nimbus.api`), then the small file beside the app (`/nimbus.json`, read once, 3 s limit), then the address given at build time (`NEXT_PUBLIC_API_BASE_URL`), then `http://localhost:3001`. The read-back said the build address is no longer read; it stays as the third fallback so a developer's `next dev` still works with no file.
- **S0-D10. Old screens keep their own formatters;** only the kit and new screens use `lib/format`. Moving every old formatter is later work and would change what old screens print.
- **S0-D14. The avatar on a table card is one colour** (the drawing's), not one per waiter: colour means state only.
- **S0-D15. The one browser guard.** `lib/route-guard.tsx` holds the 15 old server redirects and 3 query redirects, and shows a quiet page (aria-busy, words after 300 ms) until the person is known, so no page shows what its person may not see. The API still refuses as before; the guard is not the security boundary.
- **S0-D16. Pages with an id in the address** (8 bracket routes) are not listed at build time; the folder server answers them with `404.html`, whose script hands the browser to the real page (`router.replace` to the same address). Proof: plain-probe F.
- **S0-D17. The seams for T18.** Every write goes through `apiRequest` in `lib/api/client.ts` (`apiRaw` only reads: GET only); every live line goes through `live()` and `useEvery()` in `lib/api/live.ts`. A waiting list (T18B) goes inside `apiRequest`: it sees every write with its method, path and body in one place, so it can queue a write the line refused and replay it in order. A push channel (T18A) goes inside `live()`: every screen that asks again on a timer asks through it, so one channel can replace the timers without a screen opening.
- **S0-D18. The first baseline is void.** A build of this session rewrote `.next` under the running base server (its chunks answered 400, the PIN pad never woke). The baseline was run again on the base commit `ae206d61` with nothing built beside it. The void run is kept in `proof/S0/contaminated-first-baseline/` with a README and is never cited.
- **S0-D19. Timers moved into `live()` are no longer re-aligned** on a new print or fire (BillSheet, OrderScreen): they tick every N s from mount. The minutes shown are computed from the server's times, so what shows is the same within one tick.
- **S0-D20. `NIMBUS_DIST_DIR`** lets a second build (the spike that serves the gallery) go beside the stack's without touching `.next` or `out/`.
- **S0-D21. The gallery is behind `NEXT_PUBLIC_KIT_GALLERY=1` at build time;** without it `/kit` renders the "no page here" state. A venue build never sets it.
- **S0-D22. The wall is laid out at the drawing's 1280 × 720 and zoomed to its box,** as the drawing zooms its kwall device; the wall tokens are the drawing's at 1280.
- **S0-D23. Each gallery part is checked on the screens it is made for.** A terminal part (the till bars, the touch and order heads, the middle and wide sheets, the tile walls) and the kitchen wall (a television) from 1024 wide; the laptop frame from 800; the phone tab bars and the bottom sheet up to 800. Below that the probes write "n/a, not its screen" (`e2e/s0/ranges.mjs`, shared by the real-case and keys probes). The waiter on a phone has the phone frame and the phone card, which are checked at every width.
- **S0-D24. A part gives way by a written order when its box is short,** and never by shrinking words: the touch head drops the station, then the role, then the line of context (`useShorten`); the wall's columns move a ticket from large to small, then into "and N more" (measured, not counted); the wall's Ready rail shows what fits and counts the rest (`useFitCount`); table cards, tiles and tickets grow for a long name instead of clipping it.
- **S0-D25. The gallery opens one part alone** (`/kit?only=<frame>&fit=1`): the frame is drawn into its own host at the window's size, the rest of the gallery is in the page but hidden. The probes open every frame this way, so each part is seen at each of the five widths.
- **S0-D26. A colour token never shares its name with a type token** (check-ui rule, seen red then green, `proof/S0/rule-names.txt`). Two had: `avatar` and `stage-wall-count`; Tailwind made one `text-kit-<name>` class that set both the letters' size and their colour, so the wall's lane count was painted in its own 22 % white ground. Grounds are now named `<name>-bg`.
- **S0-D27. The U0 parts that S1 replaces keep their shape on the new tokens.** The tile walls (wall-roomy, wall-compact) and the touch header are what today's waiter, cashier and supervisor terminals stand on; S1 replaces them with the stage floor and the drawn header, which S0 builds and checks against the drawing here. Re-drawing them in S0 would change today's screens twice. Their Blockers (the empty logo) are fixed; their look is carried to S1, named in "Left out".
- **S0-D28. A band on another waiter's table follows the drawing's CSS, not its picture.** app.css gives `.tbl.oth .bn` white at 14 % with light status ink (`#8FF0C4` ready, `#FFB3BF` late); the first reviewer compared it with a band on one's own table, because the drawing's waiter floor at that moment held no other waiter's table with a band.
- **S0-D29. Filter chips wrap; they never scroll sideways.** The drawing lets the phone's chips row scroll sideways; the real case (Done-when 1) and the shell's rule 10 forbid any sideways scroll, so the rule wins and the chips take a second row on a 360 or 390 phone.
- **S0-D30. The bars name today's routes.** The drawing's role map gives some roles other places (the chef: Tickets, Menu, Stock, Me; the manager: Stock for Approvals; the accountant: Prices, Money; the owner: Money, People, Business; the waiter: Bookings). Changing them means new routes and a new nav map, which changes what the screens do; S0 keeps today's places and words, on the new look, and lists the role map for S1.
- **S0-D31. The approved drawing wins over a skill's general value** where they differ on the same part: the laptop field is 52 px (the drawing's `.fld input`), not the kit skill's 44.
- **S0-D32. Part 8 mends colour, not layout.** The prompt asks to mend what the new colours broke. A fault whose cause is a page's own size, spacing or structure, unchanged by S0 (checked by diff), is listed for the page's rebuild and not reshaped here: reshaping today's pages in S0 would change them twice, the reason of S0-D27. What was diffed against 1838d639: `components/manager/chrome` (no change), `components/ui` (one change: the secondary button's colours, fd508430, no size), `globals.css` and `tailwind.config.ts`. The root font size is multiplied by `--kit-text-scale`, which is 1 unless the person picks a bigger text size, and the font is the same. The one size change that reaches those pages is `tabular-nums` on the body (part 2): digits of equal width, a fraction wider than Inter's proportional ones. No base picture of those pages at 390 exists (`git ls-tree 1838d639 reports/proof` holds T8's floor and pay only), so "crowded before" is read from the code, not a picture [code].
- **S0-D33. A kit part says what it stands on** where its look depends on the ground: `Chip ground="card"` and `Field ground="page"`. The defaults are the drawing's (a chip on the page, a field in a card), so every gallery part and every proof taken on it is unchanged.

## Left out, and why

What the data or the prompt does not allow yet is left out and listed here, never faked.

- **The screens' own content on the new frame** (S0-D27, for S1): the waiter's and manager's status headline ("Table 24 is late. Table 26 is ready."), the manager home's chart card and "Needs you" card, the floor's "Do now" list, the phone's ready strip, the chef's pass pill and lane filters, the "how long?" question on a ticket, change marks on a dish ("Now: Well done"), and a moved table ("Now table 3, was 1"). S0 draws the parts they are made from. Each screen composes them in S1 (reviews 2 and 3 found them absent from the gallery).
- **The U0 parts that S1 replaces** (S0-D27): the tile walls (wall-roomy, wall-compact) and the touch header keep their U0 shape on the new tokens. They score 14/24 and 16/24 on review 3, with S1 as their named rewrite.
- **The drawing's role map** (S0-D30): other places in the bars (the chef's Menu, Stock, Me; the manager's Stock; the accountant's Prices and Money; the owner's Money, People, Business; "Bookings" for the waiter). They need new routes and a new nav map, which change what screens do.
- **A line clamp with an ellipsis on long names** (S0-D24): the drawing clamps a long tab name to two lines. The kit grows the card, because nothing may be cut.
- **Chips that scroll sideways on a phone** (S0-D29): check:ui refuses a sideways scroll, so the chips wrap.
- **Tokens no CSS reads** (34 of 413, about 200 bytes gzipped): left in place. Some are shared conventions (the layer tokens), and the page is no heavier without removing them.
- **Old screens' own formatters** (S0-D10) and **bracket routes listed at build time** (S0-D16): as decided in parts 1 and 6.
- **The older manager and accounting pages at a 390 phone** (S0-D32): titles cut beside their chips, the filter field squeezed, tables running off the edge. Their layout was never built for a phone and S0 did not change it; S3 rebuilds them.
- **Older screens' own structure** (S0-D32): the accounting pages' title line and bordered cards, the "Filter by" field, the sign-in keypad's bordered keys and its branch box that shows an id. Carried to each screen's rebuild.

## Closing

Verdict: every Done-when line met or settled by a numbered decision; the gallery marked 4, 5 and 5 out of 10 by three fresh reviewers, as given, with S0F drafted as the rewrite.
Go back to: `1838d639` (the base); the last part commit before the report is b04b7cfc.
Attack first: (1) `lib/route-guard.tsx`, the one browser guard where the 84 guards now stand (S0-D15), on a slower line than the probe's;
(2) `lib/keep-place.ts`, Back by entry and by address, on a page that loads its list late;
(3) `lib/api/live.ts` and `apiRequest`, the two seams T18 will open (S0-D17);
(4) the `ground` props and the old `secondary` button on the 22 older files that use it (part 8);
(5) the role run's 17 `/kit` differences and its picture step, which skips access cards by their words.
You need to: read S0_REPORT.md and the three reviews, then merge s0/kit on your word; place reports/S0F_PROMPT_DRAFT.md in docs/prompts.
