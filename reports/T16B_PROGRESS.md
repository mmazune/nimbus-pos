Skills loaded first: build-start, data-money, slow-qa, pipeline (through the Skill tool, before any code was opened); connected-systems and anticipate-gaps read as files from `docs/skills/`. Not listed here: none missing.

# T16B progress: the menu the kitchen writes, the venue's own stations, stock that tells the truth

Model: Opus 5.5 (claude-opus-5-5). Folder `~/Code/nimbus-t16b`, branch `t16b/menu-stock`, cut from `rebuild/main` at `1838d639` (T21A merged). **`1838d639` is the commit to go back to.** Ports API 5500, web 4400. Databases `nimbus_event_t16b_*`.

## Where the run is

| Part | State | Last commit |
|---|---|---|
| Preflight (T21A report exists; api-e2e green on a fresh database) | done | 834afecf |
| Gaps grid `reports/T16B_GAPS.md` | done | 834afecf |
| 0 Put right what T21A left | done, seen red first (`proof/T16B/part0_seen_red.txt`, `part0_seen_after.txt`) | 834afecf |
| 1 Every right is a tick | done (`part1_seen.txt`, `roles_diff.txt`) | 834afecf |
| 2 The venue's own stations | done (`part2_seen.txt`) | 834afecf |
| 3 A dish has a life | done (`part3_dish_life.txt`) | 834afecf |
| 4 The ticket says what the cook needs | done (`part4_seen.txt`) | 3c8e8184 |
| 5 Stock that tells the truth | done (`part5_seen.txt`, `done7_saturday.md`) | 3c8e8184 |
| 6 Connections | done: 135 rows, 47 built, 41 were there, 47 left | 930a5653 |
| Checks | API e2e both orders 0 failed (1910 of 1922, 12 skipped, each); browser 135 of 137 on the final demo, 137 of 137 with nothing tracked (D30, D31); api-unit 1303; verify:web green | see git log |
| Report | `reports/T16B_REPORT.md` | see git log |

## Decisions taken

D1 to D10 in `reports/T16B_READ_BACK.md`; D3b and D11 to D31 in `reports/T16B_REPORT.md` ("Decisions taken").

## Left out, and why

The "Not in it" of the prompt and the 47 left rows of `reports/T16B_CONNECTIONS.md`, each with its reason.

## Outside tests changed (rule 23)

Listed in `reports/T16B_REPORT.md`.
