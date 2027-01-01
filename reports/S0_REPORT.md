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
| (filled at the end) | |

## Done when, line by line

PENDING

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

## Left out, and why

PENDING
