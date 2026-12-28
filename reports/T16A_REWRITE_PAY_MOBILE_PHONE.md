# Rewrite prompt (proposed): the phone's mobile money payment, its foot and its pending button

Written by T16A at the slow-qa step (a fresh reviewer's round 2, 29 Dec 2026). Not run; for the planner to place in `docs/prompts/` and the queue. T16A could not do it: its prompt forbids changing the look of any existing screen beyond part 9's three fields.

Model: opus. Skills: build-start (then draw-first, app-shell, app-kit, interaction-details, slow-qa).

## Why
The screen `Pay-Mobile-Seen-390x844` scored 18 of 24 in two rounds (pass mark 20). Evidence: `reports/qa/t16a/Pay-Mobile-Seen-390x844.png`, and the measurements in `reports/qa/t16a/part9-390x844.json`.
1. The button "No message yet: mark UGX 8,000 pending" (`apps/web/src/screens/order/parts/PayPane.tsx`, written 1 Dec 2026, bee59ad0) is wider than the 390 px column. Its box runs through the 24 px gutter to the screen edge. The text itself is whole, and the page does not scroll sideways (rule10: sideways 0, clipped none).
2. The payment foot (`data-order-pay-foot`) has a background but no rule at its top edge. Content cut off at the bottom of the scroller looks as though it slides under the foot. T16A's "Did it show on the venue's phone?" field lengthened the form, so the pending button now starts below the fold.
3. The drawing `design/screens/png/Pay-Mobile-Money-Phone.png` puts the filled button in a bottom bar. The build places it straight under the grey pending button, so the two compete.

## Do
- Draw the phone's mobile money step again from Pay-Mobile-Money-Phone with the T16A field included. The owner approves the drawing.
- Build the pending action to the drawing: shorter words so it fits the column, or a text-rank action, as drawn.
- Give the foot the shell's one foot primitive with its top rule, as on the order sheet.

## Done when
- `e2e/t16a/part9.spec.ts` and `e2e/t8/pay.spec.ts` pass at 390x844 and 360x780.
- The screen scores 20 or more with a fresh reviewer, with nothing past the gutter.
