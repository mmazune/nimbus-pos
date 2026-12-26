Skills loaded first: build-start. Not listed here: moses-build-standards (build-start, the house entry skill on this machine, was loaded in its place), anticipate-gaps, connected-systems, dashboard-craft. Listed: ui-sources (not needed: no outside part is taken).

# K12 progress

Model: Opus 5.5 (claude-opus-5-5). Branch `k12/deep-clean-1`, cut from `rebuild/main` at `c499b5c2`.

| Part | State | Last commit |
|---|---|---|
| 0 Tag + loadmaster | done | 495be245 |
| 1 Junk (1.1 to 1.5) | done | c68a1fd4 |
| Read-back + baseline | done | (this commit) |
| 2 check:repo | written, green proof after part 3 | — |
| 3 Memory | not started | — |
| Gates, report, push | not started | — |

## Next
Commit check:repo (part 2), then part 3: move the Odoo pictures, remove ai/ postman/ docs/event, packs, guides, prompts; new CLAUDE.md; README/ROADMAP; direction pointers; comment sweep once the baseline e2e is done (it is).

## Decisions taken
- D1. "The default e2e run" is the API e2e suite (`apps/api/test/jest-e2e.json`, loadmaster `api-e2e`) on a throwaway database. Playwright needs a full stack with demo logins and is not the default run.
- D2. `nimbus-pg` did not exist on this Mac (LOCAL-RUN says `docker start nimbus-pg`). Created it as described there: `postgres:16-alpine`, `127.0.0.1:55432`, trust auth. Left running for the other sessions; only `k12_*` databases are dropped at the end.
- D3. One push at the end, of `k12/deep-clean-1` only (the prompt's ship policy; the router caps a branch at one push an hour). The tag stays local.

## Left out and why
(none yet)
