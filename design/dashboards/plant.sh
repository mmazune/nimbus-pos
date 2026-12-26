#!/bin/bash
# plant one fault at a time in a copy of the page: every line must end in FAULTS, and the untouched page in "no faults"
cd "$(dirname "$0")"; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
try() { python3 - "$2" "$3" <<'PY'
import sys
t=open('index.html').read(); a,b=sys.argv[1:]; assert a in t,a; open('planted.html','w').write(t.replace(a,b,1))
PY
printf '%-52s' "$1"; PAGE="$PWD/planted.html" node check.js --quick --only=$4 | tail -1 | cut -c1-120; }
printf '%-52s' "nothing planted"; node check.js --quick --only=home | tail -1
try "a chart drawn at one fixed width" 'const w = Math.floor(e.contentRect.width), h' 'const w = 900, h' states
try "a picture that was never uploaded" '<main class="page" id="page">' '<img src="shots/owner-home-1440.png"><main class="page" id="page">' states
try "a card that refuses to narrow" '.states .card{' '.states .card{min-width:460px;' states
try "one line of text on top of another" '.chline{display:flex;' '.chline{margin-top:-16px;display:flex;' home
try "a money column too wide for a phone" '.t .num{text-align:right;' '.t .num{min-width:150px;text-align:right;' console
try "a phone chart as tall as the laptop's" "h: by(142, 200, 210)" "h: by(260, 200, 210)" home
try "a hole in a card" '.note{display:flex;gap:4px;min-height:112px;flex:1 1 auto;' '.note{display:flex;gap:4px;height:40px;' home
try "one bill left out of the total" 'A.net += b.net;' 'if (b.no % 997) A.net += b.net;' home
rm -f planted.html
