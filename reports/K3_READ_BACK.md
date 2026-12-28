# K3 read-back: the web app loses what nobody can reach, and every action gets written down

Model: Opus (claude-opus-5-5). Branch `k3/web-clean-up`, cut from `d12ae04f`; `git merge-base --is-ancestor 06c164bd HEAD` succeeded (J1 is in). Written after parts 1 and 2: the first session wrote code before this file. That is a miss against "read-back, then work", noted here, not hidden.

## What I am asked to do

1. **The walk.** `tools/check-web-reach.mjs`, `pnpm check:reach`, from every page through every kind of import; red on any file it cannot reach; seen red on a planted file; in `verify:web`.
2. **Take out what it finds**, one commit per folder, with web typecheck, `check:ui` and the web build after each. A file a test or a script still needs is listed with its reason. `components/ui` folds into the kit where a screen still uses it.
3. **Old addresses** `/cashier/queue`, `/waiter/orders/*`, `/supervisor/orders`, `/manager/operations/orders` each open the screen that does that job now, on the same order when the address names one; a table of old and new, each opened in a browser as the right person.
4. **The inventory** `design/screens/INVENTORY.md`: one row per action on every reachable page (old pages too): role · page · label · what it does · the call · the right · the browser test or "none"; taken from the code, then each page opened once as its role; rows counted by role at the top. A fresh reader checks twenty rows by pressing them.
5. **The rest.** `apps/web/scripts` keeps what a `package.json` or a report names; browser suites of screens that are gone go; proof images leave the tree (text proofs stay); `check:repo` green.

Not in it: any change to how a screen looks or behaves, a page rebuilt, the 39 old pages, `getServerSideProps`, anything under `apps/api`, `packages`, `docs/direction`, `.loadmaster.toml`.

## Done when (how each is proven)

| # | Line | Proof planned |
|---|---|---|
| 1 | `check:reach` 0 unreachable, seen red once, in `verify:web` | `reports/K3/check-reach-red.txt` (planted file, stale allow entry, then `web-verify` green); the test `tools/check-web-reach.test.mjs` |
| 2 | Lines and files before and after, by folder | `reports/K3/counts-before.tsv` and `counts-after.tsv`, the table in the report |
| 3 | Every old address opened in a browser and landed where the table says | a Playwright probe on the demo venue, signed in as each role, asserting the order shown, not only the URL |
| 4 | A row for every action; twenty rows checked by a fresh reader | `design/screens/INVENTORY.md`; a subagent that wrote none of it picks twenty rows and presses them on the live stack |
| 5 | `pnpm verify`, `pnpm verify:web`, web build green; every browser suite as on J1 (137 of 137), one full run; three runs of any suite whose files I touched | loadmaster outputs; `reports/K3/suites/*.txt` |

## Decisions taken so far (the full list is in the report)

- **D1 Ports and the browser stack.** `.loadmaster.toml` is K4's (both prompts say so), and it has no K3 task. The stack scripts (`e2e/t8/stack.sh`, `web.sh`, `e2e/t14/suites.sh`) read `STACK_API_PORT`, `STACK_WEB_PORT`, `STACK_TRACK` and `T8_STATE` from the shell. I run them through the existing tasks whose command does not pin the ports, with K3's ports (web 3500, API 4500) and track `k3` set in my shell. If no such task works, I fall back to J1's finished tasks on 3400/4400 and say so. Nothing in `.loadmaster.toml` is changed; the report asks K4 or the owner for K3 tasks.
- **D2 Push once, at the end.** Rule 3 says push after every commit; the router allows one push an hour and three a day per branch, and an unattended session pushes once, at the end. I commit after every part and push `k3/web-clean-up` once when the report is written.
- **D3 One script stays.** `apps/web/scripts/manager-b5-assertions.ts` is named by `reports/T10_REPORT.md` (D10, D23), so it stays, with the five src files it imports listed in `tools/check-web-reach.allow.json`. It was run once on this tree and passed (`reports/K3/manager-b5-run.txt`). The other 34 files went: nothing names them.
- **D4 The walk follows barrels by name.** A file listed in an `index.ts` that only re-exports counts as reached only when someone imports its name. Without this, 29 dead files (3,343 lines) hid behind barrels.
- **D5 `components/ui` is not folded.** Its 12 pieces are reached by the shared session guards and the older panels that kit pages still mount (loading, blocked and error states). Swapping them for kit pieces changes how those states look, which "Not in it" forbids, and the W1 to W4 redraw replaces them. The two pieces nobody used (`IconButton`, `StatusBadge`) are removed.
