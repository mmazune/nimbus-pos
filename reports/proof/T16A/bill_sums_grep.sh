#!/usr/bin/env bash
# Done-when 2: no place outside the one bill function adds or takes away a discount, a service
# charge or a tax on a bill, sums a bill's subtotal or total, or writes a bill's tax as a fixed 0.
# The same patterns run at the base commit and on the working tree.
# v2 (29 Dec): v1 missed quick-sale's own sum at base (subtotal = subtotal.add(...), tax 0);
# PAT2 and PAT3 catch it, seen below at the base commit.
set -u
cd /Users/mosesmazune/Code/nimbus-t16a
PAT1='(\.(add|sub)\([^)]*([dD]iscount|[sS]erviceCharge|service_charge|[tT]ax))|(([dD]iscount|[sS]erviceCharge|[tT]ax)[A-Za-z]*\)?\.(add|sub)\()'
PAT2='([sS]ubtotal|[tT]otal)[A-Za-z]* *= *([sS]ubtotal|[tT]otal)[A-Za-z]*\.(add|sub)\('
PAT3='tax: *new (Prisma\.)?Decimal\(0\)'
echo "pattern 1 (discount, service charge, tax added or taken away): $PAT1"
echo "pattern 2 (a bill's subtotal or total summed by hand): $PAT2"
echo "pattern 3 (a bill's tax written as a fixed 0): $PAT3"
echo "scope: apps/api/src, bills only (orders, discounts, pos-handoff, quick-sale, payments, money-capture, money-exceptions, common/money), no *.spec.ts"
SCOPE=(apps/api/src/modules/orders apps/api/src/modules/discounts apps/api/src/modules/pos-handoff apps/api/src/modules/quick-sale apps/api/src/modules/payments apps/api/src/modules/money-capture apps/api/src/modules/money-exceptions apps/api/src/common/money)
for P in "$PAT1" "$PAT2" "$PAT3"; do
  echo
  echo "######## $P"
  echo "== at the base commit d95e399e"
  git grep -n -E "$P" d95e399e -- "${SCOPE[@]}" ':!*.spec.ts' || echo "(none)"
  echo "== now (HEAD and working tree)"
  git grep -n -E --untracked "$P" -- "${SCOPE[@]}" ':!*.spec.ts' || echo "(none)"
done
echo
echo "== the whole API now, every module, pattern 1 (for the record; accounts payable/receivable are supplier and house invoices, not bills)"
git grep -n -E --untracked "$PAT1" -- apps/api/src ':!*.spec.ts' || echo "(none)"
