#!/usr/bin/env bash
# T8 — one browser run on a fresh demo venue, on the owner's Mac (docs/prompts/LOCAL-RUN.md).
#
#   apps/web/e2e/t8/stack.sh <command…>   e.g. stack.sh npx playwright test e2e/t8 --project=vp-1440x900
#
# The Mac version of e2e/t5/stack.sh. In order, inside this one process tree:
#   1. An empty database nimbus_event_t8_<random> on the throwaway Postgres at 127.0.0.1:55432
#      (user postgres, no password; T8 decision 1 for the name). The URL lives in this shell only.
#   2. packages/db/demo-venue/run.sh loads Tapas Downtown. Its sign-in table (stderr) is read into a
#      shell variable, never written: it reaches the tests only as T5_SIGNIN in their environment.
#   3. db:seed runs again so the venue's tables join their areas (T5 decision 3).
#   4. The built API (apps/api/dist) starts on :4100 with JWT secrets minted for this boot.
#   5. The command runs with PW_API_URL, PW_BRANCH_ID, T5_SIGNIN, T5_DB and T8_DB_URL set.
#   6. The API this script started is stopped by its PID (rule 19) and the database is dropped;
#      T8_KEEP=1 keeps it. Only nimbus_event_t8_* databases are made or dropped: the server on 55432
#      holds other projects' databases, which are never touched.
# The web app must already be running on PW_BASE_URL (default http://localhost:3100), built with
# NEXT_PUBLIC_API_BASE_URL=http://localhost:4100.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$root"

PG="postgresql://postgres@127.0.0.1:55432"
# J1: STACK_API_PORT, STACK_WEB_PORT and STACK_TRACK choose the ports and the database's track name
# (J1 runs on API :4400, web :3400, databases nimbus_event_j1_*). The defaults are T8's own.
ap="${STACK_API_PORT:-4100}"; wp="${STACK_WEB_PORT:-3100}"; trk="${STACK_TRACK:-t8}"
case "$trk" in *[!a-z0-9]*) echo "t8-stack: STACK_TRACK a-z 0-9 only" >&2; exit 1 ;; esac
if curl -s -o /dev/null "http://localhost:$ap/api/health"; then
  echo "t8-stack: something already answers on :$ap; refusing (a stale API would run on the wrong database)" >&2
  exit 1
fi
db="nimbus_event_${trk}_$(openssl rand -hex 4)"
psql "$PG/postgres" -X -q -tA -c "create database $db" >/dev/null
echo "t8-stack: database $db" >&2
export DATABASE_URL="$PG/$db" DIRECT_DATABASE_URL="$PG/$db"

exec 3>&1
signin_table="$(packages/db/demo-venue/run.sh 2>&1 1>&3 | cat)"
exec 3>&-
T5_SIGNIN="$(printf '%s\n' "$signin_table" | awk '
  /^  [a-z]+[0-9] / { key=$1; for (i=2;i<=NF;i++) if ($i ~ /@/) break;
                      email=$i; pw=$(i+1); pin=$(i+2); if (pin !~ /^[0-9]+$/) pin="";
                      printf "%s%s=%s|%s|%s", sep, key, email, pw, pin; sep="," }')"
unset signin_table
[ -n "$T5_SIGNIN" ] || { echo "t8-stack: no sign-in table came back from the loader" >&2; exit 1; }

(cd packages/db && corepack pnpm@8.15.0 db:seed >/dev/null)
q() { psql "$PG/$db" -X -tA -c "$1" | tr -d '[:space:]'; }
branch="$(q "select id from branches where slug='tapas-downtown'")"
no_area="$(q "select count(*) from tables where branch_id='$branch' and area_id is null")"
[ "$no_area" = "0" ] || { echo "t8-stack: $no_area venue tables have no area" >&2; exit 1; }

export JWT_ACCESS_SECRET="$(openssl rand -hex 32)" JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
export API_PORT="$ap" API_CORS_ORIGINS="${PW_BASE_URL:-http://localhost:$wp}"
(cd apps/api && exec node dist/main.js) > "${T8_API_LOG:-/dev/null}" 2>&1 &
api_pid=$!
cleanup() {
  kill "$api_pid" 2>/dev/null || true; wait "$api_pid" 2>/dev/null || true
  if [ "${T8_KEEP:-0}" != "1" ]; then psql "$PG/postgres" -X -q -c "drop database if exists $db" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT
for _ in $(seq 1 90); do
  curl -sf "http://localhost:$ap/api/health" >/dev/null 2>&1 && break
  sleep 1
done
curl -sf "http://localhost:$ap/api/health" >/dev/null || { echo "t8-stack: the API did not come up" >&2; exit 1; }
unset JWT_ACCESS_SECRET JWT_REFRESH_SECRET
export T8_DB_URL="$DATABASE_URL"
unset DATABASE_URL DIRECT_DATABASE_URL
echo "t8-stack: API pid $api_pid on :$ap, branch $branch" >&2

# T8 decision 3: a Chromium of T8's own. Another session's `playwright install` removed the shared
# copy mid-run, so the browser lives where no other session's install will tidy it away.
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/Library/Caches/ms-playwright-t8}"
export PW_API_URL="http://localhost:$ap" PW_BRANCH_ID="$branch" T5_SIGNIN T5_DB="$db"
export PW_BASE_URL="${PW_BASE_URL:-http://localhost:$wp}"
cd "$root/apps/web"
"$@"
