# The run order: every session, in order

Written 26 Dec 2026 and rewritten 28 Dec 2026. The first version followed his words on the working prototype: "This I can proceed. We shall edit as we go." It turns the phases of `10_MILESTONES_AND_PROMPTS.md` into named long runs for Terminal. A run is one session with one prompt file, one folder and one branch.

## In short

*Rewritten 28 Dec 2026 for `13_WHOLE_APPLICATION.md`: every screen drawn again, printing, the desktop app and the Nimbus box join the first venue; URA receipts leave. Corrected the same day after an engineer who took no part read the first version against the code and gave its order 4 of 10: three runs stood before something they needed, and four were half their real size.*

| | Named runs | Fix runs to expect | Together |
|---|---|---|---|
| Done | 12 | | 12 |
| From today to the first venue live | 35 | about 13 | about 48 |
| Everything after it | 33 | about 16 | about 49 |

- **State on 28 Dec 2026, evening:** K12, RF, T14, T15, J1, K3 and K4 are done. J1 is merged. K3 and K4 are checked by the planner: they share no file, nothing on the web calls what K4 took out, and both merge into `rebuild/main` with nothing to settle. **K5 is done** and checked by the planner (no migration, the same 1,074 rights, code changed only where part 6 says). **T16A is done** (29 Dec): checked by the planner in its branch, its bill function, its four-digit rule and its close door; the other two places are read by L1. **L1 is next.** C1 waits for the hosting and the domain. Every role's screens are drawn on one page, changed after Moses's third look (V3-82 to V3-90) and accepted on 1 Jan 2027.
- **The accounting suite came in on 28 Dec, night** (V3-91, V3-96, `15_ACCOUNTING.md`). Seven runs join the way to the first venue: L1 the floor of the books, L2 the poster, L3 suppliers, L4 money places (takes in T25), L5 statements and the month, S4 the accountant's desk, S5 her books. **L1 is done** (31 Dec, `d1ff6c94`): read by the planner in its guards, its one door, its journals, months, reading and rights. No way past the guards was found; four things on top of them go into T17, two into L2 and L3 (GAPS, pass 8). **T17 is done** (31 Dec, `bc5a59ab`): one register of 52 measures, a clock, mail that really leaves, one trail. Read by the planner in its sources, clock, outbox and account doors; five repairs go into T19, the first of them on tonight's sales (GAPS, pass 8). **T19 is done** (1 Jan, `dbea946c`): one resolver for every right, extras, stand-ins, limits that add up, the till taken over, out at once. Read by the planner in its five places; nine repairs go into T21A, the first on a stand-in who walks through the wall of RS7 (GAPS, pass 9). **T21A is done** (1 Jan, `1e496440`): a day opens, runs past its hour, closes by itself, by hand or with two names, is signed and opened again; papers are handed in; what comes late has a door; one PIN in every house. Read by the planner; ten repairs go into T16B, the first on a forgotten shift that would put the next day's sales on the night before (GAPS, pass 9). T21 is split: its page comes with S3. **Moses accepted the drawing on 1 Jan 2027** (V3-107); the two looks were compared and the winner is in it (V3-112). **S0 and T16B are next, side by side:** S0 owns the web app, T16B the server. Where the seven stand: L1 beside S1; L2 after T16B and L1; L3 after S2B; L4 beside T21; L5 beside T26; S4 and S5 before R1. T41 and T42 go into L3 and L5. The table below is renumbered when T16A has reported.
- **T16B and S0 are done** (2 Jan 2027, `d21d2619` and `f2944cf0`): read by the planner, merged together in a throwaway copy with no conflict, and run there. T16B's faults (GAPS, G9-37 to G9-50 and G9-55) go into T16BF; S0's (G9-51 to G9-54) into S0F. **T16BF and S0F are next, side by side; then L2 beside S1.**
- **Moses has said yes** to the dashboards ("no complaints") and to the reports ("gorgeous. They're fine").
- The planner writes each later prompt when the run before it has reported, so that it starts from what is true and not from a guess.
- **The planner draws; Terminal builds.** W1 to W4 are drawn, on one working page, `design/venue/`, accepted on 1 Jan 2027.
- **Two sessions at once**, one on the server and one on the screens, never two on the same files.
- **A fix run is normal.** We count one for every three runs. A missed target gets a fix prompt, never a silent pass.

## How every run works

1. **The planner** writes `docs/prompts/<ID>-<name>.md` in the standard frame of `moses-build-standards`, with a `Skills:` line, and gives Moses one block to paste.
2. **The session loads its skills before it opens any code** and says so in the first line of its progress file. Three of the last five runs loaded the house standards late.
3. **The session** works alone to the end, pushes only its own branch, and prints a report of ten lines at most.
4. **Moses** pastes the report to the planner. The planner checks the branch itself, then writes the fix or the next prompt.
5. **Moses merges**, on his own word, with a command the planner gives him. Nothing else reaches `rebuild/main`.

| Skill | Which runs load it | What it must leave behind |
|---|---|---|
| `moses-build-standards` | Every run, first | The Definition of Done, answered line by line in the report |
| `anticipate-gaps` (small mode) | Every run that builds something new | The grid of states by actors, the word check and the four closing questions, before the first code |
| `connected-systems` | Every run that adds or changes a record, an action, an alert or a link | A connection row for each record, and the connected score |
| `dashboard-craft` (the version of 26 Dec, evening), with `dataviz` | Every run that puts a number, a chart or a report on a screen | `check.js` printing "no faults" on that screen at 15 widths, and a side-by-side with the prototype |
| `report-craft` | T21, T28R, T18P | Its four laws as tests, each seen red once |
| `ui-sources` | Any run that wants an outside part | A ledger row for the part |
| A fresh reader | Every screen (opened as a page, every fault closed, the mark reported as given; the gate is 9 or Moses's own yes) and every money, rights or stock run | A review by a session that built none of it |

## To the first venue

Size is in normal prompts. A step is two runs side by side, one on the server and one on the screens, or one alone where both would touch the same files. A drawing named under "Waits for" has been opened and accepted by Moses.

| Step | No. | Run | What you get | Size | Waits for |
|---|---|---|---|---|---|
| | | **1. Clean, and a place to try things** | | | |
| 1 | 6 | **K3** web clean-up. **Done** | 210 files and 21,003 lines out; every old address opens the screen that does the job; `design/screens/INVENTORY.md`, 1,855 rows, for S1 to S3 to be read against | 1 to 2 | |
| 1 | 7 | **K4** server and rights clean-up. **Done** | Two dead modules and 24 old report makers out, five reports moved into the book; every key guards something or is retired; a test that fails on a route with no key | 1 | |
| 2 | 8 | **K5** cheap to read | First K3 and K4 proven together. Then the database file split by subject, so that two server runs can work side by side; one place that says who may do what; the August demo out; the small faults the two runs found. `docs/prompts/K5-cheap-to-read.md` | 1 | K3, K4 merged |
| 2 | 9 | **C1** the cloud online | The product on its own server and address, with a lock in the browser bar and a daily backup. A test copy: no real venue. Added by pass 9: each request says which version of the app sent it, and a check turns red when a database change drops or renames something (V3-103) | 2 | Hosting and domain chosen |
| | | **2. True records, and a new face** | | | |
| 3 | 10 | **T16A** capture: money and people | Tax on every line; guests; sections; times; cost at the sale; takeaway and what an app owes us; mobile money seen or not seen; a drawer for each place that takes money; pays later; waiting list; the host, head chef and head bartender; Kampala time; the company behind a branch; the change log and the owner of each record (V3-58). **From W1 (V3-68):** the 4 digits kept for every message and slip and refused a second time anywhere; one of several on a line can be voided, moved or given back; a bill opened again keeps its payments; a deposit with how it came and how it went back | 5 to 6 | K5 |
| 3 | 11 | **C2** the trial on real machines | Two cheap Android tablets, a small computer and one printer: does the tablet still reach them after a restart, an update, an hour with no internet; and is the navy floor read as well as the white one on a terrace at noon (V3-112). A short run with Moses at the desk | 1 | C1; the machines |
| 4 | 12 | **T16B** capture: menu and stock. **Done** (`d21d2619`). `docs/prompts/T16B-menu-and-stock.md` | The venue's own stations; dish photo, kitchen name, allergies, minutes, hours; written, weighed, priced; staff food and buffet; a delivery with no order. Part 0: ten repairs of T21A. Part 1: the owner ticks any right (V3-104), the manager writes in the books (V3-105) | 6 | T21A |
| 4 | 13 | **S0** the kit and the look. **Done** (`f2944cf0`) | The new look (V3-107) as tokens; one set of parts out of the drawing, each in every state on one gallery page; the app opens with no server; one way to write and one way to listen; words in one file; text size; the floor card, the board with lanes, the menu at the top or at the foot, the tick list of rights. Today's screens stand on it. `docs/prompts/S0-the-kit-and-the-look.md` | 5 | nothing more. C2 no longer stands before it: what the tablets teach goes into T18B |
| next, beside T16BF | 13b | **S0F** the look, finished | Saves that show at once (G9-51); the heads and the home as drawn; tiles of one size; loading in the page's own shape; marked again by fresh readers, and one page on which Moses says yes or no. Before S1, because S1 to S3 copy the kit about 70 times. `docs/prompts/S0F-the-look-finished.md` | 2 | S0 |
| next, beside S0F | 13c | **T16BF** prices, the close and the shelf | The faults found in T16B and two older ones, put right before the books copy them. `docs/prompts/T16BF-prices-close-and-shelf.md` | 2 to 3 | T16B |
| 5, beside S1 | 13d | **L2** the poster | The books write themselves: an outbox, dated rules, one sales and one stock entry a day, the papers that post alone, lists compared with the books each night. `docs/prompts/L2-the-poster.md` | 5 | L1, T16BF; Moses's word on the new rights |
| 5 | 14 | **T17** measures | One definition for each number; the nightly check; the job runner, email, the audit trail | 4 to 5 | T16A |
| 5 | 15 | **S1** service screens | Waiter, runner, cashier, supervisor, host: 21 screens, with the rules S-1 to S-48. Read against K3's inventory before the first line | 5 | S0; the drawing, accepted |
| 6 | 16 | **T19** rights | Hand a right down, with limits, for one night, and a stand-in; the supervisor takes over a till; the one list of what closes a day. **From W1 (V3-68):** a second name with a PIN on the safe, on pay-outs and on deposits; the evening's limit for one name and for a supervisor's own word | 4 | T17 |
| 6 | 17 | **S2** kitchen and bar | Both walls as a board with lanes, worked from the number pad, a sound for what is new and what is late, tickets, pass, menu, writing and weighing a dish, station stock, tabs, bottles and kegs: 14 screens. Also puts right what today's screen does wrong: it asks only for the oldest 100 tickets, never shows a guest's choices, and makes no sound | 4 to 5 | S1, T16B |
| 7 | 18 | **T18P** papers and printing | The print program, 22 papers, the logo, any printer, the drawer, what happens when a printer says nothing. The day slip and the safe papers print for real with T21 and T23 | 5 to 6 | T16B; a real printer |
| 7 | 19 | **S3** office | Manager and accountant, with taxes, printers and papers. Not the people screens (T22), Close the day (T21) or the four money pages (T23, T25) | 4 to 5 | T19; the drawing, accepted |
| 8 | 20 | **S2B** store and buying | The store manager's Today, requests, shelves as a table, receive, count, crates, count days, to buy, orders, market, deliveries: 10 screens. Beside T18A, which touches other files. Takes most of what T41 was to bring | 3 to 4 | S2 |
| | | **3. Together and alone** | | | |
| 8 | 21 | **T18A** known and live | Every machine added, named and shut out; every screen told within a second; the three connection states | 4 to 5 | S3, T18P |
| 9 | 22 | **T18B** alone | Each machine keeps selling with no network and catches up once | 4 to 5 | T18A |
| 10 | 23 | **T20** sign-in and machines | Face, finger or app for owners; a lost machine shut out | 3 | T19, T18A |
| 10 | 24 | **T18D** the desktop app | For Windows: till and printing, drawer, scanner; opens with no internet; updates by the Store | 3 to 4 | T18B, T18P |
| 7 | 25 | **T21A** the day, on the server. **Done** | Nine repairs of T19; one PIN in every house a person works in; open to locked; the night that runs past the hour; one list of what is left; the chain of handed-in reports with its first four forms, accepted by exception; what comes late; the signature. `docs/prompts/T21A-the-day.md` | 5 to 6 | T19 |
| 11 | 25b | **T21B** its pages | Close the day, My papers, Handed in | 1 to 2 | T21A, S3 |
| 11 | 26 | **T22** people and rights screens | The screens the first venue needs, and the two pages that an invitation and a new password open. **No mail key is set before they exist**. The PIN in two houses (G9-1) is built in T21A | 1 to 2 | T20 |
| 12 | 27 | **T18V** the Nimbus box | The venue's own server on a small computer: copying both ways, signing in, numbers | 4 to 5 | T18B, T21 |
| 13 | 28 | **T18W** the Nimbus box, change-over | It dies, it is stolen, it is replaced in 20 minutes, it is updated; the outage drill three times | 4 to 5 | T18V |
| 13 | 29 | **T26** owner's home | The dashboard as drawn, on real figures | 5 to 6 | T17, S0 |
| 14 | 30 | **R1** second reader | Rights, sign-in, days, and the venue with no internet. Reads a fixed commit | 1 | T18W, T22 |
| 14 | 31 | **T23** money map | Every shilling has a place, an age and a proof; the pages Money now, Who owes and Cash out of the safe; no mobile-money reference used twice; MTN, Airtel and the card machine read once for the house when the day closes (V3-80); what we owe suppliers | 5 | T21; the drawing, accepted |
| 15 | 32 | **T31** the live server | The real one beside the test one; health page; secrets changed | 1 | T18W |
| 15 | 33 | **T27** needs you, morning message | And staff cost and the five biggest bills | 3 | T26 |
| | | **A quiet evening at one bar**, beside its old system, with its own waiters. No new run: what it finds goes into fixes before anything else is built. Before it: both registrations, the live server, its menu typed in by us, staff under first names, and its data wiped after | | | T23, T31; both registrations |
| | | **4. The owner's side** | | | |
| 16 | 34 | **T25** statement match | Mobile money matched to the wallet statement each morning, and its page | 2 | T23; one real MTN and one real Airtel statement |
| 16 | 35 | **T28** Sales and Stock pages | As drawn | 3 | T26 |
| 17 | 36 | **T29** drinks and food to pick from | 411 drinks, 85 dishes; the bartender and chef add, the office prices | 4 to 5 | T16B; a distributor's price list; a bartender |
| 17 | 37 | **T28R** reports | 48 to read, PDF, Excel, CSV and slip, packs; five more forms to hand in; the pages of the five reports K4 moved into the book (events, their bookings and check-ins, deposits, no-shows). The other 18 forms follow the first venue | 4 to 5 | T21, T26 |
| 18 | 38 | **R2** second reader | The money work, and one short outage drill. Reads a fixed commit | 1 | T23, T25 |
| 18 | 39 | **T30** go-live kit | First-day steps, training mode, sample venue, import, full export, practised restore | 6 to 7 | T29, T28R |
| | | **5. Go live** | | | |
| 19 | 40 | **T32** the real venue | Its menu, staff, floor and machines; one full night with its people; the outage drill; an update rehearsed on a copy of its data; a helper let in for one evening, reading only (V3-103) | 2 to 3 | A signed venue; a second box; somebody who answers the phone at 11 pm |
| | | **Live** | The first night closed, tills counted, stock matching, and a named way back | | Moses's word |

**The drawing:** every role is on one page, `design/venue/` and is accepted (1 Jan 2027, V3-107).

**Proposed, waits for Moses: T34S, the money phone reads itself** (2 prompts, after the quiet evening and before T25). A small Android app on the venue's own MTN and Airtel phone reads the payment messages and ticks the payments off on the till. No contract with either company. `research/w4/Y1_market_money_phone_tax.md`, part 2.

**If the first venue must open sooner**, T18V and T18W can wait. The venue still sells when the internet drops, but each tablet is alone, a waiter's order can be paid at the till only from its printed bill, and nobody new can sign in. The planner advises against it.

**Every run from T16A on** names who owns each new record (V3-58), or its build fails. **Two runs in one step** name their folders in their prompts, so that neither opens the other's.

## What Moses starts now, because runs wait for it

| Needed by | What |
|---|---|
| C1 (step 2) | Where it is hosted, and the domain |
| C2 (step 3) | Two cheap Android tablets of the kind a venue would buy, one small computer, one Epson network receipt printer (TM-T20III or like it). The same machines later serve T18P to T18W |
| T18D (step 10) | One ordinary Windows 11 PC; a free company account at the Microsoft Store |
| Step 15, for the quiet evening | Nimbus and that bar registered with the data protection office. This has the longest unknown wait, so it starts now |
| Now, not at the end | Five venue interviews: does the bar take money, how do they give credit, when does their night end. And one bar that will try it for a quiet evening after step 15 |
| T25 (step 16) | One real MTN and one real Airtel wallet statement, as files |
| Now, for C2 and T34S | A company account at Google Play, which needs a D-U-N-S number. Google asks every maker of an Android app to be known by name from 2027 |
| T29 (step 17) | One drinks distributor's price list; an hour with a bartender and a chef |
| T32 (step 19) | A signed venue, registered as well; a second box for its office; who answers the phone at night for the first four weekends |

Off this list since 28 Dec: URA's acceptance of the till, and the 20 questions for a tax adviser. One meeting with an accountant about VAT on service charge and deposits is enough.

## After the first venue

The order is firm; the names and sizes may change with what the first venue teaches us. Each group ends with its own go-live: data moved, a rehearsal, a way back.

| Group | Runs | Waits for |
|---|---|---|
| Finish stages 3 to 6 | **T18M** the Mac app, a second screen for the guest · **T37B** batches, prep list and labels · **T33** "who can…?", the other six screens · **T34** pay prompt from the till, MTN then Airtel · **T35** deposits and covered tabs · **T36** loss screen, people timeline, the rest of the alerts, "why was Friday down?" · **T37** Menu, Bar, Kitchen, People and Money pages · **T44** cocktails, happy hour, spreadsheet and SambaPOS import | The MTN contract for T34 |
| Spending and requisitions (P6) | **T38** expenses and recurring bills · **T39** staff: pay, clock, rota · **T40** requests and approvals, the market run · **T41** supplier invoices and what is left of purchasing after S2B · **T42** profit and loss, cash bridge, books · **T43** VAT pack and budgets | |
| Events and guests (P8) | **T45** the event and its report · **T46** the door and event stock · **T47** sponsor report, packages · **T48** house accounts, guests, feedback · **T49** loyalty, delivery orders | The lawyer, for T48 and T49 |
| Command centre (P9) | **T50** foundations and scope · **T51** all branches, one branch · **T52** compare, group alerts · **T53** shared menu, changes sent out and rolled back · **T54** transfers, order once and distribute · **T55** group money · **T56** franchise | A tax adviser for T55; the lawyer for T56 |
| Parking | **T65** parking and car keys: tags with a code, plates, photos, key hooks, "my car, please" from the guest's phone. Researched in `14_PARKING.md` | T48; a venue that parks cars and is insured for it; a lawyer's words |
| Your console and the data (P10) | **T57** plans, invoices, who has paid · **T58** reminders, locks, device health · **T59** access the venue grants, releases, support · **T60** console home, catalogue care · **T61** consent and grouped data · **T62** named reports | The lawyer, for T61 and T62 |

A second reader follows every group that touches money, rights or stock.

**Parked:** T24, URA receipts. It starts only when Moses says so (V3-57); the tax it needs is already on every line from T16.
