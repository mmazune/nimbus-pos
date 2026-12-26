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
- Pushes: v0 at 16:59 (`1e890085`), then 18:45 (`6eb52494`). The final push is the third and last of the day.
- Probes: `rf-money`, `rf-momo`, `rf-stock` and `rf-rights` were run three times on `nimbus_event_rf_b` (15/16/16 red). The baseline on `nimbus_event_rf_a` came out green except the red probes and S22. The browser runs of decisions 32 and 35 were done again after RF-D7.

## Steps

| step | state |
|---|---|
| 1. first review pushed within 90 min | done: v0 pushed 16:59 |
| 2. second read of T9 and T13 | done: five read passes; 22 fix commits checked |
| 3. probes | done: three runs [live] |
| 4. screens' money work, decisions 32 and 35 | done: 35 shown 40 of 40, 32 shown (two mounts 80 of 80, a lost tap 1 of 80), S23 [emulation] |
| 5. findings written with owner track | done: B1–B4, R1–R2, S1–S23, N1–N8 |

## Decisions taken

- RF-D1. Databases are named `nimbus_event_rf_<x>`. The e2e guard (`apps/api/test/support/event-db-guard.ts`) refuses any name that does not start `nimbus_event_`, so the track sits inside the name, as T13 did (D0).
- RF-D2. `.loadmaster.toml` keeps one copy of a task both sides define with the same command (T11/T12 `web-verify`, `web-eslint`), because TOML does not allow a key twice. Where the commands differ (K12's plain `web-build` against T12's, which points at API :4200), T12's is kept, because :4200 is this track's API port.
- RF-D3. `SCREENS-2.md`: in the two conflicting blocks, every row was in both sides. T11's status ("built (T11 look rounds)", 19–21/24) is further along than T12's ("built (T8)", 18–20/24), so T11's rows were kept.
- RF-D4. A probe states the correct behaviour, so a red probe is a finding, not a broken test (as T13 did). Rule 12's "own e2e green" is settled by this decision: each red probe is listed with its output under `reports/proof/RF/` and its finding, and stays red for T15/T14 to turn green.
- RF-D5. The browser probes read Playwright's shared Chromium cache (`~/Library/Caches/ms-playwright`) read-only rather than install a new one: no download, no new dependency. The owner's Chrome is never used.
- RF-D7. The first browser runs (19:00–19:30) all failed at launch: Playwright 1.62 asks for Chromium build 1234, and the shared cache holds only 1248 and 1255. So nothing was tested in them. The re-run reads build 1234 from T14's cache (`~/Library/Caches/ms-playwright-t14`), read-only, with downloads switched off. This settles RF-D5 by the truth: there is still no install and no new dependency.
- RF-D8. Step 4's probes are the decision 32 and 35 specs (and T5's menu case run ten times). T11's sheets and badges were read, not driven: S10, S12, S13, S14 and S17 stay [code] with no probe. Done-when 2 ("steps 2–4 each have probes") is met by those three browser runs, and the read findings are listed as [code] rather than claimed as probed (rule 21: the truth wins).
- RF-D6. Decision 35's browser probe shows the mechanism directly: another waiter's open bill on T03, and then T5's terminal B. A random pick that lands once in 16 runs would need hundreds of runs to show. The T1 spec it points at is not RF's file, so it is not changed.

## Next

Read the browser results into the review and the report, drop the RF databases, make the final push.
