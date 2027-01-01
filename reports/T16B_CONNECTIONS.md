# T16B connections: every action row of the menu, recipes, kitchen, bar, stock, stores, receiving, counts and crates

From `docs/direction/v3/books/actions.json`: every row that begins with A-MNU, A-RCP, A-KIT, A-BAR, A-STK, A-STO, A-RCV, A-CNT or A-CRT.
Each row: **built** in T16B (its route), **was there** before T16B (its route, unchanged), or **left** (why). The e2e that drives each built row is in `reports/T16B_REPORT.md`.

**Count: 135 rows: 47 built, 41 were there, 47 left.**

| row | what | T16B | route or why |
|---|---|---|---|
| A-KIT-001 | See every ticket of a station in its lane | built | GET /api/stations/:id/tickets: every ticket of the lane, no limit of 100; late by the dish's own minutes |
| A-KIT-002 | Say a ticket is ready | was there | POST /kds/tickets/:id/mark-ready |
| A-KIT-003 | Say ready from the number pad under the wall | left | the number pad under the wall is a device: not in T16B |
| A-KIT-004 | Not ready after all | was there | POST /kds/tickets/:id/recall |
| A-KIT-005 | One dish of a ticket is up | built | POST /api/kds/tickets/:id/lines/:lineId/up |
| A-KIT-006 | Answer how many minutes | built | POST /api/kds/tickets/:id/how-long (the floor asks), POST /api/kds/questions/:id/answer |
| A-KIT-007 | Tell the waiter 10 minutes more without being asked | built | POST /api/kds/tickets/:id/more (10 minutes unless said) |
| A-KIT-008 | Make a dish again | was there | POST /pos/orders/:orderId/lines/:itemId/remake |
| A-KIT-009 | Cook this first, with a reason | built | POST /api/kds/tickets/:id/first with a reason (pos:kds:first); TICKET_FIRST alert |
| A-KIT-010 | Say the allergy was read | built | POST /api/kds/tickets/:id/lines/:lineId/allergy-read |
| A-KIT-011 | Take food from the pass | was there | POST /kds/tickets/:id/collected |
| A-KIT-012 | Call the waiter to the pass | left | calling the waiter to the pass is a screen and a sound: not in T16B |
| A-KIT-013 | Close a station tonight and send its tickets to another | built | POST /api/stations/:id/close, /open; tickets move with "from the <station>"; the day's close opens it again |
| A-KIT-014 | Close the kitchen for food, or open it again | built | POST /api/stations/:id/food-closed (closed and open again); the send refuses KITCHEN_CLOSED |
| A-KIT-015 | Tell every waiter: last orders in 15 minutes | built | POST /api/stations/:id/last-orders; LAST_ORDERS alert; the send refuses LAST_ORDERS_OVER after |
| A-KIT-016 | See the sum of what is still to make | built | GET /api/stations/:id/to-make |
| A-KIT-017 | See the last hour of a station | left | GET /kds/ready stays as it was; a station's last hour is a screen read |
| A-KIT-018 | Say how a station screen sounds and when it shouts late | left | sounds are a screen setting; PATCH /kds/sla-config stays |
| A-KIT-019 | Read how the kitchen did tonight: late, made again, promises, thrown away | left | the kitchen's night report stays in the report book |
| A-KIT-020 | Leave a note for the next shift | left | a note for the next shift: not in T16B |
| A-KIT-021 | Write the fridge temperatures | left | fridge temperatures: "Not in it" (the prompt) |
| A-KIT-022 | Answer what we have today before opening | left | the morning question stays as it was |
| A-BAR-001 | Open a bottle that is poured by the tot | built | POST /api/bar/bottles |
| A-BAR-002 | Say how full a bottle is | built | PATCH /api/bar/bottles/:id/level |
| A-BAR-003 | A bottle is finished | built | POST /api/bar/bottles/:id/end (finished, the next one opened if said) |
| A-BAR-004 | Poured another bottle than was ordered | built | POST /api/bar/poured-instead: the ordered one back, the poured one out |
| A-BAR-005 | An open bottle broke | built | POST /api/bar/bottles/:id/end with broken and words: its level leaves as waste (the take-out of before stays) |
| A-BAR-006 | A keg is finished, the next one is on or it is sold out | built | POST /api/bar/bottles with kind KEG, /end with openNext; sold out stays POST /menu/items/:id/sold-out |
| A-BAR-007 | Count and hand the bar over, blind, two PINs | left | the blind hand-over count stays the BAR_SHIFT count of before |
| A-BAR-008 | Read what the bar sold, cost, kept and lost | left | the bar's report stays in the report book |
| A-BAR-009 | Start or stop a cheaper hour for a drink tonight | left | happy hour: "Not in it" (the prompt) |
| A-MNU-001 | Mark a dish or a drink sold out | was there | POST /menu/items/:id/sold-out |
| A-MNU-002 | Put it back, with a number or without | was there | POST /menu/items/:id/available |
| A-MNU-003 | Say only so many are left | was there | PUT /menu/items/:id/left |
| A-MNU-004 | The page says none, and we have it | was there | POST /menu/items/:id/we-have-it |
| A-MNU-005 | An ingredient is finished: mark every dish with it | built | POST /api/kds/finished with inventoryItemId: every dish with it sold out |
| A-MNU-006 | Take a finished dish off the tickets and tell their waiters | built | POST /api/kds/finished: its unmade lines off the tickets, DISH_FINISHED to each order's waiter |
| A-MNU-007 | Read the menu a waiter sells from | was there | GET /menu/catalog, GET /menu/navigation |
| A-MNU-008 | Find a dish by its first letters or by an ingredient | left | search by letters or ingredient is a screen read: not in T16B |
| A-MNU-009 | Set or change a price, with its first day | built | POST /api/dishes/:id/prices with its first day, per channel, serving or extra |
| A-MNU-010 | Say yes or no to a price that moves more than 20% | built | POST /api/dishes/prices/:priceId/answer (the owner only, never its setter) |
| A-MNU-011 | Take back a price that has not started | built | POST /api/dishes/prices/:priceId/take-back |
| A-MNU-012 | Price a new dish for one night | built | POST /api/dishes/:id/prices with tonight (pos:menu:price:tonight) |
| A-MNU-013 | Set each serving's own price: glass, jug, tot, bottle | was there | POST /menu/items/:id/servings, PATCH /menu/items/:itemId/servings/:servingId |
| A-MNU-014 | Take a dish off the menu for now, or put it back | built | POST /api/dishes/:id/rest (until a day), /back |
| A-MNU-015 | Retire a dish for good; its past stays | built | POST /api/dishes/:id/retire; its past and its lines stay |
| A-MNU-016 | Change a dish's name, kitchen name, photo, group, station, minutes, allergies, hours | left | written with all of it at POST /api/dishes; changing the photo, minutes and hours of an existing dish after stays PATCH /menu/items/:id without them |
| A-MNU-017 | Write the choices of a dish: cooked how, with what, extras and their price | was there | POST /menu/modifier-groups, POST /menu/modifier-groups/:id/options, POST /menu/items/:id/modifier-groups |
| A-MNU-018 | Add, name, order or put away a menu group | was there | POST /menu/browse-groups, PATCH /menu/browse-groups/:id |
| A-MNU-019 | Say which tax a dish carries | left | tax stays PATCH /menu/items/:id taxCategoryId |
| A-MNU-020 | Start an offer: a lower price on some days and hours | left | offers: happy hour is "Not in it" |
| A-MNU-021 | Stop an offer | left | offers: happy hour is "Not in it" |
| A-MNU-022 | See every item: price, cost, what is kept, what earns too little | was there | GET /menu/items, GET /cost/items |
| A-MNU-023 | Say how an item is sold: as bought, by the measure, by recipe, or not counted | was there | PATCH /menu/items/:id/sold-as, PUT /menu/servings/:id/stock-amount |
| A-MNU-024 | Say whether nothing on the shelf blocks a sale, for the house or one item | was there | PUT /menu/items/:id/stock-mode |
| A-MNU-025 | Bring in a menu from a sheet or another system | left | importing a menu from a sheet: not in T16B (the imported dishes of before are listed "priced, not weighed": GET /api/dishes/not-weighed) |
| A-MNU-026 | See what sells without a cost, and set one by hand | left | GET /cost/no-cost stays; setting one by hand stays PUT /stock/items/:id/cost |
| A-RCP-001 | Write a new dish or drink and keep it for later | built | POST /api/dishes: name, kitchen name, photo (JPEG/PNG/WebP by first bytes, 400 KB), station, minutes, hours, choices, recipe |
| A-RCP-002 | Send it to the head chef, or straight for a price | built | POST /api/dishes/:id/ready: to the head chef where there is one, else straight to be weighed |
| A-RCP-003 | Change a dish that was already sent | built | POST /api/dishes/:id/recipe: a new version; the one before is kept |
| A-RCP-004 | Say a dish is good and send it to the office | built | POST /api/dishes/:id/look yes |
| A-RCP-005 | Send a dish back with a reason | built | POST /api/dishes/:id/look no, with why |
| A-RCP-006 | Give a new dish its price: it is on the menu now | built | POST /api/dishes/:id/prices: priced from today it is on the menu at once |
| A-RCP-007 | Change the recipe of a dish that is sold | built | POST /api/dishes/:id/recipe on a dish that sells: a new version waits for the manager with the old cost and the new; lines sold keep theirs |
| A-RCP-008 | Accept a new recipe without touching the price | built | POST /api/dishes/recipes/:versionId/answer (pos:dish:accept-cost) |
| A-RCP-009 | Weigh one plate and compare it with what is written | built | POST /api/dishes/:id/weigh (the store or the office, never the writer), and again while it sells |
| A-RCP-010 | Read what one plate costs, line by line | was there | GET /inventory/recipes/:menuItemId/cost, GET /cost/items/:id |
| A-RCP-011 | Ask a cook to write a missing recipe | left | asking a cook for a missing recipe: not in T16B |
| A-RCP-012 | Make a batch: a sauce, dough, stock; it goes into dishes | left | batches: "Not in it" (the prompt) |
| A-RCP-013 | Give up a draft | left | giving up a draft: a draft is retired (POST /api/dishes/:id/retire); no separate route |
| A-RCP-014 | Add drinks from the list Nimbus keeps | left | the drinks list: "Not in it" (the prompt) |
| A-RCP-015 | Follow one dish: who wrote it, looked at it, priced it, what changed | built | GET /api/dishes/:id: its life (who, when, the words), versions, prices, weighings |
| A-STK-001 | See what is on every shelf, in every place | was there | GET /stock/levels |
| A-STK-002 | Read every move in and out of one thing | was there | GET /stock/movements |
| A-STK-003 | Add a new stock item | was there | POST /inventory/items |
| A-STK-004 | Change an item: unit, pack, supplier, allergy, where it is used | was there | PATCH /inventory/items/:id, PATCH /stock/items/:id |
| A-STK-005 | Say a new item is right, or join it to one we had | left | joining two items: not in T16B |
| A-STK-006 | Put away an item we no longer buy | left | putting an item away stays PATCH isActive |
| A-STK-007 | Say how much we keep: least, and fill up to | was there | PUT /stores/:storeId/levels/:itemId |
| A-STK-008 | Throw something away, with a reason | was there | POST /stock/take-out |
| A-STK-009 | Put right something written as thrown away by mistake | left | putting right a mistaken waste: not in T16B (a correction is a FOUND row) |
| A-STK-010 | We found more than the page says | was there | POST /stock/found |
| A-STK-011 | Write staff food, a buffet or the owner's guests | built | POST /api/stock/take-out with STAFF_MEAL, BUFFET or OWNERS_GUESTS, from the station's own store |
| A-STK-012 | Set what a thing costs, or take the supplier's new price | was there | PUT /stock/items/:id/cost |
| A-STK-013 | Bring in the first count and the first costs | was there | POST /stock/opening |
| A-STK-014 | Read what the stock is worth and what moved it this month | left | the stock's worth stays in the report book |
| A-STK-015 | Compare what was used with what should have been used | was there | GET /report-book/used-against-sold |
| A-STK-016 | See what goes out of date soon, and use it first | left | use-before is written on each delivery line (A-RCV-009); the list of what goes off soon is a screen read, left |
| A-STK-017 | Move stock straight between the kitchen, the bar and another store | built | POST /api/stock/station-moves, /:id/receive: signed at both ends, on neither shelf between |
| A-STK-018 | See where more was sold than the shelf had | left | the STOCK_NEGATIVE alert stays |
| A-STO-001 | Ask the store for things | was there | POST /store-requests |
| A-STO-002 | Take a request back before it is given | built | POST /api/stores/requests/:id/withdraw (whoever asked, before it is given) |
| A-STO-003 | See what a station should ask for | was there | GET /stores/:storeId/suggestion |
| A-STO-004 | Give what was asked, all or part, and say who carries it | was there | POST /store-requests/:id/issue |
| A-STO-005 | Say when the rest comes: to buy, tomorrow, or not needed | built | POST /api/stores/requests/:id/rest: TO_BUY, TOMORROW or NOT_NEEDED, said once |
| A-STO-006 | Say not today, with a reason | was there | POST /store-requests/:id/decline |
| A-STO-007 | Give now to somebody at the door who did not ask first | left | giving at the door stays ask and issue in two calls |
| A-STO-008 | Say it is here, and what is missing | was there | POST /store-requests/:id/receive |
| A-STO-009 | Say it never arrived | was there | POST /store-requests/:id/not-arrived |
| A-STO-010 | Settle what went missing between the store and the station | left | settling what went missing between two: not in T16B |
| A-STO-011 | Open the store when the keeper is away, with two names | left | opening the store with two names stays as it was |
| A-STO-012 | Say which stores there are and which station takes from which | was there | POST /stores, PUT /stores/stations/:station |
| A-RCV-001 | See what should come today and what is late | left | what should come today is the buying side: not in T16B |
| A-RCV-002 | Say the truck is here | was there | POST /deliveries in one step |
| A-RCV-003 | Count everything first, blind | left | the blind count stays the amounts of the one call (a half count is saved: A-RCV-004) |
| A-RCV-004 | Leave a delivery half counted and go on later | built | POST/PATCH/GET /api/stores/deliveries/counting; POST /api/deliveries with draftId takes in the same row |
| A-RCV-005 | For each difference: later, never, we keep it, it goes back | left | the outcome per line stays |
| A-RCV-006 | Refuse bad goods at the gate, with a photo | built | POST /api/stores/gate-refusals with a photo and a reason; no stock row, no paper |
| A-RCV-007 | Take it in: it is in the store | was there | POST /deliveries |
| A-RCV-008 | Take in goods nobody ordered, two names | built | POST /api/deliveries with no order: marked, a second name by PIN or POST /api/stores/deliveries/:id/second-name; STOCK_SECOND_NAME until then |
| A-RCV-009 | Write the date on the box: use before | built | POST /api/deliveries lines carry useBy (and pieces) |
| A-RCV-010 | Put right a delivery that was taken in wrong | left | putting right a delivery: not in T16B |
| A-RCV-011 | Add the supplier's paper to a delivery | left | supplier papers: "Not in it" (the prompt) |
| A-RCV-012 | Take back a wrong paper | left | supplier papers: "Not in it" (the prompt) |
| A-RCV-013 | Send goods back to a supplier later | left | sending back later stays the take-out RETURNED_TO_SUPPLIER |
| A-RCV-014 | The supplier paid back, gave new goods, or refuses | left | the supplier's answer stays the credit note of the books |
| A-RCV-015 | See what came, what came short and who took it in | left | stays the report book's purchases |
| A-RCV-016 | Say how a supplier who is paid at once was paid | left | how a supplier paid at once was paid: posting to books is "Not in it" |
| A-RCV-017 | See that a price is not the one we ordered at, before it is paid | was there | GET /cost-changes |
| A-CNT-001 | Start a count: tonight's twelve, the whole store, drinks | was there | POST /stock-counts |
| A-CNT-002 | Save what was counted | was there | PUT /stock-counts/:id/lines/:itemId |
| A-CNT-003 | Skip a thing you cannot reach | left | skipping a thing in a count: not in T16B |
| A-CNT-004 | Close the count | was there | POST /stock-counts/:id/close |
| A-CNT-005 | Accept a count that differs, with a reason | left | the manager note stays |
| A-CNT-006 | Ask for it to be counted again | left | counting again: not in T16B |
| A-CNT-007 | Stop a count and throw it away | left | throwing a count away: not in T16B |
| A-CNT-008 | Set the count days: what, when, which two people | left | count days: not in T16B |
| A-CNT-009 | Tell the two people that today is a count day | left | the count calendar stays as it was |
| A-CNT-010 | See what must be counted, and why | was there | GET /stock/count-tasks |
| A-CNT-011 | Compare the counts of one thing over time and by person | was there | GET /report-book/count-differences |
| A-CRT-001 | See crates and empties by brewery | built | GET /api/crates: by brewery, crates and empties here, deposit held, lost with names, last count |
| A-CRT-002 | Say the empties from the bar are in the store | built | POST /api/crates/moves EMPTIES_IN |
| A-CRT-003 | Give empties back to the truck | built | POST /api/crates/moves WENT_BACK |
| A-CRT-004 | A crate is broken or gone | built | POST /api/crates/moves LOST: whose, and a second name; its value a loss |
| A-CRT-005 | Set the deposit of a crate, a keg, a gas cylinder | built | POST /api/crates/kinds: deposit per crate and per piece from a day (a keg or a gas cylinder is a kind too) |

## What T16B built that is not a row of its own

- Stations as records (`GET/POST/PATCH /api/stations`, put away never deleted, two bars on their own stores).
- Rights over a wall with `sure`, and the one read page (`GET /api/rights/page`).
- The list of dishes priced but not weighed (`GET /api/dishes/not-weighed`) and what waits (`GET /api/dishes/waiting`).
- Pieces beside the weight on take-outs, deliveries and moves (1 fish and 1,350 g).
- The demo venue tracks its ten best sellers; their cost shows on `GET /api/cost/items`.
