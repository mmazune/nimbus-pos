# Nimbus POS: direction v3 (start here)

Written 26 Dec 2026 by the planning chat, from Moses's four voice notes of the same day (`01_REQUIREMENTS.md`, `transcripts/`). Nothing was built. This file gives the findings, the decisions, the order of work and what only the owner can decide. Evidence: 22 research reports in `research/` (about 15,000 lines), each claim marked [V] seen, [2H] second-hand, [PK] from memory, [P] proposal or UNKNOWN.

## In short

1. The research says the vision is right and buildable. It is about 240 to 300 normal-sized prompts in all (plan on 325 since 28 Dec 2026; the runs are listed by name in `11_RUN_ORDER.md`), with a first venue live after 33 more named runs. Moses's own guess of 200 to 300 was right. The planner's first count was lower; an independent reader corrected it against the PMS's record and the correction stands.
2. The dashboards cannot come first. Six things under them are missing today: sections on every sale line, covers, cost frozen at the sale, one definition per number, spending (expenses and labour), and proof of mobile money. Without these a premium dashboard would show wrong numbers beautifully.
3. "Better than Toast and Simphony" is reachable, but not by having more reports (they ship 79 and 86; we have 24). It is reachable by three things neither does: every number opens its bills; the home shows where the money is, the stock loss and what needs the owner; and a morning message after day close.
4. **Changed on 28 Dec 2026 (V3-42):** every role's screens are drawn again to the standard of the dashboards; what each tap does, the routes and the tests stay. The first ruling was to keep the touch screens.
5. One thing must move forward that the old roadmap parked: mobile-money proof, the biggest hole in cash control. **URA's EFRIS receipts are out for now (V3-57, Moses, 28 Dec 2026).**
6. **Start with `13_WHOLE_APPLICATION.md`**: all 23 roles, every feature with the run that builds it, the life cycles, the machines and the papers.

## The findings that changed the plan

| No. | Finding | Evidence | Where it is handled |
|---|---|---|---|
| F1 | Only one line in five of the repository is product (1.1 million lines, 228,000 of product). Every session pays about 52,000 tokens just to start | D1 §1, §8 | `09`, phase P1 |
| F2 | Product work sits on three unmerged branches; the written clean-up plan would delete tenancy, franchise, billing, events and rota code that this direction needs | D1 §4 | `09`, phase P0 |
| F3 | Toast's owner home shows three numbers; no leader shows cash position, stock loss or profit on the first screen, and none pushes alerts well | W1 §1, W3 §3 | `02` |
| F4 | The numbers have no single definition: 24 reports, no metric layer, no covers, no section per line, cost at sale unproven | W3 gaps, D1 §5 | `02`, phase P2 |
| F5 | Odoo does not have the requisition Moses described. ERPNext's material request and Oracle's back office are nearer. Our stores chain is already ahead of Toast and Lightspeed | W6 §1, W4 §5 | `05` |
| F6 | Rights cannot be handed down today: 11 fixed roles, 328 keys, no per-person grant, no limits, no back-dating control. LoanDisk, seen signed in on 26 Dec 2026 [V], has 571 yes/no rights in 22 modules, roles that can be copied, back-dating switched on each person for 15 kinds of record, and a lock date with a named bypass; it has no ceiling on what can be granted | D1 §5, L1, W5 | `04`, phase P3 |
| F7 | The command centre is the same app with a wider scope, plus a legal-entity level (the record itself arrives in P2, see V3-28). Leaders are weak exactly where Moses wants strength: no rollback of a group change, no "how complete is this total", weak transfers | W4 | `03`, phase P9 |
| F8 | Mobile money "by typed reference" proves nothing. MTN's API can ask a guest to pay and confirm it, but cannot see a payment made by dialling the merchant code; a morning match against the wallet statement is meant to close that, and is unproven until we hold one real MTN and one real Airtel statement | W11 §4, GC §6 | `02` money, phase P4 |
| F9 | Restaurants, bars and venues must issue EFRIS receipts even when not VAT-registered; penalty from 1 Jul 2026 is double the tax due or UGX 200,000, whichever is higher (whether that is counted per receipt or per period is not stated in any page we opened), and premises can be closed for up to 15 days. The VAT threshold is UGX 300 million a year from 1 Jul 2026 | GC §1 to §2 | Phase P4, owner decision O3 |
| F10 | The drinks catalogue and the data product are one feature. Selling personal data is a crime in Uganda; only grouped venue data, by agreement, can be sold, and price data is a competition-law risk | W7, GC §9 to §10 | `06` |
| F11 | No ready-made dashboard reaches the bar. The two "paste-in" dashboards we opened carry gradients and filler. We copy parts and rules, not pages | W9 §3, §6 | Skill `dashboard-craft`, `design/` |
| F12 | A 4-digit PIN is safe only with an enrolled device, and never for the office: owners, money roles and both consoles need a stronger sign-in. Rights live in a token for up to 15 minutes today | GE §2 to §3 | `04`, phase P3 |
| F13 | Offline: the server half of sync exists, the device half does not. The field is moving to a small hub inside the venue | GB | Phase P2 (device), P11 (hub) |
| F14 | A general ledger already exists in the code, unused (14,895 lines). The choice is what to switch on, not what to build | GA §6 | `05`, decision V3-14 |
| F15 | The real rivals in Kampala are Simphony sold by Pesapal, a SambaPOS box, a shop till, or a book. Software for a 60-table venue costs about UGX 2 to 5 million in the first year | GF | `07`, owner decision O8 |

## The rating

Given by readers who did none of the work, never by the planner.

| | After round 1 | After round 2 and the decisions | After pass 3 |
|---|---|---|---|
| How much of what Moses asked is covered | 69 | 75 | 78 |
| Ready to write the prompts for P0 to P2 | 58 (one figure for all) | 76 | 80 |
| Ready to write the prompts for P3 to P12 | 58 | 54 | 63 |

This is not the 99 % Moses asked for, and more reading will not get it there: the last pass still found 21 new gaps (81 of 96 are open in `GAPS.md`), and no pass has yet come back clean. LoanDisk was seen signed in after this rating, so requirements A2 and D2 (30 and 20 of 100 until then) should rise at the next pass; nobody has re-scored them. What moves it now is outside these files: the Simphony and SambaPOS venues, two real wallet statements, a tax adviser, a lawyer and five venue interviews.

## Decisions (V3-1 to V3-24)

Each is the planner's ruling on the evidence. Moses can overturn any of them; the ones that are his alone are under "Decisions only Moses can make".

| No. | Decision | Why |
|---|---|---|
| V3-1 | **One order of work**, in `10_MILESTONES_AND_PROMPTS.md`. It replaces the eleven separate build orders inside the research reports | GG gap 2 |
| V3-2 | **Words.** Business (the client, billed; "Organization" in code) → Legal entity → Branch → Section → Store. "Command centre" is the Business-wide view of the same app. "Owner" is the venue's owner; Nimbus's own people are "Nimbus staff". "Director" is a label on the Owner role | GG contradictions 1, 3 |
| V3-3 | **One base for every ratio: net sales before VAT**, labelled "net sales ex VAT" on screens. Money collected is shown VAT-in on the money line only | W3 finding 1 |
| V3-4 | **Two section ids frozen on every line**: where it was sold and who made it. Section profit uses "who made it" | W3 finding 6 |
| V3-5 | **Business day stamped on every fact when written**, with the venue's own cut-off hour (default 04:00), per branch | W3 finding 7 |
| V3-6 | **A measure registry**: one definition and one function per number, shared by tile, rows, export and test. No number reaches a screen outside it. Every number opens its rows | PMS, MARU, W9 |
| V3-7 | **Capture at the sale**: covers required to open a table; cost frozen on the line at Send; short fixed reason codes; line removals before Send logged | W3 finding 10, W11 |
| V3-8 | **Rights**: keep the 328 keys and their colon naming; one map file (same, renamed, new, retired) grows them towards the 394-row catalogue. Role templates plus per-person grants, scope per branch, limits (amount, percent, days back), second-person rules, and nobody grants what they do not hold | D1, W5, D2 |
| V3-9 | **Sign-in**: PIN plus an enrolled device for the floor. Passkey or authenticator app for owners, anyone with money rights away from the floor, the command centre and the Nimbus console. Rights are checked live for money acts | GE |
| V3-10 | **Past days**: a sale is never moved to another day. Days go Open → Closing → Closed → Signed → Locked. Late entries, back-dated entries and adjustments are three different things, each needing its own right, a reason, and a mark on reports ("changed after close") | W1 finding 6, W5 |
| V3-11 | **Requests**: one Request record with types (issue from store, transfer, purchase, cash market run, petty cash, repair, equipment, event stock and so on), a rule engine for who approves, approval by one tap in the app. A link in an email or message never approves by being opened | W6, GE |
| V3-12 | **Approval on the approver's own phone** is the default; a PIN typed on the asker's screen stays for small on-the-spot acts only | W5, GE |
| V3-13 | **Transfers**: one Transfer record on the stock ledger, with a transit store, receive-with-count, and a variance case | W4 finding 5, GG contradiction 6 |
| V3-14 | **Books**: operational ledgers inside (purchases, expenses, labour-lite, held-for-guests, owner's account), the existing ledger used as a hidden posting engine, a management P&L and a cash bridge on screen, journals exported for the accountant. No balance sheet screens, no manual journals | GA finding 3 |
| V3-15 | **Mobile money in three steps**: no reused references now; a morning match against the wallet statement; then a pay prompt sent from the till (MTN first). A callback never marks a bill paid by itself | W11, GC, GE |
| V3-16 | **Group changes** use one mechanism: a Business-level record plus one override row per branch, shown with a count of overriding branches; changes go out as named change sets that can be rolled back | W4 findings 1 to 3 |
| V3-17 | **Every group total says how complete it is** ("3 of 4 branches · last seen 14:02") and is Provisional until all days are closed | W4 finding 4 |
| V3-18 | **Catalogue first, data product second.** Master catalogue: category → sub-category → brand → variant → pack → serve; prices never in the master. Three consent levels, asked plainly and never pre-set: 0 nothing leaves; 1 grouped only (at least 5 venues, 3 owners, no venue above 35 % of a cell); 2 a named report under a signed deal (an event sponsor, a named-venue study). No guest, staff or owner data at any level, and no shilling price in grouped data until the lawyer has answered the competition question | W7, GE |
| V3-19 | **Events**: one event record that every sale, ticket, deposit, stock issue and cost hangs on, set by station, section and time, never picked by staff. The door is built inside (cash, mobile money, guest list, offline scan); outside ticket lists come in by file. The quick-sale engine from the cancelled Event Till is kept for it | W10 |
| V3-20 | **Offline** (timing changed by V3-46: the hub, now called the Nimbus box, comes before the first venue): a per-device outbox against the existing replay guard first; a venue hub before the third venue or for any kitchen with screens and no printer. An outage drill is the gate for both | GB |
| V3-21 | **Dashboards** follow the `dashboard-craft` skill (evening version): the title is the answer; one lead picture a page; the comparison inside the mark; every number opens its own rows in place; `en-UG` money formats; one page that fits any width; fresh readers rate the live page, never screenshots, every fault is closed, and the gate is 9 of 10 or Moses's own yes (V3-39) | W9 |
| V3-22 | **UI scope**: touch screens keep their structure (rulings R1 to R13); screens under the look mark are re-scored and fixed, not redrawn. Old back-office pages are rebuilt on the kit except the accounting ones (see V3-32). The dashboard layer is new | D1, D2, GG §7 |
| V3-23 | **Nimbus console**: the Business is the billed record above the branches; lock rules that never bite mid-service (a lock only takes effect at the next "open day"); Nimbus staff see totals only unless the venue grants time-boxed access, and every access shows on the venue's own page | W8, GE |
| V3-24 | **Loss control**: record before serving; flag a person only against peers in the same role, above their own 12-week level, with at least 30 bills and 5 shifts; the approver is scored with the waiter; nobody approves their own act | W1, W11 |

## Rulings added after gap pass 2 (same day)

Gap pass 2 (`GAPS.md`) and the eight document writers found places where the first decisions were silent or where two documents chose different numbers. These settle them. Where a domain document still shows another value, this table wins.

| No. | Ruling | Why |
|---|---|---|
| V3-25 | **A bill may close on a mobile-money payment that is only Claimed** (a typed reference, not yet proven), up to a ceiling the owner sets (default UGX 500,000 a bill). It sits under "Mobile money not matched" until the statement match or the pay prompt proves it; a manager can sign it as unverified. Nobody is admitted to an event and no deposit counts on a claim alone | GAPS G-1; GB §8, GC §14.3, GD |
| V3-26 | **Approvals when a device is cut off**: blocked by default. One owner switch allows a supervisor to approve on that device, at most 10 times per device per outage, each confirmed by a manager after sync | GAPS G-19; GB §8, GE |
| V3-27 | **A device working alone** trusts its copy of rights until the business day's end plus 6 hours. Enrolment code: 8 characters, valid 10 minutes, a manager approves. A "long outage" setting for shutdowns of several days is off by default and is an owner decision | GAPS G-18; `04` and `09` disagreed |
| V3-28 | **Legal entity is a record from phase P2**, not P9: EFRIS needs the taxpayer identity per legal entity in P4. P9 adds what several entities do together | `03` writer; GC §14.1 |
| V3-29 | **Device key, heartbeat and enrolment land in P2** with the outbox; live rights checks and the stronger owner sign-in are in the first venue's cut of P3 | `04` and `09` writers |
| V3-30 | **The bar**: one venue shows Home · Sections · Reports · Alerts · More. A Business with two or more branches shows Home · Branches · Reports · Alerts · More, and Sections live inside a branch. Amended 26 Dec 2026, evening: the first word was "Today"; the page also shows yesterday and the week. Every word opens a page on every screen size | `02` writer; drawings |
| V3-31 | **The owner acting alone**: "nobody approves their own act" binds everyone below the owner. The owner's own money acts go through, marked "owner acted alone" on the audit trail and in the loss screen. Steps that call for two Owners keep that rule wherever a Business has two; a Business with one Owner names a recovery contact before go-live | `02` and `04` writers; A6 |
| V3-32 | **Old accounting pages are not rebuilt one for one.** Of the 26,119 old-page lines, the 12,627 of accounting stay behind a flag and phases P4 and P6 build the screens that V3-14 keeps; about 9,600 lines of other old pages are rebuilt on the kit, three old floor routes go in clean-up K3, and the kit gallery stays (`09` section C) | `09` writer |
| V3-33 | **Outside work is a track of its own**, owned by Moses, started now: URA's acceptance steps for a till, an MTN merchant and API contract, registration with the data protection office, a tax adviser (20 questions) and a lawyer (12), two real wallet statements, one distributor's price list, five venue interviews. Code that is finished cannot open a venue without these | GAPS §9 |
| V3-34 | **The sponsor report shows the sponsor's own volumes**; its price block (average selling price, value) is off until the lawyer answers the resale-price question. Records are kept 5 years after the tax period; a leaving venue keeps read-only access with export for 180 days | `06` and `08` disagreed; GC §4 |
| V3-35 | **The first venue also gets** a monthly staff-cost number and its five largest recurring bills (one prompt), so "how much he has been spending" is not blank on day one; a training mode, demo data, import and a set-up checklist are part of go-live | `05` writer; GAPS G-25 |
| V3-36 | **Each branch takes mobile money on its own merchant code.** Two branches on one code cannot be matched to a statement branch by branch; if a Business insists, the match is done for the Business and each payment is given to a branch by its bill, and the screen says so | `02` and `03` passed this to each other |
| V3-37 | **Document `04` owns the one list of what must be true to close a day** (the list itself is written as the first step of P3, from the rules now spread over `02`, `04`, `05`, `08` and `09`); the accountant's tax lock (`05`) is a flag on a Locked month, not another state. The harmonising log (`HARMONISE_LOG.md`) records every number that two documents first gave differently and which one stands | Harmonising pass |
| V3-38 | **From LoanDisk, seen first-hand**: post-dating is controlled as well as back-dating, both by kind of record; a person's entries can be held for approval by kind, with an end date (never a sale); the owner's home gains Coming up from P6 and sales against his own target once he sets one; the front page of Reports is one grid of measures by week, month and year, every cell opening its rows | L1; A2, D1 to D3 |
| V3-39 | **The dashboards, as redrawn on the evening of 26 Dec 2026, are the drawings to build.** Moses rated the noon version 7. The new one answers in its title, gives each page a lead picture of its own, puts the comparison inside the mark (bright tip above usual, hatching below), shows what is still to come and where the night, the week or the month should end against his target, and arranges the phone for a phone. No rings, no black sticks, no drawings of objects (his words). Colour: one blue ramp, one gold family for the second thing in a pair, orange only for now, red only for a problem; the gold and the ramp are chart tokens beside the brand's colours | `02` Design 5 and 6, `03` S1, `07` §8 and §10, `design/dashboards/`, skill `dashboard-craft` |
| V3-40 | **Twelve measures join the first version's 40**: order to plate, guests in the room, what a table earned and times used, where tonight, the week or the month should end, targets by day and by branch, when a thing runs out, each 1,000 shillings, clean nights, coming up, and bills by size. A card is left out, and listed, until what it needs is captured | `02` Design 2 and 5 |
| V3-41 | **Reports have two halves: what the system knows, and what people hand up.** 48 to read and 27 to write, from the waiter’s end of shift to the owner’s answer. Nobody checks their own; what was signed never changes; a count is never replaced; accepted is not settled. The drawing is `design/reports/`, the decisions R-1 to R-10 are in `12`. It changes V3-38 in one point: the front page of Reports is the list of questions, and the grid of measures is one report in it | `12` |
| V3-42 to V3-90 | **28 Dec 2026, in `13_WHOLE_APPLICATION.md` part 2.** Every screen drawn again · the planner draws them · the kitchen and bar write the menu, the office prices it · a desktop app for Windows, till and printing · the Nimbus box before the first venue · screens are told, they do not ask · 30 papers with the venue's logo · tax worked out at the sale · takeaway · the venue's own stations · one bar for each role · a second language and text size · alcohol hours · a report unchecked for 12 hours moves up · the Microsoft Store · **no URA receipts for now** · how the Nimbus box and the cloud copy each other, and how people sign in to it · the app opens with no server · printing never guesses · who may take money · mobile money seen or not seen · pays later and cash out of the safe · the night belongs to the day it opened · wall screens never lock · the floor scrolls, in three colours by whose the table is · a board with lanes for the kitchen and the bar · menus at the top for whoever sits at a computer · drawn for a full house · parking researched, not built | `13` |

## Decisions only Moses can make (each has a default that the plan uses until he says otherwise)

| No. | Decision | Default if silent | What it blocks |
|---|---|---|---|
| O1 | Redo every screen, or keep the touch screens and redo the rest | **Answered on 28 Dec 2026: redraw them all** (V3-42). "We'll need to redesign screens to make sure they meet the standards of the new skills. That is fine." | Phase P5 scope |
| O2 | First venue gets the "smallest winning version" (morning message, owner home on the phone with drill, mobile money matched by morning, approvals on the phone, drinks catalogue) or waits for more | Smallest winning version. **Going ahead on this**, on the same words | Order of P3 to P7 |
| O3 | Bring EFRIS forward to before go-live, and appoint a tax adviser for 20 listed questions | **Answered on 28 Dec 2026: no.** "Remove the URA receipt. We are not integrating that now" (V3-57) | Nothing |
| O4 | Put mobile-money API work on the roadmap (it was "not planned") | Yes, after the statement match | Phase P4 |
| O5 | Six acts become owner-only identity acts (add or close a branch, change plan or payer, add or remove an owner, close the Business or delete its data, agree to data sharing, edit the Owner role); managers see one staff-cost total, never a person's pay | Yes | `04` |
| O6 | Owners and money roles sign in with a passkey or authenticator app, not a PIN alone | Yes | Phase P3 |
| O7 | Dashboard exceptions to the house rules: a larger hero number (48 px) and denser table rows on laptops. Dark theme for the Nimbus console | Hero number yes, dense rows yes, dark theme no | Drawings |
| O8 | Prices and plans. Research proposal: Service UGX 250,000 and Control UGX 450,000 per branch a month, Group adds UGX 300,000; set-up UGX 1.5 to 2.5 million. Break-even near 83 venues on stated assumptions | Use as placeholders only; no price is shown to anyone | Phase P10, sales |
| O9 | Data product start: sponsor reports for events and named-venue deals first, a grouped panel only at about 30 venues; consent asked plainly, never pre-ticked | Yes | `06` |
| O10 | Pesapal: card partner, rival, or both | Talk to them about a card link; compete on the POS | Cards |
| O11 | Where the data is hosted (inside or outside Uganda); registering Nimbus, and each venue registering itself, with the data protection office (UGX 100,000 a year each) | Both done before the first staff or guest record of a real venue is stored: this is a go-live gate, not a later phase | Pilot |
| O12 | A Ugandan lawyer for 12 listed questions (data licence, consent wording, competition opinion, staff deductions) | Appoint before the data product or loyalty is built | `06`, guests |
| O13 | LoanDisk: done on 26 Dec 2026 (`research/L1_loandisk_first_hand.md`). Still owed: the Simphony and SambaPOS venue visits | Open for the two tills; nothing waits on them before the first venue | `09` |
| O14 | "Charge breakages or shortages to staff": the Employment Act does not list it as a permitted deduction | Off, hidden behind a setting | Labour |
| O15 | Rule R14 (who may buy with cash) to be reworded so a supervisor can raise a cash market run that a manager approves | Reword | `05` |
| O16 | Pass marks: connected-systems score (critical records 100 %, all 90 %); look score 9 of 10 as well as 20 of 24 | As stated | Reviews |
| O17 | Three unclear words in the recordings (the restaurant spelled out at 11:12, the venue at 15:19, the gin brand at 17:31) | Left as UNCLEAR | Nothing |
| O18 | May a phone notice or an email show amounts (the morning message, the accountant's "requisition approved" email), or only say that something is ready and open after sign-in | No amounts before sign-in | `02`, `04`, `05` |

## What Moses did not ask for, and the plan now includes

Each line is "you asked for X; it is stronger with Y".

1. You asked to see where the money is. It is stronger as a **Money now** screen with a **Not yours** line (VAT owed, tips, deposits held, suppliers unpaid), so cash in hand is never mistaken for profit.
2. You asked for statistics. They are stronger when **every number opens its bills**, with its definition and its "as at" time one tap away.
3. You asked for a dashboard. Add a **morning message** 30 minutes after day close: the notice says it is ready and how many things need you; yesterday in five lines opens after sign-in (O18).
4. You asked what you are spending. That needs an **expense ledger** and a **clock-in with guarded pay rates**; without them "spending" and profit cannot be shown at all.
5. You asked why a day was up or down. Add an **Explain view** with day flags (public holiday, pay week, event, rain, power cut).
6. You asked for permissions. Add a **"Who can…?" lookup**, "where this right came from", temporary grants that expire, and a stand-in during leave.
7. You asked for back-dating. Add **sealed days**, a "changed after close" mark on every report, and a signed late-entries report.
8. You asked to combine branches. Add the **freshness line** on every group number, **like-for-like** rules, a **transit store** and **variance cases** for transfers.
9. You asked for requisitions. Add the **cash market run** (fresh produce bought with no invoice), a cash-advance ledger, blind receiving, and a guard on changes to a supplier's payment number.
10. You asked for the bar's numbers. Add **covered tabs** (deposit, limit, house account) because card holds do not exist here, and a **Held for guests** ledger.
11. You asked for events. Add the **door** (the place the money leaks), a one-event **Event Organiser** role, and a sponsor report that never names competitors or guests.
12. You asked for your own console. Add **access granted by the venue**, visible to the venue, and an **offline licence lease** so bad internet never locks an honest venue.
13. You asked for theft to be visible. Add **fair scoring**: peers, sample floors, the approver scored too, and "not necessarily theft" on the screen.
14. Nobody asked for it: an **outage drill**, a **29 February test**, a nightly **tie-out** proving reports agree, and a restore test.
15. Nobody asked for it: every venue must **register with the data protection office** itself, and Nimbus's own invoices must go through EFRIS.

## Documents in this set

| File | What | Who reads it |
|---|---|---|
| `00_DIRECTION.md` | This file | Everyone, first |
| `01_REQUIREMENTS.md` | Moses's words, numbered A1 to K6 | Planner, reviewers |
| `02_OWNER_DASHBOARD_AND_MONEY.md` | Owner analytics, the measure list, money proof, loss | Builders of P2, P4, P5 |
| `03_COMMAND_CENTRE.md` | Several branches: structure, sharing, comparing, group stock | Builders of P9 |
| `04_RIGHTS_AND_SIGN_IN.md` | Permissions, delegation, past days, sign-in, security gates | Builders of P3 |
| `05_REQUESTS_PURCHASING_AND_BOOKS.md` | Requests, approvals, purchasing, expenses, labour-lite, P&L | Builders of P6 |
| `06_CATALOGUE_AND_DATA.md` | Drinks catalogue, the data product, consent | Builders of P7, P10 |
| `07_NIMBUS_CONSOLE_AND_MARKET.md` | Nimbus's own console, billing, support, prices, switching a venue over | Builders of P10, P12; Moses |
| `08_EVENTS_AND_GUESTS.md` | Events, door, sponsors, tabs, deposits, credit, loyalty | Builders of P8, and of P4 for held-for-guests |
| `09_CLEAN_UP_OFFLINE_AND_DEVICES.md` | Merge, clean-up K1 to K5, offline, hub, devices | Builders of P0, P1, P2 (device outbox), P11 |
| `10_MILESTONES_AND_PROMPTS.md` | The one order of work and the prompt count | Moses, planner |
| `11_RUN_ORDER.md` | Every session by name, in the order it runs, with what each one waits for | Moses, planner |
| `12_REPORTS.md` | Reports to read and reports to hand up: who writes what, the laws, what the code needs, where it is built | Builders of T17, T19, T21, T28R |
| `13_WHOLE_APPLICATION.md` | The whole application on one sheet: roles, features, life cycles, machines, papers, and decisions V3-42 to V3-90 | Everyone, second |
| `15_ACCOUNTING.md`, `books/` | The accounting suite: laws, pages, accounts, posting rules, data model, runs | Everyone who touches money |
| `16_API_AND_ACTIONS.md` | Every act of the product: page, button, role, endpoint, posting, undo | Every builder |
| `14_PARKING.md` | Parking and car keys: how it works, what goes wrong, the law, what others sell. Researched, queued as T65, not built | Whoever writes T65 |
| `GAPS.md` | The gap register, the scenario list, the rating | Planner, every gap pass |
| `HARMONISE_LOG.md` | Where two documents disagreed and which stands; all 58 smaller owner decisions in one table | Planner, Moses |
| `REVIEW_PASS_3.md` | The last independent critique, with its scores and corrections | Planner |
| `design/` (in the repository: `design/dashboards/`) | One working prototype that fits any width: the owner's home, Sales, the command centre, the Nimbus console and the ten states. The owner's numbers open their bills; the group's and the console's open a branch or a venue. It replaced seven fixed-width drawings on 26 Dec 2026, which broke when Moses opened them. It passes `check.js` at 15 widths. Moses rated the noon version 7; it was redrawn the same evening through ten rounds and nine fresh readers, the last five at 8.5 for the set (V3-39). He said yes to it on 27 Dec 2026: "we have no complaints" | Moses, builders of P5 |
| `design/venue/` | Every role's whole app on one page, one evening: 113 pages, with the accepted dashboards, reports and papers and the accounting suite inside, any size from a phone to a wall. Its rules S-1 to S-65 and its marks are in its `SCREENS.md` | Moses, builders of S0 to S3, T18A |
| `skills/` | The three skills: `anticipate-gaps` (rebuilt), `dashboard-craft` (new), `connected-systems` (new) | Every project |
| `research/` | 22 reports, whole. They live with the full set in `~/Desktop/Nimbus/POS/direction-v3/`, not in the code repository, to keep it light | Anyone checking a claim |
| `docs/prompts/K12-deep-clean-1.md`, `docs/direction/keep-park-remove.md` | The first prompt of this plan, and the list of code that must not be deleted | Builders of P0 and P1 |

## Still unverified (the whole pass)

One benchmark was seen signed in: LoanDisk. Simphony, SambaPOS, Toast, Stripe and Robinhood were not. Vendor facts come from their public help pages, read through a fetch tool. No East African benchmark exists in public for food cost, pour cost, labour or stock loss. Mobile-money merchant fees, statement formats and API fees are unknown. How EFRIS treats deposits, vouchers, service charge and tickets is unknown. How Kampala bars really run tabs, credit and service charge is unknown (five venue interviews would settle it). Nothing in this set was tested against the code beyond reading it; the merged tree does not exist yet. Prices in shillings for hardware and rivals are list prices from web pages in December 2026.
