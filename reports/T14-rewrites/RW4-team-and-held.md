MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW4 (draft, the planner numbers it)   Title: Supervisor Team and the offline floor, to their drawings
Size: 3 parts, about 2 h   Turn cap: 120   Clock: 2 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged; "Later today" and "Off" need a rota route (T15), else they stay left out
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: Team on laptop as the drawing's table (name, on since, tables, sold today) with the move flow in the right pane; a red "Not connected" chip in the touch header while held; the held banner in two lines
Who rules: the planner rules; do not ask Moses.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewer, round 2 (27 Dec 2026):
- Supervisor-Team 17: "The right pane is still an empty 'Tap a person' card. Figures sit inside sentences, not the drawing's columns. Gloria has '6 tables open · sold UGX 0'. The move flow is missing."
- Supervisor-Team-Phone 17: "Subtitles wrap to two or three lines. 'Tables · 3' and 'All' where the drawing has 'Later · 3' and 'Off'."
- Offline-Held 19, Offline-Held-Phone 18: "The drawing's red 'Not connected' chip in the header is still missing. The banner is one long line" (phone: five lines, the drawing two).
"Sold UGX 0" for a waiter with open tables is true when none of their bills is paid yet; the column must say "paid today" so it reads right.
Drawings: design/screens/png/Supervisor-Team[-Phone].png, Offline-Held[-Phone].png.

PARTS
a. TeamScreen (apps/web/src/screens/team/TeamScreen.tsx): the drawing's table and the move flow in the right pane. Checkpoint.
b. The held state: the header chip and the two-line banner on Floor and the order screen. Checkpoint.
c. slow-qa: shots at 1280 × 800 and 390 × 844, rule 10 with the hit-test, a fresh reviewer. Checkpoint.

DONE WHEN
1. The T14 screens spec and the whole night pass.
2. The four screens score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
