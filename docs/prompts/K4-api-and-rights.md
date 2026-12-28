# K4: the server loses what is dead, and every right guards something

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read `docs/skills/connected-systems/SKILL.md` as a file.
Model: Opus. Size: 1 normal prompt, about two to three hours.
Folder: `~/Code/nimbus-k4`, branch `k4/api-and-rights`, cut from `rebuild/main` after J1 was merged.
Ports: API 4600, web 3600 if you need one. Databases: `k4_…`. Redis: 6306, container `redis-k4`. K3 runs beside you in `~/Code/nimbus-k3`.
Ship policy: commit after every part, push only `k4/api-and-rights`. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/api/**`, `packages/**`, `docs/direction/rights-matrix.json`, `docs/direction/keep-park-remove.md`, `docs/MODULES.md`, `.loadmaster.toml`, `reports/**` for your own files.
You never touch: `apps/web/**`, the root `package.json` (K3 has them), any existing migration, `docs/direction/v3/**`, `docs/prompts/**`, `design/**`.

**Before anything else:** `git merge-base --is-ancestor 06c164bd HEAD` must succeed (J1 is in your branch). If not, write that in your report and stop.

## Why

- "You're going to have to do a deep clean and remove junk code." (Moses, 26 Dec 2026)
- Two runs from now the database file is split and every sale starts to carry its tax. Whatever is dead by then is carried through both.

The real case: `unified-approvals` (1,141 lines) and `approval-requests` both answer "what waits for a yes". No screen calls the first. The next person to add an approval will pick one of them by chance.

## What the planner saw on J1's tree (28 Dec 2026)

- 61 modules. T15's register (`docs/direction/keep-park-remove.md`, second table) found no screen that calls `unified-approvals`, `staff-insights` or `hms-integration`; a text search on J1's tree agrees. That is not proof. Re-run it on your tree with `node tools/reach-register.mjs`, then prove each before you act.
- `common/guards/api-key-auth.guard.ts` was written for the hotel link. **It stays.** Printing (T18P) gives machines their key through it.
- `reports` (3,448 lines) is still called for its catalogue and its exports, and five of its reports have no other home: event summary, event bookings, event check-ins, reservation deposits, no-shows.
- The register of what must stay is `docs/direction/keep-park-remove.md`. It wins over anything here.

## Parts

**1. Prove it is dead.** For each module on the remove and park lists: who imports it, which routes it has, which screen, test, job or webhook calls them. A table in the report. One answer of "somebody" stops that removal.

**2. Remove `unified-approvals`.** Whatever `approval-requests` cannot do that it could: write it down first, and port it if a person would miss it.

**3. Park `staff-insights`.** Its code leaves the tree and stays at the tag `archive/pre-cleanup-2026-12`; its tables stay. `hms-integration` stays where it is: Moses has not said that no hotel uses a key.

**4. The old reports.** Port the five above into `report-book`, each a sum of its own rows. Then remove the routes of `reports` that no screen calls. The exports and the catalogue stay.

**5. Every right guards something.** For all keys in the seed: which route or screen checks it. A key that guards nothing is given a guard or retired in the matrix (never dropped from the database). A route with no key is listed and settled. The keys that no role holds get a holder from `10-people-and-access.md` part 6. **Nobody's rights grow or shrink beyond what that file rules.** The test `t6-rights-matrix` passes, and a new one fails when a key guards nothing.

**6. Small things.** `bg3-reliability` gets a name that says what it does. The four specs in `test/jest-e2e.quarantine.json` come back or are removed with a reason. `@types/multer` goes if nothing needs it. The DTO file that J1's report line 10 names gets its prettier formatting.

## Not in it

Any new feature. Any new table or column. Splitting the schema (K5). Taking the menu and tax rights from the supervisor (T16A does it with the new roles). The three live lines of the server that no screen reads: T18A needs them.

## Done when

1. The table of part 1, with a proof for each line.
2. After each removal: API typecheck, build, unit tests and the full e2e, 0 failed; at the end both orders, 0 failed, and the reviewer's 20 probes.
3. A test compares every kept route's answer before and after: no field lost.
4. The five ported reports, each with a test that adds its rows up again.
5. 0 keys that guard nothing, 0 routes with no key outside a written list, each check seen red once.
6. `pnpm verify` green.

## Report

`reports/K4_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to. Then STOP.
