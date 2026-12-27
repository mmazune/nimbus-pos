#!/bin/bash
# about 7 minutes. It builds the restaurant beside your own page and plants one fault at a time in a copy: every line must end in FAULTS, and the untouched page in "no faults"
cd "$(dirname "$0")"; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
try() { python3 - "$2" "$3" <<'PY'
import sys
t=open('restaurant.html').read(); a,b=sys.argv[1:]; assert a in t,a; open('planted.html','w').write(t.replace(a,b,1))
PY
printf '%-58s' "$1"; PAGE="$PWD/planted.html" OUT=/tmp/planted-files node check.js --quick | grep -A1 '^$\|  1 \|FAULTS\|no faults' | tail -1 | cut -c1-120; }
node build.js pos --out=restaurant.html > /dev/null; printf '%-58s' "nothing planted"; PAGE="$PWD/restaurant.html" node check.js --quick | tail -1
try "a cashier counts twice without being asked" "if (done) { HACT.hopen(done.no); return toast(" "if (done && 0) { HACT.hopen(done.no); return toast("
try "a drawer that is sent back reads as empty" "(h.st === 'back' || h.st === 'draft' && h.old.length ? h.old.at(-1).ans : h.ans).cash" "h.ans.cash"
try "missing money is not urgent" "&& worst(h) > LIMIT ? [h.st" "&& worst(h) > 9e9 ? [h.st"
try "a No goes through without its reason" "typeof v[o] === 'string' && enough(v[o])" "typeof v[o] === 'string'"
try "a signed report follows what comes later" "h.snap = o;" "h.snap = null;"
try "somebody sells on a day off" "if (onNow(b.waiter, D, b.min)) return;" "return;"
try "a total under an empty column" "rows.length && rows.every(r => r[c.k] == null) ? null" "false ? null"
try "the cashier is told by how much" "blind: h => h.sent != null" "blind: h => false && h.sent != null"
try "a walk-out is decided and gone" "unread = h => isTopMe()" "unread = h => false && isTopMe()"
try "words cut in a file" "const fold = (t, s, w, max) =>" "const fold = (t, s, w, max) => wide(t, s, w) > max ? [t.slice(0, 9) + '\u2026'] :"
try "a phone table wider than its card" ".pr{display:grid;" ".pr{min-width:430px;display:grid;"
try "one line on top of another" ".figs .c{" ".figs .c{margin-top:-20px;"
rm -f planted.html restaurant.html
