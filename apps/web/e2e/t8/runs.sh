#!/usr/bin/env bash
# T8 — N runs in a row of every browser suite, each run on fresh demo venues:
#   part A: T1's, T3's and T5's suites (e2e/t1 e2e/order e2e/t5) on one venue;
#   part B: T8's suites (e2e/t8) on a second venue, because T5's split case leaves the venue unable
#           to open a new bill (T5 decision 20, T6's order-number defect, listed for T9).
#   apps/web/e2e/t8/runs.sh <N> <label>
# Results (Playwright's line reporter, test names and counts only) go to reports/proof/T8/runs/.
set -uo pipefail
web="$(cd "$(dirname "$0")/../.." && pwd)"
out="$web/../../reports/proof/T8/runs"
mkdir -p "$out"
n="${1:-3}"; label="${2:-final}"
cd "$web"
for i in $(seq 1 "$n"); do
  sha="$(git rev-parse --short HEAD)"
  for part in A B; do
    if [ "$part" = A ]; then specs="e2e/t1 e2e/order e2e/t5"; else specs="e2e/t8"; fi
    f="$out/$label-run$i-$part.txt"
    echo "=== $label run $i part $part on $sha $(date -u +%FT%TZ): $specs" > "$f"
    # The PIN scan (Done-when 5) runs in the same venue session, after the tests, over the proof
    # files, the test output and this run's API log.
    log="${TMPDIR:-/tmp}/t8-api-$label-$i-$part.log"
    T8_API_LOG="$log" T1_FLOOR_FIXTURE=1 ./e2e/t8/stack.sh bash -c "npx playwright test $specs --project=vp-1440x900 --reporter=line --trace=off; s=\$?; node e2e/t8/pin-scan.mjs; p=\$?; [ \$s -eq 0 ] && [ \$p -eq 0 ]" 2>&1 \
      | grep -vE "^\s+at |^\s*$" >> "$f"
    echo "exit ${PIPESTATUS[0]}" >> "$f"
    rm -f "$log"
    tail -8 "$f" | grep -E "passed|failed|flaky|skipped|exit|pin-scan" | sed "s/^/$label run $i $part: /"
  done
done
