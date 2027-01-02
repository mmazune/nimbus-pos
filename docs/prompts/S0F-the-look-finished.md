# S0F: the look, finished, before the screens copy it (browser)

MODEL: Opus. Size: 2 normal prompts, one session.
SKILLS: `build-start`, `draw-first`, `app-shell`, `app-kit`, `interaction-details`, `slow-qa`. Load them before you open any code (rule 8).

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.

## Defaults

- Folder `~/Code/nimbus-s0f`, branch `s0f/kit`, cut from `rebuild/main` after T16B and S0 were merged.
- Ports: web 4300, API 5400. Databases: `nimbus_event_s0f_…`, throwaway and local only, dropped at the end. Redis: none.
- Checks through `loadmaster`. Work to the end without asking: where this prompt is silent, take the smallest choice that can be undone and write it under "Decisions taken".
- **Beside you:** T16BF, which owns `apps/api/**` and `packages/**`.
- You own `apps/web/**` and your own files in `reports/**`.
- You never touch `apps/api/**`, `packages/**`, `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. No new package.

## Who rules

1. Moses. Only he merges, deploys, pushes to `rebuild/main` or `main`, gives a role a right, or sends anything to a real person. Never the shared Neon database, never a `.env*` file, never a person's PIN.
2. Then this prompt, then the newest rulings in `13_WHOLE_APPLICATION.md`, then the older ones. Where the code and a document differ, the code says what is; write the difference down.

## Ship policy

Commit after every part. Push only `s0f/kit`, and only when `verify:web` is green on that commit. You never merge and you never deploy.

**Before anything else:** `test -f reports/S0_REPORT.md`, `test -f reports/T16B_REPORT.md`, and S0's four gallery probes green on your folder as you found it. Then a first mark: Build the gallery, take fresh pictures of each frame in its own range and of the drawing's screens, and give them to a fresh reader who built none of it, with the rubric. Write down every group's mark. This tells you what S0's last fixes were worth.

## Why

- Fresh readers marked S0's gallery 4, 5 and 5 of 10. The gate is 9, or Moses's own yes (`11_RUN_ORDER.md`). S1, S2 and S3 build about 70 screens out of this kit. What is wrong here is wrong 70 times.
- S0 worked well underneath: the app opens with no server, keeps your place, and writes and listens in one way. The marks fell on what a person sees: the heads have no headline, and the frames are filled with a plain list where the drawing has a page.
- T16B handed on two red browser tests. The planner found both causes. One is a real fault in every button that saves.

The real case. Esther opens her laptop at 20:12: one sentence says how the night is going, beside it stands the chart, under it what needs her. Samuel's phone says in one sentence what waits for him, and his search and his name are where the drawing has them. The Kampala Rugby Supporters' tab has the same size as its neighbours, and a press shows the whole name. Esther opens a dish on a slow evening and presses "Mark sold out" the moment she sees the button: within two seconds the screen says it is sold out.

## Read

`reports/S0_REVIEW_3.md` and `reports/S0_REPORT.md` (the decisions S0-D24 to S0-D32). `design/venue/`: `SCREENS.md`, and the drawing itself as Esther, Samuel, Mercy and Okello. `GAPS.md`, "Found by reading S0" (G9-51 to G9-54). V3-107, V3-112, V3-114.

## What the planner saw (2 Jan 2027, both branches merged; check each)

- **D30 is a fault in the app, older than T16B.** `MenuItemScreen.tsx` shows "Mark sold out" before `/api/menu/workspace` has answered. Press it then, and the refresh after the save joins the old question that is still on its way: the old answer comes in and stays until the next refresh. With that answer held back two seconds the button changed after 33.2 seconds; without, after 1.1. The save itself was right each time. Dishes that are tracked make the answer slower, so T16B's demo showed it. `useBoWrite` in `lib/backoffice/api.ts` is behind every save of the office.
- **D31 is a fault in the test.** `e2e/t1/reservations.spec.ts` books one guest 90 minutes ahead and one 120 minutes ahead. Between 03:00 and 03:30 in Kampala the first falls before 05:00 and the second after it, so the second is rightly on the next day's list.
- `frame-manager-laptop` opens as the title "Today", two pills, one button "Details" and a list of tables. The drawing has the sentence, the chart card and "Needs you". Its bar reads Today, Floor, Stock, Reports, More; the gallery's reads Approvals where the drawing has Stock. The drawing's sentence stands on the light ground, not in the navy bar.
- S0's fixes after the third review were never marked by a fresh reader.

## Parts

**1. What saves, shows.**
- a. After a save, every question of the same subject that is still on its way is dropped before it is asked again, in `useBoWrite` and in every other place that writes. A button whose word depends on a state is not shown as if the state were known: it waits in its own size. Red first: a test that holds the answer back two seconds. T10's test stays as it is and turns green.
- b. T1's booking test takes both times inside the same business day, at any hour it is started. Prove it with the clock at 02:50, 03:15, 04:50 and 05:10.
- c. Keeping your place does not read every element's scroll at each frame (the cheap Android tablets), and does not give up after 3 seconds while the page is still loading. A `nimbus.json` that failed to load once is asked for again.
- d. A price that waits for the owner is said on the dish: "45,000 waits for Naomi. Until then 21,000." T16BF sends `priceWaits: { price, from, waitsFor } | null` beside the item (V3-114). Build it against a made-up answer, and show nothing when the field is not there.

**2. The heads and the home.** The manager's laptop and phone: the sentence, the chart card, "Needs you", as parts that S3 puts on real figures. The waiter's phone and tablet: the sentence, the logo, the search, the name with the lock, as parts S1 uses. The new band takes the same sentence. Nothing in a frame is a list of tables unless the drawing has one there. This replaces S0-D27 for the heads and the home.

**3. The tiles.** A long name stands on two lines at most and ends in "…"; all tiles of a row keep one size; a press, a long press or the keyboard shows the whole name. The accepted drawing wins over S0-D24. Then the chips of the floor, the wait bars and the gaps in the table of S0's draft (`reports/S0F_PROMPT_DRAFT.md`).

**4. The states, and the old parts.** Loading is the page's own shape, in its final size, with no jump when it fills. Empty, no right, no network and failed each say what happened and the one thing to do. The tile walls (`wall-roomy`, `wall-compact`) and the touch header are U0's, and today's waiter, cashier and supervisor still stand on them until S1. Do not redraw them. They move to the end of the gallery under "Old, replaced in S1" and do not count in the mark.

**5. Mark again.** A new fresh reader for what changed. At most three rounds in this run. Then make one page, `reports/S0F_LOOK.html`, with every frame beside its drawing, its mark and the one thing still wrong with it, that opens from the disk with a double click. That page is what Moses says yes or no to.

## Not in it

Any real screen (S1, S2, S3). Real figures on the home. Anything on the server.

## Done when

1. Every group but the old parts has 20 of 24 or more with no zero, from a fresh reader, and the whole has 9 of 10. If it does not after three rounds, say the mark as it was given and hand Moses the page: his own yes opens the gate, nobody else's.
2. The sold-out button is right within two seconds with the answer held back two seconds, seen red first. The same test passes for three other saves of the office.
3. T1's booking test passes at the four times of part 1b.
4. S0's real case, keys, contrast and drawing probes are green on the last gallery, with the commands of `reports/S0_REPORT.md`.
5. The browser run 137 of 137 with T16B's demo, started once in the day and once between 03:00 and 03:30 Kampala time (the clock may be set).
6. The app weighs no more than S0's last build plus 5 %. `verify:web` green.

## Report

`reports/S0F_REPORT.md`: every line of "Done when" with its proof, the decisions taken, the commit to go back to, and the five places a second reader should attack first. Then print this block, ten lines at most, and STOP:

```
Verdict: …
Go back to: …
Attack first: …
You need to: open reports/S0F_LOOK.html and say yes or no
PROMPT S0F
RESULT done | partly | stopped
TESTS pass | fail
QUESTION none | …
```
