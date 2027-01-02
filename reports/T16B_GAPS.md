# T16B gaps: anticipate-gaps, small mode

Written before the first line of code (1 Jan 2027). One pass, one sitting: the promise, the grid of states by actors for each new thing, the word check, the hand walk, the four closing questions, and the gap rows with where each is settled. Grades: [P] our proposal, [V] read in a file.

## His promise (in his words)

- "For our chef's user interface, they can add menu items." (28 Dec 2026)
- "The bartender adds the menu items, then finance puts how much they buy and how much they sell, cost of goods, profit margins." (26 Dec 2026)
- "You can activate any permission… all the permissions are there. You just have to like tick them or remove them." "May the manager write it. I told you." (1 Jan 2027)

So the promise is: whoever cooks writes the dish; whoever holds the money prices it; nothing is sold unpriced; the owner holds every switch; the manager writes in the books.

## Grid 1: a dish's life (states by actors)

States [V `books/data_model.prisma` part 12, `DishState`]: BEING_WRITTEN, HEAD_CHEF_LOOKS, TO_WEIGH, WAITS_FOR_A_PRICE, ON_THE_MENU, RESTING, RETIRED.

| State \ Actor | Chef / bartender (writer) | Head chef / head bartender | Store keeper / office (weigher) | Accountant / manager (pricer) | Owner | Waiter / till | Timer (day open) | Import |
|---|---|---|---|---|---|---|---|---|
| BEING_WRITTEN | writes, changes, drops, sends | may write his own (then skips his own look) | cannot act | cannot price | sees it in the list | never sees it | nothing | never lands here |
| HEAD_CHEF_LOOKS | may not change it (it waits) | passes it or sends it back once with a reason | cannot act | cannot price | sees | never sees | nothing | never |
| TO_WEIGH | may not change it | sees | weighs one plate (never the writer) | cannot price before the weighing | sees | never sees | nothing | never |
| WAITS_FOR_A_PRICE | may write a new version; the dish stays waiting and keeps its weighing (T16B-D12: an amount change on a dish not yet selling needs no manager; it waits for the price with the new cost) | sees | sees | prices from a business day; or the manager prices for one night | answers a move of more than 20 % | never sees it, even by id | nothing | lands here as "priced, not weighed" only when it came with a price |
| ON_THE_MENU | writes a new recipe version: goes to the manager with old and new cost | passes | weighs again | prices again from a day; takes back a price not started | answers > 20 % | sells at the price on the button | a price from today starts at the day's first act | "priced, not weighed" list |
| RESTING | cannot sell | | | | | cannot see it | puts it back on its day (restsUntil) | |
| RETIRED | | | | | | cannot see it | | |

Exits: every state has one [P]. RETIRED is the named end; its past (sold lines, prices) stays. A dropped draft is RETIRED with the reason "dropped" (nothing is hard-deleted).

## Grid 2: a station

| State \ Actor | Head chef / manager | Cook | Waiter | Timer (day close) | Old stored ticket |
|---|---|---|---|---|---|
| open | closes it tonight, says where its tickets go | works its lane | sends to it | | reads by its old code |
| closed tonight | opens it again | its unmade tickets move to the target with "from the grill" | sends; the ticket goes to the target | opens it again at the day's close | still reads by its code |
| put away (archived) | can bring back | | cannot send (its dishes need another station) | | still reads |

## Grid 3: stock moves

| Act \ Actor | Cook / bartender | Keeper / storeman | Manager | Second person | Late (after close) |
|---|---|---|---|---|---|
| waste from a station store | writes; above 50,000 needs a second name | | | never the writer | accepted by a second person: writes its stock on that day inside the accept (V3-110) |
| staff food for 11 | writes once, many items | | | | same |
| two units (1 fish, 1,350 g) | both leave together | | | | |
| open bottle / level / finished / broken / other poured | bartender | | | | |
| crates and empties | bartender brings empties to store | keeper gives back to the truck | sets a deposit (accountant) | | |
| delivery nobody ordered | | keeper takes in | | second name (never the same) | accepted late: writes stock on that day |
| refusal at the gate | | keeper, photo, reason | | | never ours: writes no stock |
| half counted delivery | | pauses, goes on | | | |
| request taken back; rest to buy / tomorrow / not needed | cook withdraws before issue | keeper says the rest | | | |
| station to station | sender signs | | | receiver signs | stock moves only when both signed |

## Word check

| Word | What it means here, exactly |
|---|---|
| "on the menu" | dishState ON_THE_MENU and a live price row for the TABLE channel that started on or before the branch's day now; only then does any till read it |
| "priced" | a MenuItemPrice row whose startsOnDay ≤ the branch's day and no stoppedAt, and (if it moved > 20 %) an owner's yes |
| "the price on the button" | the price the till read when the line was added; the line keeps it (OrderItem.price, menuItemPriceId) whatever starts later |
| "weighed" | one RecipeWeighing on the version, by somebody who is not its writer |
| "late" | a ticket's oldest unmade dish's usual minutes + the venue's 5 (one function) |
| "on that night" | a till, shift or clock-in of this branch that began before the cut-off, and the clock is less than N hours (default 4) past the cut-off; a sign-in alone never counts |
| "the day" of a stock row | the bill's day for a sale; the act's own day otherwise; old rows by their moment |
| "a wall" (rights) | RS7 (books and buying for waiter, cashier, supervisor), one person's pay for a manager, an owner's act |

## The hand walk (the real case of the prompt, line by line)

1. Saturday 26 Dec ran late, Samuel's shift, Mercy's drawer and Irene's sign-in are left open. Sunday 11:10: Samuel sells 64,000, Mercy is paid cash, Irene writes a supplier's paper. All three stand on Sunday (0a). Saturday's list shows Samuel's shift and Mercy's drawer by name; Saturday's figures do not move.
2. Table 9, left open by a forced close, is paid 48,000 by the cashier at once: today's money (0c).
3. Okello writes Goat pilau with its kitchen name, photo, grill, 18 minutes, 12:00-16:00, four ingredients. "nuts" comes from ground nuts and cannot be taken off (3).
4. Dembe sends it back once: too much rice. Okello writes again (version 2). Dembe passes it.
5. Judith weighs one plate: goat as bought 180 g, cleaned 150 g; 12 g more than written. The cost is line by line.
6. Irene prices it 32,000 from today. Before: no till sees it. After: Samuel sells two, "no onions", to a guest who cannot eat nuts; he reads the allergy before send.
7. The cook reads "no onions" and the allergy and ticks that he read it (4).
8. Stations: Grill, Hot kitchen, Cold kitchen, Main bar, Garden bar. At 14:00 the grill closes; its unmade tickets go to the hot kitchen with "from the grill" (2).
9. Two plates thrown away at the grill leave the grill's store. Staff food for 11, once. A tilapia 1.35 kg leaves as one fish and 1,350 g (5).
10. A brewery truck brings 6 crates nobody ordered: Ronald and Ruth sign. Four crates of empties go back (5).

## The four closing questions

- **What still happens here when nobody is there for a night?** The day's close opens every station closed tonight; a price dated tomorrow starts at tomorrow's first act; a resting dish comes back on its day; a forgotten shift lets go of its person four hours after the cut-off.
- **What does this do the second time, and when asked twice at once?** Pricing twice from the same day: the second row replaces nothing, the newer `createdAt` wins and the old one stays (append-only). Two head-chef answers at once: one wins under a row lock (state checked in the update). Two waste writes with the same request key: one row (dedupe key).
- **What is left behind when it stops half way?** Each act is one transaction: the state move, the audit line, the stock rows and the notice commit together or not at all. A half counted delivery is its own state (PAUSED), not an accident.
- **What did we switch off to make this work, and what was that protecting?** The enum `PrepStation` stays (it protects every stored ticket and every old answer); stations are records beside it. `menu_items.price` stays filled for every priced dish (it protects every till read); it is empty only for a dish that waits for its first price, and every till read filters those out.

## Gap rows

| No. | How bad | What happens | Where it is settled |
|---|---|---|---|
| T16B-G1 | stops money | A dish waiting for a price reaches a till through one read that forgets the filter | Part 3: one function `sellable()` used by every till read; a test reads every till route for a pending dish |
| T16B-G2 | stops money | A new price starting while a bill is open moves lines already on it | Part 3: the line keeps its price and price id; a test opens a bill, changes the price, pays |
| T16B-G3 | legal (allergy) | An allergy taken off a dish whose ingredient carries it | Part 3: allergies = union of ingredients' + added; a remove of an ingredient-borne allergy is refused |
| T16B-G4 | service | A station closed tonight stays closed the next day | Part 2: the day's close opens it; a test closes a day |
| T16B-G5 | stops money | A forgotten shift puts Sunday's sales on Saturday | Part 0a |
| T16B-G6 | stops money | Late cash makes today's drawer short | Part 0b |
| T16B-G7 | stops money | A stock row of Saturday's last table lands on Sunday | Part 0i |
| T16B-G8 | stops money | A count or delivery accepted late changes no stock | Part 0d |
| T16B-G9 | service | A head chef's send-back loops for ever | Part 3: a send-back needs a reason and happens once per version; the next version must be written |
| T16B-G10 | stops money | A weigher weighs his own dish | Part 3: WEIGHER_IS_WRITER |
| T16B-G11 | stops money | A > 20 % price move goes live without the owner | Part 3: the row waits with an approval request; the owner answers |
| T16B-G12 | stops money | Waste above 50,000 written by one person | Part 5: two names |
| T16B-G13 | stops money | A delivery nobody ordered taken in by one person | Part 5: two names, never the same person |
| T16B-G14 | rights | The owner ticks a wall by accident | Part 1: the answer says what it opens and to how many, and waits for `sure` |
| T16B-G15 | rights | A manager gives over a wall through a stand-in or a pass-on | Part 1: the walls stay for everybody below the owner, tested in every way T19 and T21A know |
| T16B-G16 | stops money | Part 0e to 0j: the witness of a count accepts it; the forced close's second name signs; an opened paper never climbs; a refund's "same day" by the clock; the demo loader opens bills before the cut-off | Part 0, one red test each (`test/t16b-part0*.e2e-spec.ts`) |
| T16B-G17 | stops money | A late sale lands and its version fails, or a back-dated count is let in and moves no stock | Part 0d: the act and the version are one transaction; the stock rows are written inside the yes |
| T16B-G18 | service | A price that starts on a business day: at 02:00 on the 2nd the house is still on the 1st | Part 3: a price's first day is a business day; it goes live at that day's opening (`openDay`), never at the clock's midnight |
| T16B-G19 | legal (allergy) | Version 2 of a recipe drops the ingredient that carried nuts; a line sold on version 1 must still say nuts | Part 3: the sold line keeps its version id; its allergies are read from that version |
| T16B-G20 | service | A station closed tonight sends to a station that is itself closed, or to itself: a loop | Part 2: the target must be open and not the same; a closed target is refused with its name |
| T16B-G21 | stops money | A station-to-station move signed at one end only | Part 5: the move stands only when both ends sign; until then it is "on its way" on both stores' lists, never on a shelf |
| T16B-G22 | rights | A right unticked from the last owner; a session still acting on a right just taken back | Part 1: the last owner keeps every right (T19's `assertNotLastOwner`); the resolver reads on every request, so the next press counts |
| T16B-G23 | screens | S0's screens read a field whose meaning changed (`menu_items.price` empty, `isActive` moved by the state) | Done-when 6: every old answer read byte for byte before and after; D2 and D3 keep both fields filled for every dish a till sells |

## A fresh reader's rating

A reader that built nothing read the brief and this file on 1 Jan 2027: **5 of 10** ("the grids and G1 to G15 hit the worst money and allergy failures, but nothing covered 0e to 0j, part 4, or Done-when 6 and 8; part 1 had two rows"). Rows G16 to G23 were added from its list. Its cell notes, settled:
- Import lands ON_THE_MENU "priced, not weighed", never WAITS_FOR_A_PRICE (the brief: "imported start priced, not weighed"); the Grid 1 import cell under WAITS_FOR_A_PRICE means a dish imported *without* a price.
- "Never the writer" for the weigher is our rule [P] (T16B-D13): the brief asks for a person of the store or the office; the rule only closes a cook who also holds store rights.
- A price starts at its business day's opening, not at "the first act" (G18).
- `menu_items.price` empty for a dish waiting for its first price is decision D3 in the read-back.

## Stronger with

- A real head chef reading Grid 1 before part 3 ships (what "looks" means in a kitchen of six).
- The crates of a real brewery (pieces per crate, deposit per crate and per bottle): the demo uses fictional numbers.
- A night at a real bar with two bars sharing one store, to see whether station-to-station moves are signed at both ends in practice.
