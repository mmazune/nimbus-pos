# apps/api: the API (NestJS)

## What is here

- `src/main.ts`, `src/app.module.ts`: start-up, and the list of every module.
- `src/modules/<module>/`: one folder per subject: controller, service, DTOs, and the unit tests (`*.spec.ts`) beside the code. One line each in `docs/MODULES.md`.
- `src/common/`: what every module shares: sign-in and guards, the audit log, numbering, idempotency, PIN checks, branch scope, pagination, the Prisma service.
- `test/*.e2e-spec.ts`: tests against a real, throwaway database; `test/support/` holds their helpers.
- `scripts/`: a read-only script a report names.

## Where a new thing goes

- A new route: in the module that owns its record (`docs/MODULES.md`). Its right is one line in `packages/db/prisma/rights.ts`, checked with `@Permissions`.
- A new module: `src/modules/<name>/`, listed in `app.module.ts` and in `docs/MODULES.md`.
- A new table or column: `packages/db` (its README).
- A unit test beside its file; an e2e test in `test/`, on a database named `nimbus_event_*`.

## The three commands (from the repository root)

```bash
loadmaster run api-typecheck
loadmaster run api-unit -- <test name>
loadmaster run api-e2e -- <spec name>   # DATABASE_URL set in the shell to a throwaway nimbus_event_* database
```

Run it: `corepack pnpm@8.15.0 --filter @nimbus-pos/api dev` (port `API_PORT`, routes under `/api`, health at `/api/health`).
