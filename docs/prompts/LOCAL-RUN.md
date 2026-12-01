# Running the third run in a terminal on the owner's Mac (version 2, 1 Dec 2026)

The owner runs the third run as **three** Claude Code sessions in a terminal on his Mac, not at claude.ai/code. Everything in `LONG-RUN-RULES.md` still holds. These lines replace the parts of it that assume a cloud container.

| Session | Folder | Prompt | Branch |
|---|---|---|---|
| T8 | `~/Code/nimbus-t8` | `T8-touch-screens.md` | `t8/touch-screens` |
| T9 | `~/Code/nimbus-t9` | `RT6-review-engines-2.md` **then** `T9-engines-3.md` (see below) | `t9/engines-3` |
| T10 | `~/Code/nimbus-t10` | `T10-back-office.md` | `t10/back-office` |

## T9 also does the review of T6

There are three sessions, not four, so the review of T6 is T9's phase 0. T9 built none of T6, so it can review it.

1. Create `t9/engines-3` from `origin/t6/engines-2` as `T9-engines-3.md` says.
2. Do `RT6-review-engines-2.md` steps 2 to 8 on that branch, except that it is your branch, not `rt6/review`. Write `docs/reviews/t6-engines-2.md` and the `rt6-*.e2e-spec.ts` probes. **Change no product file in phase 0.** Commit and push the review before you fix anything; its first line is the verdict.
3. Then do T9's phases. "Before each phase" in `T9-engines-3.md` reads your own `docs/reviews/t6-engines-2.md` instead of `origin/rt6/review`. Each fix is its own commit `fix(rt6f): …` with the probe passing.
4. In your report, say plainly that review and fixes were done by the same session, so an independent review of the fixes is still owed before merge.

## The Mac

1. **Your folder.** Work only in your own folder. Never open, change or run anything in another session's folder, in `~/Code/nimbus-pos-event`, or anywhere else on this Mac. Your folder starts on a detached commit; create your branch exactly as your prompt says.
2. **The branches you build on are already downloaded** (`origin/t5/join-up`, `origin/t6/engines-2`, `origin/t7/drawings`); the three folders share one git store. Do not run a plain `git fetch origin` (it downloads every branch over a slow line). If you must fetch, name one branch.
3. **Install.** `corepack pnpm@8.15.0 install --frozen-lockfile` once in your folder. Install nothing globally. If Playwright's Chromium is missing, `pnpm exec playwright install chromium` once; the three sessions share the download.
4. **Database.** A throwaway Postgres 16 runs in Docker on `127.0.0.1:55432`, user `postgres`, no password, reachable only from this Mac. Create your own databases, named with your track first (`t8_…`, `t9_…`, `t10_…`), and never touch another track's. Set `DATABASE_URL` and `DIRECT_DATABASE_URL` in your shell to `postgresql://postgres@127.0.0.1:55432/<your db>`; never write them to a file. Never Neon. Never read, print or write `.env*`.
5. **Ports.** Anything you start listens only on your own ports: T8 web 3100, API 4100; T10 web 3200, API 4200; T9 API 4300. Redis, if a test needs it: your own Docker container `redis-<track>` on 6300 (T8), 6301 (T9), 6302 (T10), stopped when you are done.
6. **The owner's computer.** Do not use or close his Chrome windows. Record the PID of everything you start and stop only those; never `pkill`, never `killall`, never stop a Docker container you did not start.
7. **Git and a slow line.** Push only your branch, exactly as your prompt says. If a push fails on the network, wait a minute and push again; your commits are safe locally. Never `git worktree remove`, never delete a branch, never touch `rebuild/main`.
