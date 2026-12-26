# K12 — Deep clean, part one: the junk, and the memory every session pays for

Model: Opus. Runs in a terminal on the owner's Mac under `LONG-RUN-RULES.md` and `LOCAL-RUN.md` (read both first). If something here differs from them, this file wins.
Skills: `moses-build-standards`, loaded before you open anything else. Then say in the first line of your read-back which of these this machine lists: `anticipate-gaps`, `connected-systems`, `dashboard-craft`, `ui-sources`. The next runs need them, and the planner has to know now.
Size: one session. Folder: `~/Code/nimbus-k12`, a worktree on branch `k12/deep-clean-1`, cut from `rebuild/main`. API port 4310, databases `k12_…` on `127.0.0.1:55432`.
Ship policy: commit per part; push only `k12/deep-clean-1`. Never commit on `rebuild/main`. The owner merges.
You touch no product code except comments. You never touch: `apps/api/src/**` and `apps/web/src/**` beyond comments, `packages/db/prisma/**`, any migration, `docs/direction/**` except the three files named in part 3, `docs/prompts/T14*`, `T15*`, `RF*`, `LOCAL-RUN.md`, `LONG-RUN-RULES.md`, `REBUILD.md`.

## Why

- "This POS we have been building and tearing it down… you're going to have to do a deep clean and remove junk code… so that we are working on a light code base, we won't use a lot of tokens." (Moses, 26 Dec 2026)
- The real case, measured 26 Dec 2026: `rebuild/main` holds 2,314 files, 1,105,972 lines and 55 MB, of which 228,659 lines are the product. Ten saved Postman outputs alone are 606,723 lines. Every session pays about 52,000 tokens to start, because two memory files (2,099 and 595 lines) load by themselves and describe a build that no longer exists.
- No open branch touches any path removed here (checked: 0 files in the diffs of t11, t12 and t13), so nothing here can conflict with them.

## Read first

`docs/direction/v3/09_CLEAN_UP_OFFLINE_AND_DEVICES.md` parts A and B, and `docs/direction/v3/00_DIRECTION.md`. Nothing else is needed to start. Do not read `CLAUDE.md` or `ai/` for instructions; they are what you are replacing.

## Read-back

`reports/K12_READ_BACK.md`, 60 lines at most: the exact paths each part removes with their line counts, what you found that still reads one of them, and the baseline (typecheck, build, unit tests, `pnpm check:event`, `pnpm check:ui`, the default e2e run). Then carry on.

## Part 0. Nothing is lost

Create the tag `archive/pre-cleanup-2026-12` on the commit you branched from (local; the owner pushes it). Prove it: `git show archive/pre-cleanup-2026-12:CLAUDE.md | head -3` answers.

This Mac's hook refuses `tsc`, `jest`, `eslint` and builds that do not go through `loadmaster`, and `rebuild/main` has no `.loadmaster.toml`. Your first commit brings it: `git show t13/engines-4:.loadmaster.toml > .loadmaster.toml`, plus any task you need under a `# K12` comment.

## Part 1. The junk (K1). One commit per line

1. `_newman_*.json` (ten files), `seed_out2.txt`, `repo file tree.txt`, `_to_delete/`, `_qa-logs/`.
2. `Front End/`, `nimbus_enterprise_demo_data_pack/` and its zip. `demo-data/` stays (its importer still reads it).
3. `apps/desktop`, `apps/mobile`, `packages/shared`; `packages/db/_check_tables.ts`, `packages/db/tsconfig.tsbuildinfo`; `.gitkeep` files that sit beside real files. Refresh `pnpm-lock.yaml` once.
4. `Nimbus_Pos_Brand_Identity (1).pdf`: remove it; `docs/BRAND_IDENTITY.md` is the text form and the original is the owner's.
5. `.gitignore`: add `_newman*`, `_qa-logs/`, `*.zip`, `*.tsbuildinfo`, `reports/proof/**/*.png`.

Before each removal run `git grep -l -F "<name>"` over `apps`, `packages`, `tools`, `package.json`, `turbo.json`, `*.toml` and `.github`. Any answer that is code or config stops that one removal: leave it, write why, go on.

**Do not open, print or quote** any `_newman_*.json`, `_qa-logs/*.json`, `demo-data/DEMO_LOGIN_CREDENTIALS.md` or the Postman environment file. They hold tokens. Delete them unread. Git history still holds them, which is why the owner rotates the signing secrets before go-live (track T15).

## Part 2. Commands for the rest

`tools/check-repo.mjs` with a script `check:repo`: red on a file over 1 MB outside `design/`, a root file not on a short allow-list, a second agent memory file, or `CLAUDE.md` over 200 lines. Show each red on a planted fault, then green.

## Part 3. The memory (K2)

1. A new `CLAUDE.md` of at most 200 lines: what the product is in three lines; the folder map; how to install, run, test and check (the real commands, each run by you); the rules that never bend (rules 14 to 20 of `LONG-RUN-RULES.md`, in one line each); where the decisions are (`docs/direction/01-decisions.md`, then `docs/direction/v3/00_DIRECTION.md`; what runs next is `docs/direction/v3/11_RUN_ORDER.md`); how a prompt is run. No history.
2. Remove `.claude/CLAUDE.md`, `CODEX.md`, `AGENTS.md`, `PROGRESS.md`. `README.md` and `ROADMAP.md` become one page each; the roadmap points to `docs/direction/v3/10_MILESTONES_AND_PROMPTS.md`.
3. Remove `ai/`, `postman/`, `docs/event/`, the five role UI packs under `docs/`, old guides that describe removed screens, and finished prompts (`H*`, `U0`, `E1`, `T1` to `T13`, `RT6`). All of them stay readable at the tag. The 17 Odoo pictures inside `ai/` move to `docs/direction/v3/reference/odoo/`.
4. `docs/direction/06-roadmap.md`: one line at the top saying `v3/10_MILESTONES_AND_PROMPTS.md` replaces it. `docs/direction/01-decisions.md`: R22 (alerts on screen only) gains the line "widened by v3: push and email, V3-12 and O18". `docs/direction/09-architect-handover.md`: the same pointer to v3.
5. The 23 code comments that cite `ai/*.md`: remove the citation, keep any reason it gives.

## Not in it

Any module, page, component, test, table or seed. That is K3 to K5, after T14 and T15 are merged. Splitting the schema. Renaming anything.

## Done when

1. `git grep` finds no code or config that names a removed path.
2. Install from the refreshed lockfile, API typecheck, API and web build, unit tests, `check:event`, `check:ui` and `check:repo` are green, and the default e2e run fails nothing it did not fail at the baseline.
3. `git diff --stat archive/pre-cleanup-2026-12` over `apps/*/src` and `packages/*/src` shows comment lines only, apart from the three empty packages.
4. A fresh subagent that is given only the new `CLAUDE.md` answers, correctly and with commands: how do I run the tests; what may I never do; where do I read what to build next.
5. The report gives files, lines and megabytes before and after, and the size in tokens of what now loads by itself. The expectation is about 770,000 lines gone and under 4,000 tokens at the door. If your numbers differ, yours are right: say why.

## Report

`reports/K12_REPORT.md`, then a block of 8 lines at most that opens with the verdict and ends `You need to: …`. Rollback: `git revert` of any one commit, or the tag. Then STOP.
