#!/usr/bin/env bash
# The web app for the browser runs: stop the server this script started, build, start again.
#
#   apps/web/e2e/t8/web.sh rebuild     stop (by recorded PIDs) → next build → next start -p 3100
#   apps/web/e2e/t8/web.sh stop        stop only
#
# Rule 19: never `next build` beside a running server in this folder, so the build always runs after
# the stop. The PIDs of the whole tree it starts are kept in $T8_STATE (outside the repo) and only
# those are ever stopped; nothing is stopped by name.
set -euo pipefail
web="$(cd "$(dirname "$0")/../.." && pwd)"
state="${T8_STATE:-${TMPDIR:-/tmp}/t8-web}"
# STACK_API_PORT and STACK_WEB_PORT choose the ports (J1: API 4400, web 3400); the are the defaults.
ap="${STACK_API_PORT:-4100}"; wp="${STACK_WEB_PORT:-3100}"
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
    # S0 part 6: no API address is baked in; the small file beside the app says which API to ask.
    NEXT_PUBLIC_KIT_GALLERY=1 corepack pnpm@8.15.0 exec next build > "$state/build.log" 2>&1 \
      || { tail -40 "$state/build.log" >&2; echo "web.sh: next build failed" >&2; exit 1; }
    printf '{ "api": "http://localhost:%s" }\n' "$ap" > "$web/out/nimbus.json"
    # S0 part 6: the build is plain files in out/; a plain folder server (no Next.js) serves them.
    # The server leaves the caller's process group (setsid), so a loadmaster slot is not held by it.
    nohup perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' node "$web/e2e/s0/serve-out.mjs" "$web/out" "$wp" > "$state/start.log" 2>&1 &
    top=$!
    for _ in $(seq 1 60); do curl -s -o /dev/null "http://localhost:$wp/login" && break; sleep 1; done
    children "$top" > "$pids"
    curl -s -o /dev/null -w "web.sh: :$wp answers %{http_code}\n" "http://localhost:$wp/login"
    echo "web.sh: pids $(tr '\n' ' ' < "$pids")" ;;
  *) echo "usage: web.sh rebuild|stop" >&2; exit 2 ;;
esac
