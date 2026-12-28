#!/usr/bin/env bash
# T8 — N runs in a row of every browser suite, each run on fresh demo venues:
#   part A: T1's, T3's and T5's suites (e2e/t1 e2e/order e2e/t5) on one venue;
#   part B: T8's suites (e2e/t8) on a second venue, because T5's split case leaves the venue unable
#           to open a new bill (T5 decision 20, T6's order-number defect, listed for T9);
#   part C: T8's chains again on a third venue with the waiter's and chef's terminals at 390 × 844.
#   apps/web/e2e/t8/runs.sh <N> <label>
# Results (Playwright's line reporter, test names and counts only) go to reports/proof/T8/runs/.
set -uo pipefail
web="$(cd "$(dirname "$0")/../.." && pwd)"
# T11: results go to reports/proof/T11/runs; T11's specs live in e2e/t8 (t11-*); part C adds T11's chains.
out="$web/../../reports/proof/${RUNS_TRACK:-T11}/runs"
mkdir -p "$out"
n="${1:-3}"; label="${2:-final}"
cd "$web"
red=0
for i in $(seq 1 "$n"); do
  sha="$(git rev-parse --short HEAD)"
  for part in A B C; do
    # C: the chains again with the waiter's and the chef's terminals at 390 × 844.
    phone=0
    # T11: a trailing slash, because Playwright reads each as a pattern ("e2e/t1" also matched e2e/t10).
    if [ "$part" = A ]; then specs="e2e/t1/ e2e/order/ e2e/t5/"; elif [ "$part" = B ]; then specs="e2e/t8/"; else specs="e2e/t8/chains.spec.ts $(cd "$web" && ls e2e/t8/t11-*chain*.spec.ts 2>/dev/null | tr '\n' ' ')"; phone=1; fi
    f="$out/$label-run$i-$part.txt"
    echo "=== $label run $i part $part on $sha $(date -u +%FT%TZ): $specs" > "$f"
    # The PIN scan (Done-when 5) runs in the same venue session, after the tests, over the proof
    # files, the test output and this run's API log.
    log="${TMPDIR:-/tmp}/t8-api-$label-$i-$part.log"
    T8_PROOF_DIR="$web/../../reports/proof/T11/t8" T8_PHONE="$phone" T8_API_LOG="$log" T1_FLOOR_FIXTURE=1 ./e2e/t8/stack.sh bash -c "npx playwright test $specs --project=vp-1440x900 --reporter=line --trace=off; s=\$?; node e2e/t8/pin-scan.mjs; p=\$?; [ \$s -eq 0 ] && [ \$p -eq 0 ]" 2>&1 \
      | grep -vE "^\s+at |^\s*$" >> "$f"
    code=${PIPESTATUS[0]}
    echo "exit $code" >> "$f"
    # T11: any red part makes the whole task red (it used to return the last part's status only).
    [ "$code" -eq 0 ] || red=1
    rm -f "$log"
    tail -8 "$f" | grep -E "passed|failed|flaky|skipped|exit|pin-scan" | sed "s/^/$label run $i $part: /"
  done
done
exit "$red"
