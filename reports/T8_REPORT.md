# T8 report: touch screens on the new rules, then shifts, paying, kitchen, bar and stock

Branch `t8/touch-screens`, cut from `rebuild/main` `3239417`, with `origin/t5/join-up`,
`origin/t6/engines-2` and `origin/t7/drawings` merged in that order (all clean; last merge `33e3532`).
Run on the owner's Mac (`docs/prompts/LOCAL-RUN.md`): throwaway Postgres on 127.0.0.1:55432
(`nimbus_event_t8_*` databases, made and dropped per run), web on :3100, API on :4100. Neon never
touched; no `.env*` read or written; every PIN made at load time and kept in memory only.
`moses-build-standards` was loaded first. An advisor model was asked at the start, at the look-review
rework and before the close.

Grades: **[live]** run here and seen · **[emulation]** a real state written on the throwaway database
(time moved back) with the real code run on it · **[code]** read · **[asserted]** someone's word.

## Verdict

**Done, with the look below the pass mark on 18 screens.** Every phase is built against T6's API. Done-when 1 to 7 are proven
[live]. Done-when 8 is proven for the rows (every row T8 built says `built` with its score). Phase 7's "look review
20/24 pass" is not met on 18 screens; decision 34 settles that, it is not proven. The three final runs on `3683668` passed in a
row: T1+T3+T5 got 86 passed, 0 failed, 12 skipped by design; T8 got 15 passed; the phone chains got 3 passed. The PIN
scan found 0 PINs in every part. The look review stopped after three rounds (decision 34): 12 of the 30 screens T8
built or changed reach 20/24, and 18 score 17–19. Each score is in its SCREENS row, with the remaining findings in
`LOOK_REVIEW_5.md` and `LOOK_REVIEW_6.md`. Two earlier sets are kept. In the first (`runs/attempt1/`), run 3 failed once, most likely because a T1 spec took at
random a table that T5's menu case needed. The second set (`runs/attempt2/`, on `24978dc`) passed all three runs; then
a final check found a sheet field cut by the sheet's footer, which the measurer had missed. The fix changed the kit
`Sheet`, so all three runs were repeated.

## How the proofs run

- `apps/web/e2e/t8/stack.sh <command>`: an empty `nimbus_event_t8_<random>` database on 55432, the demo
  venue loaded (`packages/db/demo-venue/run.sh`; its sign-in table read into a shell variable only),
  `db:seed` again so tables join their areas, the built API on :4100 with secrets minted for that boot,
  the command, then the API stopped by its PID and the database dropped.
- `apps/web/e2e/t8/web.sh rebuild`: stops the web server it started (recorded PIDs), `next build`, `next start -p 3100`.
- `apps/web/e2e/t8/runs.sh <N> <label>`: N runs in a row; each run is three fresh venues —
  **A** T1's, T3's and T5's suites (`e2e/t1 e2e/order e2e/t5`); **B** T8's suites (`e2e/t8`);
  **C** T8's chains again with the waiter's and chef's terminals at 390 × 844. Each part ends with the
  PIN scan (`e2e/t8/pin-scan.mjs`). Output: `reports/proof/T8/runs/`.
- A Chromium of T8's own (`~/Library/Caches/ms-playwright-t8`, decision 3). Traces off (decision 28).

## Phase 1 — one branch that works under the new rules

Done-when 1: **the three branches are merged; T1's, T3's and T5's suites pass against T6's API, three runs.**
- Merges: `567e882` (t5/join-up), `b110542` (t6/engines-2), `33e3532` (t7/drawings), each `git merge --no-edit`, no conflict.
- The demo venue loads on T6's schema as it is (loader untouched; decision 1).
- T3's suite had only ever run its evening case on the venue (T5 ran `e2e/order/evening.spec.ts` alone). T8 runs
  the whole of `e2e/order` there; its specs were brought to the venue (rule 23, listed below): the second
  waiter by the venue's own name, the table brought into view on a waiter's "My tables" floor, a waiter
  with no open tables for the "shift not open" case, groups behind "More · N" on a phone, T5's four-way
  split and T5's Join sheet, the manager's older shared floor, the card's approval code.
- Three runs: see "The runs" below (part A of each run).

Done-when 2: **no button shows for a role that lacks the right** — `e2e/t8/rights.spec.ts` [live]: waiter,
cashier and supervisor each sign in with their PIN and open three bills (their own or a waiter's own,
another waiter's, a paid one); every visible button carrying `data-action` is read and compared with the
same person's `GET /api/pos/orders/:id` `allowedActions`: shown ⊆ allowed, and allowed ∩ drawn ⊆ shown.
The order screen and the table actions sheet take every button from `allowedActions`
(`withAllowedActions`, decision 4); a loading bill shows no filled button; another waiter's table and a
paid bill show no Print bill (decision 10). What a role lost is gone: waiters and supervisors see no
Take payment; a cashier sees "Refund · needs a supervisor" instead of Refund (T6).
- Approvals: T6's requests (till differences, refunds after the day, take-outs) are listed above the older
  domains in Approvals with Approve and Decline (`RequestsCard`); the supervisor's PIN on the asking device
  is the shared `PinSheet` (drawing Supervisor-PIN-Pad). Proven: `e2e/t8/till.spec.ts` [live].
- Refund: same day, the supervisor's refund is paid at once; after the day the answer is `needs: MANAGER`
  and the manager's PIN pad opens on the supervisor's device ("A refund the next day", phase 7).
- Till: "A supervisor signs any difference over the venue's limit." (decision 7) and its sign-off: a count
  UGX 20,000 short waits, survives a reload (found again from the cashier's own waiting request), and is
  signed with the supervisor's PIN; the till is then closed with the supervisor as signer; a second short
  count declined from Approvals reopens the till [live].
- `SCREENS-2.md`: rows added for the forms built without a drawing (`Table-Unjoin`, `Table-Status`).

## Phase 2 — start of a shift

New `/lock` (Lock-PIN, Lock-Wrong-PIN), `/pin/set` (PIN-Set-Own), `/shift/start` (Shift-Start); the
waiter's floor banner in the drawing's words (Floor-Shift-Not-Started); the cashier's floor and a named
tab captured as built by T1/T5. "Lock the screen" now locks to `/lock` and remembers who locked it (a
name and a time only). Real case **"A new waiter sets her own PIN"** (`e2e/t8/shift.spec.ts`) [live]: a
manager onboards Joy M. through the API (the answer has a setup token and no PIN); she opens the
terminal at `/pin/set#token=…` (the token leaves the address bar at once), types a six-digit PIN twice
(a mismatch is refused on screen), the token is refused on a second use (409), she signs in on the lock
screen (a wrong PIN first), lands on Start my shift, starts it, opens a free table and sends a drink;
her PIN is found in no API answer, console line or page.

## Phase 3 — paying

On the order screen's pay pane: card and mobile money by their code (`POST /api/payments/manual-reference`);
one share of a split (the shares the split recorded on the order); the part paid and what is left, with
the next method; mobile money "not yet checked" (decision 24); paid, with the receipt as the server
holds it; "Bill changed" when the total moved since this terminal printed it (decision 17); the refund
that asks for a manager. `e2e/t8/pay.spec.ts` at 1280 × 800 and 390 × 844 [live]: a waiter's bill split
evenly by a supervisor, printed by the cashier, a drink added after; Bill changed shows both totals;
share 1 by mobile money, the rest by card; the server holds CLOSED, two payments (MOMO, CARD) adding to
the total. Left out, for T9: one share in cash before the rest, a request that waits for the network,
walk-out, change of method after the count.

## Phase 4 — kitchen and bar

The bar screen (T5, now with Store in its bar); Done with Bring back; Sold out (mark, back on, set a
number; T5); **Remake** on a ticket (T6's remake: the line's stock leaves again with the reason, the
guest not charged); the **opening list** "Still sold out?" from T2's last reset, per station (the bar is
never asked about a kitchen dish); the **low-stock banner** from T6's levels and minimums with "Look at
the request". A ticket whose lines are all voided says "Clear, nothing to make". `e2e/t8/kitchen.spec.ts`
at 1920 × 1080, 1280 × 800 and 390 × 844 [live]; remake and the banner inside the chains.

## Phase 5 — stock on touch screens

Store keeper (Requests · Stock · Receive · Count · Me; signs in with a PIN and lands on Requests):
Requests with Issue (all, or less) and Decline, and the trips that came short with their loss; Stock per
store with minimum and fill-to (set here), low and below-zero pills, and every movement of an item in
every store; Take out with the fixed reasons; Receive a delivery (outcome per line: received, dearer,
short of an order); Count, blind, closing trips that came short; To buy. Chef and bartender: Store with
the suggested request ready (one tap asks), receive with my own PIN, received short, take out with a
supervisor's PIN above the limit; the kitchen's bar gains Store. `e2e/t8/store.spec.ts` at both sizes and
the chains [live].

## Phase 6 — supervisor

Team (`/supervisor/team`, new section): who holds tables, their tables and what they sold today, move
tables between waiters (picks tinted, the Move button kept in view); the move checked on the server.
Supervisor Me: approvals answered, approved and declined today (T6's requests). Bookings (built by T1):
new, change table, cancel with a reason, no-show (a booking 40 minutes late), History, Attention —
captured beside their drawings, with the differences listed (decision 29). `e2e/t8/supervisor.spec.ts`
at both sizes [live].

## Phase 7 — the chains

Each passes three runs in a row (see the runs), at 1280 × 800 with kitchen screens at 1920 × 1080, and
again (part C) with the waiter's and chef's terminals at 390 × 844:
- **"A new waiter sets her own PIN"** (phase 2).
- **"Twelve buns short"** (`e2e/t8/chains.spec.ts`): kitchen store at 11 buns, minimum 12, fill-to 36, packs
  of 12; the chef sees the banner, opens the store, the suggestion reads "Ask 36 pieces", asks; the store
  keeper signs in with a PIN, lands on Requests, issues all 36 (main 100 → 64); the chef receives 24 with
  his own PIN (a short of 12 pieces, UGX 14,400 at UGX 1,200 a bun; kitchen 35); the store keeper sees
  "12 pieces short · UGX 14,400"; a blind count of the kitchen store (no book figure on screen) at 35
  closes and closes the trip (no open loss left) [live].
- **"A burger takes 150 g of mince"**: a plain burger with the recipe 150 g mince + 1 bun (decision 25); the
  waiter sends one, then another (300 g gone); the supervisor voids the second as not made (150 g back);
  the chef remakes the first, "Burnt" (150 g out again); the chef takes 1.5 kg out as spoiled, the server
  asks for a supervisor's PIN (UGX 54,000 over 50,000), the supervisor types it on the chef's phone
  (1.8 kg in all); the store keeper's Stock shows Sold, Void not made: back, Remake, Taken out [live].
- **"A refund the next day"**: a bill paid yesterday (decision 26, [emulation] of time); the supervisor's
  refund answers "needs a manager"; the manager types their PIN on the supervisor's device; COMPLETED [live].
- Every earlier suite still passes (part A of each run).

## The runs

Each run is three throwaway venues, loaded fresh (decision 30). After each part the PIN scan reads the proof files,
the test output and that venue's API log. Output: `reports/proof/T8/runs/final-run<i>-<part>.txt` [live].

| Run on `3683668` | A: T1 + T3 + T5 suites | B: T8 suites (rights, shift, pay, kitchen, store, supervisor, till, chains) | C: chains, waiter and chef on 390 × 844 | PIN scan |
|---|---|---|---|---|
| 1 | 86 passed, 0 failed, 12 skipped | 15 passed | 3 passed | 0 found (×3) |
| 2 | 86 passed, 0 failed, 12 skipped | 15 passed | 3 passed | 0 found (×3) |
| 3 | 86 passed, 0 failed, 12 skipped | 15 passed | 3 passed | 0 found (×3) |

The 12 skips are T3's `order/compare.spec.ts` (11, which composes drawing-beside-build images and runs with
`T3_COMPARE=1`) and `order/fixture.spec.ts` (1, which runs with `T3_FIXTURE=1` on a fixture stack). They are T3's own
switches; T8 leaves them off.

**Attempt 1, on `1a2fad8` (kept, `runs/attempt1/`):** runs 1 and 2 passed in full. In run 3, part A failed once:
T5's `menu.spec.ts` timed out waiting for the Grill button on one of its three terminals. The failing terminal's
snapshot was overwritten before it was read, so the cause is the most likely one, not a proven one. T1's `left-out`
and `receipts-till` specs open a bill on a terrace or VIP table chosen by the clock (`Date.now() % n`), and T03 or V06
can be one of the tables T5's waiters open. Both T1 specs now skip T03, V06, M03, M08 and M14 (rule 23). No screen
code changed.

**Attempt 2, on `24978dc` (kept, `runs/attempt2/`):** all three runs passed (86 + 15 + 3, 0 PINs). Before the close,
a check of the committed screenshots found that `Request-Received-Short` still cut its Arrived field: the field ended
at the edge of the sheet's scrolling body, so its focus ring and lower edge were hidden under the footer. The
measurer had not caught it. Rule 10 now fails a field the sheet's body cuts, leaving room for its 2 px focus ring.
The check was proven red on the unfixed code (`field cut … 656..708 in 630..708`). The kit `Sheet` now keeps 4 px
of room below its last field (`5583626`). Because `Sheet` is shared with T1, T3 and T5 screens, all three runs were
repeated, above.

## Done when

| # | Done when | Proof |
|---|---|---|
| 1 | The three branches merged; T1's, T3's and T5's suites pass against T6's API, three runs | Merges `567e882`, `b110542`, `33e3532` (no conflict). Part A of each final run: `reports/proof/T8/runs/final-run{1,2,3}-A.txt` [live] |
| 2 | No button shows for a role that lacks the right; a test signs in as each touch role and compares visible actions with `allowedActions` | `e2e/t8/rights.spec.ts` in part B of each run; per role and bill: allowed, shown, wrong (empty) in `reports/proof/T8/phase1-rights.json` [live] |
| 3 | Each phase 2–6 screen sits beside its drawing in `reports/proof/T8/`; differences listed with the reason | `reports/proof/T8/DRAWING_DIFF.md` (38 drawings), drawings copied to `reports/proof/T8/drawings/`, screenshots `phase2-*` … `phase6-*`, `phase7-*` [live] |
| 4 | The four chains pass three runs in a row | "A new waiter sets her own PIN" (`shift.spec.ts`), "Twelve buns short", "A burger takes 150 g of mince", "A refund the next day" (`chains.spec.ts`): part B (1280 × 800, kitchen 1920 × 1080) and part C (waiter and chef at 390 × 844) of each final run [live; the refund's time [emulation]] |
| 5 | No screen, log or test output shows another person's PIN | Each part of each run ends with `e2e/t8/pin-scan.mjs` over the proof files, the test output and the run's API log: 0 found (`final-run*-*.txt`); the new-waiter case searches every API answer, console line and the page for her PIN; the till case searches the page for the supervisor's [live] |
| 6 | Rule 10 holds on every screen at its sizes; `pnpm verify:web` and the web build are green | Every T8 screenshot is measured by `rule10`: sideways, clipped, targets ≥ 44 px, text ≥ 12 px, one filled button, the filled button and a sheet's foot on screen, and (since `5583626`) no field cut by a sheet's body. Results are in `reports/proof/T8/phase*-*.json`, gates below [live]. Until `5583626` the measurer missed one field cut by a sheet (Request-Received-Short, found in look round 3). It is fixed, and the check is now part of every run. Look findings about space and weight below 20/24 are taste, not rule 10, and are settled by decision 34. |
| 7 | `git diff --stat` from the last merge commit stays inside what T8 owns | `git diff --name-only 33e3532 HEAD`: `apps/web/src/{screens,components/kit,components/pos-shell (not OperationalTopNav),components/waiter,lib/auth,pages (_app untouched; login, kitchen, supervisor, new lock/pin/shift/store),styles}`, `apps/web/e2e/{t1,t5,order,t8}`, `reports/**`, the Status cells and two added rows of `SCREENS-2.md`, five Status cells of `SCREENS.md`. Nothing under `apps/api`, `packages/db`, T10's folders or `design/screens/{html,png,kit.css}` [live] |
| 8 | `SCREENS.md` and `SCREENS-2.md` rows for what T8 built say `built` with their score | Status cells set from round 3 (`LOOK_REVIEW_5/6.md`); rows under 20/24 say so and are settled by decision 34; T1-built bookings say not rebuilt (decision 29) |

## Gates

Each gate names the commit it ran on [live]:

| Gate | Commit | Result |
|---|---|---|
| `pnpm verify:web` (lint, typecheck, `check:ui`) | `63fe4cb` and on the final commit | exit 0; "No ESLint warnings or errors"; check:ui green (82 files, 0 allow entries) |
| Web build (`next build`, by `web.sh rebuild` before each run) | `5583626` | exit 0 |
| `pnpm check:event` (scans the proof files and this report too) | `63fe4cb` and on the final commit | green (1,519 files scanned) |
| API typecheck (`tsc --noEmit`) | merged branch; no API file changed since `33e3532` | exit 0 |
| API unit (`jest`) | merged branch; no API file changed since `33e3532` | 76 suites, 1,339 passed, 0 failed |
| Browser suites | `3683668` | the runs above |


## Decisions taken

1. **Database names** `nimbus_event_t8_<random>`: LOCAL-RUN asks for the track first, but the demo-venue loader (T9's
   folder, not broken) refuses any name not starting `nimbus_event_`; the track is in the name and the loader is untouched.
2. **`tools/test-env.sh` is container-only** (`service postgresql`): the Mac harness makes its database with `psql` on 55432.
3. **A Chromium of T8's own** (`~/Library/Caches/ms-playwright-t8`): another session's `playwright install` removed the
   shared build in the middle of a run (39 launch failures).
4. **Order buttons follow `allowedActions`** (`withAllowedActions`): before the first line there is no order and so no
   list (ordering follows `pos:orders:write`, nothing else shows); Change waiter is `TRANSFER_TABLE` (supervisor,
   manager); Hand over is a waiter's own `ADD_ITEMS`; Send counts as `ADD_ITEMS` (new lines are saved, then sent);
   table status is the table's key, not an order action.
5. **PIN lengths** are the server's: 6 frontline, 8 supervisor and manager; the approval pad takes 8 and sends when full.
6. **Refund words**: a cashier sees "Refund · needs a supervisor" (T6 took the right); after the day the refund opens the
   manager's PIN pad on the supervisor's device, or waits in Approvals.
7. **The till sentence names the limit**: "A supervisor signs any difference over the venue's limit." — true only above
   `tillVarianceLimit` (UGX 10,000 by default).
8. **Pushes** once per stage, ten minutes apart at least (the router's push guard).
9. **T1/T3/T5 proof images** regenerated by T8's runs are not committed; T8's proof is `reports/proof/T8/`.
10. **No Print bill on another waiter's table or a paid bill**: the server lists no `PRINT_BILL` there; T3's local-only
    print is gone and its spec updated.
11. **Lock screen**: dots follow what is typed (6 or 8) and a filled Sign in sends it; nothing sends by itself.
12. **"N tries left, then a 5-minute wait" left out**: a wrong PIN names nobody, so the server answers every wrong PIN the
    same and keeps no count per terminal.
13. **"Her table 23 has 3 items not sent" left out**: unsent lines live on the device and leave with the session.
14. **Shift-Start's roster lines left out**: no roster on the venue and no route a waiter can read their row from.
15. **The setup token** reaches the terminal in the link's fragment (`/pin/set#token=`), leaves the address bar at once,
    or is typed.
16. **New pages** `/lock`, `/pin/set`, `/shift/start` (for the new `screens/lock`), `/supervisor/team`, `/store/*`,
    `/kitchen/store`: no other track's folder.
17. **"Bill changed"** compares with the total this terminal printed: the printed total is only in an audit row a cashier
    cannot read.
18. **Remake** makes the whole line again: the route takes a line, not a number of portions.
19. **Opening list**: no "by Ruth A." (reset rows carry no person); taken from the last reset; per station.
20. **Stock levels**: minimum and fill-to show only for items below minimum (`GET /api/stock/levels` does not answer them).
21. **Receive a delivery** without picking a purchase order: no route lists open ones.
22. **To buy**: the store keeper sees the list; turning it into an order is the manager's right.
23. **Team**: no route lists who is on shift: "On now / Later today / Off" and "On since" left out; the people are those
    holding tables, then the staff list; sold today counts the newest 200 paid bills.
24. **Mobile money "pending"** is the true state of a payment recorded by its code (`UNVERIFIED`); a request that waits for
    the network needs E13.
25. **Burger chain fixture**: a "Plain beef burger" (no cooking choice) made by the manager, with the recipe 150 g mince +
    1 bun, and mince priced UGX 36,000 a kg so 1.5 kg (54,000) passes the UGX 50,000 limit, as the case is drawn.
26. **"A refund the next day"**: the payment's time is moved back a day by SQL on the throwaway venue ([emulation] of time,
    as T6 did); no route back-dates a payment.
27. **Rule 10 for T8 screens**: T1's "more than 3 targets" floor is 1 (screens with two buttons); added: a sheet's footer,
    the order screen's filled button and any footer marked `data-keep-in-view` must be on screen.
28. **Traces off** in proof runs: trace zips would hold sign-in request bodies.
29. **Bookings are T1's, not rebuilt**: captured beside their drawings with every difference listed; editing time and
    guests has no route.
30. **Each run is three venues** (A: T1+T3+T5; B: T8; C: T8's chains with phone terminals): T5's split-items case leaves its
    venue unable to open a new bill (T5 decision 20, `generateOrderNumber`, 18 unique-key failures seen), so T8 never
    runs after it on the same venue.
31. **Kit rules kept** against two reviewer notes: a chosen single option in a grid is filled navy (Cashier-Pay); text
    buttons use the link colour. The header's blank mark tile and lock glyph are the shared header (T1/U0), listed for
    the next kit pass, not changed here. Several picks at once are tinted with a check (T7 decision 9, new `pick`).
32. **Take-out leaves the main store** (T6: one take-out store per branch until "their store" exists); Stock lists an
    item's movements in every store with the store named.
33. **The phone's tab bar says "Bookings"** for the supervisor's Reservations (T7 decision 3): five sections do not fit
    "Reservations".
34. **The look review stops after three rounds** (moses-build-standards §8: at least two, at most three; the next
    milestone re-scores what is under the mark). Each screen's round-3 score is in its SCREENS row; 12 of the 30
    screens T8 built or changed reach 20/24; 18 score 17–19 (one, Request-Received-Short, 20 with a zero: its
    Arrived field is cut by the sheet's foot). Their findings are in `LOOK_REVIEW_5.md` and `LOOK_REVIEW_6.md`
    (white PIN keys on a white sheet, the pay pane's lower lines under its foot on a phone, text that looks
    tappable, empty space around one-row cards). Rounds 1–2 fixed every use-breaking finding but that one.

## Left out, and which milestone brings it

| What | Why | Brings it |
|---|---|---|
| Who is on shift (Team "On now", "On since"); a person's own roster row (Shift-Start) | no route | T9 / people milestone |
| Minimum and fill-to for every item in `GET /api/stock/levels` | the levels answer omits them | T9 (one field each) |
| A list of open purchase orders to receive against | no route | T9 / E7 |
| The printed total readable by a cashier (Bill changed across terminals) | only in an audit row | T9 / E4 |
| One share paid in cash before the rest | the cash close takes the whole remainder | U3 / T9 |
| A mobile-money request that waits for the network; walk-out; change of method after the count | no route | E13 |
| Remake of part of a line | the route takes a line | T9 |
| Booking edit of time and guests | no route (Change table works) | T9 |
| Supervisor Me "usual time to answer", "voids I approved", "Change my PIN" | no route sums them; no self-service PIN change | T9 / people |
| Request of chosen items by hand (Chef-Request-Phone's search and steppers) | the screen offers the server's suggestion only | next stock pass |
| A count step by step with a keypad on a phone | one form per item instead | next stock pass |
| New orders after a split on the same venue | T6/T2 `generateOrderNumber` collides (T5 decision 20) | T9 |
| The shared header's blank mark tile and lock glyph | U0/T1 header, not T8's | next kit pass |

## For the other tracks

- **T9 (API):** the order-number collision after a split (`ORD-n-S1`, 18 unique-key failures in one run) still stands;
  the who-is-on-shift list; minimum and fill-to in `GET /api/stock/levels`; a list of open purchase orders; a
  printed-total field a cashier can read; take-out from the person's own store; a route to edit a booking's time and
  guests. `allowedActions` has no `REFUND` for a cashier by design (T6), and the screens follow it.
- **T10 (back office):** the manager's Operations › Tables still mounts the older shared `OperationalFloor`; T3's
  manager laptop spec finds its tiles by `data-operational-table-id`. Stores set-up (`Stores-Setup`) and turning To
  buy into a purchase order are the manager's screens; T8's chain sets them up through the API.
- **Kit pass:** the header's mark tile and lock glyph; `OptionTile pick` is new (tint and check for several picks);
  `Key size="pin"`, `PinDots`/`PinKeys`, `SlimHeader`, `Banner tone="green"`, `data-action` on Button and ActionTile,
  `data-sheet-foot` on Sheet, `short` on a section (phone bar word), icons `card` and `mobileMoney`.
- **Specs changed outside `e2e/t8` (rule 23)**, each testing what T8 or T6 changed: `e2e/order/{actions,data,kept,phone,taps,waiter}.spec.ts`,
  `e2e/t1/{floor,left-out,receipts-till}.spec.ts`, `e2e/t5/{floor.ts,kitchen.spec.ts}`.
- **Reviewer:** T6's rights and money flows now have screens; an independent review of T8's order-screen rights
  (`withAllowedActions`), the PIN sheets and the refund/till paths is owed before merge.

## Close

Done, with 18 screens below the look-review pass mark. Done-when 1 to 8 are proven; the 20/24 look pass on 18 screens is settled by decision 34, not met.
Three final runs passed in a row on `3683668`: 86 + 15 + 3 tests, 0 failed, 0 PINs found.
Two earlier sets are kept: attempt 1 failed once, most likely a T1/T5 table collision; attempt 2 passed before a sheet-field cut was fixed.
Look review, three rounds (decision 34): 12 of 30 screens at 20/24 or more; 18 at 17–19, with the findings in LOOK_REVIEW_5/6.
Still open for T9: the order-number collision after a split, who is on shift, stock minimums in the levels answer,
the open-purchase-order list and the printed total.
Branch `t8/touch-screens` is pushed; no pull request opened, nothing merged.
You need to: decide whether the 18 screens under 20/24 get a look pass before merge, and have someone review the
order-screen rights, PIN sheets and refund/till paths before `t8/touch-screens` goes into `rebuild/main`.
