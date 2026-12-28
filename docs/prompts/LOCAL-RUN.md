# Running a long run in a terminal on the owner's Mac (version 8, 28 Dec 2026)

The owner runs the long runs as Claude Code sessions in a terminal on his Mac. Everything in `LONG-RUN-RULES.md` holds. These lines replace the parts of it that assume a cloud container.

## Seventh run: two clean-ups, side by side

| Session | Folder | Prompt | Branch | Web / API ports | Databases | Redis |
|---|---|---|---|---|---|---|
| K3 web | `~/Code/nimbus-k3` | `K3-web-clean-up.md` | `k3/web-clean-up` | 3500 / 4500 | `k3_…` | 6305 |
| K4 server and rights | `~/Code/nimbus-k4` | `K4-api-and-rights.md` | `k4/api-and-rights` | 3600 / 4600 | `k4_…` | 6306 |

The sixth run is finished: J1 (`06c164bd`) joined T14, T15 and RF and is merged into `rebuild/main`. Your folder is cut from there, so your prompt, this file and `LONG-RUN-RULES.md` are in it. Never check out or edit `rebuild/main`.

**The other session is working beside you.** K3 opens nothing under `apps/api` or `packages`; K4 opens nothing under `apps/web`. If you need a change on the other side, write it in your report.

**The newest rulings** are in `docs/direction/v3/13_WHOLE_APPLICATION.md` (V3-42 to V3-67). Where an older document differs, they win. URA receipts are out (V3-57): build nothing for them.

## The Mac

1. **Your folder only.** Never open, change or run anything in another session's folder, in `~/Code/nimbus-pos-event`, or anywhere else on this Mac (reading through `git show` is fine). Create your branch from what your folder holds now, as your prompt says.
2. **Checks go through loadmaster.** This Mac's hook refuses `jest`, `tsc`, `eslint` and other heavy commands unless they run through `loadmaster`, which reads `.loadmaster.toml` at the repo root. Use its tasks; add any you need to your own branch's copy under a comment with your track name. Never try to get around the hook.
3. **Install.** Your folder is new: run `corepack pnpm@8.15.0 install --frozen-lockfile` once. If a merge changed the lockfile, run `corepack pnpm@8.15.0 install --frozen-lockfile` once. Nothing global.
4. **Database.** A throwaway Postgres answers on `127.0.0.1:55432`, user `postgres`, no password, reachable only from this Mac. Create your own databases, named with your track first, drop them when done, and never touch any other database on that server. `DATABASE_URL` and `DIRECT_DATABASE_URL` in your shell only, `postgresql://postgres@127.0.0.1:55432/<your db>`. If nothing answers, run `docker start nimbus-pg` once. Never Neon. Never `.env*`.
5. **Ports and Redis.** Only your own, from the table; your Redis container is `redis-<track>`, stopped when you are done.
6. **The owner's computer.** Do not use or close his Chrome windows; drive screens with Playwright's Chromium. Record the PID of everything you start and stop only those; never `pkill`, `killall`, or stopping a container you did not start. Other projects' containers run on this Mac: leave them alone.
7. **Git and a slow line.** Push only your branch, exactly as your prompt says; if a push fails on the network, wait and push again. Never `git worktree remove`, never delete a branch, never touch `rebuild/main`.
