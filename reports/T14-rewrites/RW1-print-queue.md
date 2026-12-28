MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW1 (draft, the planner numbers it)   Title: Print queue to its drawing, laptop and phone
Size: 3 parts, about 2 h   Turn cap: 120   Clock: 2 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged; the owner's approval of reports/T14-drawings/Print-Queue.html; T15 giving each print job its bill number, version and total
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: the drawing's two panes on laptop (list left, the chosen job right with Print here); one row per job with table, bill number, version and amount; the station chips on the page, not in the list card
Who rules: the planner rules; do not ask Moses.
Do NOT start until the owner has approved the Print-Queue drawing and T15's job fields are merged.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewer, round 3 (27 Dec 2026), Print-Queue 18 of 24: "Build the drawing's two-pane layout: the list on the left, a detail pane on the right with Print here, and the amount on each row." Rows of one bill printed twice can be told apart only by "print 2 of 2", because the job holds no number, version or total.

PREFLIGHT: the LONG-RUN-RULES preflight; STOP if the drawing is not approved or the job has no `billNumber`, `version` and `total`.

PARTS
a. Laptop: two panes, the job's detail (status, tries, last error, Print here, Retry or Print again) on the right. Checkpoint.
b. Rows: table · bill N · version V · UGX amount from the job; failed and printed states as pills; phone the same rows, the chips on the page. Checkpoint.
c. slow-qa: shots at 1280 × 800 and 390 × 844, rule 10 with the hit-test, a fresh reviewer. Checkpoint.

DONE WHEN
1. The T14 screens spec passes with the print-queue step reading the new row text.
2. Print-Queue and Print-Queue-Phone score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
