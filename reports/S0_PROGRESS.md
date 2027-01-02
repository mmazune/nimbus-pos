Skills loaded first: build-start, app-shell, app-kit, interaction-details, slow-qa, pipeline (the prompt's line), then draw-first and dataviz (named by the build-start hook and by rule 8 for charts); read as files: docs/skills/connected-systems, docs/skills/anticipate-gaps (small mode), docs/skills/dashboard-craft. Not listed here: none missing. Model: Opus 5.5 (claude-opus-5-5).

# S0 progress: the kit, the look, and an app that opens without a server

Folder `~/Code/nimbus-s0`, branch `s0/kit`, cut from `rebuild/main` at `1838d639`. Ports web 4300, API 5400, databases `nimbus_event_s0_*`.

## Where it stands

| Part | State | Commit | Proof |
|---|---|---|---|
| Read-back, gaps grid, the before probe | done | ae206d61 | `S0_READ_BACK.md`, `S0_GAPS.md` |
| Baseline browser run, on the base commit with nothing built beside it (S0-D18) | done: 136 passed, 1 failed (t8/pay at 390, an API 500), 12 skipped | e33c0931 | `proof/S0/baseline/suites/` |
| Before: 17 roles x 122 addresses; the waiter's weight | done | e33c0931 | `proof/S0/matrix-before-*.tsv`, `weight-before.txt` |
| 1 The look | done | 96581f0d | `proof/S0/rule-grey.txt` |
| 2 Letters, numbers, words | done | cb80a7ff | `proof/S0/rule-words-format.txt` |
| 3 The frame, 4 the stage parts | done | 04ca4114 | gallery |
| 5 The page parts | done | 1996971a | gallery |
| 6 It opens without a server | done; the after proof runs on the stack | 9f0c0388, 0cf1af39 | `proof/S0/rule-plain.txt`; `plain-open.txt` (after) |
| 7 The gallery: the real case | done: 582 looks, 72,210 lines, 0 faults | 079801ea | `proof/S0/gallery-case-all.txt` |
| 7 The gallery against the drawing | 18 pairs measured; differences listed with reasons in the report | this part | `proof/S0/drawing-vs-kit-*.tsv` |
| Keys and a screen reader (Done-when 8) | done: 1,958 controls, 0 faults | this part | `proof/S0/keys-first.txt` |
| After on ecee84b8: role matrix, plain folder, weight, Back walk | done: 2,074 rows, 17 differ (all /kit); 27 checks, 0 failures; 305,966 bytes (before 306,763); 20 steps, 0 out of place | d881796a, 05ec596f, ecee84b8 | `proof/S0/matrix-after-*.tsv`, `plain-open.txt`, `weight-final.txt`, `back-walk-after.txt` |
| After: browser suites | done on 1f2bc6ef: 137 passed, 0 failed, 12 skipped (baseline 136, 1, 12); two faults found on the way and mended | 0c2fda9e, 1f2bc6ef | `proof/S0/after/suites/` |
| verify, verify:web | green on b04b7cfc (ccr ci, 5 steps; loadmaster web-verify 25704) | b04b7cfc | `ccr ci` |
| 8 Today's screens on the new tokens (17 roles, phone and laptop) | done: 95 pages, 190 pictures, six fresh reviewers; colour faults mended, layout carried (S0-D32) | fd508430, ecee84b8, 069f1471 | report, part 8 |
| Fresh review 1 (Done-when 11) | given: 4 out of 10, 38 faults; each closed or decided | this part | `S0_REVIEW_1.md` |
| Fresh reviews 2 and 3 | given: 5 and 5 out of 10; faults closed or decided; three rounds is the cap | 9433f3d6 to c5cbc96d | `S0_REVIEW_2.md`, `S0_REVIEW_3.md` |

## Next
Done: the report is written; the qa file, `ccr ci` on the report commit and the push of s0/kit close the run.

## Decisions taken
S0-D1 to S0-D9 are in the read-back; S0-D10 onward are in `reports/S0_REPORT.md`.

## Left out, and why
Listed in `reports/S0_REPORT.md`.
