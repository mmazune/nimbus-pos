# S0F: the kit's screens under the pass mark, re-scored and rewritten (draft for Moses to place)

Model: Opus. Skills: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa.
Folder and branch: a worktree on `s0f/kit` cut from `s0/kit` once S0 is merged (or from `rebuild/main` after the merge). Ports: web 4300, API 5400, no Redis. Databases `nimbus_event_s0f_*`.
Written by the S0 session as slow-qa's named rewrite for the frame groups that stayed under 20/24 when S0 reached its cap of three review rounds. It lives in `reports/` because S0 may not write under `docs/prompts/`. Move it there, or fold its parts into S1, as you decide.

## Why

S0's third fresh review (`reports/S0_REVIEW_3.md`) scored each gallery group out of 24. The pass mark is 20 with no zero.

These met it:
- case-board laptop (20);
- case-wall (20);
- page-parts laptop (21);
- the bottom sheet (20).

These did not:

| Group | Phone | Laptop | What held it down |
|---|---|---|---|
| frame-manager-laptop | (10, out of range) | 12 | The body is not the manager home of the drawing. S0-D27 leaves it to S1. |
| frame-waiter | 15 | 14 | No status headline; a plain title (S0-D27). |
| wall-roomy, wall-compact | | 14 | The U0 tile walls (S0-D27). |
| band, order-header, touch-header | 16 | 16 | A plain title, not the status headline; the U0 touch header. |
| stage-tables | 16 | 17 | A long tab name grows its tile (S0-D24); "Tab / 203" split, since fixed; the band gap. |
| frame-states | 17 | 16 | Lone words and the tick on the empty state, since fixed; no skeleton. |
| stage-tickets | 19 | 17 | No wait bar and the late words on samples, since fixed; the note placement, since fixed. |
| case-floor | 18 | 19 | Chips wrap 3 + 2 (S0-D29); uneven chip widths. |
| page-parts | 18 | | The "861K" label position; the 2 + 1 figures. |
| sheets: middle and wide (phone) | 8 | 19 | Words cut at 390, out of range; fixed anyway in c5cbc96d. |
| sheet-side | 18 | 18 | A sliver at the corner; the scrim. |
| bars, tabbars | 19 | 19 | Nits. |

The fixes made after review 3 (c5cbc96d, d50883ad) were never scored by a fresh reader: the cap was reached.

## Parts

1. **Re-score first.** Build the gallery, take fresh pictures of every frame at 1366 and 390 (and the drawing's screens), and give them to a fresh Opus reviewer with the rubric. Record every group's score. Stop after this part if every group is 20 or more.
2. **Rewrite the two lowest groups** (today: frame-manager-laptop and frame-waiter). Draw the home body from the drawing (headline, chart card, "Needs you"; the waiter's headline, search, name with lock) as S1 parts, and show them in the frame. This is the part S0-D27 carried.
3. **The stage-tables and band group:** decide with Moses whether a long name may clamp to two lines with the full name on press (the drawing), or keeps growing (S0-D24). Then the band's headline sentence.
4. **The states group:** the skeleton in the final layout for each frame state (app-kit rule 12).
5. **Re-score** the groups changed, with a new fresh reviewer.

## Done when

- Every group scores 20/24 or more with no zero on a fresh review, or has its own named rewrite.
- The real case, keys, contrast and drawing probes of S0 are green on the final gallery (the same commands as `reports/S0_REPORT.md`).
- The browser suites stay at or above S0's run.

## Report

`reports/S0F_REPORT.md`. Its first line states the model. It closes with a block of at most ten lines ending "You need to: …".
