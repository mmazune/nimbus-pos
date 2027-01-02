# Running a long run in a terminal on the owner's Mac (version 16, 2 Jan 2027)

The owner runs the long runs as Claude Code sessions in a terminal on his Mac. Everything in `LONG-RUN-RULES.md` holds. These lines replace the parts of it that assume a cloud container.

## One session at a time

| Session | Folder | Prompt | Branch | Web / API ports | Databases | Redis |
|---|---|---|---|---|---|---|
| T16BF prices, the close and the shelf, on the server, beside S0F | `~/Code/nimbus-t16bf` | `T16BF-prices-close-and-shelf.md` | `t16bf/repairs` | 4500 / 5600 | `nimbus_event_t16bf_…` | none |
| S0F the look, finished, in the browser, beside T16BF | `~/Code/nimbus-s0f` | `S0F-the-look-finished.md` | `s0f/kit` | 4300 / 5400 | `nimbus_event_s0f_…` | none |

K5, T16A, L1 (`d1ff6c94`), T17 (`bc5a59ab`), T19 (`dbea946c`), T21A (`1e496440`), T16B (`d21d2619`) and S0 (`f2944cf0`) are finished and merged into `rebuild/main`. Your folder is cut from there, so your prompt, this file and `LONG-RUN-RULES.md` are in it. Never check out or edit `rebuild/main`.

**T16BF and S0F run side by side, and nobody else.** T16BF owns `apps/api/**` and `packages/**`, S0F owns `apps/web/**`; neither opens the other's files. Heavy checks wait their turn in `loadmaster`: wait, never go round it. If an earlier report says something was left for a later run, it is yours when your prompt names it.

**The newest rulings** are in `docs/direction/v3/13_WHOLE_APPLICATION.md` (V3-42 to V3-115). Where an older document differs, they win. The screens of every role are drawn in `design/venue/` (rules in its `SCREENS.md`). URA receipts are out (V3-57): build nothing for them.

## The Mac

1. **Your folder only.** Never open, change or run anything in another session's folder, in `~/Code/nimbus-pos-event`, or anywhere else on this Mac (reading through `git show` is fine). Create your branch from what your folder holds now, as your prompt says.
2. **Checks go through loadmaster.** This Mac's hook refuses `jest`, `tsc`, `eslint` and other heavy commands unless they run through `loadmaster`, which reads `.loadmaster.toml` at the repo root. Use its tasks; add any you need to your own branch's copy under a comment with your track name. Never try to get around the hook.
3. **Install.** Your folder is new: run `corepack pnpm@8.15.0 install --frozen-lockfile` once. If a merge changed the lockfile, run `corepack pnpm@8.15.0 install --frozen-lockfile` once. Nothing global.
4. **Database.** A throwaway Postgres answers on `127.0.0.1:55432`, user `postgres`, no password, reachable only from this Mac. Create your own databases, named with your track first, drop them when done, and never touch any other database on that server. `DATABASE_URL` and `DIRECT_DATABASE_URL` in your shell only, `postgresql://postgres@127.0.0.1:55432/<your db>`. If nothing answers, run `docker start nimbus-pg` once. Never Neon. Never `.env*`.
5. **Ports and Redis.** Only your own, from the table (macOS itself holds 5000); your Redis container is `redis-<track>`, stopped when you are done.
6. **The owner's computer.** Do not use or close his Chrome windows; drive screens with Playwright's Chromium. Record the PID of everything you start and stop only those; never `pkill`, `killall`, or stopping a container you did not start. Other projects' containers run on this Mac: leave them alone.
7. **Git and a slow line.** Push only your branch, exactly as your prompt says; if a push fails on the network, wait and push again. Never `git worktree remove`, never delete a branch, never touch `rebuild/main`.
