# 13. The whole application: every role, feature, life cycle, machine and paper, and the run that builds it

*Written 28 Dec 2026 by the planner, from Moses's words of that day and a reading of the code on `j1/join` (`06c164bd`). It adds to documents 00 to 12 and changes some of them; the changes are the decisions V3-42 to V3-107 in part 2. Marks: [V] read in the code or on the source's own page, [2H] second-hand, [P] our own ruling, UNKNOWN looked for and not found.*

## In short
1. **23 roles, 80 features and a full accounting suite, 113 pages drawn, 30 papers.** 15 roles from the first venue, 8 later (part 3).
2. **Five things nobody had written down**, all in the code (part 1): no tax is worked out, nothing prints by itself, no logo is on any paper, screens hear of each other up to 30 seconds late, and there is no desktop app.
3. **Every role's screens are drawn again** to the standard of the dashboards. What each tap does, the routes and the tests stay (V3-42).
4. **The tills talk to each other through one small computer in the venue, the Nimbus box** (V3-46; documents 02 to 09 call it the hub). With it the whole venue works with no internet.
5. **The desktop app** is the till and the printing, for Windows first (V3-45).
6. **URA receipts (EFRIS) are out**, on Moses's word (V3-57). VAT stays, worked out and shown on the receipt.
7. **The money holes a Friday finds** are closed before the first venue, not after: a cashier who goes home, a guest who pays on Monday, cash that leaves the safe, mobile money nobody saw arrive (V3-62 to V3-66).
8. The queue to the first venue is 35 named runs from 31 Dec, about 48 with fixes (`11_RUN_ORDER.md`). At one step a day that is about six weeks of building [P: the last run took 3 hours, two fit in a day]; outside work can make it longer.

*Marked three times by readers who took no part: 6 and 5 of 10, then 6.5 after the first correction. What the third found is worked in and nobody has marked it since (`GAPS.md`, pass 4).*

### The ten that matter most, in order
| Rank | What | Why it is here | Run |
|---|---|---|---|
| 1 | Tax on every line | Every figure the owner reads is wrong without it | T16A |
| 2 | A venue that works with no internet, and a way to take money when the box is dead | Kampala | T18B, T18V, T18W |
| 3 | Papers that print, for the kitchen first | Nothing prints by itself today | T18P |
| 4 | Mobile money seen or not seen, then matched | The biggest hole in the cash | T16A, S1, T25 |
| 5 | Every screen told within a second | It is what "punched here, it's there" means | S0, T18A |
| 6 | Pays later, and cash out of the safe | Without them the first Friday ends in a lie | T16A, S1, T23 |
| 7 | The chef and the bartender write the menu, the office prices it | Moses asked; and it feeds cost, margin and stock | T16B, S2, S3 |
| 8 | Every screen in the new look | What a buyer sees first | S0 to S3 |
| 9 | Rights for one night, and taking over a till | People go home sick | T19 |
| 10 | The owner's home and the morning message | What he sells | T26, T27 |

## 1. What the code says today
| No. | Fact | Where [V] |
|---|---|---|
| 1 | **No tax is ever worked out.** The VAT rate is a setting and a dish can carry a tax group, but no order uses either: the tax on every bill is 0. So the receipt shows no VAT, and "net sales" in the reports is the full price, VAT and all | `discounts.service.ts:437` "tax deferred to M13"; `quick-sale.service.ts:341`; no tax line in the orders module |
| 2 | **Nothing prints by itself.** Bills and receipts are made and wait in a queue; a person can only open the browser's own print window from a screen. Sending an order makes no paper for the kitchen at all | `printing.service.ts`; `BillSheet.tsx:66` |
| 3 | **No logo.** The receipt is typewriter text, 32 letters wide. There is no place to keep a logo | `pdf-80mm.ts`; `OrgSettings` |
| 4 | **Screens ask, nobody tells them.** Floors ask every 30 seconds, the kitchen every 5, the bill every 10. The server has three live lines (kitchen, payments, figures) that no screen listens to | `refetchInterval` across `apps/web/src`; `kds.controller.ts:102` |
| 5 | **No desktop app**, no service worker, nothing kept for offline except lines held in the browser | K12 removed the empty `apps/desktop`; `held.ts` |
| 6 | **The chef cannot add a dish**, start a shift or ask for leave: the kitchen bar has Tickets, Done, Sold out and Store, and the right to write the menu sits with the owner, manager and supervisor | `sections.ts`; `rights-matrix.json` |
| 7 | **Four fixed stations** (kitchen, bar, cold kitchen, dessert). Two bars, or a grill, cannot be told apart | `enum PrepStation` |
| 8 | **A takeaway cannot be started.** The type exists; no screen makes one | `enum ServiceType` |
| 9 | **The till screen tells the cashier what should be in the drawer.** The count is meant to be blind | drawing `Cashier-Till`; R-2 in `12` |
| 10 | A new business starts on UTC and US dollars unless somebody says otherwise, so its day ends at the wrong hour | `tenancy.service.ts:130` |
| 11 | No screen for devices or printers; tax sits on an old page; no dish photo; no batch recipe | grep, 28 Dec |
| 12 | **No page opens without the web server.** 84 of 123 pages ask it before they show, and the server's address is fixed when the app is built | `getServerSideProps`; `client.ts:63` |
| 13 | 63 pages are on the new kit, 39 are old, 19 only redirect | `apps/web/src/pages` |

## 2. Decisions added on 28 Dec 2026
They hold until Moses says otherwise. Where an older ruling differs, these win.

| No. | Decision | Why |
|---|---|---|
| V3-42 | **Every role's screens are drawn again to the standard of the dashboards and the reports.** Kept: what each tap does, the routes, the calls to the server and the browser tests. Changed: the look, the order of things on the screen, the words, and what is shown to whom. Replaces V3-22 and the default of O1. The rewrite notes RW1 to RW6 (T14) and R1 to R8 (J1) become lines the drawings must answer; T14F is dropped | Moses, 28 Dec: "we'll need to redesign screens to make sure they meet the standards of the new skills. That is fine." The seven faults in part 8 |
| V3-43 | **The planner draws, one working page for each family of roles**, as with the dashboards and reports: W1 service, W2 kitchen, bar and store, W3 office, W4 set-up and machines. Moses opens each one before its build run. The drawing runs D1 and D2 leave the queue | The drawings he had no complaints about were made this way; the ones made inside builder sessions scored 14 to 19 of 24 on 28 sizes |
| V3-44 | **The kitchen and the bar write the menu; the office prices it.** **Any chef writes a dish**: name, kitchen name, photo, station, minutes to make, allergies, choices, recipe, hours it is served. Where there is a head chef, he looks at it first. The system works out what it costs. The accountant or manager sets the price, and only then can it be sold. The same path as drinks (`06` A7). **Three guards:** a dish written after opening day is weighed once, by somebody from the office or the store, before its first price; dishes brought in from another system start "priced, not weighed" and the store works through that list in 30 days; any later change to an amount goes to the manager with the old and the new; a dish with no recipe yet may be sold, and its cost says "not known", never zero. Batches (sauces, dough, stock), the prep list and labels come after the first venue | Moses: "for our chef's user interface, they can add menu items." Toast works the same way for batches: recording a batch uses the ingredients and adds the finished item [V support.toasttab.com, Toast IQ Inventory] |
| V3-45 | **The desktop app is Electron, for Windows first**, with two jobs: *Till* (the same screens, kept on the PC, so it opens with no internet; their version comes from the box, never from the Store) and *Printing* (V3-61). The Mac app and a second screen for the guest come after the first venue. Tablets and phones keep the web app, installed from the browser | It carries Node, which our server and print code already run on, and one fixed browser engine on every PC. Tauri is smaller but needs a second language (Rust) and uses whatever engine Windows has. Electron 44 and later need a 64-bit PC with Windows 10 or later [V electronjs.org] |
| V3-46 | **The Nimbus box comes before the first venue**, not before the third. It is a small computer of its own in the venue, set up by us, wired to the router and on a battery, running the same server program and database as the cloud in the containers that T15 already proved. Every other machine talks to it first; it talks to the cloud. In the first venue it is never the cashier's PC. **If it dies**, the supervisor on shift may tap "Work without the box" and the owner is told; with no internet either, a till reads the square code on a printed bill and takes the money. A second box, already set up, sits locked in the first venue's office. Running it inside the Windows app is tried later. Replaces the timing in V3-20 and 09-28 | Without it, an order taken on a waiter's tablet cannot be paid at the till while the internet is down (GAPS G-9). Moses: "when something is punched here, it's whatever there." One dead PC must not take the till, the printing and the server together; and removing a Store app deletes its data |
| V3-47 | **Screens are told, they do not ask.** A change reaches every other screen in the venue in under 1 second on the venue's network, and under 2 over the internet. The asking stays only as a safety net | Fact 4 |
| V3-48 | **Papers.** 30 kinds (part 7), 18 drawn in `design/papers/`. The venue's own logo at the top, large; a small "Powered by Nimbus" at the foot. Papers for guests are sent to the printer as a picture, so the logo and the letters look the same on every make, in short bands because cheap printers lose data on one tall picture. A station whose printer has a ribbon gets plain text | Moses: "receipts coming with our logo, taxes, everything" |
| V3-49 | **Tax is worked out at the sale, not at the receipt.** Prices on the menu include VAT. Each item has a tax group (18 %, zero, exempt); each company has "registered for VAT from (date)". The tax is worked out on each line, frozen when the bill is paid, and shown on the receipt by rate. A company that is not registered prints "not registered for VAT". This comes in T16 | Fact 1. Without it every "before VAT" figure on the dashboards would be wrong. A discount or service charge on the whole bill is shared over the lines by value and the last line takes the remainder, so the lines always add up to the total; a refund uses the tax stored on its lines. A new item is 18 % until whoever prices it says otherwise. Shown in whole shillings by rate; an accountant confirms the rounding |
| V3-50 | **Takeaway is an area on the floor**, beside Tabs, with its own numbers, a name, and a ready time. The label never says "paid", because it prints first; handing the bag over is refused until it is. Orders from a delivery app (Glovo leads in Kampala [2H]) are typed in under the app's name, with the payment kind "the app pays us" and a list of what each app owes, until a link exists (T49) | Fact 8 |
| V3-51 | **The venue names its own stations**, each with its screen, its printer, a second printer, its store and its late times. A **Pass** screen shows whole tables for whoever puts plates together | Fact 7 |
| V3-52 | **One bar for each role, the same words on every size.** Five at most (part 3). Today the manager's laptop and phone show different words | V3-30 already says so for the owner |
| V3-53 | **Words live in one file, and each device has a text size.** English first. Luganda and Swahili can be added without touching a screen. A dish can have a short kitchen name. Colour is never the only sign | Nobody had asked who cannot read small English at the end of a shift |
| V3-54 | **What the law asks for at the till:** a setting for alcohol hours (off, warn, or ask a supervisor), off by default. There is no national Act; the minister's 3 pm rule of August 2026 was dropped by him on 2 September [V pulse.ug]; district rules may still bind, and a lawyer says which; and nothing with tobacco for water pipes can be set up, because the Tobacco Control Act, 2015 bans it [V Constitutional Court summary, tobaccocontrollaws.org] | Two documents here listed shisha as something to charge by the hour. Corrected |
| V3-55 | **Handed-in reports: after 12 hours unchecked, or at the next opening if that is sooner, the report goes to the next person up**, and both see that it moved. Money and safety: 1 hour. The owner is the last step; he is reminded once each morning | Moses, 28 Dec: "add whatever you think is best." Closes R-8 in `12` |
| V3-56 | **The Windows app goes through the Microsoft Store**, free for companies since May 2026, packed as MSIX, which Microsoft signs for us [V learn.microsoft.com]. An app handed over on a stick would need a bought certificate and still show a warning at first; Microsoft's cheaper signing service is not offered to companies in Uganda [V] | An unsigned installer shows a red warning on every PC |
| V3-57 | **No URA receipts (EFRIS) for now.** Moses, 28 Dec 2026: "remove the URA receipt. We are not integrating that now." Run T24 is parked, and so is everything that hangs on it in documents 00 to 12: the queue of receipts to URA, its alarms, its day-close gate, the buyer's TIN at payment, URA's test of the till, and the gate "no real venue without it" (O3). No builder builds any of it. **Kept**, because they are needed anyway: VAT on every line, the venue's TIN on the paper, the company record, day report slips numbered without gaps. So it can be added later without touching the sale | His word. What it means for a venue: a restaurant or bar that URA requires to issue e-receipts still has to, and does it with URA's own app, website or machine beside our till (F9 in `00`). Whoever sells to a venue says so plainly |
| V3-58 | **How the Nimbus box and the cloud copy each other.** A tablet sends *what a person did*; the Nimbus box decides. The Nimbus box sends the cloud the finished *rows*, and the cloud stores them as they are and never works them out again. One register names an owner for each of the 192 record types: the cloud, the venue, or never leaves; the build fails when a type has none. Every write leaves a line in a change log, from T16A on. Numbers are given out in blocks to whoever is in charge, so a take-over never gives one number twice. A bill number never starts again; a till that is alone puts its letter in front; the day report counts the bills and names each gap and why. What belongs to the cloud (menu, prices, rights, a booking from home, an approval from the owner's phone) comes down the same way | Without it, an order opened on the Nimbus box gets another id in the cloud and the late rows are refused. The server's replay code is an empty shell today [V `replay-dispatcher.service.ts`] |
| V3-59 | **Signing in at the Nimbus box.** Each Nimbus box has its own key, and what it signs is good only for its own branch and only for floor rights. It holds the PIN checks of its own staff, with a secret of its own, and no passwords. With no internet, a manager's PIN there opens three office pages: Today, Close the day, Approvals. A PIN is sealed before it crosses the Wi-Fi. A change of who is in charge signs nobody out | Today a session lives in one database, one signing key is trusted for every business, and one secret covers every PIN of every venue [V `jwt.strategy.ts:75`, `startup-guard.ts`]. One stolen box would open them all |
| V3-60 | **The app opens without a server.** No page waits for the web server; the app is built as plain files; which server it talks to is chosen while it runs; every write and every live line goes through one function each. S0 delivers this before any screen is rebuilt, and a check fails the build if it comes back | Fact 12. Otherwise 32 finished screens are opened up again for T18A |
| V3-61 | **Printing never guesses.** A print program of our own drives any printer by cable or network. Two machines in a venue can print, the Nimbus box and one Windows till, and the first venue's printers also take jobs straight from a tablet (Epson ePOS). A printer that cannot say "done" is marked so and is never sent the same paper twice by itself: the sender is asked "Did it print?". A second copy always says when it was sent again. Any paper that names a dish carries its notes, and an allergy sits on the dish it belongs to. Each station is set to screen, paper, or both with the screen leading | A cheap printer keeps the job and prints it when the paper is changed, so the kitchen cooks twice |
| V3-62 | **Who may take money.** A supervisor can take over a till on the spot: two people count the drawer, a new till opens in the supervisor's name, and somebody else checks it. A bar has a switch, "This bar takes money": its own drawer, float, blind count and printer, one named person at a time. When only one person on shift can take money the system says so and names who could come; it never refuses to open. **While a supervisor holds a till**, what needs an approval goes to the manager's or owner's phone; after 3 minutes the supervisor may act alone up to UGX 50,000, marked "acted alone" and first on the owner's page | A cashier goes home sick at 8 pm with 40 tables open. Settles GAPS G-29 and asks nobody to wait for T33 |
| V3-63 | **Mobile money is seen or not seen.** The venue's phone for each code is a listed machine beside the till. The cashier ticks "I saw it arrive" or "Not seen"; "Not seen" above UGX 20,000 needs the supervisor. When the network's messages are late, one tap by the supervisor opens 15 minutes of "messages are slow", and every bill in it is listed. The bill prints the name the guest's phone will show. Changing a paid bill from cash to mobile money needs a second person. The manager brings in the statement on Saturdays, Sundays and holidays. Mobile money given back stays "not sent" until its reference is typed | Sharpens V3-25: a limit of 500,000 lets almost every bill through on a typed number |
| V3-64 | **Cash and debts that are not a sale.** *Pays later*: a manager allows it, with a name, a phone and a limit; there is a list of who owes; paying an old bill is money in today and not a sale today, with its own paper that shows no VAT. The same door serves a walk-out who comes back. *Cash out of the safe*: to buy, to the bank, or taken by the owner, three totals, two names. *On the house: the owner* is a reason with its own total | These came in T40, T42 and T48, after the first venue. A Friday finds them in the first week |
| V3-65 | **Stock that leaves with no sale has a name.** Staff food and a buffet are written by the pot or tray, with their own totals, never inside loss. A delivery that comes with no order is taken in by two people at the gate with a photo of the invoice, is in stock at once and marked "price not checked". A store trip has three names: given, carried, received | Otherwise the loss figure is wrong from the first week, and the truck waits for a sleeping manager |
| V3-66 | **The night belongs to the day it opened on**, until the last drawer is counted; the clock only warns. The day's number is given when it opens. With one manager, the second person is the owner by phone before noon, and the new day opens anyway: by itself, at the first thing anybody does after the last drawer is counted, or at the cut-off hour for anybody who was not on last night's shift. The market cash at 6 and the delivery at 7 fall in it. The box closes the day by itself when every till is in step, and the cloud gets it later. What has nothing wrong in it is accepted by the system; the supervisor sees only the rest. Closing takes a waiter one minute and the house twenty | Settles GAPS G-7, G-28, G-82. Twelve reports accepted unread at 3 am are no control |
| V3-68 | **Fourteen money rules from drawing the service screens** (S-10 to S-23 in `design/venue/SCREENS.md`). In short: money taken never leaves a bill; it goes back once; two people sign with a PIN when more than 20,000 leaves a drawer by hand; the count is blind on every screen; the MTN and Airtel phones and the card slip are counted like cash; the same four digits pay for one thing only; a supervisor gives away up to 50,000 in an evening on her own word; a deposit is kept only when somebody says so; a guest count or an allergy opens the table; working alone, nothing says "sent". **T16A** builds the records they need, **T19** the limits and the second name, **T23** the counts, **S1** the screens. The amounts are settings of the venue | A reader who ran a pretend evening could take 600,000 in a minute, hand a bill back twice, and read the blind count by guessing. Already right on the server today: a refund can never be more than was paid [V `refunds.service.ts:126`]. Not right: a mobile money reference is refused only on the same bill, not on another one [V `payments.service.ts:330`] |
| V3-67 | **Screens on a wall never lock and never hide tickets.** Ready, Collected and Sold out need no PIN; stock, thrown away, writing a dish and Me do. A table frees itself 10 minutes after it is paid if nobody taps "Clean". Training mode is switched on by the owner, for one machine, never while the day is open there; guest papers say "Training. Do not pay", kitchen papers "Training. Do not make" and come out at the till that is training, and the owner is told | `04` locks the chef's screen after 45 seconds. A cook with fish in both hands tapes the PIN to the wall |
| V3-69 | **All tables in one view, and they never move.** No scrolling on a floor, on any screen from a 360 phone to a 65-inch television. The waiter's name is on every table. A table says only what somebody recorded: late, ready, bill out, paid, booked. Moses: "I do not want scroll effects… show the names, who the table belongs to… Let it just do precise" (S-24 to S-26, S-48) |
| V3-70 | **The page grows with the screen and fills it.** One design at every size; a page wider than a tablet uses the width. Built once in the kit (S0) |
| V3-71 | **Late is worked out dish by dish**: its usual minutes plus 5, with one clock for a ticket. Replaces the fixed 15 and 20 minutes (S-5) |
| V3-72 | **Four more roles from the first venue, light:** runner, store manager, buyer, and team member (cleaner, guard, dishwasher, driver: clock only). Whoever orders never receives; whoever counts never accepts (S-39) |
| V3-73 | **One number on a kitchen ticket and one order.** Tables keep their number, bags start at 101, tabs at 201. The wall is worked from a number pad: the big number, then Enter. The tablet shows every ticket, page after page (S-28) |
| V3-74 | **Stock words mean one thing**: asked, on its way, coming. Never above the shelf, never below nothing. Crates by brewery, and a sold bottle is an empty (S-29, S-30) |
| V3-75 | **An allergy comes with the ingredient and travels with the plate**; a side is a dish of its own (S-31, S-32, S-42) |
| V3-76 | **One price, one sum.** An offer is priced when it is written; a discount is for what was on the bill when it was asked (S-33) |
| V3-77 | **A paid table is cleaned by a person**, and says "3 to come" while the kitchen owes it something. Replaces the ten minutes of V3-67. A bill out for 15 minutes and an order unsent for 10 are said to the supervisor and the manager (S-34, S-35) |
| V3-78 | **Nobody leaves work open behind them**: tables, tickets, goods not signed for, and the tables of somebody who is let go (S-36, S-47) |
| V3-79 | **Money that goes out comes back counted, by somebody else.** The change a buyer brings counts when the manager has counted it; a till's change money comes out of the safe with a second name; the accountant never takes cash (S-37, S-44, S-45) |
| V3-80 | **Tills are counted in cash; the phones and the card machine once for the house**, when the day closes. Every till is paid on the same two numbers. Changes V3-68 and T23's row (S-14) |
| V3-81 | **W1 to W4 are drawn together on one page**, `design/venue/`: every role, 66 screens, one evening. It replaces `design/service`. Not on it: papers, dashboards and reports (already accepted), the box's change-over, a console |
| V3-82 | **The floor scrolls, and a table never gets smaller.** Replaces the "no scrolling" of V3-69. One size of card on every evening, quiet or full; when there are more than the glass holds, the page moves, with one tap to the Bar, the Restaurant, the Garden, the Tabs, the Bags. Moses, 28 Dec: "they look like squeezed… sometimes places get so flooded, they have added like 50 extra tabs. Should we allow them to scroll? I think we should" (S-7, S-24) |
| V3-83 | **Three colours, by whose it is:** mine dark blue, free green, taken slate with that waiter's sign. What happens at the table stands in one band at the foot of its card, in words. **One colour has one meaning in the whole house**: ready is green on the floor and in the kitchen, late is red everywhere (S-58). **A waiter opens on his own tables and the free ones;** everybody's are one tap away, and the counts above the tables are his own (S-1, S-49, S-50) |
| V3-84 | **The kitchen and the bar work from a board with lanes:** Late, Almost late, Waiting, New; then Ready and Served at the side. Each has its colour, its sign and its word. The oldest first in each lane. **Every order that waits shows its dishes**, in large or in small letters; the one that is chosen always in large ones. A new or changed one flashes twice, once. Changes V3-73: no more one single row of tickets. The same light board at the bar (S-28, S-51, S-52) |
| V3-85 | **Menus at the top for whoever sits at a computer** (store keeper, store manager, buyer, manager, accountant, owner, auditor), at the foot for whoever taps; the same people have it at the foot on a phone or a tablet. The machine decides, by its own setting: touch or computer (S-53) |
| V3-86 | **The store manager opens on Today:** what waits, what runs out, what comes, each line with its answer. The shelves are a table there: on the shelf, in the kitchen or bar, least, coming, worth (S-54) |
| V3-87 | **Drawn for the worst night, not the usual one:** 56 of 60 tables, 50 tabs, UGX 290 million sold, 62 tickets waiting. Every screen of every role is checked in that house as well (S-55) |
| V3-88 | **Team member comes later** (cleaner, guard, dishwasher, driver), with T39. Changes V3-72. Moses: "this we shall add much later" |
| V3-89 | **Parking and car keys: researched, queued as T65, not built.** `14_PARKING.md`. No key is taken before the venue has insurance and a lawyer's words on the tag |
| V3-90 | **Two things a big night needs, added by the planner:** the sum a party agreed to spend when they booked stands on their bill, and a bill under it is not taken until the rest is charged or the manager lets it go with a reason; and when the last five dishes took far longer than they should, the waiter reads it before he promises anything (S-56, S-57, S-60) |
| V3-91 | **A full accounting suite inside the product**, in place of "books hidden, no balance sheet, no manual journals" (V3-14). Its laws, pages, accounts, 95 posting rules and data model are in `15_ACCOUNTING.md` and `books/`. The accountant's words: Today · Prices · Money · To pay · Books · Reports (this widens V3-52 to six on a computer) | Moses, 28 Dec, night: "a very premium, detailed, full accounting suite… It's the heart and soul" |
| V3-92 | **Our suite is the books; QuickBooks, Xero and Tally are add-ons** that receive one journal a signed day. Files first. No promise of a QuickBooks link before Intuit confirms keys for a company in Kampala | `research/w3/X5` |
| V3-93 | **Everything accepted stands inside the one drawing**: the dashboards on the owner's Home, Sections, Sales and Alerts; the reports and the papers with every role that may see them; a dashboard of the manager's own. One cast, one menu, one past, one set of figures for all of it. The owner's words are Home · Sections · Reports · Alerts · More again | Moses: "every single thing that was designed and was accepted should be integrated within the screens right now" |
| V3-94 | **One "Needs you" on every role's first page**, and an answer that goes back to who asked. A screen never says "told" or "asked" unless the line stands on that person's page | Two agents found 17 sentences that were not true |
| V3-95 | **Every act has a page, a button, an endpoint, a right, a posting and an undo**, in one list (`16_API_AND_ACTIONS.md`, `books/actions.json`, 831 rows). A run that adds an act adds its row; a script fails when one is missing | Moses: "make sure all those actions will appear in the screens… no dead ends" |
| V3-96 | **Seven runs come forward before the first venue** (L1 to L5, S4, S5), and T25, T41 and T42 go into them | Books begun on the first night need no going back |
| V3-97 | **Turning back needs the same yes as writing.** Above UGX 5,000,000 an entry is written with the owner's yes and turned back with it. A person who is both owner and accountant goes through alone, marked "owner acted alone" (V3-31) | L1 let one person undo what the owner had agreed to |
| V3-98 | **Jobs run on the Postgres we have; mail goes over HTTPS to a provider behind one interface.** No new package, no Redis at the venue. A message that did not leave is never marked sent | The Nimbus box must stay small; today's "sent" is a line in a log |
| V3-99 | *Replaced by V3-105 on 1 Jan 2027.* **The manager reads the books and does not write in them**, as built in L1 from the planner's prompt. It is narrower than Moses's word of 21 Aug, "every right except compensation", and he was asked twice on 31 Dec. It stands until he says otherwise; from T19 the owner can give the right to a manager he trusts | V3-101 |
| V3-100 | **The owner holds every right, the books too.** What he writes alone is marked "owner acted alone" (RS5, V3-31). L1 had left the books' writing keys to the accountant only | The planner's mistake: Moses said on 26 Dec "he can perform anything anyone can perform" |
| V3-101 | **The books' writing keys can be handed to a manager by the owner**, one by one, with a second person. Pay can never be handed to a manager | So V3-99 is a start, not a wall |
| V3-102 | **Tonight's sales are what was sent, paid or not**, and the answer says how much is not paid yet. A closed day counts closed bills | T17 counted closed bills only, against evenings whose bills are all closed: every night would have looked slow |
| V3-103 | **How a run lands on a live venue.** It is added at opening, never in the middle of an evening, and never from Friday 16:00 to Monday 06:00. Each request says which version sent it; the server reads the version before as well, for 30 days. The database gets the new thing first and loses the old one two releases later. A day that is signed never changes. Each role reads one sentence on what is new, once | Pass 9: about 33 runs land after the first venue opens, and the plan built this in T59, after 25 of them (GAPS G9-1 to G9-9) |
| V3-104 | **Every right stands on one page with a box to tick**, role by role or all roles together, and person by person for an exception. The owner ticks anything for anybody below her. Where our start says no (the books and buying for waiter, cashier and supervisor; what one person earns for a manager; the few acts of the owner), the tick first says what it opens and to whom, and waits for her yes. Below the owner those walls stay: a manager gives only what he holds, to people below him, and never over a wall. Every change is saved with a name, told to whoever it touches, and counts at the next tap. Changes RS7, R14 and RS10 for the owner only | Moses, 1 Jan 2027: "You can activate any permission… all the permissions are there. You just have to like tick them or remove them", with LoanDisk as his example |
| V3-105 | **The manager writes in the books**: entries, turning back, accounts, months, first balances, with the same limit and second person as the accountant. What one person earns stays off his list until the owner ticks it. Replaces V3-99; narrows V3-101 | Moses, 1 Jan 2027: "may the manager write it. I told you" |
| V3-106 | **One tax: the VAT inside the price of food and drinks.** Nothing else is typed, scanned or shown: no box for a number from URA's app (GAPS G9-15: no). The owner or the manager chooses whether a guest reads the VAT on the bill, on the receipt, on both or on neither. The books always keep it | Moses, 1 Jan 2027: "the only tax we have is the one added, like onto the food. That's the only one that can be shown. We select to show it on receipts" |
| V3-107 | **The drawing is accepted, and its look changed.** Two grounds: *the stage*, navy, where people work with tables and tickets (floor, tabs, kitchen, bar, walls), and *the page*, near white and blue, where people read and write. On the stage colour means something to do: green ready or free, blue yours or new, yellow soon, red late, purple an allergy. Orange is "now". Nothing is grey. Changes the colours of V3-83 and V3-84, not their meaning. S0 and T16B may start | Moses, 1 Jan 2027: "The drawings are okay… more premium, especially the display screens. They're a bit too gray… visually striking, shows the points" |
| V3-108 | **The night lets go.** A night belongs to the day it opened on until its last drawer is counted (V3-66), but nobody stays on it later than four hours after the cut-off; the venue may set another number. From then on every act stands on the new day, whatever shift, clock-in, drawer or sign-in was left open. What was left open is on the old day's list with its name. A sale is never refused for it | Read in T21A: a waiter who forgets to close his shift would put the whole next day's sales on the night before, and that night could not close by itself |
| V3-109 | **A bill that a close left behind is paid at once.** Paying it carries it to today by itself, for anybody who may take money, and it is today's money. Adding to it or changing it still needs somebody to carry it over | T21A refuses the payment and speaks of a "late entry", which only takes new sales: the guest stands there with the money |
| V3-110 | **What is let in after the close does what it says.** A count, waste, a delivery, a tip or a way of paying entered late changes that day, in the act that accepts it, or it is not offered. Cash rung last night belongs to last night's drawer, never to the drawer that is open now | T21A accepts the first two kinds and changes nothing; late cash would leave today's cashier short |
| V3-111 | **Whoever stood beside it does not accept it.** Somebody who counted a drawer with its cashier does not accept that count; the second name of a forced close does not sign the day; a paper that was opened and not answered still climbs | Widens V3-68 and R-1 |
| V3-112 | **The two looks were laid side by side, and each goes where it won.** 18 screens, up to nine situations each (finding what needs somebody, telling states apart, the number, the small words, a few steps away, bright light, a dark bar, colour-blind eyes, a long shift). Colourful: every screen where people work with tables and tickets, the waiter's floor too (77 better, 27 worse, 29 the same; 68 to 38 before its colours were mended). White without grey: the office and every page that is read or written on. Kept from the white look: a deeper blue for one's own tables, whiter and heavier small words, a red, a yellow and a blue on tickets whose numbers read as well as on white. Measured by the planner, tried by nobody yet; the terrace at noon is tried in C2. Confirms V3-107 | Moses, 1 Jan 2027: "I want you to compare both of them side by side… rank them in all scenarios… whichever one wins is the one we go with" |
| V3-113 | **A price belongs to days, not to a close.** A price, a price for one night and a dish at rest start and end with the business day that was named, also when nobody closed the night before | T16B let the close start them (T16B-D23), so one forgotten close sells Sunday at Saturday's price (G9-42). Planner's ruling, 2 Jan 2027; Moses may turn it |
| V3-114 | **There is one door for a price.** Every page and every route that changes a price goes through it, with its first day, its name, its history and the owner's yes where one is needed | The old item page still goes round it (G9-39). Planner's ruling, 2 Jan 2027; Moses may turn it |
| V3-115 | **The 20 % is measured from the price the owner last said yes to,** or else from the price of 30 days ago, so that small steps add up. A price for one night stays the manager's word; when it is more than 20 % off, the owner is told | Five steps in one day nearly doubled a price (G9-40). Planner's ruling, 2 Jan 2027; Moses may turn it |

## 3. The roles
A person can hold two roles and picks one when the shift starts. "Bar" is the row of sections: at the foot where people tap, at the top where they sit at a computer (V3-85).

### From the first venue: 15
| No. | Role | The job in one line | Works on | Bar | New for this role |
|---|---|---|---|---|---|
| 1 | **Owner** | Knows how it went and decides what only an owner may | Phone, laptop | Home · Sections (or Branches) · Reports · Alerts · More | Drawn. Everything V3-31 gives the owner alone |
| 2 | **Manager** | Runs the venue, answers what is stuck, closes the day | Laptop, phone, till | Today · Floor · Stock · Reports · More | One bar on every size; approvals inside Today; Menu, People, Bookings and Settings first in More; the day report writes itself |
| 3 | **Supervisor** | Keeps the floor moving and checks the tills | Till, phone | Floor · Bookings · Approvals · Team · Me | Takes over a till (V3-62); shift report; surprise drawer check; loses the right to change the menu and the tax, which the seed still gives |
| 4 | **Accountant** | Prices, costs, tax and the month | Laptop | Today · Prices · Money · Reports · More | Price sheet for what the kitchen and bar wrote; statement match; sales VAT for the month as Excel. What can be claimed back waits for T43 |
| 5 | **Cashier** | Takes the money and answers for the drawer | Till | Floor · Receipts · Till · Me | Blind till; "seen or not seen"; takeaway; pays later; drawer opens by itself on cash |
| 6 | **Waiter** | Takes the order and brings the food | Tablet, phone, till | Floor · Bookings · Ready · Me | Guest count at the first order; "Ready" sounds while the screen is on (a sleeping phone cannot be woken without the internet); works alone if the network dies |
| 7 | **Host** | Seats people | Tablet at the door | Bookings · Floor · Waiting · Me | New role. Waiting list with a time and a phone number that is wiped at close |
| 8 | **Bartender** | Pours, and keeps the bar's stock | Bar screen, tablet | Tickets · Tabs · Menu · Stock · Me | Adds drinks from the catalogue; counts open bottles; opens tabs; Pay and a drawer where the bar takes money |
| 9 | **Head bartender** | Runs the bar | Same | Same | Sees drink cost; writes cocktails; signs the bar's count |
| 10 | **Chef** | Cooks | Kitchen screen | Tickets · Menu · Stock · Me | Menu: write a dish, sold out, how many left. Me: shift, leave, PIN. Prep joins the bar later |
| 11 | **Head chef** | Runs the kitchen and writes the food | Kitchen screen, tablet, laptop | Same | Looks at every new dish and recipe; sees dish cost; runs the Pass; signs the kitchen's close |
| 12 | **Store keeper** | Receives, issues and counts | Tablet, laptop | Requests · Stock · Receive · Count · Me | Takes in a delivery with no order; empties and crates; bonus stock at no cost |
| 13 | **Store manager** | Runs the store: levels, crates, count days, differences | Laptop, tablet | Today · Requests · Stock · Receive · Count (Me on a phone) | Opens on what waits, what runs out and what comes (V3-86). Accepts what somebody else counted; settles what came short. In a small venue the manager holds it as well |
| 14 | **Buyer** (procurement) | Orders from suppliers, runs the market list with cash | Phone, laptop | To buy · Orders · Deliveries · Suppliers · Me | Never receives what he ordered; his change is counted by the manager. In a small venue the manager holds it as well |
| 15 | **Runner** | Carries what is ready, clears what is paid | Phone | Ready · Floor · Me | Sees no money; reads the allergy on the plate he carries |

### Later: 8
| No. | Role | The job | Comes with |
|---|---|---|---|
| 17 | **Auditor** | Outside. Sees, never does; always has an end date. Already drawn | T42 |
| 18 | **Event manager** | Sets up the event and closes it | T45 |
| 19 | **Door staff** | Scans and sells at the door; ends with the event | T46 |
| 20 | **Event cashier** | The event's own till; ends with the event | T46 |
| 21 | **Event organiser** | Outside. One event's report and nothing else | T45 |
| 22 | **Area manager** | A manager for several branches | T50 |
| 16 | **Team member** | Cleaner, guard, dishwasher, driver. Until then they are names on the people list: the supervisor clocks them in and out, and they need no machine | T39 |
| 23 | **Parking attendant** | Parks the guests' cars and answers for the keys: plate, tag with a code, photos, key hook, "my car, please" from the guest's phone. Researched in `14_PARKING.md`, not drawn | T65 |

People who never sign in and still have a path: the guest (paper, QR, feedback), the supplier (a phone number the buyer rings), the casual worker (added for the day by the supervisor), the rider (a name on the takeaway list), the tax officer (day report slip, export). Nimbus's own people have 7 roles in our own console (`07` part 9); they belong to no venue.

## 4. Every feature, what it is today, and the run that finishes it
**80 features: 13 work, 29 are half there, 34 are missing, 4 are drawn, written or waiting.** **Works** = built and proven, will get its new look. **Half** = the server has it, the screen is missing or old. **Missing** = nothing yet.

### Selling
| Feature | Today | Run |
|---|---|---|
| Floor with areas, tables, tabs; move, join, split, hand over, take over | Works | S1 |
| One order screen: groups, servings, choices, search, same again, notes, allergies | Works | S1 |
| Hold and fire; offers; happy hour by item; open item; on the house; discount with a limit | Works | S1 |
| Number of guests on every table | Missing | T16A, S1 |
| Takeaway, and orders typed in from a delivery app | Half: the server takes them, no screen starts one | T16A, S1 |
| Alcohol hours; dishes served only at certain hours | Missing | T16B, S2, S3 |
| Service charge and tips | Works; sharing them out waits for the accountant | S1, T39 |
| Different prices by area or time beyond happy hour | Missing | T44 |
| Minimum spend, corkage | Missing. The agreed sum is kept with the booking and the bill (T16A); the till asks before it lets less go (S1); packages later | T16A, S1, T47 |
| Pool table or booth by the hour | Missing | After the SambaPOS visit |

### Kitchen and bar
| Feature | Today | Run |
|---|---|---|
| Tickets, ready, collected, bring back, remake, "to make now" | Works; letters too small for a wall | S2 |
| Sold out, "12 left", stock warnings, opening list | Works | S2 |
| Own stations, a second printer for each | Half: a printer list nobody uses | T16B, T18P |
| Pass screen | Missing | S2 |
| Paper ticket, stop slip, "mains now" slip | Missing | T18P |
| Prep list for the day, from what usually sells | Missing | T37B |
| Batches with yield, use-by date and label | Missing | T37B |
| Kitchen speed by dish and hour | Half: times are kept | T28, T37 |

### Menu
| Feature | Today | Run |
|---|---|---|
| Items, groups, servings, choices, recipes, cost and margin | Works, for the manager | S2, S3 |
| Chef and bartender write; office prices; only then on sale | Missing | T16B, S2, S3 |
| Photo, kitchen name, allergies on the dish, minutes to make | Missing | T16B, S2 |
| 411 drinks, 61 cocktails, 85 dishes to pick from | Written, unchecked | T29, T44 |
| Bring a menu in from a spreadsheet or SambaPOS | Missing | T30, T44 |
| A dish rested for a season, or retired with its history | Half: on or off only | T16B, S2 |

### Money
| Feature | Today | Run |
|---|---|---|
| Cash, card typed, mobile money typed, part payments, change | Works | S1 |
| Paid bill: copy, refund, reopen, change of method, walk-out | Works | S1 |
| Tax on every line, shown on the receipt | Missing | T16A, T18P |
| Mobile money ticked "seen" or "not seen"; "messages are slow" | Missing | T16A, S1 |
| A bar with its own drawer and count; taking over a till | Missing | T16A, T19, S1 |
| What each delivery app owes us | Missing | T16A, S1 |
| Pays later, who owes, paying an old bill | Missing | T16A, S1, T23 |
| Cash out of the safe: to buy, to the bank, taken by the owner | Missing | T23 |
| Till: float, pay out, safe, count; blind | Half: the screen gives the answer away | S1, T23 |
| Mobile money matched to the statement | Missing | T25 |
| Pay prompt on the guest's phone | Half: written for MTN, switched off | T34 |
| Where every shilling is | Missing | T23 |
| A deposit on a booking, taken off the bill | Works | S1 |
| Tabs covered by a deposit, a limit or an account | Half | T35 |
| House accounts, directors' accounts | Half | T48 |
| Paying in dollars | Missing | After five venue interviews |

### Spending and loss
| Feature | Today | Run |
|---|---|---|
| Staff cost for the month and the five biggest bills | Missing | T27 |
| Every expense, with a photo; bills that come back each month | Half: old pages | T38 |
| Budgets | Half: old pages | T43 |
| Profit and loss, and where the cash went | Half: the books are there, hidden | T42 |
| The loss screen: who, what, how much against usual | Half: signals only | T36 |

### Stock and buying
| Feature | Today | Run |
|---|---|---|
| Stores, requests, issue, receive, count, take out, to buy | Works | S2 |
| Empties and crates, bonus stock, staff food, buffet | Missing | T16B, S2 |
| Returned to a supplier | Half: the stock leaves, the credit does not come | S2; money side T41 |
| A delivery with no order, taken in by two people | Half | S2 |
| Suppliers, orders, invoices, what we owe | Half: old pages | T41 |
| Requests of every kind with approval by tap | Half: voids, discounts and store requests have it | T40 |
| Market run with its list and its change | Missing; the cash itself is in T23 | T40 |

### People and the day
| Feature | Today | Run |
|---|---|---|
| Add a person, own PIN, own password, roles | Works | T22 |
| Give a right, take it back, a limit, a right for one night, a stand-in | Missing | T19, T22 |
| "Who can…?" | Missing | T33 |
| Sign-in for owners by face, finger or app | Missing | T20 |
| Leave and shift swaps | Half: old pages | S3 |
| Rota, clock, hours, staff cost | Half: the server has all but the cost; no screens | T27 (one number), T39 |
| Open and close the day; late entries | Half | T21 |
| 27 forms handed up, 48 reports to read | Drawn; 24 reports work | T21, T28R |

### Owner, bookings, guests, events, branches
| Feature | Today | Run |
|---|---|---|
| Owner's home, needs you, morning message, Sales, Stock | Drawn | T26, T27, T28 |
| Bookings with deposits, late, no-show | Works | S1 |
| Waiting list for walk-ins | Missing | S1 |
| A public page to book or buy a ticket | Half: the server has it | T46, T48 |
| Feedback by QR | Half | T48 |
| Guest list, loyalty | Missing | T48, T49 |
| Events, the door, sponsor report | Half | T45 to T47 |
| Several branches in one view | Half | T50 to T56 |
| Nimbus's own console | Half | T57 to T62 |

### Machines and set-up
| Feature | Today | Run |
|---|---|---|
| Printing at all, any make, with the logo | Missing | T18P |
| Desktop app for Windows and Mac | Missing | T18D |
| Every screen told within a second | Half: the server can, no screen listens | S0, T18A |
| Each machine sells alone | Half: held orders only | T18B |
| Nimbus box: the whole venue with no internet | Missing | T18V, T18W |
| Drawer and scanner | Missing | T18P, T18D |
| Second screen for the guest; Mac app | Missing | T18M, after the first venue |
| Add, check, suspend and replace a machine | Half: the server has a register | T18A, T20 |
| First-day steps, training mode, sample venue | Half: on the server | T30 |
| Import, full export | Missing | T30 |
| Backups and a practised restore | Half: practised once in T15 | T30, T31 |

## 5. The life cycles
Each row: how a thing is born, what it passes through, and how it leaves. Every arrow has a person or a rule behind it; the four questions of `connected-systems` (what changes, who is told, where it shows, which report) are answered in the build prompt of its run.

| Thing | Its life | The way back, and the way out |
|---|---|---|
| **Dish** | Suggested → Written → Weighed → Costed → Priced → On the menu → Sold out today or Rested → Retired | Back to Written with a note. Retired keeps its history; old receipts never change |
| **Batch** (after the first venue) | Planned → Made → Labelled → Used → Finished or Thrown away | Wrong amount: a correcting entry. Past its use-by: the chef is told and it cannot be used until somebody decides |
| **Order line** | Added → Sent → Ready → Collected → Paid | Held; moved; taken off before or after it was made; made again |
| **Bill** | Open → Printed → Changed → Part paid → Paid, or Pays later → Paid | Copy; refund; walk-out, and the one who comes back. Reopened the same day with a second person; after that, a refund |
| **Tab** | Opened with a name or a note → Rounds → Bill → Paid | Joined to a table, moved, given to another waiter, left open past closing: on the close list |
| **Takeaway** | Taken → In the kitchen → Bagged → Given to a name | Paid and not collected: kept until close. Given to the wrong rider: made again, with a reason |
| **Payment** | Claimed or Taken → Matched → Banked | Not matched by noon: named. Sent back by the network or the bank: the bill becomes a debt |
| **Cash** | Float → Drawer → Safe → Bank, Market or Owner | Every hand-over has two names. Market money comes back as goods and change. Robbery and a false note have their own entries |
| **Tax** | Rate set with a date → Worked out on the line → On the receipt → In the day report → In the month's VAT pack | A rate change starts on its date; an open bill takes the rate of the moment it is paid [P; an accountant to confirm] |
| **Paper** | Asked for → Waiting → Printing → Printed | No answer in 10 seconds: the sender is asked. Sent again: says so and when. A guest's second copy says "Copy" and who |
| **Stock item** | Asked → Bought → Received → In a store → Moved → Used | Returned, thrown away, given free, missing, found. Never deleted |
| **Table** | Free → Seated → Ordered → Eating → Bill → Paid → Clean → Free | Any waiter, runner, host or supervisor taps Clean; it never frees itself (V3-77). Moved, joined, put away |
| **Booking** | Asked → Kept → Seated | Late, moved, cancelled, no-show; the deposit follows its own rule |
| **Walk-in** | Waiting → Told → Seated | Left: counted, because a queue that leaves is lost money |
| **Shift** | Planned → Started → Hand over → Ended → Report checked | Somebody covers; a forgotten end is flagged, never guessed |
| **Day** | Open → Closing → Closed → Signed → Locked | Late entries with a reason; never a sale moved to another day |
| **Report handed in** | Written → Handed in → Accepted | Sent back; moved up after 12 hours; follow-up opened and closed |
| **Approval** | Asked → Seen → Yes or No | Nobody answers in 3 minutes: the next person up. First answer wins. The asker sees it at once |
| **Store request** | Suggested or Written → Asked → Given → Carried → Received | Short: the manager decides before the day closes. Not answered in 15 minutes: shown to the supervisor |
| **Order to a supplier** (T41) | On the buying list → Approved → Sent → Received → Invoiced → Paid | Short, dearer, returned, never came |
| **Event** (T45) | Planned → On sale → Doors open → Closed → Money agreed | Cancelled: every ticket has its refund |
| **Person** | Invited → In → On shift → Away → Left | Stand-in with an end date. Leaving shuts every machine to them at once; their name stays on what they did |
| **Right** | Held by role → Given → Limited → Ends | Taken back at once; every use can be looked up |
| **Machine** | Added → Working → Silent → Repaired or Replaced → Retired | Lost: refused at once; what it sends later waits for a yes |
| **Nimbus box** | Set up → In charge → Internet down → Back in step | Dead: each till works alone and still prints, the cloud can take over, a new one is in service in under 20 minutes. Stolen: it opens nothing until the cloud or a manager's code answers |
| **App version** | Tested → One friendly venue → All | Never between 16:00 and 04:00, never Thursday to Sunday. The Nimbus box says which version its machines load. One tap back means the program; the database only ever adds, and is copied before each change |
| **Venue** | Signed → Set up → Training → First night → First month → Growing | Leaves with all its data; read only for 180 days |

## 6. The machines, and how one till knows what another one did
### Three situations
| Situation | How it travels | What staff see | What stops |
|---|---|---|---|
| **Everything is up** | Tablet → Nimbus box → every other screen, and on to the cloud | Nothing. A sent order is on the kitchen screen in under a second | Nothing |
| **No internet** | Tablet → Nimbus box → every other screen. The cloud gets it all later, in order, once | A thin amber line: "No internet. The venue is working." | The owner's phone shows the last figures with their time. Prices, the menu, rights, a new person or machine, the statement and pay prompts wait. **The night can still be closed** |
| **The Nimbus box or the Wi-Fi is down** | Each machine works alone and keeps its list; tickets come out on paper, through the Windows till or straight from the tablet | A red line: "This till is working alone. 7 not sent." | A bill opened on another machine is paid from its printed code. Voids, refunds and moving a table wait. The rest of `09` G.4 stands |

Rules that keep it honest, all from `09` part G: one boss at a time, with a number that only goes up; every tap carries its own number, so sending it twice does nothing; nothing leaves a machine's list before the cloud has it; the day cannot close while a till is out of step.

A tablet's browser may talk to the Nimbus box on the venue's own network, by address, after an "Allow" [V developer.chrome.com, Local Network Access: covers ordinary calls and the live line]. That is what Chrome says; two cheap tablets say the rest, in the trial (run C2), before anything is built on it. An iPad is an online machine until it is tried. **Machines** shows for each one "ready for an outage: yes or no", because a tablet that never loaded the app cannot open it when the line is down. A replaced Nimbus box is found by a printed code, not by hand.

### What a venue plugs in
| Machine | Job | Starts with | If it fails |
|---|---|---|---|
| Nimbus box | Holds tonight; talks to the cloud; prints | A small computer we set up, 8 GB [P], wired, on a battery. Every 15 minutes a copy of tonight goes to a second machine | The tills work alone and print; the cloud takes over |
| A second box | Set up and locked in the office | One for the first venue; later one in Kampala with a delivery time in the contract | |
| Cashier's till | Money; the second machine that can print | Windows 11 PC with the desktop app | Any other machine becomes the till with a manager's code |
| The mobile money phone | Shows what arrived; one for each code | Any phone, beside the till, never in a pocket | The statement, next morning |
| Tablets and phones | Waiters, supervisor, host, stock | Android with Chrome | Sign in on another; unsent lines stay on the first |
| Kitchen and bar screens | Tickets | Android tablet, which has its own battery; a wall screen only on the battery | Paper by itself |
| Receipt printer | Guest papers, till slips, drawer | 80 mm. Any make works; the first venue buys Epson network printers, which a tablet can reach alone | The second printer, when a person says so |
| Kitchen and bar printers | Tickets and labels | 80 mm network; by a hot grill, one that prints with a ribbon [2H] | The other station's printer, with the station's name on top |
| Label printer, A4 printer | Sticky labels for bags and tubs; orders and count sheets | Any; not needed on the first night | Receipt paper; a PDF |
| Drawer | Opens on cash | Plugs into the receipt printer | Key; every opening with no sale needs a reason |
| Scanner, scale | Bottles and deliveries | By cable | Type it |
| Router, 4G way out, battery | The network. Staff machines on their own network, never the guests' | `09` G.9 | 4G; then alone |

**A Windows PC is not a tablet.** The app keeps it awake, starts with the PC, fills the screen, checks the clock, warns when Windows wants to restart, and refuses to run from a second window. Windows 10 no longer gets Microsoft's security updates, so a new PC is Windows 11.

## 7. The papers
18 are drawn and can be pressed: `design/papers/index.html`, also with everything on the bill at once and in training mode. They are black and white only, because a receipt printer has no grey, and each was turned into the printer's own dots to check that it can be read. 80 mm and 58 mm.

| Group | Papers (d = drawn) | Run |
|---|---|---|
| Guest | Bill d · Receipt d · Copy d · Refund d · Booking deposit d · Takeaway label d | T18P |
| Kitchen and bar | Kitchen ticket d · Bar ticket d · Stop slip d · Table moved d · Mains now | T18P |
| Money | Till count d · Cash to the safe d · Cash out of the safe d · Pays later d · Old bill paid d · Day report slip d · Paid out of the till · Hand-over at shift change | T18P |
| Stock | Store issue note d · Delivery received · Count sheet, A4, with no expected numbers | T18P |
| Later | Prep label d (T37B) · Returned to supplier, Order to a supplier (T41) · Event ticket, Voucher (T46, T47) · House account statement (T48) · Rota, Hours (T39) | As marked |

**On the bill only:** a square code that holds the bill, for a till that has lost the network.

**On every guest paper:** the venue's logo, name, place, phone and TIN; the table, number, date and who served; each item with its count and amount; discount, service and deposit when there are any; the total; how it was paid; VAT by rate, or "not registered for VAT". A bill always says it is not a receipt.

**What the venue may change:** the logo (any picture; it is turned to black and white and shown as it will print), two lines at the top, one at the foot, the mobile money codes, the paper width, how many copies at each station. **What it may not:** the total, the tax, the numbers, the word Copy, "not a receipt", "Training".

## 8. The screens
Seven faults in today's drawings, seen on 28 Dec: letters of about 15 px on a kitchen wall screen meant to be read from two metres; every table on the floor looks alike until you read its small label; cards half empty while the thing you need is small; "Ready" is the smallest button on the ticket; the till screen gives the count away; the manager has two different bars; the manager's Today is a list of figures, not an answer.

| Page the planner draws | Screens | What it must prove | Build |
|---|---|---|---|
| **Every role on one page** (W1 to W4 together): service, kitchen and bar with their wall screens, store and buying, office, set-up and machines | 67 screens, 18 roles with a screen today. **Drawn on 28 Dec, and drawn again the same night after Moses's third look (V3-82 to V3-90)**, `design/venue/`, https://claude.ai/artifact/9JLVVF2B2Ft6g7c1EMd94d | A round of drinks in 5 taps; a stranger finds the late table in 3 seconds; a wall read from 3 metres and worked with wet hands; a house that closes in twenty minutes; no dead end | S1 service, S2 kitchen and bar, S2B store and buying, S3 office, T18A machines, T30 first days |

Each on every size, with its empty, loading, wrong and offline state. The owner's home, Sales, Stock, Reports and the papers are already drawn. The mark for each page: 9 of 10 from a reader who did not draw it, or Moses's own yes.

**Its marks, three rounds, six fresh readers:** as a place to run a Friday night 5.5, 6 and 6 of 10; as a design 6.5, 6.5 and 6.5. In the third round the floor, the paying, the menu, the store and the buying stood at 8 or more, the kitchen wall at 5. What the third round called dangerous was put right after it, with a test for each, and nobody has marked it since. **Drawn again the same evening** after Moses's third look, and marked by two more fresh readers: 6.5 for Friday, 7.4 as a design. Their eight and five worst faults were put right the same night, each with a test; the operator's own estimate after that was about 8.5, the designer's about 8. Nobody has marked it since. It waits for Moses's yes. The table is in `design/venue/SCREENS.md`.

## 9. The queue
In `11_RUN_ORDER.md`, corrected after the engineer's reading. New runs: **C1** the cloud online, **C2** the trial on real machines, **T16A** and **T16B** (one run was twice its size), **S0** to **S3** with **S2B** for store and buying, **T18P**, **T18A**, **T18B**, **T18D**, **T18V**, **T18W**. A quiet trial evening at one bar comes in the middle, not at the end. Gone: T14F, D1, D2, T24 (parked, V3-57), T63 and T64 (now T18V and T18W). After the first venue: T18M (Mac app, guest screen) and T37B (batches, prep, labels).

## 10. What stays out, on purpose
Ordering by the guest's own phone, kiosk ordering, voice, kitchen cameras, changing prices by demand, a language for writing your own reports, sending wages to a bank by ourselves, and storing card numbers. (A balance sheet and working out pay came back in on 28 Dec: V3-91.) Lost property and a staff notice board: a line in the shift report does it.

## 11. Not known, and who can say
| Question | Who | Blocks |
|---|---|---|
| Do two cheap Android tablets keep talking to the Nimbus box after "Allow", a restart, an update, and an hour with no internet | Run C2, with the machines on Moses's desk | S0 and everything named T18. **If it fails:** the box gets its own name and certificate; if that fails too, a thin Android app. C2 tries all three on the same day |
| Is VAT due on the service charge and on a deposit; is our rounding right | An accountant, one meeting | Nothing: the defaults stand and can be changed by a setting |
| How long the power is off at the venue | A week of its own log | The size of the battery |
| Does the first bar take money; how does it give credit; when does its night end | Five venue interviews, now and not at the end | Nothing: V3-62, V3-64 and V3-66 are switches |
| Who answers the phone at 11 pm in the first four weekends | Moses | T32 |
| Which hours for selling alcohol bind a bar in Kampala | A lawyer | Nothing: off by default |
| What Glovo gives a restaurant to connect to | Moses, or T49 | T49 |

## 12. Where every scenario is ruled
| Where | What it holds |
|---|---|
| `docs/direction/07-scenarios-and-rules.md` | A real day from opening to closing, 121 scenarios behind it |
| Documents `02` to `09`, "Scenarios and the rule for each" | 276 scenarios, each with its rule or marked open |
| `GAPS.md` part 5 and the register | What had no rule, and what it became |
| `09` part G | The 20 acts with no internet, and who wins when two machines disagree |
| Each run's `reports/<run>_GAPS.md` | The grid for what that run builds |

## 13. How it was marked
See the end of `GAPS.md`: pass 4 for this plan, passes 6 and 7 for the screens. Never by the planner.
