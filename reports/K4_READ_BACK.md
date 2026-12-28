# K4 read-back

What I was asked, in my words, before any change.

1. **Prove dead before removing.** For `unified-approvals`, `staff-insights`, `hms-integration` and the old `reports` routes: who imports them, their routes, and which screen, test, job or webhook calls each route. A screen, job, webhook or other module that calls it stops the removal. A test that tests only the thing removed goes with it (rule 23) and is listed.
2. **Remove `unified-approvals`.** First write what it does that `approval-requests` cannot; port what a person would miss.
3. **Park `staff-insights`**: code out of the tree (it stays at tag `archive/pre-cleanup-2026-12`, checked identical), tables stay. `hms-integration` stays as it is. `api-key-auth.guard.ts` stays.
4. **Old reports**: port event summary, event bookings, event check-ins, reservation deposits and no-shows into `report-book`, each a sum of its own rows with a test that adds them up again. Then remove the `reports` routes no screen calls. Catalogue and exports stay.
5. **Rights**: every seeded key guards a route or a check, or is retired in `rights-matrix.json` (its row and grants stay in the database). Every route with no key is on a written list with a reason. Keys no role holds get holders from `10-people-and-access.md` section 6 and nothing more. `t6-rights-matrix` passes; a new test fails when a key guards nothing; each check is seen red once.
6. **Small**: rename `bg3-reliability`; the four quarantined specs come back or go with a reason; `@types/multer` goes if unused; the DTO file J1 named gets prettier formatting.

Not mine: any feature, table or column, the schema split, the supervisor's menu and tax rights, the three live server lines T18A needs, anything under `apps/web`, the root `package.json`, existing migrations, `docs/direction/v3`, `docs/prompts`, `design`.

Done when: the part-1 table with proofs; after each removal typecheck, build, unit and the full e2e at 0 failed; at the end both orders and the 20 probes; a test comparing every kept route's answer before and after with no field lost; the five ports with add-up tests; 0 keys guarding nothing and 0 unlisted keyless routes, each check seen red; `pnpm verify` green. Then `reports/K4_REPORT.md`, push `k4/api-and-rights`, stop.

How I will work: snapshot of every kept route's answer fields is taken on the untouched tree first and committed alone; part 5 is done after the removals (they orphan keys); while a full e2e runs I write only under `reports/`.
