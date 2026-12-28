# packages/db: the database (Prisma on Postgres)

## What is here

- `prisma/models/*.prisma`: every table, one file per subject (venue and people, menu, tables and bookings, orders and kitchen, money at the till, stock and stores, staff, books and tax, suppliers, events, reports and alerts, platform, branches in a group); `_head.prisma` holds the generator and the datasource. Each file says in its first lines what it holds; an enum sits beside the model that uses it. Read these, not the built file.
- `prisma/schema.prisma`: BUILT from `prisma/models/` by `node tools/build-schema.mjs`, the one file Prisma reads. Never edit it; `pnpm check:schema` fails when it and the models differ.
- `prisma/migrations/`: every migration ever applied. Never edit one; add a new one.
- `prisma/rights.ts`: who may do what. One line a key: the key, its holders, what it allows, the ruling.
- `prisma/seed.ts`: roles, rights (from `prisma/rights.ts`), and a small demo organisation. `SEED_SCOPE=rights` writes only roles and rights.
- `demo-venue/`: the demo venue (Tapas Downtown). `demo-venue/run.sh` migrates, seeds and loads it into a throwaway database.

## Where a new thing goes

- A new table or column: in the subject's file under `prisma/models/`, then `node tools/build-schema.mjs`, then a new migration (`prisma migrate dev --create-only` on a throwaway database), applied with `migrate deploy`.
- A new right: one line in `prisma/rights.ts`; the seed creates the row and gives it to exactly the holders written there.
- Demo data: `demo-venue/data/*.json`, fictional cast only, phones `+256 700 000 xxx`.

## The three commands (from the repository root; database URLs in the shell, never in a file)

```bash
loadmaster run db-generate          # prisma generate
loadmaster run db-migrate-deploy    # prisma migrate deploy
loadmaster run db-seed              # idempotent seed
```

The whole demo venue on an empty `nimbus_event_*` database: `packages/db/demo-venue/run.sh`.
