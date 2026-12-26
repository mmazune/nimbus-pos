Skills loaded first: build-start, data-money, slow-qa (Skill tool, before any code was opened); connected-systems and anticipate-gaps read as files from rebuild/main (`docs/skills/…`). Not listed here: none missing.

# RF progress — the second reader (branch `rf/final-review`)

Folder `~/Code/nimbus-rf`. Ports web 3200 / API 4200, Redis 6302 (`redis-rf`). Databases `nimbus_event_rf_<x>` on 127.0.0.1:55432.

## State

- Started 26 Dec 2026 16:45 EAT. SHAs checked: t11/touch-2 53d4bf6d, t12/back-office-2 96326de2, t13/engines-4 a94ea307 (all match).
- Merges: t11/touch-2 (clean) → t12/back-office-2 (`.loadmaster.toml`, `SCREENS-2.md` settled) → rebuild/main (`a19bc170`: deleted files stay deleted, three back-office files ours, package.json both scripts, loadmaster every task).
- Proof pictures out of git: `63f7fa41`. `check:repo` green (2871 files) [live].
- **Last merge commit: `a19bc170`** (the base for Done-when 4's `git diff --stat`).

## Steps

| step | state |
|---|---|
| 1. first review pushed within 90 min | in progress |
| 2. second read of T9 and T13 | reading (four read-only reviewers) |
| 3. probes | not started |
| 4. screens' money work, decisions 32 and 35 | reading |
| 5. findings written with owner track | — |

## Decisions taken

- RF-D1. Databases are named `nimbus_event_rf_<x>`: the e2e guard (`apps/api/test/support/event-db-guard.ts`) refuses any name not starting `nimbus_event_`; the track sits inside the name, as T13 did (D0).
- RF-D2. `.loadmaster.toml` keeps one copy of a task both sides define with the same command (T11/T12 `web-verify`, `web-eslint`); where the commands differ (K12's plain `web-build` vs T12's pointed at API :4200), T12's is kept because :4200 is this track's API port. TOML does not allow a key twice.
- RF-D3. `SCREENS-2.md`: in the two conflicting blocks every row was in both sides; T11's status ("built (T11 look rounds)", 19–21/24) is further along than T12's ("built (T8)", 18–20/24), so T11's rows were kept.

## Next

Write and push v1 of `docs/reviews/final-review.md`; stand up `nimbus_event_rf_a`; write probes `apps/api/test/rf-*.e2e-spec.ts`.
