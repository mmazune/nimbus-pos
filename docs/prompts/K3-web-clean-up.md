# K3: the web app loses what nobody can reach, and every action gets written down

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `app-kit`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` as a file.
Model: Opus. Size: 1 to 2 normal prompts, about three hours.
Folder: `~/Code/nimbus-k3`, branch `k3/web-clean-up`, cut from `rebuild/main` after J1 was merged.
Ports: web 3500, API 4500. Databases: `k3_…`. Redis: 6305, container `redis-k3`. K4 runs beside you in `~/Code/nimbus-k4`.
Ship policy: commit after every part, push only `k3/web-clean-up`. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/web/**`, `reports/**` for your own files, `reports/proof/**` (removal only), `design/screens/INVENTORY.md` (new), the root `package.json` scripts, `.gitignore`.
You never touch: `apps/api/**`, `packages/**`, `docs/direction/**`, `.loadmaster.toml` (K4 has them), `design/screens/html|png`, `design/dashboards/**`, `design/reports/**`, `design/papers/**`, `docs/prompts/**`.

**Before anything else:** `git merge-base --is-ancestor 06c164bd HEAD` must succeed (J1 is in your branch). If not, write that in your report and stop.

## Why

- "You're going to have to do a deep clean and remove junk code… so that we are working on a light code base, we won't use a lot of tokens." (Moses, 26 Dec 2026)
- "We'll need to redesign screens to make sure they meet the standards of the new skills. That is fine." (Moses, 28 Dec 2026) Every screen is about to be drawn again. Before that, somebody has to write down everything a person can do on the screens of today, or something will be lost without anybody noticing.

## What the planner measured on J1's tree (28 Dec 2026)

- `apps/web/src`: 663 files, 84,096 lines. An import walk from `src/pages` reaches all but **78 files, 9,263 lines**: `components/supervisor/floor` 14, `components/waiter/receipts` 8, `components/supervisor/orders` 7, `components/cashier/states` 4, most of `components/profile`, seven files of `components/pos-shell`, and others.
- 123 pages: 63 on the new kit, 39 old, 19 that only redirect, `_app` and the kit gallery.
- Another 184 files, 25,947 lines, are reached **only** by the old pages. They stay: the books pages wait behind their flag (V3-32), and S3 replaces the other seven.
- 35 files in `apps/web/scripts`. Who runs them is not known.

## Parts

**1. The walk.** `tools/check-web-reach.mjs`, script `check:reach`: starts from every page, follows imports (also `import()`, `@/`, `index` files and CSS), and is red on any file it cannot reach. Show it red on a planted file. Add it to `verify:web`.

**2. Take out what it finds.** One commit per folder. After each: web typecheck, `check:ui`, the web build. A file that a test or a story still needs is listed with the reason, not kept in silence. `components/ui` folds into the kit where a screen still uses it.

**3. Every old address leads somewhere.** `/cashier/queue`, `/waiter/orders/*`, `/supervisor/orders`, `/manager/operations/orders`: each opens the screen that does that job now, on the same order where the address names one. A table of old and new in the report, each opened in a browser as the right person.

**4. The inventory.** `design/screens/INVENTORY.md`, one row for every action a person can take on every page that is reachable, old pages too: role · page · what the button or row says · what it does · the call it makes · the right it needs · the browser test that covers it, or "none". Rows are taken from the code, then each page is opened once as its role to find what the code did not show. This is the list that drawings W1 to W4 are checked against: "Lost: 0". Count the rows by role at the top.

**5. The rest.** `apps/web/scripts`: keep what a script in a `package.json` or a report still names, remove the others. Browser suites of screens that are gone. Proof pictures out of the tree (`reports/proof/**/*.png` and other images; the text proofs stay). `check:repo` stays green.

## Not in it

Any change to how a screen looks or behaves. Any page rebuilt. The 39 old pages. `getServerSideProps` (that is S0, V3-60). Anything under `apps/api`.

## Done when

1. `check:reach` answers 0 unreachable files, was seen red once, and runs in `verify:web`.
2. Lines and files before and after, by folder, in the report.
3. Every old address in part 3 opened in a browser and landed where the table says.
4. The inventory has a row for every action; twenty rows picked by a fresh reader were true when pressed.
5. `pnpm verify`, `pnpm verify:web` and the web build green; every browser suite passes as on J1 (137 of 137), one full run, and three runs of any suite whose files you touched.

## Report

`reports/K3_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to. Then STOP.
