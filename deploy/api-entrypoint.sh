#!/bin/sh
# Nimbus POS API container entrypoint.
#   serve    start the API (the default)
#   migrate  `prisma migrate deploy` against $DATABASE_URL / $DIRECT_DATABASE_URL, then exit
#   rights   roles and rights only, from packages/db/prisma/rights.ts (the seed with SEED_SCOPE=rights), then exit
# Never `migrate dev`, never `db push`, never the seed: a venue is loaded with the demo-venue
# loader's model, by hand (docs/deploy/RUNBOOK.md).
set -eu
cmd="${1:-serve}"
case "$cmd" in
  serve)
    cd /app/apps/api
    exec node dist/main.js
    ;;
  migrate)
    cd /app/packages/db
    exec ./node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma
    ;;
  rights)
    # roles and rights only (SEED_SCOPE=rights): no demo organisation, people, PINs or menu.
    # Safe to run again; it is what a new release's rights changes need. It sets each right's
    # holders among the eleven roles exactly as rights.ts says (docs/deploy/RUNBOOK.md: list the
    # pairs first on a database seeded before this version).
    cd /app/packages/db
    SEED_SCOPE=rights exec ./node_modules/.bin/ts-node --project tsconfig.seed.json prisma/seed.ts
    ;;
  *)
    echo "nimbus-api: unknown command '$cmd' (serve | migrate | rights)" >&2
    exit 64
    ;;
esac
