Skills loaded first: build-start, data-money, slow-qa (Skill tool, before any code was opened); connected-systems and anticipate-gaps read as files from rebuild/main (`docs/skills/…`). Not listed here: none missing.

# RF progress — the second reader (branch `rf/final-review`)

Folder `~/Code/nimbus-rf`. Ports: web 3200, API 4200, Redis 6302 (`redis-rf`). Databases are `nimbus_event_rf_<x>` on 127.0.0.1:55432.

## State

- Started 26 Dec 2026 16:45 EAT. SHAs checked: t11/touch-2 53d4bf6d, t12/back-office-2 96326de2, t13/engines-4 a94ea307 (all match).
- Merges, in order:
  - t11/touch-2, clean;
  - t12/back-office-2, with `.loadmaster.toml` and `SCREENS-2.md` settled;
  - rebuild/main (`a19bc170`): deleted files stay deleted, three back-office files are ours, package.json keeps both scripts, loadmaster keeps every task.
- Proof pictures taken out of git in `63f7fa41`. `check:repo` green (2,871 files) [live].
- **Last merge commit: `a19bc170`**, the base for Done-when 4's `git diff --stat`.
- v0 pushed 16:59. v1 committed (`c9b98a7b`); its push is allowed from 17:59 (1 push an hour).
- Probes are written: `rf-money`, `rf-momo`, `rf-stock` and `rf-rights` (API), plus `e2e/rf/decision32` and `decision35` (browser). They are queued:
  - `rf-probes.sh b 3` runs the API probes three times on `nimbus_event_rf_b`;
  - `rf-browser-steps.sh` runs the browser probes ten times each on the demo venue;
  - the baseline runs on `nimbus_event_rf_a`.

## Steps

| step | state |
|---|---|
| 1. first review pushed within 90 min | v0 pushed 16:59; v1 committed, to push at 17:59 |
| 2. second read of T9 and T13 | four read passes done; 22 fix commits checked (19 by the reviewers, 3 by RF) |
| 3. probes | written; queued behind the machine's queue |
| 4. screens' money work, decisions 32 and 35 | causes read; browser probes queued |
| 5. findings written with owner track | in the review (v1) |

## Decisions taken

- RF-D1. Databases are named `nimbus_event_rf_<x>`. The e2e guard (`apps/api/test/support/event-db-guard.ts`) refuses any name that does not start `nimbus_event_`, so the track sits inside the name, as T13 did (D0).
- RF-D2. `.loadmaster.toml` keeps one copy of a task both sides define with the same command (T11/T12 `web-verify`, `web-eslint`), because TOML does not allow a key twice. Where the commands differ (K12's plain `web-build` against T12's, which points at API :4200), T12's is kept, because :4200 is this track's API port.
- RF-D3. `SCREENS-2.md`: in the two conflicting blocks, every row was in both sides. T11's status ("built (T11 look rounds)", 19–21/24) is further along than T12's ("built (T8)", 18–20/24), so T11's rows were kept.
- RF-D4. A probe states the correct behaviour, so a red probe is a finding, not a broken test (as T13 did). Rule 12's "own e2e green" is settled by this decision: each red probe is listed with its output under `reports/proof/RF/` and its finding, and stays red for T15/T14 to turn green.
- RF-D5. The browser probes read Playwright's shared Chromium cache (`~/Library/Caches/ms-playwright`) read-only rather than install a new one: no download, no new dependency. The owner's Chrome is never used.
- RF-D6. Decision 35's browser probe shows the mechanism directly: another waiter's open bill on T03, and then T5's terminal B. A random pick that lands once in 16 runs would need hundreds of runs to show. The T1 spec it points at is not RF's file, so it is not changed.

## Next

Read the probe results and turn the findings [live] or withdraw them, then write v2. Push v1 at 17:59. Write the three walks, `RF_GAPS.md`, `RF_REPORT.md`, and the Done-when 4 diff.
