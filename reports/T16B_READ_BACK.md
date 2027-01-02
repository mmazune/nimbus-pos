Model: Opus 5.5 (claude-opus-5-5).

# T16B read-back

Skills loaded first: build-start, data-money, slow-qa, pipeline; connected-systems and anticipate-gaps read as files. Branch `t16b/menu-stock` at `1838d639` (T21A merged); `reports/T21A_REPORT.md` exists.

## What I am to do, in my words

Nine repairs on top of T21A (part 0), each seen red first, then T21A's five places attacked. The owner ticks any right for anybody below her, over a wall only after she says `sure`; the manager writes in the books (part 1). Stations become the venue's own records (part 2). A dish has a life from the chef's first word to its retirement, with recipe versions, allergies from ingredients, one weighing, dated prices and the owner's yes above 20 % (part 3). The ticket tells the cook what he needs, and late is one function (part 4). Stock leaves the right store, in the right units, with the right names (part 5). Every new record and act has its connection row, and the 135 action rows each get built, was there or left (part 6). Server only: `apps/web` is not opened.

## Where the code differs from the planner's notes (checked on `1838d639`)

1. `PrepStation` has five values: KITCHEN, BAR, COLD_KITCHEN, DESSERT and NONE (`menu.prisma:56`). NONE means "no ticket".
2. The server has no cap of 100 on the kitchen queue: `GET /kds/queue` pages by `pageSize` (default 50, no maximum, `kds.service.ts:156`). The 100 is what a screen asks for.
3. Printers have no first and second fields: `PrinterRoute.priority` is the only order (`platform.prisma:970`), and nothing outside device-registry reads a route.
4. A forced close sets no `carriedOver` on the bills it leaves (`days.service.ts` `closeCore`): they answer DAY_CLOSED to every act.
5. Approvals have two levels, SUPERVISOR and MANAGER (`money-at-the-till.prisma:667`): nothing can wait for the owner.
6. Waste, staff food and "found" always post to the main store (`stock.service.ts:456,510`); a sale's stock takes the branch's newest open day from the insert trigger, not the bill's day.
7. The kitchen queue's urgency and the floor's late counts read the machine's clock (`Date.now()`), not the test clock: two identical copies answer differently (`reports/proof/T16B/old_answers_noise.txt`).
8. `GET /api/stock/servings-left` answers 500 on the demo venue at the base (pre-existing; not this run's to mend unless part 5 touches it).
9. The demo venue writes no stock movement, no station store and sells every dish NOT_TRACKED; its bills go back 236 minutes and two pay-later bills 280.

## Decisions taken before the first code

- **D1. Stations are records beside the enum.** A table `stations` (name, code, kind FOOD or DRINKS, order, store, late minutes, printer and second printer, open or closed tonight and where its tickets go, put away). The four of today become records with the same codes (KITCHEN, BAR, COLD_KITCHEN, DESSERT) in every branch. `menu_items.station` (the enum) stays and keeps its meaning for every old reader; a dish on a new station carries `station_id`, and its enum holds its kind's old code (FOOD → KITCHEN, DRINKS → BAR) so the section, the cook's lanes and the open item still read a valid value. A ticket's `station` text holds the station's code (old tickets keep theirs), and `station_id` stands beside it. Why: every stored ticket and every old answer still reads; nothing is renamed under a screen.
- **D2. A dish's state is a new column; `is_active` stays the column tills filter, and only the state writes it** (ON_THE_MENU → true, every other state → false). Every dish that was on becomes ON_THE_MENU, not weighed; every dish that was off (the open-item carriers among them) becomes RESTING with no day, not weighed, so no till sees it. Done-when 8's "every old dish is on the menu, not weighed" is read as: every old dish that was on the menu.
- **D3. `menu_items.price` becomes nullable: empty until priced, never 0.** Prices are rows with a first business day (`menu_item_prices`, the books' shape); the live one is copied into `menu_items.price` (and a serving's or an extra's price) so every till reads one column, as today. A price whose day has come is put live by the act that opens that day (`openDay`) and at once when it is set for today: no timer (check-register forbids new ones).
- **D4. The price on the button is the line's.** Lines keep the price they were added with; a sent line never moves (as today). A quantity change before Send re-reads the button, which is the price on the button at that moment. Each line records the price row it was rung at (`order_items.menu_item_price_id`).
- **D5. Above 20 % waits on the price row itself**, not on an approval request (which has no owner level): the row is WAITS_FOR_YES, the owner answers with `pos:menu:price:approve` (held by the owner only), and she is told by a staff alert. No new approval level is added.
- **D6. The night lets go four hours after the cut-off** (`org_settings.night_holds_hours`, default 4). A sign-in never holds anybody. A clock-in without a clock-out goes on the list as ON_THE_CLOCK, "to see". A night that has let go still waits for its own list to close by itself (V3-66 stands; V3-108 only moves the people).
- **D7. Late entries do what they say, or are not offered.** Let in, a back-dated count, waste or delivery writes its stock rows on its own day inside the transaction that lets it in; a tip adjustment writes a new tip row on that day (append-only); covers change the bill's covers. A wrong way of paying is not offered as an adjustment (it would edit a payment): the answer names the way (a refund and a new payment). A late sale, its payment and its new version are one transaction.
- **D8. Part 1 changes rule 18's reading for the manager's books, by the owner's word of 1 Jan 2027 (V3-105).** The manager's role gets the book-writing keys (entries, turning back, accounts, months, the first day); `accounting:journals:approve` stays the owner's, so above UGX 5,000,000 he waits for her, and he never says yes to his own. `pos:hr:compensation:read` stays off his role. The tests that pinned the manager out of the books (`l1-rights`, `t19-roles-table`) are updated and listed (rule 23).
- **D9. "The oldest 100 is not a limit any more"**: the server answers a station's whole lane in one read (`GET /api/stations/:id/tickets`), oldest first; the old queue keeps its paging for the screens that read it.
- **D10. A bill a close left behind** (carried over or not) is paid at once by anybody who may take money: the payment carries it to today. Any other act on it says who carries it over (the roles that may), not "late entry".

## Before, captured at the base

- The demo venue loaded into `nimbus_event_t16b_demobase` at `1838d639` and kept as an untouched template (Done-when 8's copy).
- The old answers of 116 routes of stations, menu, tickets and stock, read twice on two copies with the clock frozen (`apps/api/test/t16b-old-answers.e2e-spec.ts`): 108 the same both times, 8 move with the machine's clock (list in `reports/proof/T16B/old_answers_noise.txt`).
- The 17 roles' rights from the preflight run at the base (`reports/proof/T16B/roles_before.tsv`).
