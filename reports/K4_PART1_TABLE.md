# K4 part 1: prove it is dead

Measured on the untouched tree (`d12ae04f`), before any removal. Two scripts, both read-only:

- `node tools/reach-register.mjs` (T15's register, module level): `reports/proof/K4/reach_before.md`, `.json`.
- `node apps/api/scripts/k4-route-callers.mjs unified-approvals staff-insights hms-integration reports` (K4's, route level, written for this part): `reports/proof/K4/part1_route_callers.md`. For each route: the web files with an `/api/…` literal that reaches it **and that a page reaches by imports** (583 of 661 web files are reached from `apps/web/src/pages`), dead web files, other API source, e2e specs, browser suites; for each module: every importer outside it, and every `@Cron`/`@Interval`/`@OnEvent`/`@Process`.
- Plus by hand: `git grep` for the paths and class names outside the module (results below), and the dynamic call the scripts cannot see (`/api/reports/${generatorPath}`).

Rule used: a screen a page reaches, a job, a webhook, an outside caller, or another module stops a removal ("somebody"). An e2e spec that tests only the removed thing goes with it (rule 23) and is listed. Grade [code] for every line: read in code and by the scripts; outside callers (a provider, the hotel) cannot be seen from the repository.

## unified-approvals (1,149 lines, 3 routes): dead, removed in part 2

| Question | Answer | Proof |
|---|---|---|
| Who imports it | only `app.module.ts` (wiring) | route-callers "importers outside the module (1)" |
| Routes | `GET /api/approvals`, `GET /api/approvals/:id`, `POST /api/approvals/:id/decide` (keys `approvals:read`, `approvals:decide`) | route-callers table |
| Screen | none. The web's approvals screens call `/api/approval-requests` only (`git grep "/api/approval"` in `apps/web/src`: 10 literals, all `approval-requests`). Five web files name `/api/approvals` in **comments** saying not to call it (`lib/supervisor/approvals-contract.ts:10`, `permissions.ts:93`, `manager/api.ts:15`, `context.ts:120`, `dashboard-model.ts:317`); `apps/web/scripts/manager-b2-assertions.ts:233` asserts it is never called | route-callers "pages reach: —", grep |
| Job, listener | none | "jobs and listeners (0)" |
| Webhook, outside caller | none: JWT and a venue key, no API-key guard, no public route | controller guards |
| Tests | `bg2-approvals-and-audit.e2e-spec.ts` (its inbox half; its audit-timeline half reads `UNIFIED_APPROVAL_DECIDED` rows the inbox wrote) | route-callers e2e column |
| Other | `audit-timeline.service.ts:179` maps old `UNIFIED_APPROVAL_*` audit rows to a source name (reads history; stays); `receipts.service.ts:333` a comment | grep |
| Verdict | **dead** | |

## staff-insights (985 lines, 10 routes): dead, parked in part 3

| Question | Answer | Proof |
|---|---|---|
| Who imports it | only `app.module.ts` | route-callers |
| Routes | `/api/staff/weights` (GET, PATCH), `/api/staff/insights` (GET, GET `:employeeId`, POST `generate`), `/api/staff/awards` (POST, GET), `/api/staff/promotion-suggestions` (POST `generate`, GET, PATCH `:id/decision`) | route-callers table |
| Screen | none (no literal in any web file, reached or dead) | "pages reach: —", "dead web 0" |
| Job, listener | none | "jobs and listeners (0)" |
| Webhook, outside caller | none (JWT and venue keys only) | controller guards |
| Tests | `staff-insights.e2e-spec.ts` only | `git grep` for its paths and class names: that spec and `app.module.ts` |
| Verdict | **dead**; code to the tag `archive/pre-cleanup-2026-12` (checked: `git diff archive/pre-cleanup-2026-12 HEAD -- apps/api/src/modules/staff-insights apps/api/test/staff-insights.e2e-spec.ts` is empty); its tables stay | |

## hms-integration (898 lines, 18 routes): stays (the prompt; somebody may call it)

| Question | Answer | Proof |
|---|---|---|
| Who imports it | only `app.module.ts` | route-callers |
| Routes | 18 `GET /api/hms/*`, all on `hms:read:*`, an API-key scope | route-callers table |
| Screen | none | "pages reach: —" |
| Outside caller | **possible**: the hotel system, by API key through `api-key-auth.guard.ts`. Moses has not said that no hotel holds a key | prompt part 3 |
| Tests | `bg7-hms-integration.e2e-spec.ts` (quarantined; comes back in part 6) | |
| Verdict | **somebody (an outside key holder may exist): not removed** | |

## reports, the old module (3,472 lines, 29 routes): 24 generators dead, 5 routes stay

| Route group | Screen (reached from a page) | Other callers | Verdict |
|---|---|---|---|
| `GET /api/reports/catalog` | `lib/manager/api.ts` and `reports-context.ts` hold the call, but no page uses the two hooks that make it (`useManagerReadiness`, `useManagerReportCatalog`: `git grep` finds them only where they are defined) | `reports.e2e-spec.ts` | **stays** (the prompt keeps the catalogue) |
| 24 `POST /api/reports/<generator>` | none. The only caller is `generateManagerReport` (`reports-api.ts:173`, `/api/reports/${generatorPath}`, a path the scripts cannot see), and its only caller is `useManagerReportCatalog`, which no page uses | `reports.e2e-spec.ts`; `bg6-exports-and-downloads.e2e-spec.ts` makes a run with `daily-sales` to export it | **dead**: removed in part 4 after the five ports |
| `GET /api/reports`, `GET /api/reports/:id` | `/manager/reports/runs` ("Reports made before", linked from the Reports screen, `ReportsScreen.tsx:70`) through `useManagerReportRuns` | both e2e specs | **stays** |
| `POST /api/reports/export`, `GET /api/reports/exports/:id/download` | the same runs screen, `useManagerReportExport` (`reports-api.ts:196`, `:236`) | `exports` module imports `ReportsService.createExport` / `getExportFilePath` (`exports.service.ts:152`, `:281`) | **stays** |
| Jobs, listeners | none | | |
