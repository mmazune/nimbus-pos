# K5: the code becomes cheap to read, and the two clean-ups are proven together

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` as a file.
Model: Opus. Size: 1 normal prompt, about three hours.
Folder: `~/Code/nimbus-k5`, branch `k5/cheap-to-read`, cut from `rebuild/main` after K3 and K4 were merged.
Ports: web 3700, API 4700. Databases: `k5_…` (or `nimbus_event_k5_…` where a script insists). Redis: 6307, container `redis-k5`, only if something needs one.
Ship policy: commit after every part, push only `k5/cheap-to-read`. You never merge into `rebuild/main`, and you never deploy.
This is the only session at work on this repository, so every folder is yours except: any existing migration, `docs/direction/v3/**`, `docs/prompts/**`, `design/**`.

**Before anything else:** `git merge-base --is-ancestor a7ee0693 HEAD` and `git merge-base --is-ancestor e0975a3d HEAD` must both succeed (K3 and K4 are in your branch). If one does not, write that in your report and stop.

## Why

- "You're going to have to do a deep clean and remove junk code… we won't use a lot of tokens." (Moses, 26 Dec 2026)
- From the next step on, two server runs work side by side. Today both would edit one file of 8,083 lines.

The real case: a session that must add one column for "guests at the table" opens a database file with 192 models to find the order, then a seed of 8,606 lines and a matrix of 3,826 lines to find out who may write it. That is over 100,000 tokens before the first line of work.

## What the planner saw (28 Dec 2026)

- K3 and K4 share no changed file and merge without a conflict. **Nobody has run them together.**
- Prisma is 5.22. A schema in several files is a preview flag there, `prismaSchemaFolder` (since 5.15; no flag needed from 6.7). The shape that keeps the migrations where they are: `packages/db/prisma/schema.prisma` holds only the generator and the datasource, the models go to `packages/db/prisma/models/*.prisma`, `migrations/` does not move, and `package.json` says `"schema": "./prisma"`. Read about it, not tried: the planner's machine cannot fetch Prisma's engine.
- These read the old path and must follow: `packages/db/package.json`, `deploy/api-entrypoint.sh:17`, `deploy/api.Dockerfile` if it copies the file, `tools/check-event.mjs:63`, `tools/check-runbook-env.mjs:46`, the message in `apps/api/src/common/audit/audit-branchid-guard.spec.ts:145`, `CLAUDE.md`.
- Who holds which right is written in three places: `ROLE_PERM_MATRIX` in `seed.ts` (from line 733 to about 1,758), `rights-rulings.ts` (357 lines, wins over the first), `docs/direction/rights-matrix.json` (the record, with `current` and `proposed`). Read by `t6-rights-matrix`, `k4-keys-guard` and `rt6-privacy`.
- `demo-import.ts` and `demo-data/` (75 files, 1.27 MB) are the August demo. The demo venue replaced it in T4. Still named in `CLAUDE.md`, `RUNBOOK.md`, `api.Dockerfile.dockerignore`, `packages/db/package.json`, `seed.ts`, two web e2e folders and a few comments.
- About 977 comment lines in 177 files carry a milestone's name (`M22`, `T6 phase 2`, `BG5`, `RF S22`).
- `.loadmaster.toml` holds one set of the same browser tasks for each finished track.

## Parts

**0. Prove the merge, before you change anything.** On the tree as you got it: `pnpm verify`, `verify:web`, the API's e2e in both orders, the reviewer's 20 probes, and the browser runs (137 of 137). Write the numbers down: they are your baseline for everything below. If something is red, find which of the two brought it and fix that first, as its own commit.

**1. The database file, by subject.** About 12 files. A starting list, change it where the code argues for it and say why: venue and people who sign in; menu; tables and bookings; orders and kitchen; money at the till; stock and stores; staff, rota and pay; books and tax; suppliers and buying; events; reports and alerts; platform (plans, keys, devices, sync, flags, branches in a group). An enum lives beside the model that owns it. Each file opens with two or three lines that say what is in it; the 38-line list at the top of today's file goes. Not a name, a type, an index or a default changes.
If the preview flag misbehaves in any of our commands (generate, migrate deploy, migrate diff, studio, the Docker image), do not upgrade Prisma: put the parts in `prisma/models/`, build `schema.prisma` from them with a small script, and add a check that fails when the two differ. Log which way you went, and why.

**2. One place that says who may do what.** One file in `packages/db`, one line a key: the key, who holds it, what it allows in plain words, the ruling if there was one. The seed reads it, the tests read it, and `docs/direction/rights-matrix.json`, `rights-rulings.ts`, `ROLE_PERM_MATRIX` and the revoke list in `seed.ts` go. Under 700 lines. **Nobody's rights grow or shrink by one row**: write every (role, key) pair of a freshly seeded database before and after, and compare. `pos:hr:compensation:read` stays closed to Manager. The eight `ops:*` keys stay with no holder.

**3. The August demo goes.** `demo-import.ts` and `demo-data/` leave the tree (they stay at the tag `archive/pre-cleanup-2026-12`; never open or print their credentials file). The two web e2e folders that used it run on the demo venue, or are listed with a reason. The runbook, `CLAUDE.md` and the scripts name only the demo venue.

**4. Comments say what and why, not when.** Take the milestone names out of comments and test titles; keep the reason that stands beside them; drop a comment that has nothing left to say. Names in file names and in `reports/` stay. The compiled JavaScript of the API, with its comments stripped, is the same before and after, byte for byte.

**5. A map at each door.** A `README.md` of 30 lines at most in `apps/api`, `apps/web`, `packages/db`, `tools` and `deploy`: what is here, where a new thing goes, the three commands. `docs/MODULES.md` is still the plan of August: write it again as one line for each module that exists, from `docs/direction/keep-park-remove.md` and the tree. `.loadmaster.toml` keeps one set of browser tasks that read the ports from the shell; the finished tracks' copies go.

**6. Small faults the last two runs found.**
- "Count the Main store" answers 400 "Nothing to count in this store" on the demo venue and the storekeeper sees nothing. The screen says why, in words, and the venue's Main store gets items to count.
- The demo venue brings a plan and a subscription marked as test, so a fresh database does not refuse every new key, branch and webhook. Real prices are the owner's: leave them out.
- `e2e/manager-staff/leave-and-shift-swaps.spec.ts` finds its heading twice. Fix the spec, or the page if the page truly shows it twice.
- The unused `Req` import; the hotel document that still says `Bg3ReliabilityService`.

## Not in it

Any new feature, table or column. Any Prisma upgrade. Any redraw of a web screen. Splitting `seed.ts` beyond what part 2 takes out (say in the report what is left in it and what it would take). Rights for new roles (T16A does it).

## Done when

1. The baseline of part 0 is in the report, and the same suites at the end are no worse: 0 failed, 137 of 137.
2. `prisma validate` is green; `prisma migrate diff` between the old file and the new set is empty in both directions; the generated client's types are identical; `prisma migrate deploy` on an empty database runs every migration, from the shell and from the built Docker image.
3. No file under `prisma/models/` is over 1,100 lines.
4. The before and after lists of (role, key) are identical, and a test that fails when a key is missing from the one file was seen red once.
5. `git grep` finds 0 readers of `demo-data`, `demo-import`, `rights-rulings` and `rights-matrix.json` outside `reports/`, `docs/direction/` and `docs/prompts/`.
6. The compiled output comparison of part 4, with its command.
7. The storekeeper on the demo venue counts the Main store from start to finish, in a browser test, at 1280 × 800 and 390 × 844.
8. A table in the report: what a session loads for a database change, for a rights question and at the door, in lines, before and after.

## Report

`reports/K5_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to. Then STOP.
