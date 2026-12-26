#!/usr/bin/env bash
# T15 — a fresh throwaway database on the owner's Mac (docs/prompts/LOCAL-RUN.md, Mac rule 4).
#   tools/t15-fresh-db.sh <suffix>      # drops and recreates nimbus_event_t15_<suffix>, migrates, seeds
#   tools/t15-fresh-db.sh <suffix> --empty   # migrates only (for restore drills), no seed
# Postgres 16 in Docker on 127.0.0.1:55432, user postgres, no password, local only.
# The name keeps the `nimbus_event_` prefix the e2e guard requires; `t15_` marks the track.
# It never reads or writes an .env file and never touches another track's database.
set -euo pipefail
suffix="${1:?give a suffix, e.g. a}"
case "$suffix" in *[!a-z0-9_]*) echo "suffix: a-z 0-9 _ only" >&2; exit 1 ;; esac
db="nimbus_event_t15_${suffix}"
url="postgresql://postgres@127.0.0.1:55432/${db}"
psql -h 127.0.0.1 -p 55432 -U postgres -qc "DROP DATABASE IF EXISTS ${db} WITH (FORCE)"
psql -h 127.0.0.1 -p 55432 -U postgres -qc "CREATE DATABASE ${db}"
cd "$(dirname "$0")/../packages/db"
DATABASE_URL="$url" DIRECT_DATABASE_URL="$url" npx prisma migrate deploy >/dev/null
if [ "${2:-}" != "--empty" ]; then
  DATABASE_URL="$url" DIRECT_DATABASE_URL="$url" npx ts-node --project tsconfig.seed.json prisma/seed.ts >/dev/null
fi
echo "ready: ${db}"
