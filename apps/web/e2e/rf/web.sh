#!/usr/bin/env bash
# RF — the web app for RF's browser runs on :3200 (API :4200). A copy of e2e/t8/web.sh on RF's ports.
#
#   apps/web/e2e/rf/web.sh rebuild     stop (by recorded PIDs) → next build → next start -p 3200
#   apps/web/e2e/rf/web.sh stop        stop only
#
# Never `next build` beside a running server in this folder: the build always runs after the stop.
# The PIDs of the tree it starts are kept in $RF_STATE (outside the repo); only those are stopped.
set -euo pipefail
web="$(cd "$(dirname "$0")/../.." && pwd)"
state="${RF_STATE:-${TMPDIR:-/tmp}/rf-web}"
mkdir -p "$state"
pids="$state/pids"

stop() {
  [ -f "$pids" ] || return 0
  while read -r p; do kill "$p" 2>/dev/null || true; done < "$pids"
  sleep 2
  while read -r p; do kill -9 "$p" 2>/dev/null || true; done < "$pids"
  rm -f "$pids"
}

children() { local p="$1"; echo "$p"; for c in $(pgrep -P "$p" 2>/dev/null); do children "$c"; done; }

case "${1:-}" in
  stop) stop ;;
  rebuild)
    stop
    cd "$web"
    NEXT_PUBLIC_KIT_GALLERY=1 NEXT_PUBLIC_API_BASE_URL=http://localhost:4200 corepack pnpm@8.15.0 exec next build > "$state/build.log" 2>&1 \
      || { tail -40 "$state/build.log" >&2; echo "rf web.sh: next build failed" >&2; exit 1; }
    nohup perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' corepack pnpm@8.15.0 exec next start -p 3200 > "$state/start.log" 2>&1 &
    top=$!
    for _ in $(seq 1 60); do curl -s -o /dev/null http://localhost:3200/login && break; sleep 1; done
    children "$top" > "$pids"
    curl -s -o /dev/null -w "rf web.sh: :3200 answers %{http_code}\n" http://localhost:3200/login
    echo "rf web.sh: pids $(tr '\n' ' ' < "$pids")" ;;
  *) echo "usage: web.sh rebuild|stop" >&2; exit 2 ;;
esac
