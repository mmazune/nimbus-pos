# T11 — Touch screens 2: join the third run, sold out from stock, alerts, money exceptions, and every screen to 20 of 24

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Folder: `~/Code/nimbus-t8`. Branch: `git switch -c t11/touch-2` from `t8/touch-screens`, then `git merge --no-edit t10/back-office` and `git merge --no-edit t9/engines-3`. A trial showed one conflict, in `design/screens/SCREENS-2.md`: keep every row; where a row is in both, keep the status that is further along (`built, NN/24` beats `drawn`). Any other conflict: in `apps/web`, take T8's side for the touch folders and T10's for the back-office folders; in `apps/api` and `packages/db`, take T9's side. List what you did.
You own: what T8 owned (see `git show rebuild/main:docs/prompts/T8-touch-screens.md`), and `.loadmaster.toml` tasks you add.
You never touch: T12's folders (T10's list in `T10-back-office.md`), `apps/api/**`, `packages/db/**` (track T13), `design/screens/html|png|kit.css`.

## Why

- "If lamb chops are done… they'll be grayed out in the menu, because the ingredients are not there." (Moses, 26 Nov 2026)
- "The system should not be rigid. It should be flexible… allow someone to punch if there's spoilage." (Moses, 26 Nov 2026)
- "By the time you're coding, they should look exactly the same as those pictures." (Moses, 26 Nov 2026)

The real case: T9 built sold out from stock (off, warn, block, "We have it"), the alert engine with per-person lists and badge counts, and the money exceptions (open item, price change, on the house, staff meal, service charge and tip, pending mobile money, change of method, walk-out, drawer with no sale, happy hour, seat numbers), all with endpoints listed in `reports/T9_REPORT.md`. No touch screen uses any of it yet. T9 also changed refunds (a refund can no longer exceed what is left on the payment) and who may settle a pending payment. And 18 of the 30 screens T8 built score 17 to 19 out of 24 against a pass mark of 20 (T8 decision 34; the findings are in T8's `LOOK_REVIEW` files and each `SCREENS` row).

## Read first

`reports/T8_REPORT.md`, `reports/T9_REPORT.md` (endpoints, Left out, For other tracks), `reports/T10_REPORT.md`, `docs/direction/02-life-cycles.md` sections 5 and 12, `04-alerts.md`, `07-scenarios-and-rules.md` (Money, Sensitive actions), `design/screens/SCREENS-2.md`.

## Phases

**1. One branch that works.** Do the merges. T1, T3, T5 and T8's browser suites pass against T9's API on the demo venue, three runs. Fix what T9's changes broke on screen (refund limits, pending-payment rights, the new order numbers).

**2. Sold out from stock, on every touch screen.** The order screen shows warn mode as an amber "Check stock" that still sells, block mode as grey with since when, and a line refused at Send in block mode as the red line with remove (the rest of the order sends). "We have it" on the kitchen and bar screens' Sold out, and for the supervisor from the item. The menu reacts within 10 seconds on every terminal.

**3. Alerts where people look.** Bottom-bar badges from the alert counts for every touch role. The kitchen and bar screens' banner for store low and requests waiting; the waiter's tiles and Ready for late tickets and food waiting; the supervisor's Approvals and Reservations Attention from the alert lists. An alert disappears by itself when its cause is gone. Follow `04-alerts.md` row by row and list the rows with no screen yet.

**4. Money exceptions on the touch screens.** To the T7 drawings where they exist (group 2 discount and PIN pad, group 4 paying, walk-out), and as kit sheets with one filled button where they do not: open item with the waiter's cap and the PIN above it; price change on a line with a PIN; on the house and staff meal from the table actions with a reason; service charge and tip at payment; pending mobile money and change of method; drawer opened with no sale and its reason; happy-hour prices shown on the item; seat numbers on lines and split by seat. A manager's walk-out from the floor.

**5. Every touch screen to 20 of 24.** Take each finding for the 18 screens below the mark, fix it, and have a fresh reviewer subagent re-score them with the page images and the drawings; then score every screen you built or changed in phases 2 to 4. Up to three rounds. A screen still under 20 after three rounds is settled by a numbered decision that names what would lift it.

**6. Prove it in the browser, on the demo venue,** three runs each at 1280 × 800 (kitchen also 1920 × 1080), waiter and chef parts again at 390 × 844:
- **"Mince runs out" through the screens:** four burgers sent, "3 left" then amber, block mode greys the burger on a second terminal, the fifth is refused and the rest sends, the chef taps "We have it", the badge clears when the delivery is received.
- **"Everything that bends" on the touch side:** an open item over the cap with a PIN, a price change, a staff meal, a tip, a pending mobile-money payment changed to cash, seat numbers and split by seat, a drawer opened with a reason.
- Every earlier suite still passes.

## Done when

1. The merges are done, conflicts listed; T1, T3, T5 and T8's suites pass against T9's API, three runs.
2. Warn, block, the refused line and "We have it" work on screen, proven on two terminals at once.
3. Every row of `04-alerts.md` that has a touch-screen reader shows there and clears by itself; the rest are listed.
4. Each money exception in phase 4 works from a touch screen and appears on the Exceptions report (read through the API).
5. Every touch screen you built or changed scores 20 or more, or is settled by a numbered decision naming what would lift it.
6. The two chains in phase 6 pass three runs in a row.
7. Rule 10 holds at every size; `pnpm verify:web` and the web build are green (through loadmaster).
8. `git diff --stat` from the last merge commit stays inside what you own.
