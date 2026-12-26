MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW5 (draft, the planner numbers it)   Title: Kitchen store and the spot count, to their drawings
Size: 3 parts, about 2 h   Turn cap: 120   Clock: 2 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: on hand as a right-hand figure; rows in one card, not grey boxes inside it; the count's save says what it saves and is filled once a number is typed ("0" included); Back and "Previous item" on the phone; the title "Spot count · <store>"
Who rules: the planner rules; do not ask Moses.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewer, round 2 (27 Dec 2026):
- Kitchen-Store 18: "The on-hand figure still sits in the subtitle ('11 pieces · asked for') instead of a right-hand column. The row is a grey box inside a white card. The drawing's banner is missing and the canvas is mostly empty."
- Store-Count 18: "The save button is grey ('Type the count to save') although 0 is a valid count. One grey row inside a mostly empty card. No 'spot count' title."
- Store-Count-Phone 17: "No back arrow and no 'Previous item'. The keypad is a box inside a card. Save looks disabled. A second card peeks under the tab bar."
Drawings: design/screens/png/Kitchen-Store.png, Store-Count[-Phone].png.

PARTS
a. KitchenStoreScreen: the drawing's rows and banner. Checkpoint.
b. CountScreen: title, Back and Previous, the save state, the phone layout. Checkpoint.
c. slow-qa: shots at 1280 × 800 and 390 × 844, rule 10 with the hit-test, a fresh reviewer. Checkpoint.

DONE WHEN
1. T8's chains (laptop and T8_PHONE=1) and T10's journeys pass.
2. The three screens score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
