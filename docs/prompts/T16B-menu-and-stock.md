# T16B: the menu the kitchen writes, the venue's own stations, and stock that tells the truth (server)

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/T16B_GAPS.md` before the first code).
Model: Opus. Size: 6 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-t16b`, branch `t16b/menu-stock`, cut from `rebuild/main` after T21A was merged.
Ports: API 5500, web 4400. Databases: `nimbus_event_t16b_…`. Redis: none.
**You run beside S0.** S0 owns `apps/web/**`; you own `apps/api/**`, `packages/**`, `tools/check-register.mjs`, `docs/MODULES.md` and your own files in `reports/**`. You open nothing in `apps/web`, not even a test. So every answer that a screen reads today keeps its fields and their meaning; what is new stands beside them.
Ship policy: commit after every part, push only `t16b/menu-stock`, and only when `pnpm verify` is green on that commit. You never merge into `rebuild/main`, and you never deploy.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. No new package.

**Before anything else:** `test -f reports/T21A_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database.

## Why

- "For our chef's user interface, they can add menu items." (Moses, 28 Dec 2026.) Today the right to write a dish sits with the owner, the manager and the supervisor.
- "The bartender adds the menu items, then finance puts how much they buy and how much they sell, cost of goods, profit margins." (Moses, 26 Dec 2026.)
- "You can activate any permission for all the permissions are there. You just have to like tick them or remove them." "May the manager write it. I told you." (Moses, 1 Jan 2027.)
- The planner read T21A. It is good work, and nine things on top of it would put money on the wrong night or leave somebody stuck. They are part 0.

The real case, your first end-to-end test, with the test clock. Tapas Downtown, cut-off 05:00.
- **Saturday 26 December ran late and nobody closed it.** Samuel went home and forgot his shift; Mercy's drawer was never counted; Irene's laptop has been signed in since Friday. On Sunday at 11:10 Samuel takes an order of 64,000, Mercy is paid for it in cash, and Irene writes a supplier's paper. All three stand on Sunday. Saturday's list names the shift and the drawer, and Saturday has not moved by a shilling.
- Table 9 was left open when the manager forced a close on the night before. Its guest comes back with 48,000. The cashier takes it at once, and it is today's money.
- **Okello writes "Goat pilau":** kitchen name "Pilau", a photo, the grill, 18 minutes, served 12:00 to 16:00, goat, rice, onion, ground nuts. The dish carries "nuts" because the ground nuts do, and he cannot take that off. Dembe looks at it and sends it back once: too much rice. Judith weighs one plate: goat as bought 180 g, cleaned 150 g; 12 g more than written. The dish costs what its amounts cost on the shelf, line by line. Irene prices it 32,000 from today. Before her price no waiter can see it or sell it; one minute after, Samuel sells two, "no onions", to a guest who told him she cannot eat nuts, and he reads it before he sends. The cook reads "no onions" and the allergy, and ticks that he read it.
- The venue calls its stations Grill, Hot kitchen, Cold kitchen, Main bar and Garden bar. At 14:00 the grill closes; its tickets go to the hot kitchen with "from the grill" on them.
- Two plates are thrown away at the grill: they leave the kitchen's store, not the main one. Staff food for 11 people is written once. A tilapia of 1.35 kg leaves as one fish and 1,350 g.
- A brewery truck brings 6 crates nobody ordered: Ronald and Ruth sign. Four crates of empties go back.

## Read

`13_WHOLE_APPLICATION.md` part 2: V3-44, V3-51, V3-53, V3-67, V3-71, V3-75, V3-76, V3-79, V3-104 to V3-111. `06_CATALOGUE_AND_DATA.md` A7. `15_ACCOUNTING.md` and `books/data_model.prisma` parts 9 and 12 (the shapes L2 will post from; a difference needs a numbered decision). `books/actions.json`: every row that begins with `A-MNU`, `A-RCP`, `A-KIT`, `A-BAR`, `A-STK`, `A-STO`, `A-RCV`, `A-CNT`, `A-CRT`. `design/venue/SCREENS.md` rules S-5, S-6, S-28 to S-32, S-39 to S-42, S-51, S-57; and the drawing itself as Okello, Dembe, Allan, Ronald and Judith: it shows what each act must answer. `docs/direction/v3/GAPS.md`, "Found by reading T21A".

## What the planner saw (1 Jan 2027, on `1e496440`; check each)

- `PrepStation` is an enum of four, in the menu, the tickets, the stock links, the printer routes, two places in `money-exceptions`. `kds_tickets.station` and `kds_sla_configs.station` are text.
- `menu_items.price` is required, so a dish without a price cannot exist. A dish is on or off (`is_active`). It has no photo, kitchen name, minutes, hours or allergies. `recipe_ingredients` is overwritten: no version.
- `order_items.cost_state` (T16A) already says known, at least, not known, typed. Keep it.
- Every stock reader in `measures.service.ts` takes its rows by the clock (`created_at`), while sales stand on their stored day. `StockMovement` carries `order_item_id`.
- The demo venue tracks no dish. Its loader opens bills up to 280 minutes back, so between 05:00 and 09:40 they fall on the night before, and the voids browser test fails (T21A-D32).

## Parts

**0. Put right what T21A left.** Each red first, as a test.
- a. **The night lets go** (V3-108). Somebody with a forgotten shift, clock-in or drawer, or with a sign-in that lasts for days, is "on that night" for ever, so the next day's sales land on it. Nobody stays on a night later than four hours after the cut-off; the venue may set it. A sign-in alone never holds anybody there. A clock-in without a clock-out stands on the list too, with its name. A sale is never refused for it: cash put into yesterday's drawer stands on today, and the drawer's paper says how much.
- b. **Late cash is last night's** (V3-110). A late cash sale gets its payment written "now" with its till's code, so it raises what today's drawer should hold, and today's cashier is short. It belongs to the drawer of its own night, whose paper then says so; no open drawer moves.
- c. **A bill that a close left behind can be paid** (V3-109). Paying it carries it to today by itself, for anybody who may take money. Any other act on it says who carries it over, not "late entry".
- d. **What is let in does what it says** (V3-110). A back-dated count, waste or delivery is accepted today and writes no stock; an adjustment of a tip, covers or a way of paying changes nothing. Each does its act on that day, inside the transaction that accepts it, or is not offered. A late sale and its new version are one transaction.
- e. Whoever stood beside a count does not accept it (`withUserId`). The second name of a forced close does not sign the day. The second person who opens a signed day holds the right to open or sign it, not only to read it.
- f. A paper that was opened and not answered climbs after one more period (R-8 says "checked", not "read").
- g. A PIN: the digits of somebody who left are free again; somebody who moves away and comes back is found by the PIN she has now; a PIN that could not be carried to a second house is said to the person and her manager.
- h. A refund's "same day" is the house's day, not the clock's (replaces T21A-D31; plant the day in the fixtures of RT6 and refunds).
- i. A stock row that comes from a bill takes the bill's day. Every stock figure of the register reads the stored day, by one rule; old rows by their moment.
- j. The demo loader never opens a bill before today's cut-off.
Then attack T21A's five places: three tests each. What you break, you mend.

**1. Every right is a tick** (V3-104, V3-105). The owner gives any right to anybody below her, and ticks any box of any role. Over a wall (RS7, one person's pay to a manager, an owner's act) the answer first says in one sentence what it opens and to how many people, and waits for `sure`. It is written with her name, told to whoever it touches, and counts at the next press. Below the owner the walls stay as T19 built them, for stand-ins too. One read gives the whole page: every right in plain words, its kind of work, who has it by role, by person, by stand-in. **The manager writes in the books:** entries, turning back, accounts, months, the first day; the same limit and second person as the accountant; never her own yes. `pos:hr:compensation:read` stays off his role until the owner ticks it. Show before and after for all 17 roles.

**2. The venue's own stations** (V3-51). A station is a record: name, kind (food or drinks), order, its store, its late minutes, its printer and a second one, its screens, open or closed tonight and where its tickets go. The four of today become records with the same codes, so every old answer and every stored ticket still reads. Closing one tonight moves what is not made, with its name on it, and the day's close opens it again. Two bars each take from their own store. A station with work or history is put away, never deleted.

**3. A dish has a life** (V3-44). Being written, head chef looks (only where there is one), to weigh, waits for a price, on the menu, resting until a day, retired. Each step has who, when and words; a send-back has a reason, once.
- Written by a chef or a bartender: name, kitchen name, photo, station, usual minutes, hours and days it is served, choices, recipe. The photo goes through the documents module: a JPEG, PNG or WebP by its first bytes, 400 KB at most; the browser makes it small.
- Allergies come from the ingredients. The cook may add one and never take one off.
- A recipe has versions: an old one is never written over, and a sold line keeps the one it was made by. Each amount says as bought, cleaned, cooked or on the plate. A change on a dish that sells goes to the manager with the old cost and the new.
- Weighed once before its first price, by somebody from the store or the office. What came from another system starts "priced, not weighed", with a list to work through.
- Priced by the accountant or the manager, for the table, for takeaway and for each app, for each serving and extra, **from a business day**; the price before stays. More than 20 % up or down waits for the owner. A price that has not started can be taken back. Priced for one night by the manager. A dish with no recipe may be sold, and its cost says "not known".
- **The price on the button is the price on the line,** also when a new price starts while the bill is open: what was sent keeps its price.
- Hours: a dish outside its hours cannot be sent, and says when it can. Alcohol hours are a setting, off.
- Nothing that waits for a price is in any answer a till reads today.

**4. The ticket says what the cook needs.** A guest's choices, the note and the kitchen name are on it; a dish written by hand shows its words, never "Open item". Server acts for: one dish is up; how many minutes; ten minutes more; cook this first, with a reason; the allergy was read; the kitchen closed for food and open again; last orders; an ingredient is finished, with every dish that has it; a finished dish off the tickets, and its waiters told. Late is the dish's usual minutes plus the venue's 5, by one function, in every place that says late today. The oldest 100 is not a limit any more.

**5. Stock that tells the truth.**
- Waste, staff food, a buffet and the owner's guests leave the station's own store. Above 50,000 thrown away: two names.
- A thing may be counted in two ways at once (one fish, 1,350 g): both leave together, the count says both.
- Bottles and kegs: opened, how full, finished, broken, another one poured than was ordered.
- Crates and empties by brewery, with their deposits, each move in the book of crates; lost ones are a loss with a name.
- A delivery nobody ordered: two names. Refused at the gate, with a photo and a reason, and it is never ours. "Use before" on what goes off. Half counted and gone on with later.
- A request taken back before it is given; the rest "to buy", "tomorrow", "not needed". Stock straight from one station to another, signed at both ends.
- The demo venue tracks its ten best sellers, and its owner's page shows a true cost for them.

**6. Connections.** `reports/T16B_CONNECTIONS.md`: each new record and act, what it changes, who is told, where they see it, the report it lands in. Every row of `actions.json` you read has one of three words: built, was there, left (and for which run).

## Not in it

Any screen (S2, S2B, S3, S4). Batches, the prep list, labels (T37B). Happy hour changes (T44). The list of drinks Nimbus keeps (T29). Supplier papers and money (L3). Posting to the books (L2): you leave the records it will read. Printing (T18P). Fridge temperatures and the note for the next shift (S2).

## Done when

1. The real case is one end-to-end test, three runs in a row.
2. Each repair of part 0 was seen red first; the report shows before and after. For a: seven days on which one person never closes her shift, and each day's money is that day's own.
3. The owner ticks a wall for a waiter and for a manager, refuses it, takes it back; nobody else can, in any of the ways T19 and T21A know (a grant, a role, a stand-in, passing on). Before and after for the 17 roles.
4. The manager posts, turns back and locks a month; above 5,000,000 he waits for the owner; he never reads one person's pay.
5. A dish goes through its whole life by the routes alone, by people with the right roles; each step refused to each wrong role; written again, weighed again and priced again while it sells, and a bill opened before each change does not move.
6. Every old answer about stations, menu, tickets and stock is the same byte for byte on the demo venue, apart from what part 0 mends; the list of what differs, with the reason.
7. Stock: one Saturday of 400 lines at two bars, a grill and a kitchen; each store's shelf equals its moves, each figure of the register equals its rows, and the day's cost of sales equals the cost on its lines.
8. New migrations on an empty database and on a copy of the demo venue made before this run; nothing lost, and every old dish is "on the menu, not weighed".
9. The API suite in both orders 0 failed; the browser run 137 of 137 with `apps/web` untouched, started at any hour; `pnpm verify` and `verify:web` green.
10. `reports/T16B_CONNECTIONS.md` and its count of built, was there and left.

## Report

`reports/T16B_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
