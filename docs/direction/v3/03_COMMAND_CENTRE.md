# 03 · The command centre: two or more branches, up to a chain or franchise

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Direction v3 · written 26 Dec 2026 · for builders of phase P9 · read `00_DIRECTION.md` first. Rules here carry the prefix CC. Marks: [V] seen, [2H] second-hand, [PK] from memory, [P] our proposal. Venue names are samples: Tapas Downtown, Tapas Kololo, Harbour Grill.

## In short

1. The command centre is not a second product. It is the same app, opened by a person whose rights cover more than one branch. V3-30 rules the owner's bar: one venue shows Home · Sections · Reports · Alerts · More; from the second branch it reads Home · Branches · Reports · Alerts · More, and Sections live inside a branch. ("Today" became "Home" on 26 Dec 2026, because the page also shows yesterday and the week.)
2. One spine: Business → Legal entity → Branch → Section → Store. The legal entity is a record from phase P2 (V3-28); P9 adds what several entities do together. Set-up asks "one company or several?" first, because the answer decides tax, receipts, invoices and who owes whom.
3. One way to share: a Business record plus one override row per branch, shown as a word badge in the branch and a count at the top ("differs in 2 of 3 branches"). Changes go out as named change sets that can be scheduled and rolled back in one tap.
4. Every Business-wide number says how complete it is ("2 of 3 branches · last seen 14:02") and is Provisional until every branch-day in it is Closed. Rankings use closed days only.
5. Stock never changes branch in one step. It leaves the sender for a transit store and enters the receiver only for the quantity the receiver counted blind. A gap becomes a variance case that a named person must decide.
6. "Order once, distribute" uses the one Request record: branch Requests lock at a cut-off, are netted in a consolidation run, bought on one purchase order with a line per branch, then sent out as Transfers.
7. All of it is phase P9 except the legal-entity record (P2): 22 to 24 prompts, inside P9's 20 to 24, after P2, P3 and P6. Several companies and franchise are built last and wait for a tax adviser and a lawyer.

**Evidence:** W4 (main) · W1 §1.2, §9.6 · W6 §3, §4.6, §10 · W5 §3.22, rules D2, D12, D15 to D17 · GA §3.5, §6.5 · GC §0, §1, §2.5, §2.8, §12.1 · GE §2.1, §3, §6 · GB §7, §8 · D1 §5.1 to §5.5, §5.9 to §5.11 · GG §1 E, §2 rows 1, 16, 18, 20, 25, 29, 30, 43, 54, grids 5 and 8, §4 I · GD §6.2 · `design/REVIEW.md`.

## What Moses asked

| Id | His words (short) | Answered in |
|---|---|---|
| E1 | "our big feature… perfect in every way… link two or more restaurants… combine sales, finances, inventory, so that they can order inventory once and distribute it" | Design 1, 3, 5, 9, 13 |
| E2 | "create an account in a command centre, give them permissions and rights" | Design 12 |
| E3 | "see which one's performing better… rank and statistics… compare the two restaurants side by side. Or you can see details of one" | Design 6, 7 |
| E4 | "stock in bulk, distribute it, move stock from one place to another" | Design 8, 9 |
| E5 | "If I have a franchise like [a Kampala café chain], I can see all that data… how much inventory I went through the last month" | Design 7 (measure GR13), 9, 14 |
| E6 | "the main store, the kitchen store… and then there is the kitchen inventory itself" | Design 2 |

## What exists today

| Piece | State | Where (branch t13 for the API, t12 for screens; D1 [V] unless marked) | What P9 does with it |
|---|---|---|---|
| Business and branch on every operational record | Built | `Organization`, `Branch`, `Membership`; `modules/tenancy` (D1 §5.3) | Keep. The Business is the built `Organization`. No legal entity level exists |
| Settings (day end hour, service charge, till variance limit) | Half-built | On `OrgSettings`, so two branches of one owner cannot differ (D1 §5.3) | Becomes a Business default with a branch override row (CC6) |
| Owner Today, Branches, one Branch, Alerts | Built, wasteful | `screens/owner/OwnerScreens.tsx`; the browser makes 9 calls a minute for each branch under that branch's `X-Branch-Id`; no server roll-up; no side-by-side (D1 §5.1, §5.3) | Replaced by one server roll-up call (CC16). `GET /api/dash/owner` exists with 0 screen calls |
| Franchise module | Built, unreachable | `modules/franchise`, 1,716 lines, 12 routes: overview, rankings, budgets, transfers, HQ digests. Keys unseeded, so every route answers 403; tests quarantined; 0 screens (D1 §0 item 6, §5.3) | Step CC-B1 maps each route to keep, rebuild or retire. Never compared with this design (GG §1 E1) |
| `InterBranchTransfer` | Built, off the ledger | Six states; posts no `StockMovement` rows (D1 §5.3) | Retired into the one Transfer record (V3-13) |
| Franchise analytics | Half-built | `modules/franchise-analytics`, 2,377 lines, 9 routes, six snapshot models, 12 ranking types; made on request, nothing schedules them (D1 §5.3) | Rankings move onto the measure registry (V3-6); snapshot tables are dropped only after the map in CC-B1 |
| Chain of stores | Built, inside one branch | `Store` kinds MAIN, SECONDARY, POINT with `feedsFromStoreId`; append-only `StockMovement`; blind counts (D1 §5.5) | Add kind TRANSIT and movements between branches |
| Store requests | Built | `StoreRequest`: REQUESTED, ISSUED, RECEIVED, RECEIVED_SHORT, DECLINED, NOT_ARRIVED; own PIN; no approval, no value limit (D1 §5.4) | Becomes Request types 1 and 2 in P6 (GG row 30) |
| Roles across branches | Half-built | 11 fixed roles; one role per branch through `Membership`; no Business scope (D1 §5.2) | P3 adds grants and limits; P9 adds scope wider than a branch |
| Cross-branch approvals | Stopped working | "Cross-branch approvals stop working" once branch scoping was enforced (project note of 22 Aug 2026, quoted in W4 §14.4 [V]) | Brought back by right `group:approvals:answer`, with a test for a manager of two branches |
| Audit log | Half-built | No organisation or branch column, no before and after (D1 §5.10) | P2 adds the columns; P9 adds the one Business-wide stream |
| Device last-seen | Half-built | `Device.lastSeenAt` exists and is never written (GB §7.1) | P2 heartbeat feeds branch status (CC20) |
| Plan limit on branches | Built, wrong rule | `checkPlanLimit` blocks creating a branch (D1 §5.9) | Limits bill, they do not block (GG row 43) |
| Drawings | Prototype, rated | The command centre in the working prototype (`design/dashboards/`), redrawn on the evening of 26 Dec 2026: hills by branch, a card a branch, side by side, day-ends, on the road, stock. The set it belongs to was rated 8.5 by the last five fresh readers (`02`, Still unverified 6) | P9 builds to them |
| Legal entity, transit store, variance case, change sets, override rows, branch-day completeness, like-for-like, supply calendar, consolidation run, inter-company statement, tags, dated branch facts | Missing | none | All new in P9, except the legal-entity record, which P2 makes (V3-28) |

## The design

### 1. Structure and the smallest data model

| Level | Plain meaning | In code | What belongs to it |
|---|---|---|---|
| Business | The client; one tenant; billed by Nimbus | Built `Organization` | Shared menu and recipes, role templates, people, suppliers, house accounts |
| Legal entity | A registered company or sole trader with its own TIN; "company" in this document and on screens always means a Legal entity | New `legal_entity`, made in P2 (V3-28) | VAT status, EFRIS, receipts and invoices, bank and wallet accounts, books, a transit store |
| Branch | One site; kind restaurant or supply | Built `Branch`, extended | Its own business day, floor, devices, tills, shifts |
| Section | A part of the branch that sells or makes what is sold; one that does not sell (stores, cleaning, office) is a Section with a non-selling flag, as in `05`; GG row 3 called it a department | No Section record seen in the code (D1 §5.5 [V]: stations and their store links only); made in P2 (`02` OM-B1) | Two section ids on every sale line (V3-4) |
| Store | A place stock is held | Built `Store`, extended | Levels and movements |

| Record | Fields (names only) | New or extended |
|---|---|---|
| `legal_entity` | business_id, name, tin, vat_status, vat_status_from, efris_required, efris_document_kind, efris_mode, currency | New in P2 (V3-28; W4 §10; GC §14.1) |
| `branch` | adds legal_entity_id, kind, status (planned, trading, paused, closed, sold), first_trading_date, last_trading_date, business_day_ends_hour, time_zone | Extended |
| `branch_entity_history` | branch_id, legal_entity_id, valid_from, valid_to | New |
| `branch_fact` | branch_id, valid_from, seats, floor_area_m2, trading_hours | New |
| `tag`, `branch_tag` | kind (region, brand, franchisee, custom), branch_id | New |
| `store` | adds kind transit, legal_entity_id (transit only); fed_by_store_id may name a store in another branch | Extended |
| `role_assignment` | person_id, role_id, scope_kind (business, legal entity, tag, branch, section), scope_id, valid_from, valid_to | Extended from `Membership` |
| `branch_item`, `branch_setting` | branch_id, record id, the overridden fields, set_by, set_at, change_set_id | New (the override rows) |
| `change_set`, `change_set_line`, `change_set_branch` | name, start, end, state; field, expected_old, new; branch state | New |
| `branch_day` | branch_id, business_date, state, closed_at, last_entry_at, entries_waiting, devices_not_in_step | New |
| `transfer`, `transfer_line`, `variance_case`, `route` | from_store, to_store, state, cost_at_dispatch, qty_sent, qty_counted; decision, loss_owner; expected_minutes | New |
| `supply_calendar`, `item_supply_rule`, `consolidation_run`, `allocation`, `price_agreement` | cut-off and delivery days; supplied centrally, locally or either; netted lines; rule used; price and dates | New |
| `intercompany_entry`, `intercompany_statement` | from_entity, to_entity, kind, amount, source record; opening, movements, settlements, closing | New |

| Rule | Text |
|---|---|
| CC1 | The spine is fixed. Tags group branches for reports and for aiming a change set. Nothing inherits through a tag. Simphony's zones and Toast's free groups cause collisions their own documents warn about (W4 §3.2, §10 [V]) |
| CC2 | Set-up asks first: "Is each restaurant its own registered company, or are they all one company?" and warns that the answer is hard to change later (W4 §10; Odoo's own warning [V]) |
| CC3 | A branch belongs to one legal entity at a time, with dated history. Inside a Business a change of company is a dated row, never a new client (GG row 54) |
| CC4 | Nothing is deleted. A branch goes Paused, Closed or Sold. Before Closed or Sold its stock is transferred, sold or written off and its open balances are listed. It leaves pickers; its history stays (W4 §12 rows 9, 32) |
| CC5 | Facts that change are kept with a valid-from date: seats, floor area, trading hours, company, recipe version, price. Each day uses the value true on that day (W4 rule G23) |

### 2. Stores (E6): the three Moses named, and the road

| Moses's words | Built kind | Fed by | Stock leaves when |
|---|---|---|---|
| "the main store" | MAIN | Suppliers, the supply branch, a sister branch | Issued on a Request |
| "the kitchen store" (and the bar store) | SECONDARY, `feedsFromStoreId` = the main store | The main store | Issued to the line or the counter |
| "the kitchen inventory itself" | POINT (point of use), tied to a station by `StationStore` | The kitchen or bar store | An order line is sent (D1 §5.5), or waste, staff meal, on the house |
| Stock on the road | TRANSIT (new), one per legal entity | Any store, at dispatch | Only by a counted receipt or a decided variance case |
| The central store | MAIN inside a branch of kind supply (GG row 4) | Suppliers | At dispatch to a branch |

Ruling: W4 §7.1 proposed one transit store for the whole group. It is one per legal entity here, because stock on the road still belongs to the sending company until received (W4 §7.4 rule 5) and stock value is never mixed across companies (W4 §8.5). With one company the result is the same.

### 3. Shared and local, and the one override mechanism (V3-16)

| Treatment | Things |
|---|---|
| Shared, no override | Item identity (name, category, reporting group, catalogue link), modifiers, reason codes, discount definitions, payment methods, suppliers and price agreements, house accounts and their limits, a person's identity |
| Shared, with one override row per branch | Item: adopted, price, available, tax class, printer route. Settings: day end hour, service charge, till variance limit, approval wait, tolerances. Role templates: a local copy only where the Business allows it (W5 rule D15) |
| Shared, versioned by date | Recipes and price lists |
| Per legal entity | TIN, VAT status with its start date, EFRIS mode and device, bank and wallet accounts, books |
| Local only | Floor, tables, stations, printers, devices, tills, stores and their levels, stock on hand, counts, rota, sold-out marks, licences |

| Rule | Text |
|---|---|
| CC6 | One mechanism only: the Business record plus one override row per branch. No second "version" of a record. Toast ships versions, overrides and location prices, and its own support says never to mix two (W4 §3.1 [V]; W1 §1.2) |
| CC7 | How an override is shown. In the branch: a word badge on the value ("Local price", "Not sold here", "Local item"). At Business level: a count on the row ("differs in 2 of 3 branches"), an "Overrides only" filter, and Reset for one branch or all. Pattern from Shift4 (W4 §3.3 [V]); Simphony cannot see overrides from the top (W4 §3.2 [V]) |
| CC8 | An override equal to the default is not stored. Shift4 counts it as an override until reset (W4 §3.3 [V]) |
| CC9 | An item marked Required cannot be un-adopted; a Required recipe cannot be varied; a price may carry a band with a lowest and a highest (W4 §9.2: Simphony "Core" items, Toast's red asterisk [V]) |
| CC10 | A branch that has not adopted an item cannot sell, stock or receive it. Retire is a state: no new buying, branches sell through, the item hides at zero (W4 §12 rows 2, 31) |

### 4. Change sets: schedule, apply, roll back

| State | Meaning | Who moves it | Next |
|---|---|---|---|
| Draft | Edits collected under a name, with a branch list or a tag | Holder of `group:menu:master:edit` or `group:settings:push` | Scheduled, Deleted |
| Scheduled | Start is now, next day start, or a date and time in each branch's own clock; optional end date; sent ahead to devices | Publisher (`group:changeset:publish`) | Applying, Cancelled before start |
| Applying | One row per branch: Waiting, Applied, Lines held, Not received | System | Applied, Applied in part |
| Applied in part | A branch is not in step, or lines are held | Publisher resolves each | Applied, Rolled back |
| Applied | Every branch has it | none | Rolled back, Ended (the end date restored the old values) |
| Rolled back | The earlier values are written as a new change set; history is kept | Holder of `group:changeset:rollback` | end |

| Rule | Text |
|---|---|
| CC11 | Price changes default to "next day start", when each device takes its new version (GG grid 8). "Now" asks twice. A promotion is a change set with a start, an end and a branch list |
| CC12 | A sent line keeps its price and its cost (price is fixed at Send, GG row 18; V3-7) |
| CC13 | Each line records the value it expects to replace. If the value changed since, that line is held and shown, not applied. Toast can overwrite a newer edit (W4 §5 [V]) |
| CC14 | Roll back is one tap, for one branch or all, and lists the bills sent while the bad values were live. Toast has no rollback (W4 §1 item 3 [V]; W1 §1.2 [V]) |
| CC15 | A branch that has not received a scheduled set is flagged before the start time. An offline device that holds the set starts it on its own clock; one that does not stays on the old values and shows as not in step (W4 §12 row 20; GB §7.4) |

### 5. The roll-up and the completeness line (V3-17)

| Rule | Text |
|---|---|
| CC16 | One server call per screen takes a scope object. Scope is an explicit list of branch ids worked out on the server from the person's role assignments. No code path means "no filter"; the branch header only selects (GE §2.1 T2, T7). Roll-up tables carry the Business id |
| CC17 | Each branch has its own business day (V3-5, default cut-off 04:00). The Business's "Saturday" is each branch's own Saturday (W4 §6.4 trap 2) |
| CC18 | `branch_day` states are V3-10's: Open, Closing, Closed, Signed, Locked. A Business figure is **Provisional** while any branch-day in it is Open or Closing, and **Final** when all are Closed or later |
| CC19 | The completeness line sits beside every Business-wide figure: "N of M branches · last seen HH:MM", then the reason in words ("Harbour Grill has not closed Fri 25 Dec"). M counts trading branches in the person's scope. No leader's documentation shows this (W4 §4 [V]) |
| CC20 | A branch is Offline when none of its devices or its hub has been heard for 15 minutes in trading hours (W4 §4 [P]; device heartbeat every 30 seconds, GB §7.4 [P]). Its last good figures stay, with their time and the words "not live" |
| CC21 | Ranks, per-seat and per-cover figures use closed days only. A branch that is Offline, Paused or open under 52 weeks is left out of like-for-like, and the screen says so |
| CC22 | A late entry lands on its true business day and is never moved (V3-10). A figure that changed after its day closed shows "changed after close" with before, after and cause. A report already sent is a snapshot. In a Locked month the books take a dated adjustment in the open month (GA §8 row 22) |
| CC23 | Each measure in the registry carries "adds up across branches: yes or no" (GG §1 E3). A measure marked no is never summed; the Business figure is recomputed from the rows |

### 6. Screens, in the owner's decided bar

How the owner moves between "all", "compare" and "one branch": one scope chip in every header, three states, always in words (W4 §6.1 [P]). CC24: scope and period live in the link, survive a move between screens, and list only what the person's assignments cover; a manager of two branches is offered Both, Compare and each, and nothing else.

| State | What shows | How to get there | Writing |
|---|---|---|---|
| All | Business totals, each with its completeness line, the hills and a card a branch | Default on Home | Any create or change first asks "For which branches?" and lists them |
| Compare | 2 to 4 branches or two tags, same measure, same period, same normalisation | Branches → chip → Compare → tick branches | Read only; the screen says so |
| One branch | The single-branch owner dashboard of `02`, unchanged, with a "group median" marker and "Back to all" | Tap a branch row anywhere | Acts on that branch |

| No. | Screen | Who | What is on it | One main action | Tap path from Home | Phone and laptop |
|---|---|---|---|---|---|---|
| S1 | Home, scope All | Owner, area manager | **The title answers**: "Every branch is up. Entebbe's week is 3.6M short." Lead card: each branch a hill through the week on **one scale**, now and still to come, the branch that is short said in red on its own line; guests, spend, a seat's earnings, branches on course. **Needs you** with one black button ("Ask Peter"). **A card a branch** in its own colour: the week by day, the road to its week's target, seat, guest and guests. **Side by side** with "Best" and "lower is better" in words. **Day-end done** by branch and night. **On the road**: each load on a line of time, late in red. **Stock at cost**, days of sales it covers | Ask the branch that is short | 0 taps | Phone: hills, needs you, the week's targets, day-ends; Main, Compare, Stock swap the rest. Laptop: 8 + 4, then 4 + 4 + 4 |
| S2 | Branches (league) | Same | Ranked rows; the normalise control (Totals, Per seat, Per cover, Per trading hour, Per labour hour); like-for-like with branch-days used | Compare | 1 tap | Phone: ranked bars, one measure a card |
| S3 | Compare | Same | As drawn: hero with the completeness cell, small charts on one scale, ranked table with a Business row, stock at cost with transit counted once, transfers on the road (REVIEW §1) | none (read only) | 2 taps | Phone: one measure a card, one bar a branch, no sideways table. Laptop: measures down, branches across, best marked by a tick, not colour alone |
| S4 | One branch | Same | The owner dashboard of `02` plus the median marker | Back to all | 1 tap (any branch row) | As `02` |
| S5 | Reports | Owner, accountant | The six subject pages of `02` (Sales, Menu, Stock, People, Money, Loss), each under the scope chip; saved views | Open a saved view | 1 tap | As `02` |
| S6 | Alerts | Owner, area manager | One feed for the Business, filter by branch and kind; each alert says what, where and how much, and opens the record; rules and limits | Open the alert | 1 tap | Same on both |
| S7 | Group stock | Owner, store keepers | Stock value by branch, by store and in transit, each with its as-at time; "Who has it?" item search; transfers board (on the road, overdue, with variance); count window; slow stock | Start a transfer | More → Stock: 2 taps | Phone: lists. Laptop: board |
| S8 | Group purchasing | Group buyer, owner | Next cut-off by branch; netted demand; suggested orders by supplier at the agreed price; open orders; buys outside an agreement | Raise the order | More → Purchasing: 2 taps | Laptop first; phone approves |
| S9 | Group menu and recipes | Owner, menu editor | Items with "differs in N of M"; adoption grid; price by branch against the band; recipe versions with cost per branch; change sets | Publish a change set | More → Menu: 2 taps | Grid on laptop; list on phone |
| S10 | People and rights | Owner | People with branches and roles; assignments by scope with end dates; who can open the command centre; staff lent; "Who can…?" lookup | Add a person | More → People: 2 taps | Same on both |
| S11 | Group finance | Owner, accountant | P&L by branch, by company and combined; branch contribution; Between companies; cash position by company; VAT by company; month-close status | Open Between companies | More → Finance: 2 taps | Laptop first |
| S12 | Audit | Owner, auditor | One stream: who, what, where, when, before and after; filters for price, override, publish, transfer, access, day reopened, changed after close | Filter | More → Audit: 2 taps | Same on both |
| S13 | Set-up | Owner | Companies, branches, sections, stores, tags, supply calendar, routes, transfer prices | Add a branch (owner-only, O5) | More → Set-up: 2 taps | Laptop first |

Every branch keeps one colour on every screen. The "Branches" word opens the cards and **every number, periods by branch**; "Reports" opens every number and side by side. Targets are set by the owner per branch and week (`target.branch_week` in `02`); without one the road and the "on course" count do not show. Still to draw with P9: S6 to S13, the panel of S2, and widths past three branches (four to eight as smaller hills on the same scale, more than eight as a ranked list).

### 7. The 20 comparison views of the first version, and like-for-like

CC25, like-for-like [P; no vendor page defines it, W4 §6.2; Oracle carries the two fields needed, "Open Date" and "Comp Store", W4 §1 item 10 [V]]. A branch-day counts when (a) the branch traded on it and on the matched day, (b) both days are Closed, (c) the branch's first trading day is at least 364 days before the matched day, and (d) neither day is marked abnormal by the owner (refit, flood, whole-venue hire). Days match by weekday, public holidays to the same holiday. Growth = sum of this period's comparable branch-days ÷ sum of their matched days − 1. The count of branch-days used is printed beside it. A branch under 52 weeks gets a ramp-up view (week 1, week 2… since opening) instead. Every money figure below is net sales before VAT (V3-3) unless the row says otherwise. Measure ids GR1 to GR20 go into the registry (V3-6). The other 20 of W4's 40 views are in W4 §6.3.

| Id | View | Measure | Normalise by | Adds up across branches | Guard |
|---|---|---|---|---|---|
| GR1 | Sales league | Net sales, rank, share of the Business | Closed days; like-for-like days on request | Yes | A branch with an open day ranks on its closed days |
| GR2 | Growth | Like-for-like growth %, with branch-days used | Matched weekdays | No | New branches shown apart |
| GR3 | Sales per seat a day | Net sales ÷ seats ÷ trading days | Seats true on that date | No | Seat count changed mid-period |
| GR4 | Sales per trading hour | Net sales ÷ hours open | The branch's own hours | No | A late bar against a lunch café |
| GR5 | Covers and spend per cover | Covers; net sales ÷ covers | Per day open | Covers yes; spend no | Covers missing on tabs |
| GR6 | Section mix | Bar, restaurant, terrace as % of branch sales | % of own sales | No | A branch with no bar |
| GR7 | Same-item rate | Units of an item per 100 covers | Per 100 covers | No | Adopters only; prints "sold in 2 of 3" |
| GR8 | Gross margin | (Net sales − cost frozen at Send) ÷ net sales | % | No | Items with no cost left out and counted |
| GR9 | Actual against theoretical cost | Variance as % of net sales | Between two full counts | No | A count outside the group count window is marked |
| GR10 | Labour cost | Labour cost ÷ net sales | % | No | Hours follow the shift's branch; "not yet available" if the clock is not live, never zero |
| GR11 | Branch contribution | Net sales − cost of sales − labour − direct branch costs | UGX and % | UGX yes | Shown before head-office and central costs |
| GR12 | Waste | Waste value by reason, and ÷ net sales | UGX and % | UGX yes | Staff meals are not waste |
| GR13 | Stock used, stock value, days of stock | Usage at cost in the period; value by branch, store and transit; value ÷ average daily usage | UGX; days | UGX yes; days no | Transit shown apart; each branch's as-at time printed |
| GR14 | Transfer reliability | % received in full; hours on the road; shortage in UGX, by route | Per route | UGX yes | The worst case is shown, not only the average |
| GR15 | Cash over and short | UGX per UGX 1,000,000 of cash taken; per till session | Per million | UGX yes | Float mistakes |
| GR16 | Payment mix | Cash, MTN, Airtel, card as %; unmatched mobile money | % of money collected, VAT in | UGX yes | Pending payments apart |
| GR17 | Ticket times | Median and 90th percentile minutes; % late | Per station | No | Compare like stations only |
| GR18 | Voids | Value and count per 100 bills; share after Send | Per 100 bills | Count yes | Training mode left out |
| GR19 | Discounts and on the house | % of sales before discounts, by approver | % | UGX yes | Group promotions apart from manager discounts |
| GR20 | Day-close discipline | Close time against target; late closes; loose ends | Days a month | Count yes | Agreed late nights |

CC26: every % shows its UGX beside it, and no branch is ranked below a base of 100 bills (W4 §6.4 trap 13). CC27: a transfer between branches is never revenue; event sales are shown with and without (traps 6, 10). The branch scorecard shows each branch's rank in six groups (sales, margin, stock control, cash control, service, discipline) and never one blended score (W4 §6.3). Scoring of people stays under V3-24.

### 8. Group stock, the transit store, transfers and borrowing (V3-13)

One Transfer record on the stock ledger, for a move inside a branch and between branches. States are GG row 29's list. New movement types [P]: TRANSFER_OUT, TRANSFER_IN, TRANSIT_LOSS, TRANSIT_FOUND. The leaders are weak here: Lightspeed's transfer is complete when the sender taps, with no receive step, and Toast's central-kitchen flow "doesn't update the accounting system or deplete inventory" (W4 §1 item 5 [V]).

| State | Who moves it | Stock entry | Next |
|---|---|---|---|
| Asked | Requester, through a Request whose `fulfil_from` is another store or branch | None | Accepted, Changed, Declined |
| Changed | Giver alters quantities | None | Accepted by the requester, Withdrawn |
| Accepted | Giver | None; the quantity is no longer free to promise | Issued, Cancelled |
| Issued, in transit | Giver, own PIN or own phone | Out of the giver's store into the Transit store, at the giver's moving average cost at that minute | Received, Received short, Received over, Refused at the door, Overdue |
| Received | Receiver, a different person, counting blind | Out of Transit into the receiver's store for the counted quantity; the receiver's average cost is recalculated | Closed |
| Received short or over | Receiver | Counted quantity in; the gap stays in Transit | Between branches a variance case opens; inside a branch the manager notes the cause |
| Refused at the door | Receiver, with a reason | Stays in Transit | Returned |
| Returned | Giver counts it back | Out of Transit into the giver's store | Closed |
| Overdue | System, at the route's expected time; it marks and tells, and never receives by itself | None | Any receipt state |
| Declined | Giver, with a reason | None | end; the item may join To buy |

| Rule | Text |
|---|---|
| CC28 | Variance case: Open → Looking into it → Decided → Posted. Decisions: mis-pick at the sender (sender's stock corrected); miscount at the receiver (recount); damaged or lost on the road (TRANSIT_LOSS, charged to the company that owned the stock); over-delivery (kept and added to the transfer, or returned). The decider holds `group:variance:decide` and neither issued nor received it (V3-24) |
| CC29 | One timer. Overdue falls at the route's expected time: default 2 hours inside a branch (W6 §4.6), set per route between branches. W4's "route time plus 2 hours" and "24 hours for borrowing" are dropped (GG row 29) |
| CC30 | Borrowing between bars is the same Transfer on a quick path: the giver issues from a phone, the receiver accepts with their own PIN, both managers see it. No paper tomorrow (W4 §12 row 15) |
| CC31 | Group stock value = branch stores + transit, each counted once, each with its as-at time. A group count window (the same 24 hours) makes counts comparable; a count outside it is accepted and marked (W4 §12 row 28). "Who has it?" shows quantity free to promise: on hand less accepted and not yet issued |
| CC32 | Nothing is deleted and nothing is "adjusted" to fit. A wrong dispatch is corrected by a return or a variance case; a new branch's opening stock arrives by transfer or purchase (W4 §12 row 8) |

### 9. "Order once, distribute", end to end

The only door is the Request (V3-11). W4's "branch request" is a Request whose `fulfil_from` is the supply branch; its dispatch and receipt notes are the Transfer (GG row 30). Production batches in a central kitchen are not in P9. CC33: an item's supply rule says supplied centrally, bought locally, or either; a branch that buys a centrally supplied item locally is flagged, not blocked (W4 §2 row 4). CC34: each branch sees what it will get before the truck leaves (W4 §12 row 14).

| Step | Document | Raised by | States or result |
|---|---|---|---|
| 1 | Request (purchase or issue), `fulfil_from` = supply branch | Branch store keeper or chef, pre-filled from levels | Draft → Submitted → Approved, by the rule engine of `05` |
| 2 | Cut-off, from the supply calendar (cut-off time and delivery days per branch) | System | Approved Requests become Locked. A late one joins the next run, or goes Urgent with a Business-scope approval and is counted in GR14 |
| 3 | Consolidation run | Group buyer | Open → Cut-off → Netted → Orders raised → Closed. Netted = requested − central stock free to promise − already on order + central minimum (W4 §7.3) |
| 4 | Purchase order with an allocation line per branch | Group buyer, right `group:buy:central` | Draft → Approved → Sent → Part received → Received → Matched → Closed (W4 §7.3; allocation lines per branch, W6 §10) |
| 5 | Goods received, counted blind | Central store keeper; or each branch for its own share when the supplier delivers direct | Stock into the MAIN store at the received quantity and price; a price above the agreement is flagged; a short direct delivery leaves the order Part received, with the shortfall shown by branch |
| 6 | Allocation | Central store keeper | Request becomes Allocated in full, in part or not at all. When short, the rule used is recorded: in proportion to requests, by forecast, or by branch priority; pack sizes respected |
| 7 | Transfer, one per branch per trip, with driver and crate count | Central store keeper | Issued, in transit (Design 8) |
| 8 | Receipt | Branch receiver, own PIN, blind | Received, or a variance case |
| 9 | Inter-company invoice, only between two legal entities | System | Raised for received quantities at the transfer price, with its EFRIS reference; both sides posted at once (CC35) |
| 10 | Request | System | Fulfilled → Closed; a shortfall joins the next run or a local-buy permission |

### 10. Group menu, recipes and prices

One Business item; a branch adopts it and may differ only through its override row (CC6 to CC10). The catalogue of `06` arrives as Business items that a branch adopts (W4 §16 item 22). Prices are stored before VAT; each company shows its own price with VAT according to its status (W4 §12 row 7). A recipe is shared and versioned by date; its cost is computed per branch from that branch's own moving average; a sale line keeps the recipe version and cost it was sent with (V3-7). A branch may hold a local variant only where the owner allows it (W4 §2 row 3). Price by branch against the band, and the same item's cost by branch, sit on S9.

### 11. People who work in two branches

One person, one PIN, many role assignments. Each shift has a branch; hours, sales and tips follow the shift's branch (W4 §12 row 17). Lending a person uses `group:people:move` and the receiving manager accepts (W5 §3.22). A salaried person's cost follows clocked hours where they clock; otherwise it stays at the home branch and shows as "Shared staff", with no invented split (GA §3.5 item 4). Managers see one staff-cost total, never a person's pay (O5), and only where three or more paid people are in the total (GA §3.6).

### 12. Business-wide rights, and users of the command centre (E2)

Keys: W5 §3.22 lists 22 `group:*` keys [P], eight to view (branches, dash, compare, sales, finance, stock, people, audit) and fourteen to act (buy central, stock distribute, transfer send, receive and approve, menu master edit, menu local allow, people move, roles edit, roles local allow, settings push, approvals answer, period lock, and account create, which `04` renames `group:user:create`, GG row 10). This document adds [P]: `group:changeset:publish`, `group:changeset:rollback`, `group:variance:decide`, `group:scope:act_all`, `group:league:rank_only`, `group:intercompany:settle`, `group:entity:manage`. The built, unseeded `franchise:*` keys enter the V3-8 map file as same, renamed or retired.

| Rule | Text |
|---|---|
| CC36 | A role assignment is person + role + scope + dates (GG row 25). On the floor the device's branch decides which rights apply, and a right held at one branch never works at another (W5 rule D16). One role is active per shift (W5 rule D17) |
| CC37 | Business scope needs the stronger sign-in: passkey or authenticator app (V3-9). A PIN opens the floor, never the command centre (GE §3.1). It locks after 15 idle minutes (GE T51). Business rights are read live, not from the token (GE T26) |
| CC38 | Nobody grants a right, a limit or a scope wider than their own (V3-8; W5 rule D2). Adding or closing a branch and adding an owner are owner-only (O5) |
| CC39 | Approvals from any branch in scope are answered with `group:approvals:answer`, inside the person's own limits, on their own phone (V3-12), never for their own ask (V3-24). This restores cross-branch approvals on purpose |

Creating a user (Moses: "create an account in a command centre, give them permissions"): More → People → Add person. (1) Name and phone or email. (2) Role template: Area manager, Group accountant, Group buyer, Central store keeper, Auditor, Partner (view only). (3) Scope: all branches, one company, or ticked branches. (4) Limits and an end date. (5) "What this person will see", shown before saving. (6) An invitation by token; the person sets their own passkey, and nobody sets a secret for someone else. The new user is listed under "Who can open the command centre" and every owner is told.

### 13. Group finance: one company with branches, or several companies

| Topic | One company, several branches | Several companies, one owner |
|---|---|---|
| Tax identity | One TIN; EFRIS lists extra places of business (W4 §8.1 [V]) | A TIN each. No VAT group registration in Uganda (W4 §8.2 [2H]). Each registers on its own turnover: UGX 300 million a year, or UGX 75 million in any three months, from 1 Jul 2026 (GC §0 [V], which settles W4's 250 against 300) |
| Receipts | One EFRIS set-up | Per company: e-invoice if VAT-registered, e-receipt if not; EFRIS applies below the VAT threshold too (GC §1.2 [V]) |
| Stock between branches | A Transfer at moving average cost; not a sale. Adviser to confirm (W4 §8.2 [2H]). EFRIS has "transfer between branches" (GC §2.8 [V]); whether we must mirror it waits on adviser questions T1 and T2 | A sale: invoice on received quantities at the transfer price (cost, cost plus a set %, or a list price), EFRIS e-invoice, VAT if the seller is registered, fair market value between associates (W4 §8.2 [2H]); adviser question T18 (GC §12.1) |
| Books | One set, a branch on every line; management P&L by branch | One set each, and a combined management view: the sum, less internal sales and purchases, less balances between companies, less mark-up still in unsold stock (W4 §8.4 [P]) |
| Who owes whom | None | "Between companies": a statement per pair with opening, movements, settlements and closing; a limit per pair |
| Cash | By place, each with its as-at time | By company and place; never netted across companies (W4 §8.5) |

CC35: every act across two companies posts both sides at once from one source record, so the two statements always agree (W4 rule G17). Inside V3-14 there are still no balance-sheet screens and no manual journals; the hidden posting engine gains inter-company entries (GA §6.5). Each company closes its month; the Business closes when all have and every pair agrees. Shared costs stay shared unless the owner sets a named rule (GA §11.1 item 6). A turnover meter per company warns at 80 % of either VAT test (GC §11 row 1).

### 14. Franchise, the last step of P9

A company-owned chain needs none of this section: it is one Business with a supply branch (Design 9). Press reports say one Kampala chain makes about 80 % of its food centrally and saves at least 10 % on bulk buying (W4 §1 item 11 [V] for an undated article, [2H] for the rest).

| Rule | Text |
|---|---|
| CC40 | A franchisor sees only what the agreement's data-sharing profile allows. Default: sales and product mix yes; cost, wages, cash and personal data no. The franchisee can open "View as franchisor" (W4 §9.5 [P]) |
| CC41 | Default tenancy [P, open as CC-O3]: a franchisee is its own Business, joined to the brand by a link record that carries the profile. Inside one Business the Owner sees everything, which a franchisee would not accept |
| CC42 | Royalty and marketing-fund statements use Closed days only and are corrected by an adjustment line on the next statement. States: Draft → Issued → Accepted or Disputed → Part paid → Paid → Closed. A dispute freezes only the disputed lines (W4 §9.3) |
| CC43 | Brand standards are CC9's Required flags and price bands. Whether a franchisor may fix a franchisee's prices in Uganda is UNKNOWN (W4 §9.4) |

### 15. The address

[P] One app and one sign-in. A command-centre address of the form `<app address>/c/<business slug>` (the built `Organization.slug`, D1 §5.3) opens the same app at scope All for that Business. The address grants nothing: a person with one branch lands in that branch, and a person outside the Business gets a 404 after sign-in. The build-time default branch (`NEXT_PUBLIC_DEFAULT_BRANCH_ID`, D1 §5.3) is removed; the branch comes from the session. A chain's own domain pointing at the same app is a hosting task in P12, not a second build.

### 16. Who is told what, and where

| What happened (thresholds: W4 §11 [P] unless marked) | Who is told | Where (on screen and email now, push from P5; GG row 52) |
|---|---|---|
| Branch Offline for 15 minutes in trading hours | Owner, area manager, branch manager | Alerts, push |
| Day not closed 1 hour after its cut-off (`04` RS36) | Branch manager, then owner | Alerts, push, and by name in the morning message |
| Transfer Overdue | Both store keepers and both managers; the owner above his limit | Alerts, push |
| Variance case opened, or above the owner's limit | The decider; the owner | Needs you, push |
| Change set applied in part, or a line held | The publisher | Alerts, push |
| Request missed the cut-off, or was cut in allocation | Requester and branch manager | On screen |
| Balance between two companies above its limit | Owner, accountant | Alerts, email |
| Price outside its band; item sold below cost; one item's cost differs by more than 10 % between branches | Owner, menu editor | Alerts |
| Sold out in one branch while a sister branch holds more than 7 days of it | Both managers | Alerts, with "Start a transfer" |
| A role assignment is about to end; a Business-scope user was created | Every owner | Alerts, email |
| EFRIS queue ageing: 12 and 20 hours for manual receipts, day 3 and day 4 for documents held by the offline enabler (GC §14.3 rule 5 [P], replacing W4's single 24-hour alert) | Branch manager, owner | Alerts |
| Morning message for the Business: sent 30 minutes after the last branch closes or at 08:00, whichever is first, naming any branch still open | Owners | Email, push |

## Connection table

| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Legal entity | Set-up (S13), by an owner | `legal_entity` | Receipt kind, VAT on prices, which transfers need an invoice, the transit store | S11, S13, every receipt | VAT and cash by company | Every owner; the accountant | Owner only (O5) | A new dated VAT status row; never edited back | Closed with a date, once no branch and no balance is left |
| Branch override row | S9, or a branch's own menu and settings where allowed | `branch_item`, `branch_setting` | Price at Send, availability, printer route, the branch's day | Badge in the branch; count on S9 | "Differs in N of M"; price against band | The publisher, when it causes a held line | Business editors; a branch manager only under `group:menu:local:allow` | Reset to the default | Reset, or the item retires |
| Change set | S9, as a Draft | `change_set`, its lines and branch rows | Every value it names, in every listed branch | S9; Audit; Alerts when in part | Applied, held and rolled-back counts | Publisher; branch managers on apply | `group:changeset:publish`, `group:changeset:rollback` | Roll back, which writes a new set | Ended or Rolled back; kept for good |
| Branch day | Opens by itself at the branch's hour when the day before is Closed (GG row 15) | `branch_day` | Provisional or Final on every Business figure; ranks; the morning message | Completeness line; status word on S1; month close on S11 | GR20; branches reporting | Manager, then owner, when late | Manager closes; states and rights as in `04` | Late and back-dated entries as in `04`; a sale is never moved | Locked with its month |
| Transfer | A Request, or the quick borrow path | `transfer` and ledger movements | Stock in three stores; cost at the receiver; free to promise; an inter-company entry between two companies | Board on S7; store keepers' lists; the day-close list | GR13, GR14; stock value with transit | Both sides; managers when Overdue | `group:transfer:send`, `receive`, `approve`; issuer and receiver differ | A return, or a variance case | Closed |
| Variance case | System, when the count differs from the dispatch | `variance_case` | Transit stock; a loss to one company; the sender's or receiver's stock | Needs you; S7 | GR14 shortage; the loss measures of `02` | The decider; the owner above his limit | `group:variance:decide`, never the issuer or receiver | A new linked case; a Posted case is never edited | Posted |
| Consolidation run | System at cut-off, from the supply calendar | `consolidation_run`, `allocation` | Locks Requests; raises purchase orders; sets allocations | S8 | Fill rate; share of urgent transfers | Buyer; each branch on allocation | Group buyer; owner | Reopened before Orders raised; after that a new run or an urgent transfer | Closed |
| Inter-company entry | System, from a transfer, a shared bill or a settlement between two companies | `intercompany_entry`; the posting engine | Both statements; what the combined P&L removes | Between companies on S11 | Balance per pair | Accountant; owner above the limit | Accountant sees; `group:intercompany:settle` settles | A reversing entry from the corrected source record | Settled; kept |
| Role assignment at Business scope | S10, Add person | `role_assignment` | What the scope chip offers; whose approvals the person may answer | S10; "Who can open the command centre"; Audit | Count of Business-scope users | Every owner | `group:user:create`, inside own rights and scope | Ended and made again | Ends on its date or on removal; the session ends at the next act |

## Scenarios and the rule for each

| No. | Scenario | Rule ([P] unless a source is named; OPEN means no rule yet) |
|---|---|---|
| 1 | A branch is offline for a day | Shown Offline with its last-seen time; totals say "2 of 3 branches"; it is left out of ranks. On return its entries land on their true business day (CC19 to CC22; W4 §12 row 1) |
| 2 | An offline device comes back after its branch-day was Closed | Its sales are late entries on their true day; the day stays Closed and is marked "changed after close"; the Business figure shows before and after; a morning message already sent is not rewritten (CC22; GB §8) |
| 3 | A branch does not close its day | A day never closes by itself (GG row 15). It stays Open, Business figures stay Provisional, an alert fires 1 hour after the cut-off, and the morning message names the branch |
| 4 | A price is changed centrally during service | Sent lines keep their price. The default start is the next day; "Now" asks twice and touches only unsent lines (CC11, CC12) |
| 5 | A bad change set puts wrong prices in every branch | Roll back in one tap; the bills sent in the bad window are listed for review (CC14) |
| 6 | A change set is due while a branch is offline | Sets are sent ahead. A device that holds it starts on its own clock; one that does not is flagged before the start and shows as not in step (CC15) |
| 7 | A branch changed a price locally after the change set was drafted | That line is held and shown to the publisher; nothing is overwritten (CC13) |
| 8 | The person who drafted or scheduled a change set has left the job | The set belongs to the Business. Any holder of `group:changeset:publish` may take it over; a scheduled set still runs; the Audit shows both names |
| 9 | One branch is in a VAT-registered company and one is not | VAT status sits on the legal entity with a start date. Prices are stored before VAT; each company shows its own price with VAT; comparisons are before VAT; a transfer between them is invoiced, with VAT only if the seller is registered (W4 §12 row 7) |
| 10 | A new branch opens mid-month; another shuts two weeks for a refit | New: averages use days open, out of like-for-like for 52 weeks, ramp-up view. Refit: status Paused with dates, alerts muted, days left out of averages, stock still counted (W4 §12 rows 8, 32) |
| 11 | A branch is closed, sold, or moved to another company of the same owner | Status and last trading date; history stays (CC4). A move of company is a dated row; stock moves by an invoiced sale on that date (CC3; W4 §12 row 26) |
| 12 | A transfer is sent and never received, and the timer runs out | It sits in the Transit store, goes Overdue at the route's time, and both managers are told. It leaves transit only by a counted receipt or a decided variance case (CC29) |
| 13 | The receiver counts more than was sent | Received over opens a variance case; the usual cause is a mis-pick, so the sender is asked to recount that item (W4 §12 row 10) |
| 14 | The person who issued a transfer, or who was to receive it, has gone home or left the job | A transfer belongs to the store, not the person. Any holder of `group:transfer:receive` at the receiving store may receive, as long as they did not issue it |
| 15 | The only person who may decide a variance case issued the transfer, or the owner is abroad for a month | Nobody below the owner decides their own act (V3-24, V3-31). The case climbs to the next holder at Business scope; with none, an owner names a stand-in with dates (W5 rule D12). It never decides itself; the stock stays in transit and on Needs you |
| 16 | A transfer is issued on an offline device and the truck arrives before it syncs | `09` G.4 row 14 rules the device: working alone it may ask but may not issue or receive; through the venue hub both work with a PIN. So this arises only when the sender's hub holds an issue the cloud has not yet had (P11). That case stays OPEN for `09` (GG grid 5). Default: the receiver saves a count "awaiting issue" against the number on the note; the two pair on sync; any difference is a variance case |
| 17 | The day is closed while a transfer is still on the road, or the truck arrives after the receiver's day is Closed | Day close lists transfers on the road and does not block (GG grid 5). A receipt is written now, so it carries the open business day (V3-5); nothing is posted into the closed day |
| 18 | A bar borrows a crate at 9 pm and "will do the paperwork tomorrow" | The quick transfer takes under a minute on a phone; an unaccepted one goes Overdue and onto the owner's list (CC30) |
| 19 | A Request arrives after the cut-off | It joins the next run, or goes as an Urgent transfer with a Business-scope approval (W4 §12 row 13) |
| 20 | The central store cannot fill every branch, or one branch over-ordered before cut-off | The allocation rule is recorded and each branch sees its share before dispatch (W4 §12 row 14). A Request above 150 % of that branch's four-week average is flagged to the buyer before cut-off |
| 21 | Two branches ask a sister branch for the same last stock | The first Accepted wins; "Who has it?" shows only what is free to promise (CC31) |
| 22 | One manager runs two branches | One person, two assignments; the chip offers Both, Compare and each; every act is stamped with its branch; an approval is valid only where the person holds the right (CC36, CC39; W4 §12 row 6) |
| 23 | The owner removes a manager's access to one branch mid-shift | Business and money rights are read live; the session ends at the next act in that branch; open work passes to the supervisor on duty; the 30-second membership cache is cleared by a version bump (GE T3; W4 §12 row 21) |
| 24 | A waiter works lunch at one branch and dinner at another; or is suspended at one | Each shift has a branch (Design 11). Suspension is per role assignment; "suspend the person" ends every assignment and session (GG grid 9 left this unknown) |
| 25 | In scope All the owner taps "sold out" or "new order" | The app asks "For which branches?" and shows the list before it acts (W4 §12 row 30) |
| 26 | A branch manager should see the league but not other branches' figures | Right `group:league:rank_only`: own rank and the group median, other names hidden (GG §4 no. 89) |
| 27 | A partner is granted 2 of 3 branches | Every Business screen and export covers exactly those 2, and the line reads "2 of 2 branches" for that person (CC16; GE T7) |
| 28 | The owner's phone is lost with the command centre open | It locks after 15 idle minutes; the passkey needs the phone's own unlock; "sign out everywhere" from another device or by a second owner (GE T51) |
| 29 | Late data arrives after a report was emailed or the month was Locked | The sent report is a snapshot; the live view shows "changed after close"; the books take a dated adjustment in the open month (CC22) |
| 30 | A branch device has the wrong clock | The server keeps its own receive time beside the device time and names the business day itself. A clock more than 2 minutes off is flagged and over 15 minutes is red; its entries carry a clock-doubt mark for Needs sorting (`04` RS33; `09` G.6, 09-24). W4's "5 minutes blocks day close" is dropped |
| 31 | One branch runs last week's app version during a staged release | Measures are computed on the server from one registry, so figures do not mix; the version shows in device health only (GG §4 no. 86) |
| 32 | A deposit or gift card is sold in one company's branch and offered in another's | Until group stored value is built (not in P9), it is honoured only inside the issuing company (GD §6.2: one balance across branches of the same legal entity) |
| 33 | The owner opens a second brand, a café beside the bar group | A tag of kind brand and its own set of adopted items; no second catalogue (GG §4 no. 88) |
| 34 | Two branches share one mobile-money merchant code and one bank account | Ruled by V3-36 (GG §4 no. 36): each branch takes mobile money on its own merchant code. Two branches on one code cannot be matched to a statement branch by branch; if a Business insists, the match is done for the Business and each payment is given to a branch by its bill, and the screen says so. The shared wallet belongs to the company and is reconciled there; what matches no bill waits at company level (`02` scenario 23) |
| 35 | Two businesses share one floor: one owns the kitchen, the other the bar; one bill, two TINs | OPEN: the owner and a tax adviser (GG §4 no. 8). No default; not built in P9 |
| 36 | The first branch opens in another country; or stock is lent to a friend's bar outside the Business | OPEN: the owner. The currency field is built now, conversion and foreign tax later (W4 §8.6). Lending outside is not a Transfer; it is OPEN for `05`, which has no rule for it yet (GG §4 nos. 82, 87) |

## Build steps

All are phase P9 (20 to 24 prompts in `10_MILESTONES_AND_PROMPTS.md`; this list is 22 to 24). They need P2 (business day per branch, measure registry, job runner, heartbeat, row security), P3 (grants, limits, stronger sign-in), P5 (the kit) and P6 (Request, purchasing, P&L). P2 makes the `legal_entity` record (V3-28), because EFRIS needs the taxpayer identity in P4 (GC §14.1); CC-B1 extends it. Gate before P9 starts (`10`): a tax adviser has ruled on stock moving between two companies of one owner. The LoanDisk scan (O13) gates P3, which P9 needs. No screen is built before a reviewer who built nothing has scored its drawing.

| Step | What | Prompts | Done when | Test that proves it |
|---|---|---|---|---|
| CC-B1 | Map the built franchise, franchise-analytics and tenancy routes to keep, rebuild or retire; the P2 `legal_entity` record extended; branch status and dates, `branch_fact`, tags; settings as default plus override; the set-up question | 1 | Every Business still has its one legal entity from the P2 back-fill and two branches can hold different day hours | Two seeded branches, cut-offs 04:00 and 23:00: one sale at 02:00 lands on different business days |
| CC-B2 | Scope on role assignments; `group:*` keys seeded through the map file; Add person flow; cross-branch approvals | 2 | A manager of two branches answers an approval in each and none in a third | Tenant sweep with a grant of 2 of 3 branches (GE §6 gate 4) |
| CC-B3 | `branch_day`, branch status from the heartbeat, one roll-up call, completeness line, Provisional and Final, "changed after close" | 2 | The owner view makes one call a screen, not 9 a branch | Take one branch offline: the total reads "2 of 3" and the rank leaves it out |
| CC-B4 | Today at scope All, Branches league, scope chip, One branch; drawn first | 2 | A fresh reviewer scores each 9 of 10 and 20 of 24 | Walk: "why is Tapas Kololo down?" in 2 taps from Today |
| CC-B5 | Compare with GR1 to GR20, normalise control, like-for-like, ramp-up, scorecard | 2 | Every figure opens its rows in One branch | A branch 40 weeks old is "Not like for like"; a 29 February week matches by weekday |
| CC-B6 | Override rows; group menu, adoption grid, badges, counts, filter, reset; recipe versions and price bands | 2 | "Differs in 2 of 3" is right after any edit | An override equal to the default leaves no row |
| CC-B7 | Change sets: schedule, per-branch apply, held lines, rollback | 2 | A rolled-back set restores every earlier value | Planted newer local edit is held, not overwritten; a sent line keeps its price |
| CC-B8 | Transfer between branches, transit store, variance case, S7, "Who has it?", borrowing; retire `InterBranchTransfer` | 2 | Stock is the same before and after a transfer, counted across stores and transit | Issue 10, receive 8: 2 stay in transit until a case is Posted |
| CC-B9 | Supply branch, calendar and cut-off, consolidation run, purchase order with allocation lines, allocation, dispatch, direct delivery, price agreements | 2 to 3 | Three branches' Requests become one order and three Transfers | A Request after cut-off is not in the run |
| CC-B10 | Group finance for one company: P&L by branch and combined, branch contribution, cash by place | 1 | Combined P&L equals the sum of branches for every adding measure | Nightly tie-out red on a planted difference |
| CC-B11 | Several companies: transfer price, inter-company invoice with EFRIS, statements, settlement, eliminations, VAT by company. Gate: the tax adviser's answer to T18 | 2 | Both statements of a pair agree to the shilling | An internal sale never appears in Business revenue |
| CC-B12 | Business alerts, the Audit stream, the Business morning message, the address | 1 | Each alert in Design 16 fires once per crossing and opens its record | Late close: the 08:00 message names the branch |
| CC-B13 | Franchise: brand link, data-sharing profile, "View as franchisor", royalty statements. Gate: the lawyer | 1 to 2 | A franchisor login sees no cost, wage or cash figure | Sweep the franchisor's session over every route |

## Checks and gates: what must go red on a planted fault

| No. | Check | Planted fault |
|---|---|---|
| 1 | Scope sweep: two Businesses, two branches, and a grant of 2 of 3; every route returns only what the grant covers (GE §6 gate 4) | The scope is removed from one service method |
| 2 | Roll-up tie-out, nightly: each adding measure at Business level equals the sum of its branches; a non-adding one is recomputed from rows | A branch total summed twice; a percentage averaged |
| 3 | Every Business-wide figure on a screen, export or message carries a completeness line | A tile rendered without it |
| 4 | Stock is conserved: branch stores plus transit are equal before and after any transfer | A receipt posted for the sent quantity instead of the counted one |
| 5 | Ranks and like-for-like leave out open days, Offline and Paused branches, and branches under 52 weeks | A branch with an open day appears in the rank |
| 6 | Change sets: a held line on a newer edit; rollback restores exact values; a sent line never changes price | A set that overwrites a newer local price |
| 7 | Separation: issuer and receiver differ; a case decider is neither; nobody answers their own ask | One person issues and receives |
| 8 | Two companies: both sides post at once and agree; Business revenue holds no internal sale; cash is not netted across companies | A one-sided entry; an internal invoice counted as sales |
| 9 | One roll-up call a screen; no per-branch polling from the browser | The old 9-calls-a-branch hook left in |
| 10 | No Business-scope screen opens from a PIN session; it locks after 15 idle minutes | A PIN session calling a `group:*` route |

## For the owner

| No. | Decision | Default the plan uses |
|---|---|---|
| O5, O8, O13 | Already in `00_DIRECTION.md`: adding or closing a branch is owner-only; the Group price is a placeholder; the LoanDisk scan gates P3, which P9 needs | As stated there |
| CC-O1 | Is the first group client one company with branches, or several companies? | One company with branches; several companies are built last (CC-B11) |
| CC-O2 | Must an Owner have a second person to publish a change set or place a central order? W5 §3.22 says "always" | An Owner may act alone, marked "owner acted alone" (V3-31); anyone else needs a second person |
| CC-O3 | Is a franchisee its own Business, or a company inside the franchisor's Business? | Its own Business, joined by a brand link (CC41) |
| CC-O4 | Transfer price between your own companies: cost, cost plus a %, or a list price | Cost, until the tax adviser answers T18 on fair market value |
| CC-O5 | May a branch manager see the league table? | Own rank and the group median only |
| CC-O6 | Delivery cost: added to the cost of the stock moved, or kept as a central cost (W4 §7.4 rule 6) | Kept as a central cost |
| CC-O7 | When central stock is short, who goes without? | In proportion to what each branch asked for |
| CC-O8 | The like-for-like rule: 52 weeks open, matched weekdays | As written in CC25 |
| CC-O9 | The address: one address for everyone, or each chain's own domain too | One address with the Business in the path; own domains later |

## Still unverified

No signed-in multi-branch system was seen; every vendor fact is from public help pages (W4 §15). The like-for-like rule is our own. Uganda: no VAT group registration, fair market value between associates, and "a branch and its head office are one person" are all [2H] and the VAT Act was not opened (W4 §15); whether EFRIS's system-to-system link carries stock transfers is [2H] only (GC §2.8); adviser questions T1, T2 and T18 are unanswered. Franchise law in Uganda (price fixing, data sharing) was not researched. The press figures for the Kampala chain are undated. The built franchise and franchise-analytics modules were read for size and routes only, and were never run (D1); CC-B1's map may change what is kept. The drawings have not passed: two fresh reviews scored them 6.0 to 7.5, then 8.0 to 8.5 after a redraw, against a pass mark of 9 of 10 (`design/LOOK_REVIEW_1.md`, `LOOK_REVIEW_2.md`); they use sample branch names that differ from this document's. The cross-branch approval break is known from a project note, not from a test. Prompt counts are estimates.
