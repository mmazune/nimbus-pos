# Running a long run in a terminal on the owner's Mac (version 6, 26 Dec 2026)

The owner runs the long runs as three Claude Code sessions in a terminal on his Mac. Everything in `LONG-RUN-RULES.md` holds. These lines replace the parts of it that assume a cloud container.

## Fifth run

| Session | Folder | Prompt | Branch | Web / API ports | Databases | Redis |
|---|---|---|---|---|---|---|
| K12 clean-up, finished and merged | `~/Code/nimbus-k12` | `K12-deep-clean-1.md` | `k12/deep-clean-1` | — / 4310 | `k12_…` | 6303 |
| T14 screens | `~/Code/nimbus-t14` | `T14-screens-final.md` | `t14/screens-final` | 3100 / 4100 | `t14_…` | 6300 |
| T15 engines | `~/Code/nimbus-t15` | `T15-engines-final.md` | `t15/engines-final` | — / 4300 | `t15_…` | 6301 |
| RF review | `~/Code/nimbus-rf` | `RF-final-review.md` | `rf/final-review` | 3200 / 4200 | `rf_…` | 6302 |

**Your prompt is not on your branch.** Read it, this file and `LONG-RUN-RULES.md` with `git show rebuild/main:docs/prompts/<file>`. Never check out or edit `rebuild/main`.

**Everything you build on is already on this Mac**: `t11/touch-2`, `t12/back-office-2`, `t13/engines-4` and every earlier track are local branches in the shared git store. The three sessions read each other's pushed work the same way (`git show rf/final-review:docs/reviews/final-review.md`), with no fetch. Do not run a plain `git fetch origin`.

## The Mac

1. **Your folder only.** Never open, change or run anything in another session's folder, in `~/Code/nimbus-pos-event`, or anywhere else on this Mac (reading through `git show` is fine). Create your branch from what your folder holds now, as your prompt says.
2. **Checks go through loadmaster.** This Mac's hook refuses `jest`, `tsc`, `eslint` and other heavy commands unless they run through `loadmaster`, which reads `.loadmaster.toml` at the repo root. Use its tasks; add any you need to your own branch's copy under a comment with your track name. Never try to get around the hook.
3. **Install.** Your folder is new: run `corepack pnpm@8.15.0 install --frozen-lockfile` once. If a merge changed the lockfile, run `corepack pnpm@8.15.0 install --frozen-lockfile` once. Nothing global.
4. **Database.** A throwaway Postgres answers on `127.0.0.1:55432`, user `postgres`, no password, reachable only from this Mac. Create your own databases, named with your track first, drop them when done, and never touch any other database on that server. `DATABASE_URL` and `DIRECT_DATABASE_URL` in your shell only, `postgresql://postgres@127.0.0.1:55432/<your db>`. If nothing answers, run `docker start nimbus-pg` once. Never Neon. Never `.env*`.
5. **Ports and Redis.** Only your own, from the table; your Redis container is `redis-<track>`, stopped when you are done.
6. **The owner's computer.** Do not use or close his Chrome windows; drive screens with Playwright's Chromium. Record the PID of everything you start and stop only those; never `pkill`, `killall`, or stopping a container you did not start. Other projects' containers run on this Mac: leave them alone.
7. **Git and a slow line.** Push only your branch, exactly as your prompt says; if a push fails on the network, wait and push again. Never `git worktree remove`, never delete a branch, never touch `rebuild/main`.
