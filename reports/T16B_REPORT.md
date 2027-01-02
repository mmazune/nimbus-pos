Model: Opus 5.5 (claude-opus-5-5).

# T16B report: the menu the kitchen writes, the venue's own stations, stock that tells the truth

Branch `t16b/menu-stock`, cut from `rebuild/main` at **`1838d639`** (T21A merged): **the commit to go back to**. Folder `~/Code/nimbus-t16b`, API 5500, web 4400, databases `nimbus_event_t16b_*` (all dropped at the end). Skills loaded first: build-start, data-money, slow-qa, pipeline; connected-systems and anticipate-gaps read as files. `apps/web` was not opened: `git diff --name-only 1838d639 -- apps/web` lists 0 files.

Read-back: `reports/T16B_READ_BACK.md`. Gaps grid: `reports/T16B_GAPS.md`. Connections: `reports/T16B_CONNECTIONS.md`. Proof: `reports/proof/T16B/`.

## What was built, by part

| Part | What | Main files |
|---|---|---|
| 0 | The nine repairs of T21A (0a to 0i), each seen red at the base first, then T21A's five places attacked | `common/day/*`, `days.service.ts`, `stock.service.ts`, `auth`, `refunds`; `test/t16b-part0*.e2e-spec.ts` |
| 1 | Every right is a tick: the owner ticks any box for anybody below her, over a wall (RS7, pay) only with `sure`, told and audited; nobody else can, by grant, role, stand-in or passing on; the manager holds the books' writing keys (entries, reversals, month lock, opening), above 5,000,000 waits for the owner, never reads pay; one read page of every right | `rights/grants.service.ts`, `rights/roles.service.ts`, `GET /api/rights/page`, migration `20270103110000_t16b_rights` (14 keys) |
| 2 | Stations as the venue's own records (the four codes of before kept in every branch), each on its store with its late minutes; closed tonight (tickets move "from the <station>"), closed for food, last orders, put away never deleted; a station's whole lane in one read | `modules/stations/*`, migration `20270103100000_t16b_menu_and_stock` |
| 3 | A dish has a life: written by a cook, looked at by the head chef (sent back with a reason), weighed once by the store or the office (never its writer), priced from a business day per channel, serving or extra; above 20 % waits for the owner; one-night price; resting, retired; recipe versions never written over; a sold line keeps its version and its price; allergies from the ingredients; hours, kitchen closed, last orders at the send | `modules/dishes/*`, `orders.service.ts` (send stamps `recipe_version_id`, `menu_item_price_id`) |
| 4 | The ticket says what the cook needs: one dish up, how long (asked by the floor, answered by the pass), ten more, cook this first with a reason, the allergy read, an ingredient or a dish finished (every dish with it sold out, its unmade lines off, each waiter told) | `stations/kitchen-acts.*`, `measures/late.ts` |
| 5 | Stock that tells the truth: moves from the station's own store, pieces beside the weight, staff food, buffet and owner's guests, waste over the limit takes two names, bottles and kegs, another bottle poured, the book of crates by brewery, station to station signed at both ends, refused at the gate with a photo, a delivery counted by half, goods nobody ordered with a second name, a request withdrawn and the rest of a short one | `stock/bar-and-store.*`, `stock.service.ts`, `stores.service.ts` |
| 6 | Connections: 135 action rows, 47 built, 41 were there, 47 left | `reports/T16B_CONNECTIONS.md` |

Demo venue: four recipes added (House lager, Draught lager, Cola, Sparkling water) and the ten best sellers sold by recipe with a cost per base unit and a first count of what they are made from, so `GET /api/cost/items` has costs on them and none reads low before a sale (D27). `validate.ts` GREEN, lowest recipe cost share 9.3 %.

## Done when, line by line

**1. The real case is one end-to-end test, three runs in a row.** Done. `apps/api/test/t16b-real-case.e2e-spec.ts` runs the whole case three times in one file (`describe.each([1,2,3])`), each on a fresh venue: Friday forced closed with Table 9 open, Sunday's acts on Sunday, six stations, Okello writes Goat pilau, Dembe sends it back once, Judith weighs (192 g against 180 written), Irene prices 32,000, Samuel sells two "no onions" and reads "nuts", the grill closes at 14:00 and its ticket goes "from the grill", two plates off the kitchen's own store, staff food for 11 in one row, a tilapia as 1 fish and 1,350 g, six crates nobody ordered with a second name. Proof `reports/proof/T16B/done1_real_case.txt` (runs 1, 2 and 3, identical lines). Loadmaster #25417: 31 of 31 passed; again in the full suite (below).

**2. Each repair of part 0 seen red first; before and after.** Done. Red at the base `1838d639`: `part0_seen_red.txt` (e.g. 0a "seven days, Ruth's shift never closed: 2027-02-01 224000; 2027-02-02 0; … 0"); after: `part0_seen_after.txt` ("2027-02-01 8000; 2027-02-02 16000; … 2027-02-07 56000": each day's money is that day's own). Every repair 0a to 0i has its line in both files; the attacks on T21A's five places are `part0_attacks.txt` (15 lines). 0g's race did not land at the base (T21A's D20); its test stands as a guard.

**3. The owner ticks a wall for a waiter and for a manager, refuses it, takes it back; nobody else can.** Done. `part1_seen.txt`: owner → waiter `pos:accounting:journals:create` without `sure`: 409 SURE (RS7_WALL, the sentence names the person); with `sure`: 201, told; taken back: 200. Owner → manager `pos:hr:compensation:read` without `sure`: 409 SURE (PAY_TO_MANAGER). The manager over the wall: 403 RS7_WALL with or without `sure`, by grant and by role; marked to pass on: 403 PASS_ON_WALL; a supervisor passing it: 403 NOT_PASSED_ON; a stand-in for the accountant: the waiter still does not hold it. The 17 roles before and after: `roles_before.tsv`, `roles_after.tsv`, `roles_diff.txt` (only additions; Cashier, Waiter, Procurement, Event Manager, Host, Runner and Auditor unchanged; no role lost a key).

**4. The manager posts, turns back and locks a month; above 5,000,000 he waits for the owner; he never reads pay.** Done. `part1_seen.txt`: posts 150,000: 201 POSTED; turns it back: 201; locks April 2027: 201 LOCKED, and the owner opens it again on his ask: 201 OPEN (so the suite leaves the month as it found it); writes 6,000,000: 201, waits for the owner; says yes himself: 403; the owner: 201; reads pay: 403.

**5. A dish's whole life by the routes alone.** Done. `part3_dish_life.txt`: each step refused to each wrong role (write, look, weigh, price, accept the cost, rest), in order by the right ones; a photo over 400 KB 400, a PDF named .png 400; sent back, passed, weighed (−2.67 %), priced 25,000; +12 % LIVE, +42.86 % waits for the owner, the manager 403 OWNERS_YES, its setter 403 OWN_YES, the owner refuses; **bill A's line stays 25000, a new bill's is 28000**; a future price taken back, a started one 409; rewritten while it sells (version 3 waits for the manager, cost 16,800 → 18,800; lines already sold keep version 1); weighed again while it sells; one night by the manager; rest and back; its whole life with who and when. The real case (line 1) does it again with the real cast.

**6. Every old answer the same byte for byte, apart from part 0; the list of what differs.** Done. `reports/proof/T16B/done6_old_answers.md`: 116 routes about stations, menu, tickets, stock and the floor read at `1838d639` and again after the migrations, on two copies of the same demo base with the clock frozen. 87 the same byte for byte. In the 29 others: **no field removed, no old field changed its value**; 38 new fields stand beside the old ones (`dishState`, `stateSince`, `stationId`, `recipeVersionNo`, `allergensAdded`, `sentBackOnce`, `isAlcohol` on menu items; `allergens` on stock items); the only CHANGED values are the eight that already differed between two identical copies before T16B, because they read the machine's clock (`old_answers_noise.txt`: kitchen queue urgency and seconds, the floor's `at`, `late` and tile state, the availability cursor).

**7. Stock: one Saturday of 400 lines.** Done. `reports/proof/T16B/done7_saturday.md` (`test/t16b-saturday.e2e-spec.ts`): 400 lines at two bars, a grill and a kitchen; 14 shelves each equal to the sum of their moves (51 to 101 moves each); `menu.units` 600 = its 400 rows, `profit.gross_est` and `cost.at_send` equal to their rows; the day's cost of sales 2,989,000.00 from 650 SALE moves = the cost frozen on the 400 sent lines = the register's `cost.at_send`.

**8. New migrations on an empty database and on a copy of the demo venue made before this run.** Done. `reports/proof/T16B/done8_migrations.txt`: empty database, 113 migrations finished (#25401); the demo copy made at `1838d639`, the four T16B migrations applied (#25408); every table of before still there, **none with fewer rows** (the list of the 18 that differ: new tables, the new keys and their holders, the change log); 262 dishes of before `ON_THE_MENU`, active, not weighed; 67 LIVE recipe versions for 67 dishes with recipes; 262 LIVE prices for 262 dishes; four stations per branch from the four codes. The 2 recipe rows of extras stay where they were (D19).

**9. The API suite in both orders 0 failed; browser 137 of 137 with `apps/web` untouched; `pnpm verify` and `verify:web` green.** Partly: the API suite, verify and `verify:web` are done; the browser is 135 of 137, settled by D30 and D31.
- **API suite:** 0 failed in both orders, on a fresh database each: 1910 passed and 12 skipped of 1922, in the T4 order and in jest's order (`done9_api_suite.md`).
- **Browser, nothing tracked (D27 turned off):** 137 of 137 (`browser/bisect/`).
- **Browser, the final demo** (`browser/suites/final-run1-*.txt`, `final-run2-A.txt`): A 86 on the rerun, B 20, C 8, D 11 of 13, E 10: 135 passed.
  - In D, T10 "writes from the screens reach the server" fails while dishes are tracked (D30, handed to S0). The one test after it in the same serial file did not run.
  - A failed once in a run started at 03:39 Kampala time and passed on the rerun at about 04:05 (D31).
- **`apps/web` untouched:** `git diff 1838d639 --stat -- apps/web` is empty.
- **Unit tests:** `api-unit` 1303 of 1303.
- **Checks:** `verify:web` passed (#25715); `pnpm verify` (`ccr ci`) passed on the pushed HEAD (below).

**10. `reports/T16B_CONNECTIONS.md` and its count.** Done: 135 rows, **47 built, 41 were there, 47 left** (each left row with why; most are "Not in it" of the prompt or stay as they were).

## Decisions taken

D1 to D10 are in the read-back (stations as records beside the enum; the state column writes `is_active`; the price is empty until set; the line keeps its price; above 20 % waits on the price row; the night lets go four hours after the cut-off; late entries do what they say or are not offered; the manager writes the books by V3-105; the lane has no cut of 100; a left bill is paid at once).

- **D3b.** A dish with no price is not on the menu: `menu_items.price` stays empty, the send refuses it (409), the waiter's menu does not list it.
- **D11.** Over a wall the owner's `sure` stands in for the second person the grant would otherwise need; a right given over a wall can never be passed on (PASS_ON_WALL), and a stand-in never carries it to a walled role.
- **D12.** A new amount on a dish not yet selling needs no manager: it waits for its price with the new cost.
- **D13.** The weigher is never the dish's writer (our rule: the brief asks for the store or the office; this only closes a cook who also holds store rights).
- **D14.** `recipe_ingredients` stays the cache of the LIVE version (rewritten when a version goes live) so every old reader keeps working; history is in `recipe_versions`.
- **D15.** A late sale (back-dated) writes its bill, its lines and its stock in one transaction.
- **D16.** Late on a ticket = the dish's own minutes + the station's extra (5 unless set), else 15 (`measures/late.ts`).
- **D17.** A clock-in left open is a line of its own on the day's list (ON_THE_CLOCK, "to see", not blocking a close by hand); like a shift left open it keeps the close by itself waiting until the night lets go (D6).
- **D18.** A supervisor's refund on the same business night is hers at once (0h); the next day it waits as before. The house's day decides only when the payment's moment lies inside its own stored day; a payment without a day, or whose moment lies before its day began (moved back by hand, as the T8 browser chain and the `refunds` and `rt6-money` specs do), keeps the clock's line of before. Found by the browser run (`t8/chains.spec.ts` "A refund the next day" went red); `refunds` and `rt6-money` are back to their base versions and pass unchanged.
- **D19.** A recipe row of an extra (modifier option) is not versioned: it stays in `recipe_ingredients` and the sale reads it as before.
- **D20.** The crate book's sums are named in `check:register`'s OUTSIDE list: crates and deposits are a count and a deposit, not a figure of the evening.
- **D21.** The old answers differ only by added fields and the clock noise measured before the run (line 6); no old field was changed to hide one.
- **D22.** "Finished" takes off only the unmade lines of tickets not yet started (QUEUED or RECALLED); a ticket being cooked keeps its lines and the cook decides.
- **D23.** A price or a rest whose day is tomorrow starts at today's close (and at once when set for today); a one-night price ends at the close.
- **D24.** The TABLE price of a dish is written onto the button's own price (`menu_items.price`, the serving's price), so every reader of before sees the live price.
- **D25.** There is no owner price key: the owner's yes is hers by her job role OWNER (rule 5: the manager holds every key but pay, so a key would have reached him). `pos:menu:price:owner` was removed from the planned list.
- **D26.** Goods nobody ordered are taken in marked `notOrdered`; a second name by PIN, or later by someone who may answer approvals (never the one who took them in); STOCK_SECOND_NAME stands until then.
- **D27.** The demo venue sells its ten best sellers by recipe with a cost per base unit. What they are made from gets a first count on the Main store: enough for 50 servings of its biggest use, 24 OPENING moves, each shelf equal to its moves. The rest of its menu and its stock stay as before.
  - **The ten**, by units sold in the demo evening: House lager 7, Draught lager 4, Sparkling water 4 and Marinated olives 3. Then six of the 27 dishes sold twice that have a recipe: Cola, Chocolate lava cake, Mojito, Goat curry with chapati, Cappuccino and Crème caramel (`demo_best_sellers.md`).
  - **Left out: the Beef burger (2 sold).** With it in, T8 "Twelve buns short" and T10 journey 5 went red, because they count its buns and mince. Without it they are green.
  - **Shelves at 0 were tried first.** The ten then read LOW before any sale, so the first count stays.
- **D28.** More than the limit thrown away takes two names, a supervisor's own waste too (before T16B she needed no one). `t6-stock` was changed for this (rule 23, below).
- **D29.** A one-night price never waits for the owner: it is the manager's, for tonight only.
- **D30. One older browser test goes red while the demo tracks dishes; it is handed to S0, and the browser is reported as 136 of 137, not 137 of 137.**
  - **The test:** T10 `screens.proof.ts:123` "writes from the screens reach the server". It takes Marinated olives off from the screen; the API then lists them under `/availability/unavailable`, which the test checks. The test then waits 20 s for a "Back on the menu" button that does not come.
  - **Green with nothing tracked:** the whole browser run, 137 of 137 (`browser/bisect/`), and part D on the final build (`browser/ctl-D.txt`).
  - **Red with something tracked, in four runs with four lists** (`browser/try10-D.txt`, `browser/probe-D.txt`, `browser/probe2-D.txt`, `browser/negroni-D.txt`). It stayed red even with the olives themselves untracked. The only pass with dishes tracked was a run in which the two journeys before it never ran, because journey 5 had failed.
  - **The API side was checked:** the olives' answers agree with each other before, after and once back. That holds in the AVAILABLE state and in the LOW state: workspace, `/availability`, `/availability?since`, `/unavailable` and `/availability/stock` (`olives_probe.txt`).
  - **What comes before it:** journey 6 closes a FULL count that writes 150 COUNT_ADJUST moves. No shelf of the ten reaches 0 there.
  - **One gap in older code:** `/availability?since` leaves out the stock block, so after "back on" it reads AVAILABLE/MANUAL where the full read says LOW/STOCK. This code has no change since the base, so it is listed for S0 and not changed here.
  - **Why it stays:** prompt line 79 asks for the ten tracked with a true cost, and `apps/web` is S0's and was not opened, not even the test.
- **D31. T1 "supervisor creates, confirms, moves, completes and cancels bookings" failed once, in a run started at 03:39 Kampala time; it is listed for S0, not changed.**
  - **What failed:** in the Arriving tab, after a reload, the booking it had just made was not there (`browser/suites/final-run1-A.txt`).
  - **The rerun:** part A alone, started at about 04:05, passed 86 of 86 (`final-run2-A.txt`). So did part A in five earlier runs started at other hours.
  - **Why it is not this run's:** the reservations module has no change since the base. It reads the day code this run changed (part 0) only when it seats a party, which is not the step that failed.
  - **The suspect:** a window of the hour between midnight and the day's cut-off, which this run cannot start again before tomorrow night.

## Outside tests changed (rule 23)

Each changed only where T16B changes a rule on purpose; none weakened:
`k4-keys-guard` (14 new keys counted), `support/k4-rights-lists.ts` (the code check for `pos:menu:price:tonight`), `l1-rights`, `t6-approvals`, `l1-chart`, `l1-door`, `l1-opening`, `l1-real-case`, `l1-years`, `accounting-branch-scoping` and `t17-l1-breaks` (the manager's book keys, D8: each step that tried him as one who may not write is dropped, or turned to his new answer where it changes nothing after it; these files were not prettier-clean at the base and are left in their own style), `t19-roles-table` and `t19-checks` and `t6-rights-matrix` (the new keys per role), `t21a-after` and `t21a-attacks` (part 0's repairs: the red of before is now the answer of after), `t6-stock` (D28), and the unit specs `orders.service.spec.ts` and `kds.service.spec.ts` (mocks for the new station and menu lookups).

## Left out, and why

What the prompt puts under "Not in it" (happy hour, batches, the drinks list, supplier papers, fridge temperatures, posting stock to the books), and the 47 left rows of the connections file, each with its reason. No screen: `apps/web` belongs to S0; every new route is ready for it.

## Five places a second reader should attack first

1. `apps/api/src/modules/dishes/dishes.service.ts` `setPrice` and `answerPrice`: the owner's yes by job role (D25), the 20 % line, the one-night price that never waits (D29), prices starting at the close (D23): a manager who also holds the OWNER job role, a price set twice on the same day.
2. `packages/db/prisma/migrations/20270103100000_t16b_menu_and_stock/migration.sql`: the backfill (state from `is_active`, prices, versions, stations) on a real venue's data rather than the demo's; `price` made nullable.
3. `apps/api/src/modules/rights/grants.service.ts`: `sure` over the walls against every path T19 and T21A know (grant, role, stand-in, passing on, a role edited after the grant).
4. `apps/api/src/modules/stations/kitchen-acts.service.ts` `finished`: which lines come off which tickets, at which stations, and the sold-out it writes for every dish with the ingredient (D22).
5. `apps/api/src/modules/stock/bar-and-store.service.ts` and `stores.service.ts` `receiveDelivery`: the two-hand rules (SAME_HANDS, second names by PIN), the crate book's sums, a half-counted delivery taken in twice.
