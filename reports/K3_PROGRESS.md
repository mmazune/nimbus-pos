Skills loaded first: build-start, app-kit, slow-qa, pipeline (Skill tool, first turn, before any code was opened); `docs/skills/connected-systems/SKILL.md` read as a file. Then draw-first, app-shell, interaction-details, which the router's hook asked for before the first file under apps/web was written. Not listed here: none missing.

# K3 progress: the web app loses what nobody can reach

Model: Opus (claude-opus-5-5). Folder `~/Code/nimbus-k3`, branch `k3/web-clean-up`, cut from `d12ae04f` (J1 merged). `git merge-base --is-ancestor 06c164bd HEAD` succeeded. Session c6872eb8 ran parts 1 and 2; after an account switch, session ab33e5a5 continues.

| Part | State | Last commit |
|---|---|---|
| 1 The walk | done: `check:reach` in `verify:web`, seen red (`reports/K3/check-reach-red.txt`) | 27045129 |
| 2 Take out what it finds | done: 102 files out, one commit per folder, gates in `reports/K3/part2-gates.txt` | 7f38b66c |
| 3 Old addresses | done: `/cashier/queue` redirects to the Floor; the old queue's 54 files out; every address opened as its person, with a split table (two open orders) as the hard case; the waiter's Floor now opens the order the address names | a825f1ab |
| 4 The inventory | done: 1,863 + 284 shared rows; 118 of 122 pages opened; fresh reader 18 of 20 on the first run, two rows corrected | e8cdcbf2 |
| 5 The rest | done: 22 specs and 2 fixtures of gone screens out; pictures of every kind ignored in reports/proof; check:repo green | 4aa9cfcb |
| Gates and report | done: verify, verify:web, web build green; 137 of 137; k3 31/31 ×3; older suites 25/25 ×3; `reports/K3_REPORT.md` | (report commit) |

## Decisions taken

D1 to D5 are in `reports/K3_READ_BACK.md`; all of them, with the later ones, go in `reports/K3_REPORT.md` § Decisions.

## Left out, and why

In `reports/K3_REPORT.md` § Left out.

## Next

Nothing for K3: the branch is pushed; Moses merges.
