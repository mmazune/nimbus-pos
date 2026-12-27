# J1: rewrite prompts for the screens the fresh reader scored lowest

slow-qa: after three review rounds the two lowest screens get a rewrite prompt, not a fourth round. These are drafts for the owner to place in `docs/prompts/` (J1 does not write there). Scores: `reports/proof/J1/fresh-reader-scores-3.md`.

## R1. The print queue (scored 14 of 24, no drawing of its own)

- **Drawings first.** Draw `Printing-Queue` and `Printing-Queue-Refused` at 1280×800 and 390×844 from the kit, then have the owner approve them by looking. No drawing exists, so no code is written before that approval.
- **One count.** The header count, the tab's count, the till badge and the rows must agree. Today they read "0 waiting", "Bills 1", "1" and a row marked "Printing".
- **Segmented control.** The tabs become the kit's segmented control, as Approvals has it, in place of dark chips.
- **Disabled button.** The stranded disabled "Nothing waiting" button goes. With nothing waiting there is no button.
- **The refusal.** A job another station took: the row leaves the list on the next read. The banner's "Look again" (J1) stays as the way forward.
- **Row title.** It says "bill" once.
- **Proof:** the browser case in `e2e/j1/section6.spec.ts` line 14, made real. Two print stations lease the same job and the second is refused. Do not force the answer.

## R2. The pay pane while a mobile-money payment waits (scored 15 of 24)

- **Drawing to follow.** `reports/drawings/J1/Pay-Stop-Waiting.png`, at 1280×800 and 390×844.
- **One filled action.**
  - While the stop step is open, "Stop waiting for UGX …" is the one filled action (J1 did this).
  - Otherwise the filled action is "Record the code".
  - "Cash needs your till open" is a sentence with no button, until the till is open.
- **Step order.** The step's order follows the drawing: the reason field, then "Stop waiting" filled, then "Keep waiting" as a text action under it.
- **Head buttons.** The four head buttons (Move table, Split bill, Discount, ⋯) step back while money is waiting. Move and Split stay under ⋯.
- **Proof:**
  - section6 line 10 and night act C pass unchanged;
  - the fresh reader scores the screen 20 or more.

## Also under the mark after round 3 (listed, not rewritten)

| Screen | Score | What holds it down |
|---|---|---|
| Staff, PIN hand-over (1280) | 17 | A record page, where the drawing has a list beside a panel. Two buttons for one job. Four paragraphs |
| Refund sheet, network reference | 18 | The sheet showed the server's bill code: fixed after round 3 (D31). The selected method tile is filled dark |
| Waste and sold out (1280) | 18 | Captured empty: the demo venue records no waste in the run. A label wraps in a tile |
| Store count, refused | 19 | The refusal is real since round 2 (a real delivery, a real open count); the store screen has no list of open counts |
| Receive a delivery, refused | 15 | A forced refusal; the form is the older one-line form, not the drawn order table beside a check panel. The native select |
| Approvals, discount refused | 15 | A forced refusal; after round 3 the approve button steps down and the lists are read again (J1) |
