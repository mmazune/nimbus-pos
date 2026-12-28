#!/usr/bin/env bash
# T14 — every earlier browser suite (T1 to T12), N runs in a row, each part on its own fresh demo venue,
# against the API built from this branch (T13's engines) on :4100 and the web on :3100.
#
#   apps/web/e2e/t14/suites.sh <N> <label> [parts]      parts default "A B C D E"
#
#   A  T1's, T3's and T5's suites (e2e/t1/ e2e/order/ e2e/t5/)            T8's stack, one venue
#   B  T8's and T11's suites (e2e/t8/)                                       T8's stack, a second venue
#   C  the chains again with the waiter's and chef's terminals at 390 × 844  T8's stack, a third venue
#   D  T10's journeys and its proof spec (e2e/t10)                           T10's stack, a fourth venue
#   E  T12's journeys and shots (e2e/t12)                                    T10's stack, a fifth venue
#
# Results (Playwright's line reporter: test names and counts only, no credential) go to
# reports/proof/T14/suites/<label>-run<i>-<part>.txt. The web app must already answer on :3100
# (apps/web/e2e/t8/web.sh rebuild). Each stack stops the API it started by its PID and drops its database.
set -uo pipefail
web="$(cd "$(dirname "$0")/../.." && pwd)"
# J1: SUITES_PROOF (the proof folder), STACK_API_PORT, STACK_WEB_PORT and STACK_TRACK choose where the
# results go, the ports and the databases' track name. The defaults are T14's own.
proof="${SUITES_PROOF:-$web/../../reports/proof/T14}"
export STACK_API_PORT="${STACK_API_PORT:-4100}" STACK_WEB_PORT="${STACK_WEB_PORT:-3100}" STACK_TRACK="${STACK_TRACK:-t14}"
out="$proof/suites"
mkdir -p "$out"
n="${1:-3}"; label="${2:-run}"; parts="${3:-A B C D E}"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/Library/Caches/ms-playwright-t14}"
export PW_BASE_URL="http://localhost:$STACK_WEB_PORT"
cd "$web"
red=0
for i in $(seq 1 "$n"); do
  sha="$(git rev-parse --short HEAD)"
  for part in $parts; do
    f="$out/$label-run$i-$part.txt"
    log="${TMPDIR:-/tmp}/t14-api-$label-$i-$part.log"
    echo "=== $label run $i part $part on $sha $(date -u +%FT%TZ)" > "$f"
    case "$part" in
      A|B|C)
        phone=0
        if [ "$part" = A ]; then specs="e2e/t1/ e2e/order/ e2e/t5/"
        elif [ "$part" = B ]; then specs="e2e/t8/"
        else specs="e2e/t8/chains.spec.ts $(ls e2e/t8/t11-*chain*.spec.ts | tr '\n' ' ')"; phone=1; fi
        echo "specs: $specs" >> "$f"
        T8_PROOF_DIR="$proof/t8" T8_PHONE="$phone" T8_API_LOG="$log" T1_FLOOR_FIXTURE=1 \
          ./e2e/t8/stack.sh bash -c "npx playwright test $specs --project=vp-1440x900 --reporter=line --trace=off; s=\$?; node e2e/t8/pin-scan.mjs; p=\$?; [ \$s -eq 0 ] && [ \$p -eq 0 ]" 2>&1 \
          | grep -vE "^\s+at |^\s*$" >> "$f"
        code=${PIPESTATUS[0]} ;;
      D)
        echo "specs: e2e/t10 journeys + proof" >> "$f"
        T10_API_LOG="$log" T10_PROOF_DIR="$proof/t10-rerun/" \
          ./e2e/t10/stack.sh bash -c "npx playwright test -c e2e/t10/playwright.config.ts --reporter=line; s=\$?; npx playwright test -c e2e/t10/proof.config.ts --reporter=line; p=\$?; [ \$s -eq 0 ] && [ \$p -eq 0 ]" 2>&1 \
          | grep -vE "^\s+at |^\s*$" >> "$f"
        code=${PIPESTATUS[0]} ;;
      E)
        echo "specs: e2e/t12" >> "$f"
        T10_API_LOG="$log" T12_PROOF_DIR="$proof/t12-rerun/" \
          ./e2e/t10/stack.sh npx playwright test -c e2e/t12/playwright.config.ts --reporter=line 2>&1 \
          | grep -vE "^\s+at |^\s*$" >> "$f"
        code=${PIPESTATUS[0]} ;;
    esac
    echo "exit $code" >> "$f"
    [ "$code" -eq 0 ] || red=1
    rm -f "$log"
    tail -10 "$f" | grep -E "passed|failed|flaky|skipped|exit|pin-scan" | sed "s/^/$label run $i $part: /"
  done
done
exit "$red"
