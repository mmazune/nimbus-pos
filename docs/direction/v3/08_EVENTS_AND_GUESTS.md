# 08 Events and guests

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Written 26 Dec 2026 for direction v3. Nothing here is built. Marks: [V] seen, [2H] second-hand, [PK] from memory, [P] proposal, UNKNOWN. Three flags run all through: **[5V]** = reasoned, not observed; the five venue interviews settle it (GD §14, W10 §11). **[TAX]** = waits for the tax adviser (T-numbers are in GC §12.1). **[LAW]** = waits for the Ugandan lawyer (O12; L-numbers are in GC §12.2).

## In short
1. **One event record carries everything.** Every sale, ticket, deposit, stock movement and cost takes the event's id from the station, the section and the time, never from a choice staff make (V3-19). That one tag answers "how many tickets were sold, most sold alcohol, most sold food".
2. **The door is built inside the app**, because the door is where event money leaks: cash and mobile-money sales, the guest list, complimentary admissions and a scan that works with no internet. Tickets sold elsewhere come in as a file. Heads are people admitted, not tickets sold.
3. **An event closes only when three reconciliations balance or are explained**: the door, tickets against money, and stock. The first report has 25 numbers; the full hundred are in W10 §3.
4. **The sponsor gets its own brands in full and the rest of each category as one total.** It never gets named rivals, guests, staff or cost prices. The owner approves each report and the exact copy sent is stored. This is the first data product (O9).
5. **A tab with no card behind it needs another guarantee.** There are five: money up front, a ceiling, a house account, a paid package, a prepaid balance. Only a tab that holds money or a named debtor may be carried past day close.
6. **Money held for guests is never sales.** Deposits, vouchers and credit balances sit on one append-only ledger and show as "Held for guests" on the owner's money screens.
7. **Guests are known by the least data that works**: a nickname and, if they agree, a phone number. Loyalty is points by phone number with fraud controls from the first version. Loyalty, vouchers and the receipting of deposits wait for the lawyer and the tax adviser; tab defaults wait for five venue interviews.

**Evidence:** W10 (events, door, sponsor report); GD (tabs, credit, held-for-guests ledger, guest record, loyalty, feedback, delivery); GC §2.9, §2.10, §3.3, §4.1, §11, §12 (tax and law); W11 schemes 46 to 48, 112, 118; GE §1.1, §2, §4 (assets, tokens, special personal data); W7 §3 (sponsor report as a data product); D1 §2.9, §5.5 to §5.8 (code); GG §2 rows 6, 7, 10, 14, 23, 32 to 34, 39, 46, grids 2 and 10, §4 scenarios 6, 18, 20, 22, 34, 43, 91 to 93.

## What Moses asked
| Id | His words (short) | Answered in |
|---|---|---|
| G1 | "we are trying to connect very many systems, ticketing, reservations" | A5 (door and file import), A12 (reservations), the connection table |
| G2 | "an event called [brunch]… how many tickets were sold… statistics for that particular event… most sold alcohol, most sold food… they partner with a gin… What information they'll need from that event. A barbecue event… a wine event" | A9 (numbers 1, 11, 12), A10 (sponsor report), A11 (themed and recurring events) |

## What exists today
| Thing | State | Where | What it means here |
|---|---|---|---|
| Event models `Event`, `EventTicketClass`, `EventBooking`, `EventTicket`, `EventCheckIn`, `EventAuditLog`; an Event Manager role | Built, no screens | `modules/events`, 2,172 lines, 17 routes, 12 `pos:event:*` keys, tests pass [V D1 §5.2, §5.6] | Lay the design on these six; add only what is missing (GG §2 row 33). Event `portalKey` and ticket `qrToken` must be 128 random bits, stored hashed (GE T62) |
| Quick-sale engine | Built, reviewed twice | `modules/quick-sale`, 1,444 lines, `POST /api/quick-sale`, `Order.clientSaleId` unique, `tillCode` [V D1 §2.9; GB §2] | Becomes the door and event-bar path. The Event Till as a product stays cancelled (GG §2 row 32) |
| Event id, covers, guest link, order type on a sale | Missing | `Order` has no `eventId`, no covers column, no customer field [V D1 §5.6, §5.7] | "Most sold alcohol at this event" cannot be answered today. Covers come in P2 (V3-7) |
| Event and reservation reports | Half-built | `EVENT_SUMMARY`, `EVENT_BOOKINGS`, `EVENT_CHECKINS`, reservation deposits and no-shows live only in the old `reports` module [V D1 §3.2] | Port them before that module is removed (P1, K4) |
| Public events and booking holds | Built, no screen | `PublicEvent`, `EventBookingHold`, `PendingPaymentIntent`; `modules/public-commerce`, 2,050 lines [V D1 §2.3, §5.6] | Parked, not deleted. Selling tickets online is owner decision EG-O6 |
| Reservations | Built, on screen | `modules/reservations`, 2,270 lines, 13 routes; `Reservation`, `ReservationDeposit`; `screens/reservations`, 915 lines; UTC days until T15 [V D1 §5.6] | Deposits move to the held-for-guests ledger; no-show rules are added |
| Tabs for standing guests | Built | A Tabs area on the Floor (ruling R11) [V D1 §7.1] | No guarantee field yet |
| House accounts | Half-built | `CustomerAccount` (credit limit, open balance), `Invoice`, `ArReceipt`, `ArCreditNote`; `accounts-receivable`, 2,450 lines; joined to nothing at the till [V D1 §5.7, §5.8] | Extend it. No second debtor record |
| Guest record and loyalty | Missing | No `Customer` model; names and phones are free text on `Reservation`, `EventBooking`, `EventTicket` [V D1 §5.7] | A new `Guest` record. The free text is personal data already (GE §1.1 asset A5) |
| Feedback by QR | Built, parked | `modules/feedback`, 1,403 lines, 12 routes, a public endpoint, no screen [V D1 §2.3] | Revive, do not rebuild (GD §7; D1 proposed parking it). Whether an old QR code is live: UNKNOWN |
| Event store and sponsor stock; held-for-guests ledger, vouchers, delivery orders from an aggregator | Missing | Store kinds MAIN, SECONDARY, POINT; no "belongs to" on a movement; `ON_THE_HOUSE` and `STAFF_MEAL` movement types exist [V D1 §5.5]; nothing for the other four | An event store is a point store with an event id and an end date (GG §2 row 34). The rest is new |

## The design, part A: events
### A1. Records (field names only)
| Record | Built or new | Fields | Links to |
|---|---|---|---|
| `EventSeries` | New | name, template (sessions, sections, ticket types, menu, stations, stock list, cost lines), standingSponsorDealId | Branch |
| `Event` | Built, extended | seriesId, edition, typeTags, date, businessDay, state, capacity, doorMode (VENUE, PROMOTER, SHARED), wetWeatherPlan, refundPolicy, exclusivityLevel, conditionTags, reviewNote | Branch, business day, day close |
| `EventSession`, `EventSection`, `EventStation` | New | name, startsAt, endsAt, pricingMode (TICKETED, BOTTOMLESS, PAY_AS_YOU_GO) · sectionId, capacity, blockedFromBooking · stationId, eventStoreId, tillCodes | Price list, floor plan, stores, tills |
| `EventTicketClass` (ticket type) | Built, extended | class, priceInclVat, cap, doorAllocation, saleWindow, coversAdmitted, inclusions, channel, reEntryAllowed | Menu item for a door sale |
| `EventTicket`, `ImportBatch` | Built, extended · new | classId, codeHash, signature, source, orderRef, pricePaid, tender, tenderRef, state, importBatchId · platform, fileHash, columnMapping, countNew, countChanged, countCancelled, importedBy | Payment, quick-sale engine |
| `GuestListEntry` | New | eventId, listName, listOwnerId, plusOneCap, plusOnesUsed, state | Admission |
| `EventCheckIn` (an **admission**) | Built, extended | eventId, at, gate, deviceId, staffId, method (SCAN, DOOR_SALE, LIST, COMP, TABLE, CREW, MANUAL), ticketId or listEntryId, covers, direction (IN, PASS_OUT, RE_ENTRY), duplicateOf, overrideBy | Ticket, wristband count |
| `Package`, `EventBooking` | New · built, extended | tableOrArea, coversIncluded, itemsIncluded, minimumSpend, depositAmount, arrivalCutOff, noShowRule · reservationId, packageId, state, policySnapshot, orderId | Reservation, bill, ledger |
| `SponsorDeal` | New | sponsorName, itemIds, exclusivity, cashAmount, invoiceId, priceSupportPerUnit, freeIssueLines (item, quantity, purpose), deliverables, agreedMeasures, consentRecord, reportRecipients, state | Catalogue, stock ledger, invoice |
| `SponsorReport`, `EventCount` | New | dealId, version, blocksIncluded, payloadAsSent, sentTo, sentAt, approvedBy, replacesVersion · kind (CLICKER, DOOR_CASH, TILL_CASH, STOCK_RETURN), value, countedBy, signedBy | Audit log, day close |
| Fields on records that exist | Extended | `Order.eventId`; order line `sessionId`, `packageLine`, `sponsorDealId`; `StockMovement.eventId`, `belongsTo`, `issuePurpose`; payment, expense line and `Request`: `eventId` | Everything |

Not added, by ruling: W10's `Entry` (it is the built `EventCheckIn`, called an admission, because "entry" already means a recorded action, GG §2 row 7); W10's `Deposit` (deposits are rows on the one held-for-guests ledger, B4); W10's `EventCost` (an event cost is an expense-ledger line from `05` with an event id, a budget row and the withholding split).

### A2. States, and who moves each (W10 §2.1 to §2.4, all [P])
| Event state | What is true | Who moves it on | Gate to the next |
|---|---|---|---|
| DRAFT | Name, date, sessions, sections, capacity, ticket types, menu and costs being entered; nothing public. W10's IDEA is a draft with only a name and a date | Event Manager | Budget lines and break-even entered |
| PLANNED | Budget approved, sponsor terms captured, permits listed with due dates | Owner, on the owner's own phone (V3-12; W10 wrote "by PIN") | A ticket type or "free entry" chosen |
| ON SALE | Tickets, tables and packages can be sold; deposits taken; sales pace tracked | Event Manager | Staff and stations assigned; event-stock Request raised |
| READY | Stock received at event stores; door devices hold the ticket list; floats issued | Store keeper and door lead | Checklist done: stock, floats, list loaded with its time shown, event prices live, printers tested, sponsor stock counted, permits ticked, wristbands counted out, generator fuel, clicker with security (W10 §2.4) |
| LIVE | Doors open; sales at event stations carry the tag; admissions counted | Door lead taps Open doors | Manager taps Last orders, then End event |
| ENDED | No new sales on the tag | Manager | No open bills, tabs or tables |
| COUNTING | Stock counted back; door and till cash counted | Store keeper, cashier | All counts entered and signed |
| RECONCILED | The three reconciliations (A8) balance, or each gap has a reason or an approval | Accountant or manager | Nothing unexplained |
| CLOSED | Locked. Later corrections are new dated adjustments (V3-10) | Owner or accountant, second person (`event:settle`) | Event report made |
| REPORTED | Sponsor report sent; promoter, artists and platform settled | Event Manager | Sponsor's acknowledgement, or 14 days |
| POSTPONED · CANCELLED | New date and tickets stay valid · the refund run starts | Owner | Issued stock returns by count; deposits are carried or refunded by the stored policy |

The built `Event.status` runs DRAFT to COMPLETED [V D1 §5.6]: extend that list, do not add a second. Smaller records: **ticket** HELD (15 minutes while paying) → PAID → SENT → ADMITTED → OUT → RE-ADMITTED, ends NO-SHOW, VOID, REFUNDED, TRANSFERRED · **booking** ENQUIRY → HELD (awaiting deposit, with expiry) → CONFIRMED → ARRIVED → SEATED → SETTLED, ends EXPIRED, CANCELLED-REFUNDED, CANCELLED-FORFEITED, NO-SHOW-RELEASED · **sponsor deal** PROPOSED → AGREED → STOCK RECEIVED → LIVE → REPORT DRAFT → REPORT SENT → SETTLED.

### A3. Automatic tagging (decision V3-19)
- **EG-1.** An event sale is a normal sale with tags. There is no second sales engine. Door and event-bar sales use the quick-sale engine with its unique sale id, so a replay never posts twice [V D1 §2.9].
- **EG-2.** At Send, an order takes the event's id when its station is an event station, or its section is an event section, and the time is between Open doors and End event. The tag is frozen with price and cost (V3-7). Staff never pick an event. Sections outside the event trade as normal with no tag; the day report shows "event" and "regular trade" side by side.
- **EG-3.** The same id is copied to every payment, every stock movement the sale causes, every ticket, admission, deposit row, Request and cost line. Each order line also takes its session from its time.
- **EG-4.** One order has one event. With two events in a day, a hand-over time ends the first on each station. A bill still open stays on the first until settled; stock is counted at hand-over or passed on as the second event's opening issue.
- **EG-5.** An event keeps the business day it started in, even past the cut-off hour (default 04:00, V3-5; W10's example used 05:00). A sale is never moved to another day. The next day cannot open on the event's stations until End event.
- **EG-6.** A wrong tag is changed only with `event:tag:correct`, a reason and a second person. After CLOSED it is an adjustment marked "changed after close" (V3-10). **EG-7.** An event not yet CLOSED is a day-close gate (it joins the one list that `04` owns, V3-37). Closing the day over it needs `day:close:force` and a second person, and the event keeps its own open count (GG §2 row 14; W10 proposed the owner alone).

### A4. Ticket types, packages, sessions (W10 §2.2, §6)
| Thing | What it holds | Rule |
|---|---|---|
| Ticket type | Class (early bird, advance, gate, VIP, table cover, complimentary, guest list, crew), price with VAT, cap, sale window, covers admitted, what is included, channel, re-entry yes or no | One capacity counter across all channels. Door sales draw on a door allocation. Going past capacity needs a manager and shows in the report. At 100 % the door turns to "one in, one out" |
| Package | A table or area, covers included, items included (bottles, platters), minimum spend, deposit, arrival cut-off, no-show rule | Public Kampala examples: UGX 300,000 for a table of 5 with two sponsor bottles; UGX 500,000 with food [V W10 §1.5]. Items join the bill at arrival at the package price. The table shows "UGX 420,000 of 600,000". A shortfall is its own bill line at settlement |
| Session | Name, start, end, pricing mode | One day can hold two: bottomless 11:00 to 16:00 at UGX 250,000 a head [V W10 §1.5], then pay as you go. Bottomless items ring at zero against the package so use per head is known; after the window normal prices return by themselves |
| Event price list | Prices for event stations in event hours | It overlays the normal list and falls away by itself. An item not on it keeps its normal price |
| Included voucher | A welcome drink or meal that comes with a ticket | Redeemed as a zero-price line tied to the ticket. Part of the ticket price counts as food and drink at an agreed value [TAX T8, T11] |

### A5. The door, built inside, and the file import
| Way in | Record made | Proof of money | With no internet |
|---|---|---|---|
| Scan a ticket (ours or imported) | Admission, method SCAN | Paid when sold | The device checks its own loaded list and marks the code used, in under a second |
| Door sale, cash | Quick-sale order, ticket, admission | Cash in the door till; a counted drop to the safe every hour | Queued on the device with its unique sale id |
| Door sale, mobile money | Same | The money seen on the venue's own line and the transaction id typed; a reused id is refused (V3-15) | Waits as pending; no admission until confirmed |
| Guest list | Admission, method LIST, plus-ones used | None | The list is on the device |
| Complimentary | Numbered ticket of class complimentary, approver named | None; face value given up is reported by approver | Within the approver's cap |
| Table or package arrival | Admission, method TABLE, covers | Deposit row on the ledger | The booking list is on the device |
| Crew and artists | Admission, method CREW | None | Counted apart, never in heads |
| Pass-out and re-entry | Admission with a direction | None | The wristband is the pass; not a new head |

- **EG-8.** No admission without a record; no wristband without an admission. Heads are distinct people admitted. A second, independent count (a hand clicker or a second device) is entered at close; a gap above 2 % [P] must be explained.
- **EG-9.** Nobody is admitted on a mobile-money claim. A guest's SMS or screenshot is never proof, and money sent to a personal number is not a payment [2H W10 §5.4]. A pending door sale lapses after 10 minutes [P]. V3-25 lets a bill close on a claim up to the owner's ceiling (default UGX 500,000 a bill); a door admission or a deposit may never rest on a claim alone.
- **EG-10. Offline scan.** Each door device loads the full list before doors and shows "List loaded 17:42, 1,284 tickets". Our own tickets carry a signed code, so a device can prove one is genuine offline. It cannot know a code was used on another device, so until a venue hub exists (P11) each gate takes its own ticket types. When the network returns the earliest scan stands and later ones are listed as duplicates with device and person. Nothing is deleted (W10 §5.3).
- **EG-11.** A ticket sold after the list was loaded is admitted by "verify by order number" with the door lead's PIN on the spot (a small act under V3-12), logged and checked at sync. If a device dies, the fallback is a printed list of the last four characters of each code; paper admissions are keyed afterwards as MANUAL with the door lead's name.
- **EG-12. File import.** The venue sells on any platform or by hand, loads the list (CSV or Excel) before doors and the final statement after. Keep the file as received with its hash; save the column mapping once per platform; refuse a file whose date does not match; show "N new, N changed, N cancelled" before applying; a second import updates and never duplicates; door devices hold the code, not the buyer's contact (W10 §5.2). W10 also proposed a live link to one platform and, later, our own online sale; V3-19 keeps to the door inside and files in. The one platform seen with an interface calls it "a limited subset", its door app lists no Ugandan payment method [V W10 §1.4], and its Uganda fees are UNKNOWN.

| Door fraud | Seen | Control |
|---|---|---|
| Cash taken, no ticket issued | Any cash door (W10 §5.4) | EG-8, hourly counted drops, door cash reconciled per person |
| Fake, copied or screenshot tickets | Kampala concerts [V W10 §5.4] | Only codes on the list admit; first scan wins and the refusal shows when and where |
| Complimentary tickets copied or resold; guest list padded | About half of 1,500 guests at one Kampala concert held non-genuine tickets [2H W10 §5.4] | Numbered, capped per approver, own class on scan, listed by approver; plus-one cap; the list locks at a set time |
| Deposit or ticket paid to a staff member's number | W11 scheme 118 [P] | The confirmation names the one valid paying number; a booking stays HELD until money is on the venue's line |
| An outside organiser's staff on a full manager sign-in | The Event Till's open point [V W10 §1.8] | The Event Organiser role (A6) |

### A6. Roles, and the one-event Event Organiser
| Role | What it is | Can do |
|---|---|---|
| Event Manager | Built role template [V D1 §5.2]. W10 proposed a permission set; GG §2 row 23 keeps the template | Creates events, tickets, packages, sponsor deals; drafts the sponsor report |
| Door staff · Host | New templates (GG §2 row 23) | Scan, sell, tick the list, no overrides · bookings, arrivals, minimum-spend view |
| Door lead | A temporary grant on a supervisor for one event, ending at CLOSED (V3-8) | Opens doors, approves door overrides, records drops and the clicker count |
| **Event Organiser (outside)** | New template. A user of the Business whose scope is one event id, ending 14 days after CLOSED [P]. `04` part 1 lists "one event" among the scope kinds for this role | Sees that event only: heads, ticket and door totals, the settlement statement. No menu, staff, pay, books, other events or guest contacts. Grants nothing |
| Everyone else | Existing roles; a sponsor contact and a promoter have no sign-in in the first version | Manager runs the day and ends the event; store keeper issues and counts; accountant reconciles and settles; owner approves the budget, over-capacity, a close with gaps and what the sponsor sees. The sponsor contact receives the approved report as a file; a promoter receives a statement by ticket id |

### A7. Event stock, through the one Request record
- **EG-13.** Event stock is a Request of type "event stock" (V3-11; W6 §3.1 type 8). The part held in the stores is issued to the event store; the part to be bought becomes a purchase charged to the event's budget. States: Asked → Approved → Issued → Received at station → Topped up → Return counted → Variance posted.
- **EG-14.** An event store is a point store with an event id and an end date, one for each station (GG §2 row 34). Top-ups in the night are Transfers (V3-13). A pop-up bar borrowing from the main bar is a two-tap transfer: the sender picks, the receiver confirms.
- **EG-15.** Every movement says who the stock **belongs to**: the Business, a sponsor, or a supplier on consignment. Sponsor stock is received at nil cost with a purpose (sampling, welcome drink, for sale, prizes) and never moves the venue's average cost. Stock marked sampling rings only as a zero-price sample.
- **EG-16.** After End event each event store is counted back: whole units, opened bottles in tenths, kegs by weight. Sealed cases may return by case count that night; opened stock is counted before the next trading day. The event cannot reach CLOSED until every event store is empty. If the count is not signed 24 hours after End event the owner is told and the stores stay locked [P] (GG grid 10 had no rule).

### A8. The three reconciliations (W10 §2.5)
| Reconciliation | What must balance | Usual cause of a gap |
|---|---|---|
| Door | Heads = scans + list admits + door sales + complimentary + table covers. Door cash counted = cash sales − refunds. Door mobile money = sum of confirmed ids. Clicker ≈ heads within 2 % | Cash with no record; duplicates waved through; gate left open |
| Tickets and money | For each type: issued = sold + complimentary + unsold. Sold outside = the platform's final list. Due from the platform = gross − fees − refunds; received = payout. One platform leaves door sales off its statement [V W10 §1.4] | Fees not known up front; late refunds; tickets sold for cash and not declared |
| Stock | For each item and event store: issued + top-ups − returned = used. Used − (sold × recipe) − comps − recorded waste − sponsor samples = variance | Free pours; breakage not recorded; stock moved between bars with no transfer; sponsor stock mixed with the venue's |

### A9. The event report: the 25 numbers of the first version
Sales are net sales before VAT (V3-3; the label on screens is "net sales ex VAT") and every number opens its rows (V3-6). The first screen shows seven: heads, ticket revenue, net sales, spend per head, sponsor share, stock variance, event profit. If the door was not run on Nimbus, heads fall back to the platform's check-in list, then the clicker, then covers, and the report says which. The choice of 25 from W10's hundred is [P]. Left for later versions, all specified in W10 §3: sales pace, sell-through, scans refused by reason, bottles against serves, items that sold out, service speed, promoter results, budget against actual, tax summary, cash position, day-after effect, incidents. Number 24 needs the expense ledger of P6; until then the report shows gross margin and says "costs not yet entered".

| No. | Number | How it is worked out | W10 §3 no. |
|---|---|---|---|
| 1 | **Tickets sold**, by type, count and value | Paid tickets only | 3 |
| 2 | Ticket revenue before VAT; platform fees; due from the platform | Gross ÷ 1.18; fees from the statement | 4 |
| 3 | Ticket and door sales by channel and tender | Platform, door cash, door MTN, door Airtel, card, corporate invoice | 5, 10 |
| 4 | Heads, total and by ticket type | Distinct people admitted | 8 |
| 5 | Show rate and no-shows | Admitted pre-sold ÷ pre-sold | 9 |
| 6 | Complimentary and guest-list admits | Count and face value, by approver | 11 |
| 7 | Arrivals by half-hour, and the peak | Admission times | 12 |
| 8 | Door reconciliation result | A8: gap in heads and in shillings; clicker against heads | 17, 18 |
| 9 | Net sales before VAT, VAT, service charge | Sum of tagged bills | 20 |
| 10 | Sales by section | The "who made it" section (V3-4): bar, kitchen, other | 21 |
| 11 | **Most sold alcohol**: top 10 drinks by quantity, with value and share | Tagged lines, drinks | 24 |
| 12 | **Most sold food**: top 10 dishes by quantity, with value and share | Tagged lines, food | 24 |
| 13 | Sales by hour | Line times | 26 |
| 14 | Sales by station | Main bar, each pop-up, grill, floor | 27 |
| 15 | Tender mix | Cash, MTN, Airtel, card, voucher, deposit applied, house account | 31 |
| 16 | Voids, discounts and comps | Count and value by person, reason and approver | 37, 65 |
| 17 | Sponsor's brands: volume and value | Bottles, serves, litres (spirit in cocktails included); net sales | 42, 43 |
| 18 | Sponsor's share of its category | By volume and value against all other brands | 44 |
| 19 | Sponsor free stock | Received, sampled, poured as welcome drinks, sold, returned, unaccounted | 49 |
| 20 | Deposits | Received by tender, applied, forfeited, refunded, still held | 55 |
| 21 | Minimum spend against actual, by table | Shortfall charged; overspend | 56 |
| 22 | Spend per head | Net event sales ÷ heads; and with net ticket revenue added | 61, 62 |
| 23 | Stock variance | Actual − expected, in units, cost and per cent, by item and station | 74 |
| 24 | Event profit, with and without sponsor money | Revenue − cost of goods − talent (with 6 % or 15 % withholding held) − production − people − permits − marketing − selling costs | 79 to 88 |
| 25 | Against the last edition and a normal day | Heads, sales, spend per head, profit; uplift on the average of the last four same weekdays with no event or holiday; profit above a normal day | 93, 95, 96 |

### A10. The sponsor report (W10 §4)
| The brand receives | Contents |
|---|---|
| Event facts and audience in total | Name, edition, date, hours, venue, capacity, heads, weather; heads by arrival hour and by ticket type. No names, no numbers |
| Its own volumes | For each sponsor item: bottles, serves, litres; split by bottle, single serve and cocktail; each featured serve. The price block (net value, average selling price) is off until the lawyer answers the resale-price question (V3-34; `06` B9 question 7) |
| Share, uplift and rate of sale | Its share of the category by volume (by value only when the price block is on), "all other brands" as one line, its rank as a number only; against the venue's normal same weekday and the last edition; serves per hour and per 100 heads |
| Free stock, offers and price support | Received, sampled, sold, returned, unaccounted, signed by the store keeper; welcome drinks poured against heads; units sold at the agreed price × the support for each unit |
| Availability and deliverables | Minutes out of stock by item; each promise marked delivered or not delivered, with photos |

| The brand never receives | When it could |
|---|---|
| Named competitors' sales or prices; other sponsors' terms; staff names; raw bills or line exports | Never in this report |
| Any share where fewer than 3 other brands sold in the category | The sponsor's own volume only (GG §2 row 46 keeps this beside the 5-venue rule of V3-18) |
| Guest names, phone numbers, bills by person | Only guests who ticked a separate opt-in naming that brand; even then the venue sends the brand's offer itself (EG-43) |
| Cost prices, margins, the venue's total revenue | The owner's switch for each report, off by default |

- **EG-17.** The report is generated, previewed, approved by the owner (`event:report:share`; second person always, except an Owner acting alone, which is marked "owner acted alone", V3-31) and stored exactly as sent. A correction is a new version naming the one it replaces; both are kept. Timing: a one-page snapshot the next morning, the full report within 7 days (trade norm one to two weeks [V W10 §1.6]). **EG-18.** Nimbus staff read a sponsor report only when the venue has switched on "Nimbus prepares sponsor reports" or granted time-boxed access (V3-23). Each read shows on the venue's access page.

| Consent | Wording (short; full text in W10 §4.3) [LAW] | Recorded as |
|---|---|---|
| Venue and sponsor | "The report covers the Sponsor's own products in full and the rest of each category in total only. It contains no information that identifies a guest or a member of staff, and no other supplier's sales by name." | A clause in the sponsorship agreement; `SponsorDeal.consentRecord` |
| Venue and Nimbus | "Nimbus sends the report only to the people you name, only after you approve it, and keeps a copy of exactly what was sent." | A switch for each Business; an owner-only act (O5) |
| Guest, plain notice | "We count entries and sales at this event. We share totals with our event partners. We never share your name, number or what you bought." | On the ticket and at the door; no tick box |
| Guest, only if the brand wants contacts | "Yes, [Brand] may contact me about offers and events. I can stop this at any time by replying STOP." | A separate box, unticked; event id, wording version, time, channel. A guest who does not tick is admitted on the same terms |

### A11. Recurring events, and comparing editions
- **EG-19.** A series ("Sunday Brunch") holds the template. New edition copies it to a date; each edition is its own event with its own numbers and a "what was different" note (new DJ, new price, new sponsor). The Series screen has a row for each edition: date, heads, ticket revenue, net sales, spend per head, sponsor, sponsor share, variance, profit, weather; a trend for heads and profit; best, worst, average. Editions with rain or a public holiday are marked, not hidden.
- **EG-20.** Themed days with no tickets (ladies' night, wine tasting, barbecue, live band, match screening) are events too: a tag, a time window, sections, an offer, a cost. Heads come from the clicker or covers, and the same report works with the ticket block empty. A wine tasting reports bottles opened against pours sold; a barbecue reports meat issued by weight against portions sold. **EG-21.** "Normal day" baselines leave out event days, holidays and their eves, using the day-flag calendar of P2. Uganda's holiday dates in W10 §7 are [PK] and must be checked against the Public Holidays Act.

### A12. Reservations with deposits and no-shows
- **EG-22.** One reservation record. With an event id it follows the event's price list, cut-off and deposit policy; with none, the venue's. A section or table cannot be sold to an event and to normal bookings for the same hours.
- **EG-23.** A deposit is set by rule (fixed for a table, for each cover, or a per cent of minimum spend), asked with an expiry, and recorded only when money arrives, with tender and transaction id. It is a row on the held-for-guests ledger, shows on the bill as a credit and is applied in one tap when the party is seated. It follows the booking, not the table. **EG-24.** The policy in force is stored on the booking when it is made and printed on the confirmation: for example full refund until 7 days before, half until 2 days before, none after, or credit to the next edition.
- **EG-25. No-shows.** At the arrival cut-off (for example 90 minutes after the session starts) the host is asked: call, hold 15 more minutes, or release. Release frees the table and sets the deposit to forfeited or refundable by the stored policy; a manager confirms a forfeit. One vendor reports no-shows of 0.9 % with prepayment and 1.7 % with deposits [2H W10 §0 item 4]. A booking links to a guest record only when the guest agreed to be remembered; the host then sees "2 no-shows in 6 months" and a suggestion to ask for a deposit, and a person decides (the Act's s.27 [V GD §1.8]).
- **EG-26.** How a deposit, a forfeit and an advance ticket are receipted in EFRIS is UNKNOWN [TAX T8, T11]; a deposit is a tax point in general VAT law [2H GC §2.9]. An event organiser above UGX 10 million a year owes an EFRIS document for each ticket sale, whatever the VAT status [V GC §2.10]. Private-hire quotes and function sheets (W10 §6) are not in P8.

## The design, part B: guests
Records (GD §13.1, [P]): `Order` gains guestId, covers, orderType, guaranteeType, guaranteeRef, tabLabel · `CustomerAccount` (built) gains type, state, grantedBy, secondFactor, statementChannel, priceListId · `AccountSigner` (accountId, name, from, to) · `AccountCharge` (accountId, orderId, amount, signerId, factorUsed, disputedAt, disputeOutcome) · `CompAllowance` · `LiabilityEntry` · `Voucher` (code, kind, faceValue, expiresAt, soldOrderId, state) · `Guest`, `GuestConsent`, `GuestAllergy`, `GuestReadLog`, `DataRequest` · `LoyaltyAccount`, `LoyaltyEntry`, `LoyaltyRule` · `Feedback`, `Complaint` · `AggregatorOrder`, `AggregatorPayout` · `MessageSend`. States (GD §13.2): tab OPEN → BILL_PRINTED → PAID, or CARRIED, MOVED_TO_ACCOUNT, WALKED_OUT (manager) · deposit AWAITING_CONFIRMATION → HELD → PART_DRAWN → CLOSED · house account REQUESTED → OPEN → LOCKED → OPEN, then CLOSED or WRITTEN_OFF (owner) · charge POSTED → DISPUTED → UPHELD or REJECTED, or PAID · voucher INACTIVE → ACTIVE → PART_USED → USED, or EXPIRED, VOIDED · guest ACTIVE → LAPSED → ANONYMISED · loyalty account ACTIVE → FROZEN → ACTIVE or CLOSED.
### B1. Covered tabs (GD §2, all [P])
| Guarantee | Backed by, and who it suits | Open | Top-up, and at 80 % | Close | Walked out on | Reconciled by | With no internet |
|---|---|---|---|---|---|---|---|
| Deposit | Cash or mobile money before the first drink; strangers, busy nights, events | Cashier or bartender: label, amount, tender, reference; a numbered token, no personal data | Any time, any tender, each its own receipt; amber, guest told what is left | Bill drawn from the deposit; the rest refunded in the same tender | No loss; the unclaimed rest stays on the ledger | Deposits in = drawn + refunded + still held, for each till and day | Cash yes; mobile money waits for confirmation |
| Limit | A ceiling in UGX and a named approver; seated regulars | Waiter or bartender to the role's ceiling; above it a supervisor | Raised by a second person with a reason; at 100 % new lines are blocked | Paid like any bill | A loss up to the ceiling, which is why ceilings are small | Tab exposure; walk-outs by opener and approver | Yes |
| House account | A known debtor with a credit limit (B2) | Whoever holds `pay:on_account` picks the account; the system checks limit and lock | Not topped up; at 100 % blocked unless the grantor overrides | Charged to the account with a second factor | Not a walk-out: a debt with a name | Statement and ageing | Against a cached limit, capped |
| Package | A package paid in full or by deposit (A4) | Host or supervisor from a booking or at the door | Spend above the package is a normal bill; shows "UGX X still to spend" | Shortfall line if under the minimum; extras paid | No loss if prepaid; otherwise spend above the deposit | Package sold against served against shortfall | Yes |
| Prepaid balance | A voucher or balance already bought (B5) | Scan the code | Top-up at the till; shows what is left | Balance reduced; the rest stays or is refunded by policy | No loss | Loaded = spent + refunded + outstanding | Only against a cached balance, capped |

- **EG-27.** One tab record: an order with no table, a label, an optional guest and one `guaranteeType` (NONE, DEPOSIT, LIMIT, HOUSE_ACCOUNT, PACKAGE, BALANCE). A tab can move to a table and back and keep its guarantee. Defaults, all settings, all [P] [5V]: tabs need a guarantee after 21:00 and always above UGX 50,000 unpaid; ceilings waiter 50,000, bartender 100,000, supervisor 300,000, manager 1,000,000; serving cap of UGX 30,000 while a mobile-money deposit is unconfirmed; a cash refund above UGX 50,000 needs a supervisor (GD §13.5). The foreign answer, a card hold, lasts 24 hours and does not work offline even there [V GD §0 item 1].
- **EG-28.** A mobile-money deposit is not held until the money is seen. Until then the tab serves only to the small cap. A refund goes back in the tender it came in, and by mobile money only to the paying number. An unclaimed rest stays on the ledger by age and is released to income after 30 days [P] [LAW].
- **EG-29. Day close.** Every open tab is paid, carried, moved to a house account, or closed as a walk-out. Only deposit, house-account, package and balance tabs may be carried; a limit tab may not (V3-2 counts a limit as cover; GD §2.2 bars the carry). A walk-out is closed by a manager with a reason, posts as a loss at cost with the menu value as a memo, and is reported by who opened the tab and who approved its ceiling. The system never takes it from wages: the Employment Act's list of permitted deductions does not include it [V GD §1.8] (O14). A known guest's walk-out becomes a Recovery house account. Tips on an unpaid tab are paid when the bill is paid.

### B2. House accounts: limits, statements, ageing (GD §3, all [P] unless marked)
| Type | Who | Price | Settled | Special rule |
|---|---|---|---|---|
| Corporate | A company with a dated list of signers | Menu price or an agreed list | Monthly invoice with the buyer's TIN | A designated agent may pay net of 6 % above UGX 1,000,000; the amount held is a tax credit with its certificate number, not a short payment [V GC §11 row 13] |
| Regular | A named person who pays monthly | Menu price | Monthly statement | Credit limit; locked at 30 days overdue |
| Staff | An employee | Staff price list | Cash at month end | Limit 25 % of monthly pay [P GD §13.5]; not usable on shift for guests; never earns points; payroll deduction only with a signed agreement and the lawyer's view [LAW] |
| Owner and directors | Named people | Full menu price | Paid, or charged to the director's account in the books, monthly | No "free" button (B3) |
| Recovery | A known guest who left without paying | Menu price | Chased | Opened only by a manager; reported apart |

- **EG-30. Who grants.** Nobody grants more than they hold (V3-8). A cashier charges an open account within its limit. A supervisor may override for one bill with a reason. A manager opens Regular and Staff accounts up to the manager's own ceiling. The owner opens Corporate accounts and anything above, and alone writes off. The grantor's name stays on the account for life.
- **EG-31. Charging.** Pay → House account → search by name or number. The cashier sees only the name, "Within limit" or "Over by UGX X", and Open or Locked; never the balance, which is special personal data [V GE §4.2]. A second factor is required: the holder's account PIN, a one-time code to the phone on file, or a signed slip (the offline fallback). Part to the account and part in cash is allowed. The sale counts on the day served.
- **EG-32. Statements and ageing.** A statement on the 1st of each month: date, bill number, branch, amount, signer; items only if the holder asks. Ageing bands: current, 1 to 30, 31 to 60, 61 to 90, over 90 days, by account, type and grantor. Steps: reminder at 7 days overdue, lock at 30, manager's task at 45, owner's decision at 90. No interest and no late fee. A disputed line stays in the balance but leaves the overdue count for 14 days; it ends as a credit note through EFRIS or a rejection with the slip and PIN log shown. Every reminder is logged: that log is the "reasonable steps" the tax rules ask before a bad debt is deductible [V GD §1.8]. Kampala's known tab loss is credit to big spenders: one owed a bar Shs 168 million [V GD §0 item 2].
- **EG-33.** One house account and one limit across the Business; each charge records its branch and legal entity, and statements are issued by legal entity [P, from W4 §12 row 19]. A write-off needs a reason from a list, keeps the debt record, and shows on "write-offs by grantor". Money that arrives later is "recovered".

### B3. Directors' and staff consumption, and treats
- **EG-34.** Nobody is free. A director's drink is a sale at full menu price on a named house account; the owner sees the monthly total and pays it or books it. Taking goods for own use is a supply at market value in the VAT Act copy read [V GD §1.8] [TAX]. Staff consumption is a staff house account at the staff price list, or a staff meal on the stock ledger.
- **EG-35.** A treat is a comp against an allowance (`CompAllowance`: person, month, cap at menu value, used). On the house → a reason from a list → for whom (a guest type or a house account, never free text about a person) → it draws the approver's allowance. Over the cap, the next person up approves. The reason "complaint" needs a complaint id. Month-end view by approver: count, menu value, cost, share of that person's sales. VAT on free items: [TAX T12].

### B4. The held-for-guests ledger and report (GD §4)
- **EG-36.** `LiabilityEntry`: branchId, kind, holderRef (token, booking, voucher code or guestId), direction (IN, DRAWN, REFUNDED, FORFEITED, EXPIRED, RELEASED, TRANSFERRED), amount, tender, tenderRef, tillSessionId, orderId, eventId, userId, approverId, reason, clientId, createdAt. Append-only; a mistake is fixed by a reversing row. Kinds: tab deposit, reservation deposit, event deposit, gift voucher sold, guest credit balance (an overpayment, or mobile money that landed late), and loyalty value as a memo only.
- **EG-37.** Every row is tied to a till session, so cash expected = cash sales + deposits in − refunds out. A refund needs the original row and goes to the original tender; a change of tender needs a supervisor and a reason. The refund policy prints on the deposit receipt. Nothing on this ledger is ever netted against sales.
- **EG-38. The report** has a line for each kind with opening, in, drawn to sales, refunded, forfeited or expired, closing and oldest item; a check line that says "does not balance by UGX X" instead of hiding it; memo lines for loyalty value and receivables. It is the "deposits held" row of the money line on the owner's Today (`02` Design 5, block 4) and the held-for-guests part of the "Not yours" line on Money now (`02`); the command centre adds a branch column. A branch cannot be archived until its held total is nil or moved to another branch of the same legal entity.

### B5. Vouchers, inside the e-money limit
- **EG-39.** Three kinds: SOLD (a liability), PROMO (free; a discount, never a liability), INCLUDED (comes with a ticket). A code of 10 or more random characters, as QR and text. The server holds the balance and a redemption checks and draws it in one step, so a photographed voucher cannot be spent twice. Offline, a device redeems only against a cached balance to a small cap, flagged at sync.
- **EG-40.** A voucher or balance stays outside Uganda's e-money law only while nobody but the issuer accepts it; issuing e-money without a licence can cost a company up to UGX 140 million [V GD §0 item 5]. So a voucher is spent only at branches of the same legal entity, never at a franchise company or an event trader, and is never cashed out [LAW]. Start with vouchers tied to a ticket, not a wallet: wallet vendors say about 15 % of loaded credit is left unspent [V W10 §0 item 10, vendor's claim]. **EG-41.** Expiry is "never" until the lawyer answers [LAW]. Whether a voucher is receipted at sale or at redemption is UNKNOWN [TAX T9]. Bulk vouchers for a company are sold on an invoice and stay inactive until it is paid.

### B6. The least-data customer record, consent and retention (GD §5)
| Field | For | Required | Note |
|---|---|---|---|
| displayName | Calling the tab, greeting a regular | Yes, a nickname is enough | Never forced to be a legal name |
| phone | Loyalty, receipts, mobile-money refunds, booking reminders | No | Unique for each Business; shown as the last 3 digits on shared screens; a full reveal is logged |
| consents | Proof | One row for each purpose | Purpose, granted or withdrawn, time, wording version, channel, staff id; append-only |
| birthdayDayMonth, tags, vipLevel, preferredChannel | Offers and service | No | Day and month only; tags from a fixed list; no free text about a person |
| allergyNote | Safety | No, own consent | Special personal data: own encrypted table, a red flag on shared screens, the text only for those serving the table, every read logged. By default it lives on the booking or the order, not the person (GE §4.2) |
| Not collected | None | Never | National ID, photo, date of birth, gender, employer, any note on religion, politics or private life; no ID scans (GE §4.2) |

- **EG-42.** The venue decides why data is kept (controller); Nimbus stores it for the venue (processor). Both register with the data protection office [2H GD §1.8] and sign a processing agreement; hosting follows O11. Tabs, bookings, deposits and house accounts rest on the contract with the guest; loyalty, offers and the allergy note each need their own yes; the Act has no general "legitimate interests" ground [V GE §0 item 6]. **EG-43.** Guest contacts never leave the venue's systems: no export to a brand, no sale (an offence, with fines to 2 % of turnover [V GD §1.8]), and none in the data product (V3-18). The paying mobile-money number is kept for the payment only and is not used to profile guests.

| Asked for | Wording (English; a native speaker writes the Luganda) [LAW] |
|---|---|
| Loyalty, said by staff | "Would you like to collect points? I only need a phone number. We use it to count your visits and to tell you your points. Nothing else, and you can stop any time." |
| Welcome message | "[Venue]: you have joined our regulars. You earned X points today. We keep your number and your visits to run this programme. Reply STOP to leave, DATA to see or delete what we hold." |
| Offers, asked apart | "May we also message you about offers, at most twice a month? You can say stop any time." |
| Allergy note | "May we keep a note of this allergy so the kitchen sees it next time? Only the staff serving you will see it." |
| Deposit slip | "We hold this deposit against your bill. Unused money is refunded in the way you paid when you close your tab. Unclaimed money is kept for you for [N] days." |

- **EG-44. Retention**, by a nightly job with a counter the owner sees: a guest with no visit for 24 months is anonymised; allergy note 12 months; a receipt-only number 30 days; a booking contact not linked to a guest 30 days after the date (GD; GE §4 proposed 12 months, 6 for no-shows: the shorter stands until [LAW L3]); a delivery address 90 days; feedback text 24 months without the phone; money rows 5 years after the tax period [V GC §4.1] (GE wrote 7 years, GD 5 from memory), unlinked from the person.
- **EG-45. Rights as buttons.** See my data: a code proves the phone, a manager taps Export for guest (law 30 days, target the same day). Delete: anonymise at once, blocked while a tab, deposit or balance is open, with what to settle. STOP: all offers stop at once at every branch (law: an answer in 14 days). Each is a `DataRequest` with its due date on the manager's list. A breach runbook exists before the first number is stored.

### B7. Loyalty by phone number (GD §6)
- **EG-46.** One loyalty account for each phone number. Earn a per cent of a **paid** bill, once, on what was paid in cash, mobile money or card: default 3 % [P GD §13.5], minimum bill UGX 10,000, 1 point = UGX 1 off a later bill; tiers by visits in a rolling 90 days. The model is a regional coffee chain that earns 2 % by mobile number with no cash value [V GD §0 item 7]. No points on comps, staff or director accounts, the part paid by points or vouchers, house-account bills until settled, or aggregator orders.
- **EG-47.** The number is attached before payment. After payment: 10 minutes on the same device by the same cashier; later needs a supervisor. The guest gets a message for every earn, which is also the fraud alarm. Redeeming needs a 4-digit code sent to the guest's phone; offline, a supervisor to a small cap, flagged. Points lapse 12 months after the last earn, have no cash value and cannot be moved or cashed, which keeps them clear of the e-money rule. One balance across branches of the same legal entity.
- **EG-48. Messages.** Two lists with separate consent: service (receipts, points, reminders, statements) and offers (at most 2 a month, none from 20:00 to 08:00, each ending with how to stop). Every send shows its cost first. A receipt-type message costs about UGX 17 and an offer about UGX 97: the reported rates of USD 0.0040 and USD 0.0225 [2H GD §1.5] at the one exchange rate this set uses, USD 1 = UGX 4,300 (`07` §11, from GF). GD worked them at about 3,600 from memory and printed UGX 14 and UGX 81. For a venue selling UGX 150 million a month with 20 % of sales identified and 3 % earned, points cost about UGX 630,000 a month if 70 % of points are redeemed [P GD §6.4]. The report never says the programme "caused" sales.

| Loyalty fraud | Control |
|---|---|
| Staff attach their own number to cash guests' bills: one operator found a staff account near 50,000 points [2H GD §0 item 8; W11 scheme 48] | Staff numbers are barred; a number earning on more than 2 bills a day or 8 a week is frozen for review; the earn message reaches the number's real owner |
| A waiter's ring of friendly numbers; one "house" number for every guest | A report by waiter: share of bills with points and how few numbers they go to, against the floor |
| Points added after the guest left; redeeming without the guest | The 10-minute window; the code to the guest's phone; every late attach listed |
| A manager inflates a balance | `customer:loyalty:adjust` needs a reason and shows on the owner's report with before and after |
| A number recycled by the telecom | Points lapse at 12 months and the profile is anonymised at 24, so a stranger starts at nil |

### B8. Feedback by QR, tied to the table and the dishes (GD §7)
- **EG-49.** Every bill and receipt carries a QR with a signed token for that bill: branch, table, waiter, items, time. No sign-in, no app, no phone number. Two taps: thumbs up or down, then up to three chips (Food, Service, Speed, Drinks, Cleanliness, Music, Price) and Send. Optional: tap a dish up or down, a 140-character note, "A manager may contact me".
- **EG-50.** A thumbs-down while the guest is still seated alerts the supervisor's phone with the table and chips. It opens a `Complaint` (OPEN → ACTED → CLOSED, or NO_ACTION with a reason). Recover offers: replace the dish, take it off the bill, a drink on the house, a voucher; each writes the comp with the complaint id (EG-35).
- **EG-51.** After any feedback, good or bad, the last screen offers the venue's Google review link, the same for everyone, with no reward; showing it only to happy guests breaks Google's rules [2H GD §7]. A waiter's score shows only from 20 responses, beside the floor average. One response for each token; a token dies 24 hours after payment; a response from the venue's own network within a minute of printing is flagged. Reports: response rate; thumbs-up share by day part, section, waiter and dish; dishes with the most thumbs-down per 100 sold; minutes to respond.

### B9. Delivery orders from an aggregator (GD §10)
- **EG-52.** Order type is a first-class field: dine-in, tab, takeaway, delivery by own rider, aggregator (named), event. Each may have its own price list and packaging charge; reports split by it.
- **EG-53.** One aggregator is confirmed in Kampala, Mukono and Entebbe with about 900 partners [2H GD §1.7]; its interface masks the customer [V GD §1.7]. So an aggregator order never makes a guest record and earns no points. First step: staff re-key the order from the aggregator's tablet with its order code; the rider quotes the code and staff tap Collected. The tender is the aggregator's name and the money is a receivable until the payout statement is matched: paid, short, missing, or cancelled after cooking (waste with the reason "aggregator cancel", and a claim). Commission posts as an expense at payout; the Uganda rate is UNKNOWN (one blog says 25 to 30 % [2H GD §1.7]). **EG-54.** Later: a receiver that checks the signature, stores the raw order, upserts by the aggregator's order id, and a mapping screen for items. The sold-out alert says "also switch off on the aggregator". Own riders carry a rider bank settled before clock-out; an address stays on the order for 90 days.

## Screens
| Screen | Who | What is on it | One main action | Taps from the role's home | Phone and laptop |
|---|---|---|---|---|---|
| Events, and Series | Owner, manager, Event Manager | Upcoming, live and past events; a series shows its editions with a trend | New event (New edition on a series) | Owner: Today → Events card on event days, or More → Events (1 to 2) | Phone list; laptop adds a calendar |
| Event home | Same, and the organiser for one event | State strip; before doors the READY checklist; live, seven numbers (heads against capacity, door money, net sales, spend per head, sponsor share, tables seated, stock alerts); after, three reconciliation cards | Changes with the state: Approve · Open doors · End event · Start count · Close event · Send sponsor report | Events → event (2 to 3) | Phone: numbers stacked; laptop: a row with sales by hour |
| Event set-up | Event Manager | Six short steps: Basics · Tickets · Sponsor · Menu · Stations and stock · Costs; each can be skipped and finished later | Next | Events → New event (3) | Works on a phone; easier on a laptop |
| Door | Door staff, door lead | Three views: Scan, Sell, List; a big result panel (green ADMIT with type and covers, red REFUSE with reason and first-scan time); running heads; offline badge with last sync | Scan (Take payment on Sell) | The door staff's home opens on it (0 to 1) | Phone only; one-handed; camera scan |
| Event tables | Host | Tables with state, covers, spend against minimum, deposit held | Seat party | Host home → Tables (1) | Phone list; tablet board |
| Event stock, and Reconcile | Store keeper; accountant, manager | Issued, topped up, returned, to count, by station · three cards (Door, Tickets and money, Stock): balanced or the gap with its rows | Issue stock, then Count back · Explain difference | Event home → Stock or Reconcile (2) | Phone count sheet; laptop grid |
| Event report | Owner, manager, accountant; organiser sees the door block | Seven headline numbers, then groups that open in place; PDF and sheet | Share | Events → event → Report (3) | Follows `dashboard-craft` (V3-21) |
| Sponsor report | Owner, Event Manager | A preview exactly as the sponsor will see it; switches for the optional blocks; the suppression notes | Approve and send | Events → event → Sponsor report (3) | Laptop preferred; phone can approve |
| Open tab, Take deposit, Sell voucher | Bartender, waiter, cashier | Label, then five guarantee tiles; for a deposit an amount keypad, tender, reference and the token number; for a voucher amount, quantity, optional buyer and the printed QR | Open tab (Take deposit · Sell voucher) | Floor → Tabs → New (2 to 3); Till → Sell voucher (2) | Touch screens keep their structure (V3-22); the order screen gains a slim bar "Deposit UGX 100,000 · 62,000 left", amber at 80 % |
| Tab exposure, and Held for guests | Supervisor, manager, owner · owner, accountant | Open tabs, count and UGX; covered by deposits; covered by house accounts; uncovered; the five largest uncovered with who opened them and minutes since the last order; tabs idle over 45 minutes · the B4 table with its check line | None (both read); a tap opens a tab or the rows of a line | Home → Tabs (1 to 2) · Today → the money line's "deposits held" row (1) | Phone first: the 1 a.m. screen |
| Pay → House account | Cashier | Search, name, "Within limit" chip, second-factor step | Charge account | Bill → Pay → House account (3) | Touch screen |
| House accounts, account, statement run, allowances | Manager, accountant, owner | Name, type, owed, overdue chip, limit bar, filters by type and grantor; ageing strip, charges, signers; statements ticked with the cost of sending; allowance used bars | New account · Record payment · Send statements · Set allowance | More → House accounts (2) | Laptop table with dense rows (O7); phone cards |
| Guest card, Guests, guest profile, Loyalty | Waiter and host; manager, owner | Card: display name, tier, last three items, allergy flag, closes itself after 20 seconds, each open logged · lists Regulars, Lapsed, New, Requests with due dates · profile with consents, visits, points; Export and Delete in the menu · loyalty rules with a live example "A UGX 80,000 bill earns 2,400 points", and checks (frozen numbers, late attaches, adjustments, attach rate by waiter) | None on the card · Send offer (Lapsed only) · Save · Save rules | Table → guest mark (1) · More → Guests or Loyalty (2) | Wall and counter screens never show phones, balances or notes |
| Feedback (the guest's phone), and Complaints | Guest · supervisor, manager | Two thumbs, chips, thanks and the Google link · open complaints first with minutes waiting and Recover options | Send · Recover | Scan the QR (2 taps to send) · push opens the complaint (1) | Guest page loads on a weak line; no sign-in |
| Delivery board, and Payout match | Cashier, kitchen · accountant | Orders by state with codes · payout against orders with short and missing lines | Mark collected · Confirm match | Home → Delivery (1) · More → Payouts (2) | Kitchen screen and phone · laptop |

**Measures.** W3 already lists L1 to L10 (bookings and events), G13 (deposits held), M1 to M7 (guests, each shown with its identified share) and A12 (sales by order type). The 25 event numbers join group L. New [P]: uncovered tab exposure, held for guests by kind, house-account ageing, write-offs by grantor, comps against allowance, loyalty cost, feedback response rate. The registry in `02` gives the final ids (V3-6). Say "bills" and "covers", never "customers": a cash guest leaves no trace.
**Right keys.** The 12 built `pos:event:*` keys stay (V3-8). W5 §3.17 names `event:view`, `event:create`, `event:edit`, `event:ticket:sell`, `event:ticket:comp` (cap 5 for a supervisor), `event:ticket:refund`, `event:door:scan`, `event:till:run` (renamed `event:sale:run` [P]), `event:report:view`, `event:report:share`, `event:settle`. New [P]: `event:door:open`, `event:door:override`, `event:capacity:override`, `event:tag:correct`, `event:organiser:view`. For guests, W5's names stand (`pay:on_account`, `customer:view:contact`, `customer:erase`, `customer:account:open`, `customer:account:limit:set`, `customer:loyalty:adjust`, `customer:message:send`); GD §13.3 adds, as new rows in the key map: `tab:deposit:take`, `tab:deposit:refund`, `tab:limit:raise`, `tab:walkout:close`, `tab:carry`, `account:charge:override-limit`, `account:writeoff`, `account:balance:view`, `comp:allowance:set`, `liability:view`, `voucher:sell`, `voucher:redeem`, `voucher:void`, `guest:view:allergy`, `customer:loyalty:attach-late`, `complaint:act`, `aggregator:payout:match`. Each key that carries money has a limit.

## Notifications
| What happens | Who is told | Where |
|---|---|---|
| Capacity at 90 %; clicker drifting from heads; duplicate scans rising | Manager, door lead | Push, and the event home |
| Sales pace behind the last edition; a held booking's deposit about to expire; a permit due; a sponsor item low at a station; an event store not counted 24 hours after End event | Event Manager; host; store keeper; owner | In the app; push for stock |
| An event reconciled with a gap; a sponsor report waiting for approval | Owner | Needs you, and the morning message |
| A tab at 80 % of its guarantee; a tab idle 45 minutes; uncovered tabs at close | Bartender; supervisor; manager | The order screen; push; the day-close list |
| A house account 7, 30, 45 and 90 days overdue | The holder; then manager; then owner | WhatsApp or email to the holder; Needs you |
| A thumbs-down on a seated table | Supervisor | Push within the minute |
| A data request due in 5 days; held-for-guests out of balance; a loyalty number frozen | Manager; owner | Needs you |
| Every row above | One message for each person for one happening | A link in a message never approves by being opened (V3-11) |

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Event | Events → New event, or New edition | `Event` with its session, section and station rows | Blocks sections from normal booking; switches the event price list; makes event stores; sets the day flag | Events, event home, Events card on Today, day close, command-centre ranking | Event report; day flags in every baseline | Owner at PLANNED, at a gap and at CLOSED | Event Manager creates; owner approves; organiser sees one event | Edits before ON SALE; a second person once tickets are sold; after CLOSED dated adjustments | CLOSED, then REPORTED; kept 5 years as a tax record |
| Ticket and admission | Door Sell or Scan; file import | `EventTicket`, `EventCheckIn`, `ImportBatch` | Capacity counter; door till cash; heads; an EFRIS document for each sale | Door, event home, report numbers 1 to 8 | Tickets sold, heads, show rate, door reconciliation | Door lead on duplicates and overrides | Door staff scan and sell; door lead overrides; a refund asks a second person | Void or refund to the original tender with a credit note; a duplicate is listed, never deleted | ADMITTED, NO-SHOW or REFUNDED; an imported buyer contact is dropped 30 days after the event [P] |
| Deposit (ledger row) | Take deposit at a till; a booking confirmation | `LiabilityEntry`, tied to a till session | Cash expected in the till; booking HELD to CONFIRMED; a credit line on the bill | Booking, table, bill, Held for guests, day close | Held for guests (W3 G13, L5); never net sales | Host before a held booking expires; owner if the ledger does not balance | Cashier and host take; a refund above the limit asks a supervisor; a manager confirms a forfeit | A reversing row, never an edit | DRAWN, REFUNDED, FORFEITED, RELEASED or TRANSFERRED |
| Covered tab | Floor → Tabs → New tab | `Order` with no table, `guaranteeType`, `guaranteeRef`, `tabLabel` | Ledger rows (deposit, balance) or a receivable (house account); stock on Send | Tabs area, tab exposure, day close | Sales by order type (W3 A12); uncovered exposure; walk-outs by opener and approver | Bartender at 80 %; supervisor on an idle tab; manager at close | Waiter and bartender open to the role's ceiling; supervisor raises; manager closes a walk-out | Lines by the normal void rules; each raise is a logged row | PAID, CARRIED, MOVED_TO_ACCOUNT or WALKED_OUT |
| House-account charge | Pay → House account | `AccountCharge` on `CustomerAccount`; `Invoice`, `ArReceipt`, `ArCreditNote` | Receivable up; the sale counts today; headroom down; points wait | House accounts, statement, ageing, "Coming" on Money now | Sales on the day served; ageing; credit by grantor | Holder by statement; manager at 45 days; owner at 90 | Cashier charges within the limit; only credit roles see the balance | A dispute, then a credit note through EFRIS | PAID, or written off by the owner |
| Voucher | Sell voucher; a ticket that includes one; a promotion | `Voucher`; the balance is the sum of ledger rows | Held for guests (sold kind only); tender mix when redeemed | Sell voucher, bill, Held for guests | Vouchers outstanding; redemptions by person (W11 scheme 47) | Cashier on a second use ("used at 21:14, Bar 2") | Cashier sells and redeems; a void needs a second person | A reversing row | USED, EXPIRED or VOIDED |
| Sponsor report | Event → Sponsor report, after RECONCILED | `SponsorReport` with the payload as sent | Sponsor deal state; the price-support claim; the sponsor's invoice through EFRIS | Event home, deal page, the venue's access page | The first data product (O9); never in grouped data by name | Owner to approve; Event Manager on acknowledgement | Event Manager drafts; owner approves; Nimbus only by grant | A new version naming the one it replaces | Sent to named recipients; kept as sent |
| Guest and consent | "Collect points?" at payment; a booking; a house-account form | `Guest`, `GuestConsent`, `GuestAllergy`, `GuestReadLog`, `DataRequest` | Links bookings, tabs and house accounts; starts the legal clocks | Guest card, Guests, profile | Identified share (W3 M1) beside every guest number | Guest by the welcome message; manager on a data request | Masked phone on the floor; full contact and allergy text by right, each read logged | An edit with the old value in the audit log | Anonymised after 24 months without a visit, or at once on request |
| Loyalty entry | Number attached before payment; redemption by code | `LoyaltyAccount`, `LoyaltyEntry` (append-only), `LoyaltyRule` | A discount on a later bill; a memo line under Held for guests; message cost | Bill, guest profile, loyalty checks | Loyalty cost; identified sales; attach rate by waiter | Guest on every earn; owner on frozen numbers and hand adjustments | Cashier attaches; supervisor attaches late; adjustment by right with a reason | An ADJUST row | EXPIRE 12 months after the last earn |
| Feedback and complaint | The guest scans the bill's QR; a waiter logs a complaint | `Feedback`, `Complaint` | A comp carrying the complaint id; the approver's allowance | Supervisor's phone, Complaints, section pages | Thumbs-up share; complaints per 100 covers (W3 M6); minutes to respond | Supervisor at once; manager at 24 hours if the guest asked for a call | Supervisor acts; manager closes; a waiter's score only from 20 responses | NO_ACTION with a reason; self-rating flagged | Text kept 24 months without the phone |
| Aggregator order | Re-keyed from the aggregator's tablet; later a receiver | `AggregatorOrder`, `AggregatorPayout` | Kitchen ticket; stock; a receivable; commission expense at payout | Delivery board, Payout match | Sales by order type; aggregator receivable | Kitchen; accountant on a short or missing payout | Cashier keys and marks collected; accountant matches | A cancel after cooking is waste with a claim | PAID_OUT or CANCELLED |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | Sold out online, the door still selling | One capacity counter; door sales draw on the door allocation; past capacity needs a manager and shows in the report |
| 2 | The same QR shown by three people | The first scan admits. The others see its time and gate and may buy at the door |
| 3 | "I paid by mobile money" at the door, nothing has arrived | Not admitted. The sale waits as pending and lapses after 10 minutes (EG-9) |
| 4 | The door loses internet; a device comes back later with 400 scans | The earliest scan of each code stands; later ones are listed as duplicates by device and person; nothing is deleted (EG-10) |
| 5 | An event-bar device is lost or dies with unsent sales | The event stays in COUNTING. A manager marks the device Lost or stolen and records that till's cash count; cash above recorded sales posts as an adjustment with the event id [P]. `09` confirms the rest (09-26, scenarios 14, 19 and 23): printed tickets and the gap in the device's bill numbers show what is missing, and if the device returns its sales are parked "from a revoked device" for the manager to accept line by line, then filed as late entries |
| 6 | An offline sale reaches the server after the event, or the day, is closed | It keeps its own business day and event id and lands as a late entry marked "changed after close" (V3-10). The event report gets a new version; a sponsor report already sent is flagged and the owner decides on a version 2 |
| 7 | Rain before an outdoor event, or the event is cancelled after tickets were sold | The stored wet-weather plan applies. Postponed tickets stay valid. On cancel, one screen lists every paid ticket and deposit by tender: inside sales refund to the original tender with a credit note, the platform refunds its own, cash is listed for collection. Costs stay, so the event reports its loss |
| 8 | An event is postponed after stock was issued and casual staff were paid | Event stores are counted back as at a close; paid costs stay on the event; deposits are CARRIED to the new date [P] |
| 9 | An outside promoter runs and keeps the door | Door mode PROMOTER: door money is not venue revenue and not in the till. The venue still counts heads. A settlement statement shows the bar guarantee, any hire fee and what each side owes |
| 10 | Two sponsors in one category share an event | Each sees its own brands; the other sits inside "all other brands"; a share shows only if at least 3 other brands sold [P]. OPEN: owner to confirm (EG-O5) |
| 11 | A sponsor finds a pricing error in a report sent last year | A version 2 that names version 1 and says what changed; both are kept (EG-17) |
| 12 | The owner is away when a budget or a sponsor report needs approval | A stand-in set under V3-8 who holds the right may approve; otherwise it waits in Needs you. The 14-day REPORTED timer sends nothing by itself |
| 13 | The event runs past the cut-off hour, or from 31 Dec into 1 Jan | EG-5. Tax receipts carry their real time; the accountant's month-end view shows the split so VAT returns agree with EFRIS |
| 14 | An event off the premises, at a festival ground | OPEN (owner and tax adviser). Default: an event of the home branch with event stores fed by Transfers and the device outbox; if it trades for days, a short-lived branch (W8 §8 row 32). Place of supply for VAT: [TAX] |
| 15 | Tickets for one event are sold at a second branch | Before P9, only at the event's own branch. After, the selling branch takes the money and the revenue reaches the event's branch through an inter-branch line; across two legal entities not until [TAX T18] |
| 16 | A band and casual staff are paid in cash on the night | A till pay-out tagged to the event. A performer's fee splits into net paid and 6 % held (15 % for a non-resident), whatever the amount, with a list for the 15th [V GC §3.3]. Whether a waged DJ or a sound company counts: [TAX T13]. Casual pay is a casual-day line in `05` |
| 17 | A company buys 50 tickets on invoice | Issued against a Corporate house account with the TIN on the invoice; the tickets are numbered; an unpaid invoice shows in the event's cash position |
| 18 | A guest leaves with an open limit tab | Walk-out (EG-29): a loss at cost, with the opener's and the approver's names; nothing is taken from wages |
| 19 | A mobile-money deposit lands an hour after the guest paid cash | It becomes a guest credit balance tied to the paying number, shown on the ledger and refunded to that number on request |
| 20 | A deposit tab closes at 02:00 and the till has no cash for the refund | Refund by mobile money to the paying number, or leave the rest as a credit with a printed slip; a supervisor approves the change of tender |
| 21 | A regular hits the limit and the person who granted the credit has gone home, or has left the venue | Any higher role may approve a one-bill override with a reason; otherwise the rest is paid now. Before a grantor is archived the owner names who takes over their accounts; reports keep the first name [P] |
| 22 | A regular disputes three lines on last month's statement | Lines flagged disputed and out of the overdue count for 14 days; the manager checks the slip, PIN log and waiter; a credit note or a rejection with the evidence |
| 23 | A voucher is photographed and used twice, once on an offline device | The server draws it once; the second try shows "used at 21:14, Bar 2". Two offline redemptions of one code: the later is a shortage on the cashier's review list at sync [P] |
| 24 | A waiter attaches their own number to a cash guest's bill | Staff numbers are barred; the daily and weekly caps freeze outliers; the earn message goes to the number's real owner |
| 25 | A guest asks for deletion while a deposit is open | Blocked, with what to settle shown; then anonymised at once; money rows stay, unlinked; the request and its date are logged |
| 26 | The owner wants to send the regulars' list to a drinks brand | Refused by design: no export of guest contacts. The brand may fund an offer that the venue sends to its own opted-in guests |
| 27 | A data request passes its 30 days | It turns OVERDUE, the owner is told, and it sits on the day-close list as a loose end |
| 28 | A branch closes for good with vouchers and deposits outstanding | Its held total must be nil or moved to another branch of the same legal entity before it is archived; guests with a contact are messaged |
| 29 | A restaurant inside a hotel on the Nimbus PMS: "charge it to my room" | OPEN (owner, EG-O8). Default: a Corporate house account in the hotel's name with the front desk as signer, until a link exists |
| 30 | A guest leaves a phone or an ID as security for a bill | Not a guarantee the system records, and never scanned or photographed. The five guarantees are the only ones. How common it is: [5V] |
| 31 | The owner's friend always gets 20 % off | A price list on a Regular house account, granted by a named person and shown on the discount report [P]. OPEN: owner to confirm; a standing discount with no account is not offered |

## Build steps
| Step | Phase | What | Prompts | Done when | Test that proves it |
|---|---|---|---|---|---|
| S1 | P2 | `Order.eventId`, `orderType`, `guaranteeType`; `StockMovement.eventId` and `belongsTo`; added with covers in the capture work | Inside P2 | Columns are written at Send and never null where a rule applies | A sale with no order type fails the tie-out |
| S2 | P4 | `LiabilityEntry`; deposit and limit tabs; tab exposure; the day-close gate; Held for guests; `ReservationDeposit` rows moved onto the ledger | 2, inside P4 | A deposit never appears in net sales and the report's check line holds | Planted orphan row: "does not balance by UGX X" |
| S3 | P8 | Event on the six built models; sessions, sections, stations; the tagging rules EG-1 to EG-7; the three old event reports ported | 1 | Every sale at an event station in event hours carries the id | Planted untagged sale: red |
| S4 | P8 | Event report, 25 numbers in the measure registry; Series and edition compare; the Events card | 1 | Each number opens its rows; scored 9 of 10 | Tile, rows and export agree to the shilling |
| S5 | P8 | Door: ticket types, door sale on the quick-sale engine, guest list, complimentary, admissions, offline scan, file import | 2 | A door run with the network pulled balances afterwards | Queue replayed twice: totals unchanged; one code on two devices: one admission, one duplicate |
| S6 | P8 | Event stock by Request; event stores; belongs-to; count back; three reconciliations; ENDED to CLOSED; the day-close gate | 1 to 2 | An event cannot close with a store not emptied or a gap unexplained | Planted missing bottle: Stock card red |
| S7 | P8 | Sponsor deal and sponsor report with versions and the as-sent copy | 1 | The owner approves a preview equal to what is sent | Planted rival name, phone number or cost price in the payload: build fails |
| S8 | P8 | Packages, bookings with deposits, minimum spend, no-shows, bulk refund, vouchers | 1 | A no-show at cut-off frees the table and settles the deposit by the stored policy | A voucher redeemed twice: second refused |
| S9 | P8 | House accounts at the till: limits, second factor, statements, ageing, director and staff accounts, allowances | 2 | A charge needs a factor; the ladder 7, 30, 45, 90 fires | Over-limit charge refused; a cashier cannot read a balance |
| S10 | P8 | `Guest`, consents, retention job, data requests; feedback revived with complaints | 1 to 2 | A guest can be exported and anonymised; a thumbs-down reaches the supervisor in a minute | A comp with reason "complaint" and no id is refused |
| S11 | P8 | Loyalty by phone number with its checks | 1 | Earn only on a paid bill, once, with a message | A staff number refused; a third earn in a day freezes |
| S12 | P8 | Delivery orders by hand, aggregator tender, payout match | 1 | A payout matches its orders or lists what is short | A cancelled-after-cooking order shows as waste and a claim |

S3 to S11 come to 11 to 13 prompts, and 12 to 14 with S12, which is P8's 12 to 14 in `10`. S12 is still not named in the P8 line (EG-O7); if it is refused, S12 and the voucher part of S8 become follow-ups. S2 is 2 of P4's 11 to 13 and is not in the first venue's cut of P4. Gates from `10`: the tax adviser before P4, the lawyer and registration before S10 and S11. GG §7.4 proposed holding packages and vouchers until one real event had been reported; V3-19 and the P8 line keep them in. Not in P8: a live link to a ticketing platform, online sale, promoter sign-in and statements, private-hire quotes, tiers and offers (they need 8 weeks of identified visits), the aggregator receiver.

## Checks and gates
| Planted fault | What must go red |
|---|---|
| A sale at an event station in event hours with no event id; a stock movement of that sale with none | The nightly tie-out |
| A door cash sale removed from the queue; a clicker count 5 % above heads | The Door card; the event cannot reach RECONCILED without a reason |
| A category with 2 other brands in a sponsor report | The share is suppressed; the test fails if a share prints |
| A deposit or voucher sale counted in net sales; a ledger row edited in place | The measure tie-out; the append-only test |
| A house-account charge with no second factor; a house account opened above the grantor's own ceiling; an organiser's session asking for another event, the menu, staff or a guest contact | Refused on every route; the rights test |
| A phone number left on a door device after an event, or in the data warehouse | The storage audit (GE T43) and the warehouse scan (GE T94) |
| A guest past 24 months with no visit still named; an allergy note read with no log row | The retention test; the read-log test |
| A tab with no guarantee above UGX 50,000 after 21:00; an uncovered tab at day close | Blocked at Send; listed as a loose end |

## For the owner
| No. | Decision | Default |
|---|---|---|
| EG-O1 | **Five venue interviews** (part of the outside track, V3-33) before the tab defaults are frozen: how tabs and credit run today, tokens, who carries a walk-out, phones left as security, which ticketing platforms brunches use [5V] | GD's defaults ship as settings; interviews before S2 is closed |
| EG-O2 | A one-page credit policy he signs: limits, who grants, when to lock, when to write off; directors at full menu price | The 7, 30, 45, 90 ladder; write-off by the owner only; yes |
| O3 | **Tax adviser**: T8 deposits and forfeits, T9 vouchers, T11 tickets and platforms, T12 comps, T13 performers; VAT on a director's consumption and on a minimum-spend shortfall | Nothing receipted by guess; these block S2, S5, S8 receipts |
| O12, O14 | **Lawyer**: vouchers and balances under the payment systems law; expiry of vouchers and unclaimed deposits; payroll deduction of staff accounts; consent wording and its Luganda; retention (L3); the processing agreement (L1) | Vouchers within one legal entity, no expiry, no deduction, loyalty off until answered |
| EG-O5 | What a sponsor may see beyond the defaults, two sponsors in one category, and one brand manager to read A10 before S7 (O9) | Defaults in A10; scenario 10 as written |
| EG-O6 | Selling tickets online from Nimbus, or a live link to a ticketing platform | No; the door inside and files in; `public-commerce` stays parked |
| EG-O7 | Delivery orders are in no phase line of `10`: add S12 to P8 or defer; revive the feedback module that D1 proposed parking | Add S12; revive |
| EG-O8 | "Charge it to my room" for a restaurant inside a hotel on the Nimbus PMS; a standing discount for a named friend | Corporate house account; price list on a Regular account |

## Still unverified
No venue was visited: how Kampala bars run tabs, credit, tokens and walk-outs rests on one newspaper article (GD §14). Which ticketing platform the venues use, its Uganda fees and whether its interface can write check-ins: not established (W10 §11). No brand manager has read the sponsor report; no Ugandan activation-report template was found. EFRIS treatment of deposits, vouchers, house-account charges, forfeits, comps and tickets sold through an agent: UNKNOWN. The assent date of the 2026 income tax amendment behind the 6 % on performers: UNKNOWN (GC §3.3). Whether a voucher valid across separately owned branches is e-money, and whether vouchers or deposits may expire: unanswered. Mobile-money merchant and refund fees, the aggregator's commission and payout format, and current message rates: second-hand or UNKNOWN. The VAT Act copy read is an older consolidation. Public holiday dates are from memory. The music-rights tariff (5 % of gate for live concerts, 2.25 % of revenue for dance halls [V GC §5.5]) may not be approved. Nothing here was tested against the code; the merged tree does not exist yet.
