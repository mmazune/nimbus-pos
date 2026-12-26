MODEL: Opus
SKILLS: build-start, draw-first, app-shell, app-kit, interaction-details, slow-qa
ID: RW2 (draft, the planner numbers it)   Title: The bill sheet, the printed bill and the changed bill on a phone, to their drawings
Size: 3 parts, about 2 h   Turn cap: 120   Clock: 2 h
Folder: the Nimbus POS worktree the planner names   Branch: from rebuild/main after T14 is merged
Depends on: T14 merged
Ports: web 3100, API 4100 (or the planner's)   DB: nimbus_event_<id>_* on the local throwaway Postgres only
Ship policy: commit per part; push the prompt's branch once at the end; no PR, no merge
Defaults: the bill head as in Bill-Phone (table, guests, waiter, date and time); no grey box inside the sheet; "Version" said as "printed again" or "replaces the one printed at 20:47"; Split as the drawing's row where the order screen offers it
Who rules: the planner rules; do not ask Moses.

Load build-start, say so, then load the skills on the SKILLS line.

WHY
T14's fresh reviewers, rounds 2 and 3 (27 Dec 2026):
- Bill 18, Bill-Phone 18: "The Printer and 'Split this bill' rows from the drawing are gone altogether. The sheet text is small."
- Bill-Printed 19: "Put table, waiter and date/time back in the bill head like Bill-Phone, take away the grey box inside the white sheet, and drop 'Version 1' and the explaining sentence."
- Bill-Printed-Phone 19: "Same as the laptop. Also put 'Save as PDF' on the action row."
- Pay-Bill-Changed-Phone 18: "The 'Change to give' card is clipped under the take-payment bar. 'Notes and coins' and 'Mobile money' wrap. Banner is three lines plus a button where the drawing has two. Split is missing."
- Carried Highs (round 3), on screens that scored 20 and 21: Pay-Paid-Receipt and Pay-Lost-Answer: "The back button should say 'Floor' (it says 'M10', a table now free). Remove the right-hand Bill pane that repeats the receipt, and give the receipt card venue, time and cashier as in Pay-Paid." Pay-Paid-Receipt-Phone: "Dock 'Print receipt' and 'Back to the floor' in a bottom bar as in Pay-Paid-Phone."
Drawings: design/screens/png/Bill-Phone.png, Pay-Bill-Changed-Phone.png, Pay-Paid.png, Pay-Paid-Phone.png.

PARTS
a. BillSheet (apps/web/src/screens/order/parts/BillSheet.tsx): the head and lines of Bill-Phone, before and after printing. Checkpoint.
b. PayPane on a phone: the drawing's printed / to-pay pair, two-line banner, the method tiles in two rows of two with Split. Once paid (Pay-Paid): Back says "Floor", no second Bill pane, the receipt head with venue, time and cashier, the phone's actions in the bottom bar. Checkpoint.
c. slow-qa: shots at 1280 × 800 and 390 × 844, rule 10 with the hit-test, a fresh reviewer. Checkpoint.

DONE WHEN
1. The T14 screens spec and T8's pay spec pass.
2. The five screens score 20 or more from a fresh reviewer, or a numbered decision names what is left.
3. check:ui, web typecheck and the web build are green.

REPORT: 8 lines at most, verdict first, then `Planner needs to: …` and `Owner list: …`, then the four-line PROMPT block.
