Model: Opus 5.5 (claude-opus-5-5).

# S0 read-back: the kit, the look, and an app that opens without a server

Branch `s0/kit`, cut from `rebuild/main` at `1838d639` (T21A merged). Web 4300, API 5400, databases `nimbus_event_s0_*`, no Redis. I own `apps/web/**`, `tools/check-ui.mjs` and its allow list, `tools/check-web-reach.*`, and my own `reports/**`. T16B owns `apps/api/**` and `packages/**`, and I open neither.

## What the planner saw, checked on `1838d639`

| Planner's line | What I found | How |
|---|---|---|
| `components/kit` 39 files and `styles/kit-tokens.css`; ground `#F2F3F7`, tiles `#E4E6F1` | 39 files (30 entries, with `laptop/`). `--kit-color-canvas: #F2F3F7` and `--kit-color-tonal: #E4E6F1` | `find src/components/kit -type f`, the tokens file |
| 84 files use `getServerSideProps`, 123 pages, none under `pages/api`, 8 with square brackets | 84, 123, 0, 8. **Of the 84, 73 return `{ props: {} }` and guard nothing.** They only stop the page being built ahead. The rest are 8 redirects (3 carry a query) and the gallery's flag. The real guards already run in the browser: one `*SessionGuard` per area | grep |
| 4 files call `fetch`, 34 ask again on a timer, no `EventSource` | 4 files (`client.ts`, and three file downloads: `printing.ts`, `backoffice/reports.ts`, `manager/reports-api.ts`), 34, 0 | grep (`refetch(` kept out of the count) |
| `NEXT_PUBLIC_API_BASE_URL` baked in | Read once, in `client.ts:63`. Three files import the constant `API_BASE_URL` | grep |

Today's screens take every colour through CSS variables: 38 hex values in `globals.css` (`--color-*`) and `kit-tokens.css` (`--kit-color-*`). No Tailwind palette class (`bg-gray-*` …) is used anywhere. Re-pointing the variables therefore moves every old screen at once (part 8).

## What I will build, in my own words

1. **The look.** Two grounds as tokens named for what they are for: the stage (navy; floor, tabs, kitchen, bar, walls) and the page (near white, blue; orders, bills, tills, office). Values are taken from `design/venue/app.css`: the three `:root` lines and the block "THE STAGE". Status colours mean one thing each: green ready or free, blue yours or new, yellow soon, red late, purple allergy, orange now. `check:ui` gets a rule against grey tokens, seen red once. A script measures every text and ground pair.
2. **Letters, numbers, words.** The type sizes of the drawing, tabular figures in columns, three text sizes (1, 1.12, 1.25 as in the drawing's `LET`), all words of the parts in `src/words/en.ts`, and one function each for dates, hours and money.
3. **The frame.** One page sized by its own box (container queries and a `ResizeObserver`, never the window), the menu at the foot or the top by `pointer`/`hover`, a one-sentence head, a right panel that becomes its own page on a phone, Back that restores the line, a strip for asks, and one part each for loading, empty, could not load, no internet and alone.
4. **The stage parts.** Table card with band, floor with jumps and counts, tab, ticket (large, small), board with lanes, wall with number pad, Ready and Served. One function `lateness(minutes, usualMinutes)`. Data in, callbacks out: no part calls the API.
5. **The page parts.** Lead card, tile, needs-you, rows, table whose columns leave one by one (the whole row pressed, 44 px), tick box and the "What each role may do" list, fields, the 12 filled and quiet buttons, toast, and the six charts of `charts.js` (columns, line, split, waffle, heat, bridge), each with its table and a sentence.
6. **Opens without a server.** `output: 'export'`; the 84 `getServerSideProps` go; one route guard in the browser reads one registry; the server address is read at run time from `/nimbus.json` beside the app and from the machine's own setting; `send()` for every write and `useLive()` for every live line (the 34 timers go through it); a check fails on a server page, on `fetch` outside `client.ts`, on a timer in a screen.
7. **The gallery** `/kit`: every part in every state, long names and large sums, both grounds, three text sizes, five widths. Beside each part its picture cut out of the drawing by script, and the measured difference.
8. **Today's screens on the new tokens.** Walk every address as each of the 17 roles, phone and laptop, and mend what the colours broke. Behaviour unchanged.

## Decisions taken before code (S0-D1 to S0-D9)

- **S0-D1. One set of colour tokens, named by purpose.** The new names are `--kit-color-stage-*`, `--kit-color-page-*` and `--kit-color-state-*` (ready, free, mine, soon, late, allergy, now). The old names (`--kit-color-canvas`, `-tonal`, `-field`, `-line`, `-muted` …) stay, but each now points at a new value, so the 39 kit files move with no edit. Colours are still born only in `kit-tokens.css`.
- **S0-D2. What "grey" means for the check.** A colour token whose red, green and blue all lie within 8 of each other. White (`#FFFFFF`) and the scrim are the only exceptions, as the prompt says. The rule reads `kit-tokens.css` and `globals.css`, the two files colours may be born in.
- **S0-D3. The server address at run time.** `/nimbus.json` beside the built files holds `{ "api": "<address>" }`. The machine's own setting, `localStorage["nimbus.api"]`, wins over it. With neither, the app's own origin is used. The value is read once at start, before the first request. `NEXT_PUBLIC_API_BASE_URL` is no longer read.
- **S0-D4. Where the menu stands.** It follows the machine's own setting: `(hover: hover) and (pointer: fine)` puts it at the top, anything else at the foot. Width plays no part. The drawing's `TOPN` roles (manager, accountant, owner, auditor, store keeper, store manager, buyer) get the top on such a machine; everyone else keeps it at the foot.
- **S0-D5. Text size.** Three steps, 1, 1.12 and 1.25, from the drawing's `LET`. Each is kept on the machine (`nimbus.textSize`) and set as `data-text` on `<html>`. Kit type tokens multiply by `--kit-text-scale`.
- **S0-D6. Words.** `apps/web/src/words/en.ts` holds every word a kit part shows. Another language is a sibling file with the same keys (type-checked). The words of today's old screens are not moved in S0, because those screens are rebuilt in S1 to S3.
- **S0-D7. Formats.** `apps/web/src/lib/format.ts` has `money(amount, currency)` (exact: a Decimal string or integer, never a float), `hour(iso)` (24 h, Africa/Kampala) and `day(iso)` (`26 Dec 2026`). Kit parts call only these.
- **S0-D8. The gallery's setting.** `/kit` is built only when `NEXT_PUBLIC_KIT_GALLERY=1`. Otherwise the page renders "Not found" and its parts are not in the bundle. A venue build never sets it; the test build does (`e2e/t8/web.sh`, as today).
- **S0-D9. Order of work.** The advisor's order: capture the "before" (role matrix, weight, screenshots) while the untouched build still serves :4300, then spike part 6 on a scratch build, then commit parts 1 to 8 in the prompt's order, with the gallery growing in every commit so `check:reach` stays green.

## Open until the spike (settled there by a numbered decision)

- **The 8 pages with square brackets under `output: 'export'`.** A plain folder server cannot turn `/waiter/orders/abc` into `orders/[orderId].html`. The likely way is a `404.html` that hands the address to the browser's router; if that fails, the address becomes a query (`?orderId=`) with the old form redirected.
- **Clean addresses.** `trailingSlash` versus `.html`: whichever the plain folder server resolves to the right file without a rewrite.

## Done-when lines and how each will be proven

| # | Line | Proof planned |
|---|---|---|
| 1 | Real case on the gallery, 20:12 and 23:48, five widths, three sizes | A Playwright spec over `/kit?case=…`: no overflow, no clipped text, no text on text, `scrollWidth == clientWidth` |
| 2 | Each part against the drawing: 2 px and colour | A script cuts each part out of `design/venue/index.html` at zoom 1 and measures the kit part the same way; the table of differences is in the report |
| 3 | Four rules seen red then green | Planted faults and `proof/S0/rules-*.txt` |
| 4 | Every text and ground pair measured | `tools/` contrast script over the tokens and the rendered gallery; the lowest value in the report |
| 5 | No web server; another API by the small file | `out/` served by a plain `node:http` folder server, sign in, floor shows; edit `nimbus.json`, reload, the requests go to a second API |
| 6 | 17 roles: same address, same refusal; no flash | `e2e/s0/role-matrix.mjs` before and after, with a diff; a throttled test that watches every paint |
| 7 | Back ten in, ten out | A spec that walks ten steps and checks scroll and the focused line |
| 8 | Keyboard and screen reader | A spec that tabs through the gallery and reads accessible names |
| 9 | The waiter's first page, slow 4G, before and after | `weight-before.txt` and `weight-after.txt` |
| 10 | Browser run at least the baseline; verify and verify:web green | Suites A to E after, and the gates |
| 11 | Fresh reader marks the gallery beside the drawing | A subagent that built nothing; faults closed; the mark as given |
