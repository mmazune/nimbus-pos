MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW6 (draft, the planner numbers it)   Title: The back-office screens left under 20 by T12 D18 and T14
Size: 4 parts, about 3 h   Turn cap: 150   Clock: 3 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged; Owner-Branches' download needs an export route (T15); used-against-sold's figures need the demo recipes checked (T15)
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: the item screen's recipe as rows with a "Cost, UGX" header (T10's layout); the owner's Today with the branch table and closed-yesterday card; Day close's never-sent rows with one action and the rest under ⋯; report pickers inside the control bar
Who rules: the planner rules; do not ask Moses.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewers (round 1, or round 2 where re-shot), 27 Dec 2026, in their words:
- Manager-Item-Phone 16: "Each ingredient still a five-part card; 'As saved, with each line's waste' runs into 'UGX 11,184 ·'."
- Owner-Today-Laptop 17: "Day report 'closed 00:00' but the button still 'Day report so far'; canvas mostly empty: add the branch table and closed-yesterday card."
- Manager-Item 18: "Recipe rows always fields; no 'Cost, UGX' header; 'Pick one · N choices · tap to …' repeats; right column twice the left."
- Report-used-against-sold 18 and Report-used-against-sold-Phone 18: "'Recipes say 0 kg' for beef mince though burgers sold; 'Biggest gaps' repeats the only row."
- Day-Close-Count 19, Day-Close-Reference 19: "8 never-sent rows still repeat Send/Remove; sheet mostly empty."
- Owner-Branches 19: "Download missing; rows give no sign they open; page repeats Today."
- Manager-Waste-Report 19 (round 2): "'Guest changed mind' still wraps in Why (two rows). Cost '13,254' butts against 'Daudi M.' with no gap."
- Report-stock-movements 19 (round 2): "The Item picker is still a loose native select above the tiles, outside the control bar. The Why cell wraps to three lines."
The list of T12's faults is `reports/T12_REPORT.md`, D18.

PARTS
a. The item screen, phone and laptop (T10's layout; check with T10's journeys). Checkpoint.
b. Owner Today and Branches; Day close's rows. Checkpoint.
c. The three reports (used against sold, waste, stock movements). Checkpoint.
d. slow-qa: T12's journeys re-shoot, rule 10, a fresh reviewer. Checkpoint.

DONE WHEN
1. T12's journeys and T10's journeys pass.
2. The ten screens score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
