#!/usr/bin/env bash
# T10 — one run on a fresh demo venue, on this Mac, from one shell, with no credential in any file.
#
#   apps/web/e2e/t10/stack.sh <command…>
#
# In order, inside this one process tree:
#   1. An empty throwaway database nimbus_event_t10_<random> on the Mac's Postgres (127.0.0.1:55432,
#      LOCAL-RUN.md). The name starts nimbus_event_ because the venue loader refuses any other (D1).
#   2. packages/db/demo-venue/run.sh loads Tapas Downtown. Its sign-in table (stderr, shown once)
#      is read into a shell variable here, never written; it reaches the command only as T10_SIGNIN.
#   3. db:seed runs again so the venue's tables join their areas (as T5's stack does).
#   4. The built API (apps/api/dist) starts on :4200 with JWT secrets minted for this boot.
#   5. The command runs with PW_API_URL, PW_BRANCH_ID, T10_SIGNIN and T10_DB set.
#   6. The API this script started is stopped by its PID; the database is dropped unless T10_KEEP=1.
# The web app must already be running on PW_BASE_URL (default http://localhost:3200).
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$root"

PG="postgresql://postgres@127.0.0.1:55432"
for v in DATABASE_URL DIRECT_DATABASE_URL; do unset "$v"; done
# T12 runs set STACK_TRACK=t12 so its databases carry its own name (T12 decision D3).
db="nimbus_event_${STACK_TRACK:-t10}_$(openssl rand -hex 4)"
psql "$PG/postgres" -X -q -c "create database $db" >/dev/null
# Run the throwaway database in UTC, as the cloud database runs (this Mac's container defaults to Kampala).
psql "$PG/postgres" -X -q -c "alter database $db set timezone to 'UTC'" >/dev/null
export DATABASE_URL="$PG/$db" DIRECT_DATABASE_URL="$PG/$db"
echo "t10-stack: database $db" >&2

api_pid=""
cleanup() {
  if [ -n "$api_pid" ]; then kill "$api_pid" 2>/dev/null || true; wait "$api_pid" 2>/dev/null || true; fi
  if [ "${T10_KEEP:-0}" != "1" ]; then psql "$PG/postgres" -X -q -c "drop database if exists $db" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT

# The loader prints the sign-in table on stderr. Keep it in memory only.
exec 3>&1
signin_table="$(packages/db/demo-venue/run.sh 2>&1 1>&3 | cat)"
exec 3>&-
T10_SIGNIN="$(printf '%s\n' "$signin_table" | awk '
  /^  [a-z]+[0-9] / { key=$1; role=$2; for (i=2;i<=NF;i++) if ($i ~ /@/) break;
                      email=$i; pw=$(i+1); pin=$(i+2); if (pin !~ /^[0-9]+$/) pin="";
                      printf "%s%s=%s|%s|%s|%s", sep, key, email, pw, pin, role; sep="," }')"
unset signin_table
[ -n "$T10_SIGNIN" ] || { echo "t10-stack: no sign-in table came back from the loader" >&2; exit 1; }

(cd packages/db && corepack pnpm@8.15.0 db:seed >/dev/null)
q() { psql "$PG/$db" -X -tAc "$1" | tr -d '[:space:]'; }
branch="$(q "select id from branches where slug='tapas-downtown'")"
no_area="$(q "select count(*) from tables where branch_id='$branch' and area_id is null")"
[ "$no_area" = "0" ] || { echo "t10-stack: $no_area venue tables have no area" >&2; exit 1; }

export JWT_ACCESS_SECRET="$(openssl rand -hex 32)" JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
# T14: STACK_API_PORT chooses the API's port (T14 runs on :4100; :4200 now belongs to the RF session).
port="${STACK_API_PORT:-4200}"
if curl -s -o /dev/null "http://localhost:$port/api/health"; then
  echo "t10-stack: something already answers on :$port; refusing (a stale API would run on the wrong database)" >&2
  exit 1
fi
export API_PORT="$port" API_CORS_ORIGINS="${PW_BASE_URL:-http://localhost:3200}"
(cd apps/api && exec node dist/main.js) > "${T10_API_LOG:-/dev/null}" 2>&1 &
api_pid=$!
for _ in $(seq 1 90); do
  curl -sf "http://localhost:$port/api/health" >/dev/null 2>&1 && break
  sleep 1
done
curl -sf "http://localhost:$port/api/health" >/dev/null || { echo "t10-stack: the API did not come up" >&2; exit 1; }
unset JWT_ACCESS_SECRET JWT_REFRESH_SECRET DATABASE_URL DIRECT_DATABASE_URL
echo "t10-stack: API pid $api_pid on :$port, branch $branch" >&2

export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$root/node_modules/.pw-browsers}"
export PW_API_URL="http://localhost:$port" PW_BASE_URL="${PW_BASE_URL:-http://localhost:3200}" PW_BRANCH_ID="$branch" T10_SIGNIN T10_DB="$db"
cd "$root/apps/web"
"$@"
