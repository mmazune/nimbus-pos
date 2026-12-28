# tools: the repository's own checks and helpers

## What is here

- `check-secrets.mjs` (`pnpm check:secrets`): no credential in anything git would commit. Its test: `check-secrets.test.mjs`.
- `check-repo.mjs` (`pnpm check:repo`): the repository stays light; one agent memory file (`CLAUDE.md`).
- `check-event.mjs` (`pnpm check:event`): no card data in source, schema or migrations. Exceptions in `check-event.allow.json`.
- `check-ui.mjs` (`pnpm check:ui`): new screens are made from the kit only. Exceptions in `check-ui.allow.json`.
- `check-web-reach.mjs` (`pnpm check:reach`): every web file is reached from a page. Kept files in `check-web-reach.allow.json`; its test beside it.
- `build-schema.mjs`: builds `packages/db/prisma/schema.prisma` from `prisma/models/*.prisma`; with `--check` (`pnpm check:schema`, in `verify`) it fails when the two differ.
- `check-runbook-env.mjs`: `docs/deploy/RUNBOOK.md` names every setting the code reads.
- `reach-register.mjs`: how much of each API module the screens and tests reach (read only).
- `test-env.sh`: a throwaway local test database, and the guard that refuses any other address. `t9-`, `t13-`, `t15-fresh-db.sh`: a fresh `nimbus_event_*` database, migrated and seeded.
- `qa/`: launchers for isolated QA runs (see `qa/README.md`). `probes/`: proof scripts a report names.

## Where a new thing goes

- A new check: a `check-<what>.mjs` here that prints what it covered and exits 1 on a fault, a script in the root `package.json`, a loadmaster task, and one planted fault that turns it red before it is trusted.

## The three commands (from the repository root)

```bash
loadmaster run check-secrets
loadmaster run check-repo
loadmaster run check-event
```

With `check:schema` they are `pnpm verify`; `verify:web` adds lint, typecheck, `check:ui` and `check:reach` for the web.
