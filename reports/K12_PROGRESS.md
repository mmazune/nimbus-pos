Skills loaded first: build-start (the house standards on this machine; `moses-build-standards` is not listed here, build-start carries its rules and Definition of Done). Of the four the next runs need, this machine lists only `ui-sources`; `anticipate-gaps`, `connected-systems` and `dashboard-craft` are not listed. Not listed here: moses-build-standards, anticipate-gaps, connected-systems, dashboard-craft.

# K12 progress

Model: Opus 5.5 (claude-opus-5-5). Branch `k12/deep-clean-1`, cut from `rebuild/main` at `c499b5c2`.

| Part | State | Last commit |
|---|---|---|
| 0 Tag + loadmaster | in progress | — |
| Read-back + baseline | not started | — |
| 1 Junk | not started | — |
| 2 check:repo | not started | — |
| 3 Memory | not started | — |
| Report + push | not started | — |

## Next
Commit `.loadmaster.toml`, install, take the baseline, write `reports/K12_READ_BACK.md`.

## Decisions taken
- D1. "The default e2e run" is the API e2e suite (`apps/api/test/jest-e2e.json`, loadmaster task `api-e2e`) on a throwaway database `k12_e2e` on 127.0.0.1:55432. The Playwright suites need a full web + API stack with demo logins and are not the default run.

## Left out and why
(none yet)
