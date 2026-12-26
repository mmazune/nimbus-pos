MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW3 (draft, the planner numbers it)   Title: Asking: the PIN pad, the discount sheet and a stale request, to their drawings
Size: 3 parts, about 2 h   Turn cap: 120   Clock: 2 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged; for Discount's named discounts and a one-line discount, the API (T15)
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: the PIN pad of Supervisor-PIN-Pad (four dots, approves on the fourth digit when the PIN is four long; the summary card "Void… / Asked by"); a chosen discount chip tonal, not filled; Approvals rows name the table, not the bill number
Who rules: the planner rules; do not ask Moses.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewers, rounds 2 and 3 (27 Dec 2026):
- Ask-Void-Pin 19, Ask-Void-Pin-Phone 18: "Eight dots and a grey 'Approve' where the drawing has four dots that approve on the last digit. The keypad sits in a grey tray." Phone: "the drawing's summary card ('Void… / Asked by') is missing."
- Discount 17, Discount-Phone 18: "Still percentage chips, not the drawing's named discounts. No 'Whole bill / One line'. 'Back' sits beside the close button. The selected chips are filled brand-dark like the primary button."
- Approvals-Stale 19: "cut the amber box to one line, and name the table instead of 'bill 000026'." (Since round 3 the stale request leaves the list at once, T14 decision 32.)
Drawings: design/screens/png/Supervisor-PIN-Pad[-Phone].png, Discount[-Phone].png, Supervisor-Approvals[-Phone].png.

PARTS
a. PinSheet (apps/web/src/screens/shared/PinSheet.tsx): dots for the PIN's real length, the summary card, no tray. Checkpoint.
b. Discount sheet: tonal chosen chips, one close; named discounts and "One line" only if the API holds them, else listed. Approvals: the table in each row and one-line notes. Checkpoint.
c. slow-qa: shots at 1280 × 800 and 390 × 844, rule 10 with the hit-test, a fresh reviewer. Checkpoint.

DONE WHEN
1. The T14 screens spec and T8's chains pass.
2. The five screens score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
