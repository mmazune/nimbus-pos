#!/usr/bin/env python3
"""T8 — set the Status cell (the last column only) of rows in design/screens/SCREENS*.md.

    screens-status.py <file> <Drawing>=<status> ...
A drawing name also sets its -Phone row unless that row is named on its own. Nothing else changes.
"""
import re, sys
path, pairs = sys.argv[1], sys.argv[2:]
want = {}
for p in pairs:
    k, v = p.split("=", 1)
    want[k] = v
    want.setdefault(f"{k}-Phone", v)
lines = open(path, encoding="utf-8").read().split("\n")
hit = set()
for i, line in enumerate(lines):
    m = re.match(r"^\| `([^`]+)` \|", line)
    if not m or m.group(1) not in want:
        continue
    cells = line.split(" | ")
    cells[-1] = want[m.group(1)] + " |"
    lines[i] = " | ".join(cells)
    hit.add(m.group(1))
open(path, "w", encoding="utf-8").write("\n".join(lines))
missing = [k for k in want if k not in hit and not k.endswith("-Phone-Phone")]
print(f"set {len(hit)} rows; not found: {[k for k in missing if not k.endswith('-Phone')]}")
