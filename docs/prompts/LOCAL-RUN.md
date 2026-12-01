# Running a long run in a terminal on the owner's Mac (version 3, 1 Dec 2026)

The owner runs the long runs as three Claude Code sessions in a terminal on his Mac. Everything in `LONG-RUN-RULES.md` holds. These lines replace the parts of it that assume a cloud container.

## Fourth run

| Session | Folder | Prompt | Branch | Web / API ports | Databases | Redis |
|---|---|---|---|---|---|---|
| T11 | `~/Code/nimbus-t8` | `T11-touch-2.md` | `t11/touch-2` | 3100 / 4100 | `t11_…` | 6300 |
| T12 | `~/Code/nimbus-t10` | `T12-back-office-2.md` | `t12/back-office-2` | 3200 / 4200 | `t12_…` | 6302 |
| T13 | `~/Code/nimbus-t9` | `T13-engines-4.md` | `t13/engines-4` | — / 4300 | `t13_…` | 6301 |

**Your prompt is not on your branch.** Read it, and this file, and `LONG-RUN-RULES.md`, with `git show rebuild/main:docs/prompts/<file>`. Never check out `rebuild/main` and never edit it.

**Everything you build on is already on this Mac.** The branches `t8/touch-screens`, `t9/engines-3` and `t10/back-office` are local branches in the shared git store, and pushed. Do not run a plain `git fetch origin` (the line is slow). If you must fetch, name one branch.

## The Mac

1. **Your folder.** Work only in your own folder. Never open, change or run anything in another session's folder, in `~/Code/nimbus-pos-event`, or anywhere else on this Mac (reading prompts through `git show` is fine). Create your branch from what your folder holds now, exactly as your prompt says.
2. **Checks go through loadmaster.** This Mac has a hook that refuses `jest`, `tsc`, `eslint` and other heavy commands unless they run through `loadmaster`, which reads `.loadmaster.toml` at the repo root (T9 added it; it lists the API tasks). Use those tasks. If you need a task it lacks (web build, Playwright, `check:ui`), add it to your own branch's copy, in the same style, under a comment with your track name. Never try to get around the hook.
3. **Install.** Your folder is already installed. If the lockfile changed in a merge, run `corepack pnpm@8.15.0 install --frozen-lockfile` once. Install nothing globally.
4. **Database.** Throwaway Postgres 16 in Docker on `127.0.0.1:55432`, user `postgres`, no password, reachable only from this Mac. Create your own databases, named with your track first, and never touch another track's. Set `DATABASE_URL` and `DIRECT_DATABASE_URL` in your shell to `postgresql://postgres@127.0.0.1:55432/<your db>`; never write them to a file. If the server is not answering, run `docker start nimbus-pg` once. Never Neon. Never read, print or write `.env*`.
5. **Ports and Redis.** Only your own, from the table. Your own Redis container is `redis-<track>`; stop it when you are done.
6. **The owner's computer.** Do not use or close his Chrome windows; drive screens with Playwright's Chromium. Record the PID of everything you start and stop only those; never `pkill`, never `killall`, never stop a Docker container you did not start. Three sessions share this machine: when a test fails once with a timeout or a socket reset, run it again alone before calling it a fault, and say so.
7. **Git and a slow line.** Push only your branch, exactly as your prompt says. If a push fails on the network, wait a minute and push again; your commits are safe locally. Never `git worktree remove`, never delete a branch, never touch `rebuild/main`.
