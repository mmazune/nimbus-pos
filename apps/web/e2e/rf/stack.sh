#!/usr/bin/env bash
# RF — one browser run on a fresh demo venue, on RF's own ports (LOCAL-RUN.md: web 3200, API 4200).
#
#   apps/web/e2e/rf/stack.sh <command…>   e.g. stack.sh npx playwright test e2e/t5/ --project=vp-1440x900
#
# A copy of e2e/t8/stack.sh (T11's), changed only in its ports (4200 for 4100, 3200 for 3100) and its
# database name (nimbus_event_rf_<random>), so RF never runs on T14's :3100/:4100. In order:
#   1. An empty database nimbus_event_rf_<random> on the throwaway Postgres at 127.0.0.1:55432.
#   2. packages/db/demo-venue/run.sh loads Tapas Downtown; its sign-in table (stderr) is read into a
#      shell variable, never written, and reaches the tests only as T5_SIGNIN.
#   3. db:seed runs again so the venue's tables join their areas.
#   4. The built API (apps/api/dist) starts on :4200 with JWT secrets minted for this boot.
#   5. The command runs with PW_API_URL, PW_BRANCH_ID, T5_SIGNIN, T5_DB and T8_DB_URL set.
#   6. The API this script started is stopped by its PID and the database is dropped (RF_KEEP=1 keeps it).
# The web app must already be running on PW_BASE_URL (default http://localhost:3200), built with
# NEXT_PUBLIC_API_BASE_URL=http://localhost:4200 (apps/web/e2e/rf/web.sh rebuild).
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$root"

PG="postgresql://postgres@127.0.0.1:55432"
if curl -s -o /dev/null http://localhost:4200/api/health; then
  echo "rf-stack: something already answers on :4200; refusing (a stale API would run on the wrong database)" >&2
  exit 1
fi
db="nimbus_event_rf_$(openssl rand -hex 4)"
psql "$PG/postgres" -X -q -tA -c "create database $db" >/dev/null
echo "rf-stack: database $db" >&2
export DATABASE_URL="$PG/$db" DIRECT_DATABASE_URL="$PG/$db"

exec 3>&1
signin_table="$(packages/db/demo-venue/run.sh 2>&1 1>&3 | cat)"
exec 3>&-
T5_SIGNIN="$(printf '%s\n' "$signin_table" | awk '
  /^  [a-z]+[0-9] / { key=$1; for (i=2;i<=NF;i++) if ($i ~ /@/) break;
                      email=$i; pw=$(i+1); pin=$(i+2); if (pin !~ /^[0-9]+$/) pin="";
                      printf "%s%s=%s|%s|%s", sep, key, email, pw, pin; sep="," }')"
unset signin_table
[ -n "$T5_SIGNIN" ] || { echo "rf-stack: no sign-in table came back from the loader" >&2; exit 1; }

(cd packages/db && corepack pnpm@8.15.0 db:seed >/dev/null)
q() { psql "$PG/$db" -X -tA -c "$1" | tr -d '[:space:]'; }
branch="$(q "select id from branches where slug='tapas-downtown'")"
no_area="$(q "select count(*) from tables where branch_id='$branch' and area_id is null")"
[ "$no_area" = "0" ] || { echo "rf-stack: $no_area venue tables have no area" >&2; exit 1; }

export JWT_ACCESS_SECRET="$(openssl rand -hex 32)" JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
export API_PORT=4200 API_CORS_ORIGINS="${PW_BASE_URL:-http://localhost:3200}"
(cd apps/api && exec node dist/main.js) > "${RF_API_LOG:-/dev/null}" 2>&1 &
api_pid=$!
cleanup() {
  kill "$api_pid" 2>/dev/null || true; wait "$api_pid" 2>/dev/null || true
  if [ "${RF_KEEP:-0}" != "1" ]; then psql "$PG/postgres" -X -q -c "drop database if exists $db" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT
for _ in $(seq 1 90); do
  curl -sf http://localhost:4200/api/health >/dev/null 2>&1 && break
  sleep 1
done
curl -sf http://localhost:4200/api/health >/dev/null || { echo "rf-stack: the API did not come up" >&2; exit 1; }
unset JWT_ACCESS_SECRET JWT_REFRESH_SECRET
export T8_DB_URL="$DATABASE_URL"
unset DATABASE_URL DIRECT_DATABASE_URL
echo "rf-stack: API pid $api_pid on :4200, branch $branch" >&2

export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/Library/Caches/ms-playwright-rf}"
export PW_API_URL=http://localhost:4200 PW_BRANCH_ID="$branch" T5_SIGNIN T5_DB="$db"
export PW_BASE_URL="${PW_BASE_URL:-http://localhost:3200}"
cd "$root/apps/web"
"$@"
