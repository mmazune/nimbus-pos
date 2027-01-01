# S0: the kit, the look, and an app that opens without a server (web)

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `app-shell`, `app-kit`, `interaction-details`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md`, `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/S0_GAPS.md` before the first code) and `docs/skills/dashboard-craft/SKILL.md` (for the charts).
Model: Opus. Size: 5 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-s0`, branch `s0/kit`, cut from `rebuild/main`.
Ports: web 4300, API 5400. Databases: `nimbus_event_s0_…`. Redis: none.
**You run beside T16B.** It owns `apps/api/**` and `packages/**`; you own `apps/web/**`, `tools/check-ui.mjs` and its allow list, `tools/check-web-reach.*`, and your own files in `reports/**`. You need the API only to run it, as it stands on `rebuild/main`. Neither of you opens the other's files. One browser test, T12's voids CSV, fails between 05:00 and about 09:40 in the morning on today's demo venue (T21A-D32); T16B mends the loader. Run part E outside those hours and do not touch the test.
Ship policy: commit after every part, push only `s0/kit`, and only when `pnpm verify` and `verify:web` are green on that commit. You never merge into `rebuild/main`, and you never deploy.
You never touch: `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. **No new package.** What a screen does today stays; only how it looks and how it is fed may change.

**Before anything else:** the browser run on your own fresh database, as the baseline. Write the number down.

## Why

- "The drawings are okay. I just wanted it to feel more premium, especially the display screens. They're a bit too gray for my liking. Just make it feel visually striking, shows the points." (Moses, 1 Jan 2027.) The drawing was changed that night. The next morning he asked for both looks side by side, "whichever one wins is the one we go with": the colourful one won wherever people work with tables and tickets, the waiter's floor too, and white without grey won for the office (V3-112). The drawing carries the result; nothing about the look is open any more.
- "Whatever I see here will be identical to what will be programmed." (Moses, 28 Dec 2026.)
- About 60 screens are rebuilt after this run (S1, S2, S2B, S3, T22, T26). What is right here is right in all of them; what is missing here is made sixty times.

The real case, your first test, on the gallery page. Saturday 26 December, 20:12. A waiter's tablet, 800 wide, shows 7 tables of his, 21 free and the tables of the others; table 24 is late and 26 is ready, and anybody can say so from three steps away. The same part stands on a 390 phone and a 1920 till with nothing cut. The kitchen's television shows 16 tickets in four lanes. Then the same at 23:48, with 56 of 60 tables taken, 50 tabs and 62 tickets. Then the web server is switched off, and the app still opens.

## Read

`design/venue/index.html`: open it in a browser and use it as a person before you read a line of it. Then its source: `app.css` (the last block, "THE STAGE", and the three `:root` lines), `shell.css` (the tokens at the top), `charts.js`, `shell.js`, `right.js`, `board.js`, `floor.js`, `tables.js`. `design/venue/SCREENS.md`. `docs/direction/v3/13_WHOLE_APPLICATION.md` part 2: V3-51 to V3-53, V3-58, V3-60, V3-69 to V3-71, V3-82 to V3-87, V3-103 to V3-112. Where the drawing and a document disagree, the drawing wins and you say so in the report.

## What the planner saw (1 Jan 2027, on `fce0d76a`; check each)

- `components/kit` has 39 files and `styles/kit-tokens.css`; `check:ui` lets colours be born only there. Its ground is `#F2F3F7`, its tiles `#E4E6F1`: the grey he does not like.
- 84 files use `getServerSideProps`, 123 pages, no page under `pages/api`, 8 pages with a name in square brackets. So no page opens without the web server today.
- 4 files call `fetch` and 34 files ask again on a timer (`refetchInterval`). Nothing listens (`EventSource`: none).
- `NEXT_PUBLIC_API_BASE_URL` is baked in when the app is built: one build, one server.

## Parts

**1. The look.** Two grounds. **The stage** (navy) is where people work with tables and tickets: the floor, the tabs, the kitchen, the bar, the walls. **The page** (near white, blue) is where people read and write: orders, bills, tills, the office. On the stage colour means something to do: green ready or free, blue yours or new, yellow soon, red late, purple an allergy. Orange is "now" and nothing else. Take the values from the drawing into `kit-tokens.css`, under names that say what they are for. **Nothing is grey:** `check:ui` gets a rule that fails on a token whose red, green and blue lie within 8 of each other, white and the scrim apart; see it red once. Every pair of text and ground is measured: 4.5 to 1, 3 to 1 for letters of 24 and more.

**2. Letters, numbers, words.** The sizes of the drawing and no others. Figures of equal width in columns. A setting for larger text (three steps) that holds on every part. All words in one file for each language, English first; a part never carries a word of its own. Dates, hours and money have one function each.

**3. The frame.** One page that grows with the screen and fills it, measured on the box it stands in and not on the window. The menu at the foot where people tap and at the top where they sit at a computer, by the machine's own setting, not by its width. The head with what matters in one sentence. The panel: at the right on a laptop, a page of its own on a phone. **Back finds the same line again, as many steps as the person took.** A strip for what somebody asked. Loading, empty, could not load, no internet, this machine alone: one part each, with words.

**4. The stage parts.** The table card with its band, in every state of the drawing; the floor that scrolls, with its jumps and counts; the tab; the ticket, large and small; the board with lanes; the wall with the number pad, Ready and Served. Late is worked out by one function that takes minutes, not by the part. They take plain data and call back: no part calls the API.

**5. The page parts.** Lead card, tile, needs-you, rows, table with its columns that leave one by one (the whole row is the thing pressed, 44 px high; in the drawing the link inside it is only 20, GAPS G9-25), tick box and the tick list of "What each role may do", form fields, the 12 filled and quiet buttons, toast, and the charts of `charts.js` as parts: columns, line, split, waffle, heat, bridge, each with its table beside it and a sentence for a reader who cannot see it.

**6. It opens without a server.** The app becomes plain files (`output: 'export'`). The 84 guards move into one place in the browser; no page shows, even for a moment, what its person may not see, and the API refuses as before. Which server it talks to is read while it runs, from one small file beside the app and from the machine's own setting. **One function for every write, one for every live line**; the 34 timers go through the second one, and its inside may change later without opening a screen. A check fails when a page asks for a server again, when `fetch` stands anywhere else, or when a timer stands in a screen.

**7. The gallery.** `/kit`: every part in every state, with the longest name and the largest sum, on both grounds, in three text sizes, at 360, 390, 800, 1366, 1920. Beside each part its picture out of the drawing, taken by your script from `design/venue/index.html`, and the difference in pixels of place, size and colour. Behind a setting, never on in a venue.

**8. Today's screens stand on the new tokens.** They are rebuilt later, but nobody may find a page between two looks: walk all of them as each of the 17 roles, on a phone and a laptop, and mend what the new colours broke. What a button does does not change.

## Not in it

Any screen of S1 to S3. A service worker, a store on the machine, a waiting list (T18A, T18B): you leave their place ready in the two functions and say how. Sound. Dark and light to choose. Other languages than English, beyond their place.

## Done when

1. The real case passes on the gallery in both houses, 20:12 and 23:48: nothing cut, no text on text, no sideways scroll, at the five widths and in three text sizes.
2. Each part against the drawing: place and size within 2 pixels, colour equal. The list of what differs, with the reason, is in the report.
3. The rule against grey, the rule against a server page, the rule for `fetch` and for timers: each seen red on a planted fault, and green after.
4. Every pair of text and ground measured by a script; the lowest value is in the report.
5. With the web server stopped, the built files open from a plain folder server, a person signs in against the API, and the floor shows. With the address in the small file changed, the same build talks to another API.
6. For each of the 17 roles: every address opens what it opened before, or refuses as before. No page flashes what its person may not see: a test with a slowed connection.
7. Back: ten steps in and ten steps out, each at the line where it was left.
8. Keyboard: every part reached and used with the keys, and seen where it is. A reader for the blind names each.
9. Sizes: the first page of a waiter on a cheap Android phone over slow 4G, before and after. It may not be heavier than before.
10. The browser run is at least the baseline; `pnpm verify` and `verify:web` green.
11. A fresh session that built none of it opens the gallery beside the drawing and marks it out of 10, with every fault it finds. Faults are closed, and the mark is reported as given.

## Report

`reports/S0_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
