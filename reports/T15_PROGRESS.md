Skills loaded first: build-start, data-money, pipeline, slow-qa (loaded with the Skill tool before any code was opened); docs/skills/anticipate-gaps/SKILL.md and docs/skills/connected-systems/SKILL.md read as files. Not listed here: none missing.

# T15 progress (engines final: the four gaps, R29, the reach register, secrets and reset tokens, ready to deploy, the final engine run)

Branch `t15/engines-final`, cut from `t13/engines-4` (`a94ea307`), `rebuild/main` (`3c9b026f`) merged in.
Folder `~/Code/nimbus-t15`. API port 4300, Redis `redis-t15` on 6301 (only if needed). Databases `nimbus_event_t15_*`.
Rules: `rebuild/main:docs/prompts/{T15-engines-final,LONG-RUN-RULES,LOCAL-RUN}.md`.

Preflight [live, 26 Dec 2026]: `t11/touch-2` 53d4bf6d, `t12/back-office-2` 96326de2, `t13/engines-4` a94ea307 — all match.
RF review (`rf/final-review:docs/reviews/final-review.md`): not there yet at phase 1 start.

| phase | state | last commit |
|---|---|---|
| 0 merge rebuild/main, proof pictures out of git | done; `.loadmaster.toml` conflict kept both sides; check:repo green (2097 files) | `625c851c` |
| 1 four gaps + R29 | in progress | |
| 2 reach register | todo | |
| 2b secrets and reset tokens | todo | |
| 3 ready to deploy | todo | |
| 4 final engine run | todo | |

## Next
Phase 1.

## Decisions taken
- D1 Throwaway databases are `nimbus_event_t15_<x>` (`tools/t15-fresh-db.sh`, a copy of T13's with `--empty` for restore drills).

## Left out
