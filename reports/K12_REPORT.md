Model: this work ran on Opus 5.5 (`claude-opus-5-5`) from start to end.

# K12 deep clean 1: report (26 Dec 2026)

Branch `k12/deep-clean-1`, cut from `rebuild/main` at `c499b5c2`. Tag `archive/pre-cleanup-2026-12` on `c499b5c2` (local only). Skills loaded first: `build-start` (the house entry skill; `moses-build-standards` is not on this machine). Then `draw-first`, `app-shell`, `app-kit` and `interaction-details`, because a hook asks for them before any screen file is edited, even for a comment. Then `slow-qa` before this report. Of the four named in the prompt, only `ui-sources` is listed here, and it was not needed. Evidence grades: [emulation] means run on this Mac; [code] means read in the code.

## Verdict

Done. Every Done-when line is proven below or settled by a numbered decision. All gates are green on HEAD except `api-eslint` on the touched API files: those 426 hits were already there, and none sits on a line K12 changed (D10). The API e2e run fails nothing it did not fail at the baseline.

## Commits (one per part, oldest first)

| Commit | Part |
|---|---|
| 495be245 | 0: `.loadmaster.toml` (t13 tasks plus web, check and db tasks) |
| fc14aff7 | 1.1: newman dumps, `seed_out2.txt`, the tree file, `_to_delete/`, `_qa-logs/` (deleted unread) |
| 9827ea35 | 1.2: `Front End/`, the demo data pack and its zip |
| eaa0b27a | 1.3: `apps/desktop`, `apps/mobile`, `packages/shared`, `_check_tables.ts`, tsbuildinfo, two `.gitkeep`; lockfile refreshed |
| 6208c80c | 1.4: brand identity PDF |
| c68a1fd4 | 1.5: `.gitignore` gains `_newman*`, `_qa-logs/`, `*.zip`, `*.tsbuildinfo`, `reports/proof/**/*.png` |
| f71e6b37 | read-back and baseline |
| 132281d3 | 2: `tools/check-repo.mjs` and `pnpm check:repo` |
| fba7aeb5 | 3.2 and 3.3: old memory files, `ai/` (17 Odoo pictures moved to `docs/direction/v3/reference/odoo/`), `postman/`, `docs/event`, the five role packs, eight old guides, 21 finished prompts |
| f9b55f26 | 3.1 and 3.2: new `CLAUDE.md`, one-page `README.md` and `ROADMAP.md`, prompts index |
| a30435ff | 3.4: pointers in `06-roadmap.md` and `09-architect-handover.md`; R22 "Widened by v3: push and email, V3-12 and O18." |
| 22ba0dc8 | 3.5: citations of removed documents taken out of code comments; the reasons kept |
| 6929cb39 | `CLAUDE.md` fixes found by running its commands and by the fresh-reader test |

## Done when

**1. No code or config names a removed path.** [emulation] `git grep` on HEAD over `apps`, `packages`, `tools`, `package.json`, `turbo.json`, `*.toml`, `pnpm-workspace.yaml` and `.gitignore`, for every removed name, found 16 lines:
- `.gitignore` (2): the new ignore rules themselves.
- `apps/web/README.md` (2): the note that the docs packs were removed, with the `git show` line to read them at the tag.
- `tools/check-repo.mjs` (3): the memory-file names the check refuses.
- `packages/db/prisma/seed.ts` (8 comments) and `apps/web/src/lib/accounting/route-registry.ts:829` (a string value, not a comment): left alone, see D4.
Nothing reads, imports or runs a removed path.

**2. Gates green; e2e no worse than the baseline.** [emulation] All of these ran through loadmaster on `22ba0dc8`. `6929cb39` changes only `CLAUDE.md`, and check:repo was green again after it.

| Check | Baseline | HEAD |
|---|---|---|
| install `--frozen-lockfile` | exit 0 | exit 0 |
| api-typecheck | passed | passed |
| api-build | passed | passed |
| web-typecheck | not run | passed |
| web-build | passed, 71 route lines | passed |
| web-lint | not run | "No ESLint warnings or errors" |
| api-unit | 70 suites, 1,288 passed | 70 suites, 1,288 passed |
| check:event | green, 1 allowed hit | green, 1,428 files scanned, 1 allowed hit |
| check:ui | green | green, 27 files, 6 rules |
| check:repo | (new) | green, 1,824 files |
| api-e2e on a fresh throwaway database (migrate deploy and seed) | 13 suites failed; 92 tests failed, 967 passed | 10 suites failed; 72 tests failed, 987 passed |

The e2e failing test names were diffed against the baseline (`reports/proof/K12/e2e-new-failures.txt`). There are **0 new failures**. 20 baseline failures (quick-pin, staff-insights, tenancy) passed this time, on a fresh database. The three quick-sale files refuse to run unless the database name starts with `nimbus_event_`, in both runs.

`api-eslint` on the eight API files touched by 3.5 reports 426 hits: 367 `prettier/prettier`, 57 `no-explicit-any`, 2 `no-unused-vars`. None of them sits on a line K12 changed: each hit's line was checked against the diff hunks, and the count is 0 (D10).

**3. `src` shows comment lines only, apart from the empty packages.** [emulation] `git diff --stat archive/pre-cleanup-2026-12 HEAD` over `apps/api/src`, `apps/web/src`, `packages/shared`, `apps/desktop` and `apps/mobile` shows 47 files changed, 56 insertions and 102 deletions. Of those:
- 42 files are in `apps/api/src` and `apps/web/src`: +56 and −69 lines. Every added or removed line was filtered for comment form. The only two lines that do not start with a comment marker sit inside a CSS `/* */` block in `globals.css`.
- The rest are the three empty packages removed whole (`apps/desktop`, `apps/mobile`, `packages/shared`; only `packages/shared/src/index.ts` had code, 5 lines) and two empty `.gitkeep` files under `apps/api/src`.
Proof that no screen changed:
- The web production build on HEAD matches the baseline build. All 113 static files and all 71 server pages are identical, apart from the build-id folder name and the key order of two manifests, which are equal once the keys are sorted.
- A fresh reviewer read every hunk on its own (see QA).
The glob pathspec `'apps/*/src'` written in the prompt matches nothing in git without `:(glob)`, so the stat used explicit paths.

**4. A fresh reader with only `CLAUDE.md` answers correctly.** [emulation] A subagent was given a copy of `CLAUDE.md` and told to read nothing else. It answered all three questions with the commands:
- Tests: `loadmaster run api-unit`; for e2e, the `psql … CREATE DATABASE`, the two exports, `db-migrate-deploy`, `db-seed`, `api-e2e`.
- Never: 25 prohibitions, all correct.
- What to build next: `docs/direction/v3/11_RUN_ORDER.md`, with `10_MILESTONES`, `01-decisions.md` and `00_DIRECTION.md`.
It named four gaps, all now closed in `6929cb39`: the DROP command, the create line for `nimbus-pg`, what `<track>` means, and how the Playwright suites run.
Every command in `CLAUDE.md` was also run once:
- the loadmaster tasks (all gates above);
- `psql` create and drop;
- `pnpm --filter @nimbus-pos/api dev` on `API_PORT=4310` answered `/api/health` with `{"status":"ok","db":"ok"}`;
- `next dev -p 3311` served `/login` with 200.
Running `pnpm dev:api` showed that turbo drops `API_PORT` and `DATABASE_URL`: the API started on 3001 with no database. `CLAUDE.md` now uses the pnpm filter command and says why (D6).

**5. Size before and after, and what loads by itself.** [emulation] Same method both times: `git ls-files`, `cat | wc -l`, `stat`.

| | Tag `c499b5c2` | `6929cb39` (before this report and its four proof files: 1,829 files after) | Gone |
|---|---|---|---|
| Tracked files | 2,352 | 1,824 | 528 |
| Lines | 1,112,990 | 299,101 | 813,889 |
| Size | 56.7 MB (56,740,423 bytes) | 20.4 MB (20,369,660 bytes) | 36.4 MB |
| Memory that Claude Code loads by itself (`CLAUDE.md` and `.claude/CLAUDE.md`) | 209,972 bytes, 2,694 lines, about 52,500 tokens | 8,071 bytes, 108 lines, about 2,000 tokens | about 50,500 tokens |

The expectation was about 770k lines gone and under 4,000 tokens. The result is 813,889 lines gone and about 2,000 tokens (bytes ÷ 4). `AGENTS.md` (23 kB) and `CODEX.md` (123 kB) were read by other tools; they are gone too.

## check:repo, seen red then green

[emulation] Four faults were planted in one run:
- a root file `stray-k12.txt`;
- a 2.1 MB `docs/big-k12.bin`;
- a `docs/AGENTS.md`;
- 120 lines added to `CLAUDE.md`, which took it to 228.

`loadmaster run check-repo` came back red with four problems in 1,827 files, one per rule: memory-file, big-file, root-file and claude-length. After the plants were removed and `CLAUDE.md` restored, it came back green on 1,824 files. Both outputs are in `reports/proof/K12/check-repo-red.txt` and `check-repo-green.txt`.

## QA (slow-qa)

The only screen-file change is comment text. A full screenshot and scoring round does not apply, because no rendered screen differs (D7). What was run:
1. The production build on HEAD was compared file by file with the baseline build taken before the comment edits: identical, as described under Done-when 3.
2. The production server (`next start -p 3310`) was asked for every one of the 68 routes in the build manifest:
   - 57 returned 200;
   - 10 returned a 307 role redirect;
   - `/kit` returned 404, as designed (the kit gallery is dev-only);
   - none returned a 5xx;
   - the server log shows no errors.
   The list is in `reports/proof/K12/web-prod-routes.txt`.
3. A fresh reviewer subagent read the src diff hunk by hunk. Its verdict is recorded in `.claude/qa/last-run.json`.

## Decisions taken

- D1. "The default e2e run" is the API e2e suite (`apps/api/test/jest-e2e.json`, loadmaster `api-e2e`) on a throwaway database. Playwright needs a whole stack with demo logins, and no prompt asked for it.
- D2. `nimbus-pg` did not exist. I created it as LOCAL-RUN describes (`postgres:16-alpine`, `127.0.0.1:55432`, trust) and left it running for other sessions. Only the `k12_*` databases are dropped.
- D3. One push at the end, of `k12/deep-clean-1` only. The tag stays local.
- D4. The eight citation comments in `packages/db/prisma/seed.ts` stay, because that folder is forbidden to this prompt. The `observed` string at `route-registry.ts:829` stays, because it is a value, not a comment. Both name the B5.7 report or a manager-settings doc and read nothing. A prompt that may touch them can drop them.
- D5. The sweep in 3.5 went beyond `ai/*.md`. It also took out citations of the other removed documents (`docs/manager-settings-docs`, `docs/supervisor-ui-docs`, `docs/UI_SYSTEM.md`, `docs/TESTING_AND_QA.md`), so Done-when 1 holds. Odoo picture citations now point to `docs/direction/v3/reference/odoo/`.
- D6. `CLAUDE.md` runs the API with `corepack pnpm@8.15.0 --filter @nimbus-pos/api dev`, not `pnpm dev:api`. Turbo's strict env mode drops the shell's `API_PORT` and `DATABASE_URL`.
- D7. QA for a comment-only change is the build-equivalence proof, the route crawl and a fresh reviewer, not a screenshot round. Pictures of identical builds would prove nothing more. The pass mark and the Floor were not lowered; nothing was scored.
- D8. `build-start` was loaded first in place of `moses-build-standards`, which this machine does not list.
- D9. `api-e2e-jest-order` from t13 is kept in `.loadmaster.toml` with a note: its config file does not exist on this tree.
- D10. The red `api-eslint` on the touched API files was already there: 426 hits, 0 on changed lines. Fixing it means running prettier over product code, which this prompt forbids.
- D11. Removed files were not opened. They were removed by path: the newman dumps, `_qa-logs`, the Postman environment and the demo credentials file inside the removed pack.

## Left out and why

- Nothing in the prompt's scope is left out.
- I could not stop process 46289, a `nest start --watch` that my first `pnpm dev:api` started: the router's kill guard refused it, because it cannot see the parent link. It listens on no port. Moses can stop it with `kill 46289`.

## Skill updates proposed

- `build-start`: name what to load when `moses-build-standards` is missing (it is listed in the prompts but absent here).
- `slow-qa`: a comment-only or docs-only change to a screen file should be cleared by a build-equivalence check rather than a screenshot round.

## Lessons

| Date | Project | Symptom | Cause | Rule | Check | Skill |
|---|---|---|---|---|---|---|
| 26 Dec 2026 | Nimbus POS | `pnpm dev:api` started on 3001 with no database | turbo strict env mode drops shell variables | Run app servers with `pnpm --filter <pkg> dev` when the env comes from the shell | Run every command the memory file names once, and curl the health route | build-start |
| 26 Dec 2026 | Nimbus POS | `git diff --stat tag -- 'apps/*/src'` printed nothing | git pathspecs do not glob `*` across directories without `:(glob)` | Name the paths, or use `':(glob)apps/*/src/**'` | Count the files in the stat, never trust an empty one | slow-qa |

## Rollback

`git revert <commit>` for any one part, or reset a branch to the tag `archive/pre-cleanup-2026-12` (local, and pushed once Moses pushes it).
