Skills loaded first: build-start, app-shell, app-kit, interaction-details, slow-qa, pipeline (the prompt's line), then draw-first and dataviz (named by the build-start hook and by rule 8 for charts); read as files: docs/skills/connected-systems, docs/skills/anticipate-gaps (small mode), docs/skills/dashboard-craft. Not listed here: none missing. Model: Opus 5.5 (claude-opus-5-5).

# S0 progress: the kit, the look, and an app that opens without a server

Folder `~/Code/nimbus-s0`, branch `s0/kit`, cut from `rebuild/main` at `1838d639`. Ports web 4300, API 5400, databases `nimbus_event_s0_*`.

## Where it stands

| Part | State | Last commit | Proof |
|---|---|---|---|
| Preflight: install, db-generate, api-build, web-rebuild on :4300 | done | (none yet) | loadmaster #25235, #25238, #25240 |
| Baseline browser run (suites A to E, fresh venues) | running | | `reports/proof/S0/baseline/suites/` |
| "Before" role matrix (17 roles x every address) and the waiter's weight | queued behind the baseline | | `reports/proof/S0/matrix-before.tsv`, `weight-before.txt` |
| Read-back, gaps grid | writing | | `reports/S0_READ_BACK.md`, `reports/S0_GAPS.md` |
| 1 The look | todo | | |
| 2 Letters, numbers, words | todo | | |
| 3 The frame | todo | | |
| 4 The stage parts | todo | | |
| 5 The page parts | todo | | |
| 6 It opens without a server | todo (spiked first, advisor) | | |
| 7 The gallery | todo | | |
| 8 Today's screens on the new tokens | todo | | |

## Next
Finish the read-back and the gaps grid; spike `output: 'export'` on a scratch copy of the build once the baseline and the before matrix have finished (no web build before then: the old build on :4300 is the only "before").

## Decisions taken
(numbered in `reports/S0_REPORT.md` as D1 onward; listed here as they are taken)

## Left out, and why
(none yet)
