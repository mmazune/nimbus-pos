Skills loaded first: build-start, app-shell, app-kit, interaction-details, data-money, slow-qa (all from ~/.claude-x5/skills, loaded before any code was opened); anticipate-gaps and connected-systems read as files (`git show rebuild/main:docs/skills/...`). Not listed here: none missing.

# T14 progress: screens final

Branch `t14/screens-final` (from `t11/touch-2` 53d4bf6d; t12 96326de2 and t13 a94ea307 verified before the merge).
Ports: web 3100, API 4100, Redis 6300 (not started unless needed). Databases `nimbus_event_t14_*` / `nimbus_event_t8_*` (the loader refuses other names).

## State

| Phase | Status | Last commit |
|---|---|---|
| 1 One branch that works | in progress | 1c50faaa |
| 2 Asking for permission | not started | |
| 3 Printing | not started | |
| 4 A dropped connection | not started | |
| 5 Every screen to the mark | not started | |
| 6 A whole night at Tapas Downtown | not started | |

Next: build API and web on 4100/3100, run every earlier browser suite against T13's API.

## Merges

1. `t12/back-office-2`: conflicts `.loadmaster.toml` (every task kept; `web-verify`, `web-eslint` were identical on both sides, one copy) and `design/screens/SCREENS-2.md` (six Store rows: T11's look-round status kept, further along than T12's T8 status).
2. `t13/engines-4`: clean.
3. `rebuild/main` (K12 clean-up): six files our side deleted stay deleted (two manager-staff e2e specs, manager-b3/b4 assertions, ManagerDashboardCharts, ManagerReadinessCard); ManagerSettingsScreen, ManagerSettingsSectionCard, ManagerEmployeeStatusAction: our side; `package.json` keeps `verify:web` and `check:repo`; `.loadmaster.toml` every task (K12's plain `web-build` keeps the name, T12's renamed `web-build-4200`).
4. Proof PNGs untracked (kept on disk), T13 2.1 MB baseline log removed; `check:repo` green (2871 files).

## Decisions taken

(numbered in the report)

## Left out

(listed in the report)
