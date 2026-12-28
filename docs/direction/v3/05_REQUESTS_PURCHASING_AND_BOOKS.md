# 05 · Requests, purchasing and the books

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Written 26 Dec 2026 for direction v3. Nothing here is built. It condenses the research and applies decisions V3-1 to V3-35 of `00_DIRECTION.md`. Rules are numbered RB1 onward. Marks: [V] seen · [2H] second-hand · [PK] from memory · [P] our proposal · UNKNOWN. Money is whole Uganda shillings (UGX).

## In short
1. **One Request record, fifteen types.** Kitchen, bar, store keeper or any Section raises it from the place they already work. A request never moves stock or money; the document that follows it does (V3-11).
2. **A rule engine picks the approvers** from type, Section, Branch, amount band, budget and supplier, and copies the chain onto the request when it is sent. Approval is one tap on the approver's own phone (V3-12). A time-out climbs to the next person and never approves. A link in an email never approves by being opened.
3. **Purchasing is joined end to end:** To buy → purchase order → delivery received with a blind count → supplier invoice checked three ways → payment run. The cash market run (fresh produce, no invoice) is a first-class flow with a cash-advance ledger.
4. **"What am I spending" needs two new ledgers:** one expense ledger (photo first, four ways in) and labour-lite (three levels; a manager sees one staff-cost total behind three guards). Neither is payroll.
5. **The books are operational, not statutory (V3-14).** A management P&L line by line, a cash bridge that ends in "Unexplained", and break-even with a date. The idle general ledger becomes a hidden posting engine. The accountant gets locks, a journal export, a VAT pack, a withholding tracker and an audit file. No balance sheet, no manual journals, no payroll.
6. **Odoo is not the model.** Its "purchase requisition" is a supplier agreement; the request Moses described sits nearer ERPNext and Oracle's back office (finding F5).
7. **All of it is phase P6**, on top of P2 (mailer, job runner), P3 (rights, limits, days) and P4 (statement match, EFRIS). As scoped here it is 22 to 24 prompts, inside P6's 20 to 25.

**Evidence:** W6 (requests, purchasing, Odoo source) · GA (expenses, labour, P&L, accounting depth, payroll facts) · GC (tax on purchases, withholding) · GE (approval links, uploads) · W4 §7 (order once) · W11 §1E (supplier fraud) · W5 §3.9, §3.20 (keys, limits) · W3 §1F, §1J, §1K (measures) · D1 §5.4, §5.8, §5.11 (code) · GG §2, §3 grids 5 to 7, §4.

## What Moses asked
| Id | His words (short) | Answered in |
|---|---|---|
| F1 | "handle requisitions… approved with a tap… directors approve from inside the system" | Design 2 to 4 |
| F2 | "they get an email: these requisitions have been approved, to the accountant… what emails they'll get" | Design 5 (rows 6, 19, 20) |
| F3 | "what features Odoo has… tear down, look at Odoo code" | Next table |
| F4 | "kitchen can create a requisition… inventory manager… someone from the back bar… to the main bar" | Design 2, types 1 and 2 |
| A1 | "how much he has been spending" | Design 10 to 12 |
| A7 | "well interconnected… you can see accounting" | Design 12, 13; connection table |

## Odoo as it really is (F3), and what we take
| Source | Fact | Mark | Taken into Nimbus |
|---|---|---|---|
| Odoo 18 Community | `purchase.requisition` is a supplier agreement, not a request from a department. An internal request with approval exists only in the paid Approvals app or an outside add-on | [V] W6 §1.1, §1.9 | Nothing from the model; state names only (Draft, Sent, Approved, Received, Paid) |
| Odoo 18 Community | Purchase approval is one amount and one group; a manager's own order is never held; no reject-with-reason; nobody chases the approver; a store-to-store transfer needs no approval | [V] W6 §1.2, §1.3, §1.8 | The opposite: rules, reasons, reminders, nobody approves their own |
| Odoo 18 | Back orders, reorder formula, duplicate-bill warning, lock dates, bill on received quantities | [V] W6 §1.4 to §1.6 | "Rest coming", the fill-to formula, duplicate check, locks |
| ERPNext | Material Request with types (purchase, transfer, issue); makes no stock or money entry; budget check at the request with Stop, Warn or Ignore | [V] types and check; [2H] the three actions, W6 §2.1 | One record with a type; budget shown on the approval card |
| Oracle back office | Request, issue, accept: the giver may change quantities; stock changes only when the asker accepts | [V] W6 §2.2 | Already the shape of our store requests |
| Supy, Restaurant365 | Rules by branch, value, category, supplier; a floor with no approval; up to 5 approvers (Supy), 10 levels a vendor (Restaurant365) | [V] W6 §2.2 | The rule engine's conditions; at most 4 steps |

## What exists today
| State | What | Where (D1) |
|---|---|---|
| Built | Store-to-store requests with own-PIN issue and receive, no approval, no value limit | `StoreRequest`; `screens/store/RequestsScreen` §5.4 |
| Built | Receiving a delivery: updates moving average cost, raises "cost changed" | `Delivery`, `DeliveryLine`; `store/ReceiveScreen` §5.4 |
| Built | To buy list from minimum and fill-to levels; append-only stock ledger with `STAFF_MEAL`, `RETURN_TO_SUPPLIER`; blind counts | `GET /api/to-buy`; `StockMovement`, `StockCount` §5.4, §5.5 |
| Built | Approvals for four acts only (refund, till difference, void, discount), two levels, a climb timer; on-screen alerts and the Needs-you list | `ApprovalRequest` §5.4; `StaffAlert` §5.11 |
| Half-built | Purchase order: create only; supplier is typed text; no list, approve or send | `PurchaseOrder`; `POST /api/purchase-orders` §5.4 |
| Half-built | Suppliers, vendor bills, payments, credit notes, recurring bills (3,926 lines), not joined to deliveries | `accounts-payable` §5.4 |
| Half-built | General ledger, receivables, bank reconciliation, budgets: 14,895 lines, 77 routes, 29 old screens; no sale, payment or stock movement posts to it | `ledger`, `bank-rec`, `budget`; `/manager/accounting/**` §5.8 |
| Half-built | Email, SMS and digest tables with 15 routes; "nothing is sent" | `AlertChannel`, `AlertDelivery`, `DigestSchedule` §5.11 |
| Parked | Rota and attendance (1,654 lines) and payroll (1,542 lines); the right `pos:hr:compensation:read` exists | `workforce`, `payroll` §2.3 |
| Missing | Request with types and a chain; rule engine; Owner level; expense ledger; petty cash float; cash advance; price lists; three-way match; payment run; clock; P&L; cash bridge; posting from entries; journal export. Mailer, queue and scheduler arrive in P2. How uploads are stored is UNKNOWN (GE §11) | D1 §0 item 8 |

## The design
### 1. Records (names only)
`request` (type, branch, section, requester, needed_by, urgency, state, total_estimate, budget, fulfil_from, event, version, idempotency_key) · `request_line` (item or free_text, qty_asked, qty_approved, unit, est_price, last_price) · `approval_rule` · approval steps (the built `ApprovalRequest`, an **ask** on screen as in `04`, extended with kinds, an Owner level and a step number) · `approval_token` · `purchase_order` + lines (request_line, branch_allocation) · `delivery` + lines (qty, price, flag, expiry, photo) · `supplier_return` · `supplier` (the built AP record plus tin, efris_status, payment_account guarded, credit_days, credit_limit, cut-off, status) · `supplier_price` · `supplier_invoice` (match_state, supplier_fdn, deductible) · `payment` + allocations · `cash_advance` · `petty_cash_float`, `petty_cash_voucher` · `budget` · `standing_order` · `deposit_ledger` (empties) · `expense`, `expense_category`, `recurring_bill` · `money_movement` · `owner_account` · `staff_pay`, `time_entry`, `time_edit`, `casual_day`, `labour_day` · `rate_table` · `withholding_entry` · `period_lock` · `account_map` · `journal_export` · `document_register` · `notification`. Field lists: W6 §13.2, GA §3.2 and §11.2, GC §14.1. W6's "department" is a **Section** (a non-selling one carries a flag: stores, cleaning, office). "Director" is a holder of the Owner role; "two directors" means two holders (V3-2).

### 2. The Request types
Bands [P, W6 §3]: **A** up to UGX 200,000 · **B** 200,001 to 1,000,000 · **C** 1,000,001 to 5,000,000 · **D** above 5,000,000. All amounts are defaults a Business can change.

| No. | Type | Who raises | From which screen | Approver by amount band | What follows | Stock and money entries |
|---|---|---|---|---|---|---|
| 1 | Issue from store (main store → kitchen or bar) | Chef, bartender, bar manager | Store → Ask the store (pre-filled from items below minimum) | No money approval; store keeper issues. Over A in one request: supervisor sees it. Over B: manager | Issue note → on its way → received with the receiver's own PIN | Out of main store, in transit, into the point store; a short arrival stays against the trip. No money entry |
| 2 | Transfer between stores (back bar → main bar) | Bartender, chef, store keeper | Store → Get from another store | Giving store accepts. Over A: supervisor. Spirits over 6 bottles at once: manager | Transfer record (V3-13); both sides confirm | Out of giver, in to receiver; cost of sales moves between Sections |
| 3 | Purchase | Store keeper, chef, bar manager, buyer | Stock → To buy → Send for approval | A: manager. B: manager, then accountant checks budget. C: plus one Owner. D: two Owners | Purchase order → delivery → supplier invoice → payment | Stock in at received quantity and price. Dr Stock, Cr Goods received not invoiced; then Payables and VAT; then cash, bank or mobile money |
| 4 | Cash market run, and urgent cash buy | Chef, bar manager, supervisor on duty (O15) | Store → Buy now; or To buy → Market list | Manager on duty by tap, or PIN at a shared till: up to A a request and UGX 500,000 a day. Above: an Owner by phone | Cash advance → voucher with two PINs → delivery | Into the point store. Dr Cash advance, Cr till or safe; then Dr Stock and Cash (change), Cr Cash advance |
| 5 | Petty cash | Head of a Section, cashier, manager | Till, or Money → Petty cash | To UGX 50,000: supervisor. To A: manager. Above: use type 3 or 6 | Voucher with photo | Dr Expense by category, Cr Petty cash float |
| 6 | Service or repair | Chef, manager, maintenance | More → New request → Service | A: manager. B, C: manager then Owner. D: two Owners and two quotes | Work order → "work done" → invoice → payment | Dr Repairs by Section, Cr Payables; kept spare parts enter stock |
| 7 | Equipment | Manager, chef, Owner | New request → Equipment | Always an Owner. C: two quotes. D: three quotes, two Owners | Order → delivery → invoice → payment → equipment list | Not stock, not on the P&L; cash bridge only |
| 8 | Event stock | Event Manager, bar manager, chef | Event page → Stock for this event | Issue part as type 1; purchase part as type 3, against the event's budget | Issue to the event store; order the rest; return after | Issued − sold − returned = event variance. Sponsor stock at nil cost, marked "belongs to" the sponsor |
| 9 | Staff meals | Chef, daily | Store → Staff meal (heads from the clock, or typed) | Within the daily allowance a head: none. Over: manager | Issue, reason "staff meal" | Out of kitchen store at cost to the labour line; never food cost |
| 10 | Cleaning and consumables | Steward, housekeeping lead | Store → Ask the store → Cleaning | Within the Section's weekly quota: none. Over: manager | Issue note | Out of main store; expensed to the Section on issue |
| 11 | Gas and charcoal | Chef, steward | Store → Fuel | Cylinder swap from stock: none. Purchase: as type 3. Third refill in a week: manager told | Issue or order; cylinder deposits | Cylinders counted full and empty; Dr Fuel on issue |
| 12 | Breakage replacement | Supervisor, bar manager | Take out of stock → Broken → Replace | Issue up to A: supervisor. Purchase: as type 3 | Write-off, then issue or order | Dr Breakages, Cr Stock |
| 13 | Return to supplier | Store keeper | Delivery → Send back | Manager over A; accountant told | Return note → supplier credit note | Out of main store; "credit expected" on the supplier |
| 14 | Reimbursement | Any staff | Me → I paid for something | Manager to A; Owner above; photo required | Claim → payment | Dr Expense or Stock, Cr owed to staff; then cash out |
| 15 | House or Owner's draw | Owner, manager | Order screen, or Store → House use | Another Owner over A | Issue, or order closed to the Owner account | Out at cost to the Owner account; never food cost |

Types 1 and 2 are the built `StoreRequest` behind the new door. Type 8 is built in P8. `fulfil_from` another Branch or a supply Branch is built in P9 (`03`).

### 3. The rule engine and its defaults [P, W6 §5.1]
- **RB1** A rule is conditions → chain. Conditions: type, Section, Branch, band, budget state (under, near, over), supplier state (new, approved, on hold), item category, urgency. A chain has 1 to 4 steps; a step names a role or a person, "any one of" or "all of", and a time limit.
- **RB2** Rules are read at Submit and the chain is copied onto the request. A later rule edit does not touch requests in flight.
- **RB3** The most specific rule wins: supplier, then type with Section, then type, then the default.
- **RB4** A floor below which nothing is asked: issues inside quota. A purchase is never under the floor unless it comes from a standing order.
- **RB5** Split watch: requests by one person or Section to one supplier or category within 48 hours are added together for the band.
- **RB6** Nobody approves their own act, on any channel (V3-24). Also: the person who builds an order does not receive it where staffing allows; the proposer of a payment never approves it. This binds everyone below the Owner: an Owner's own money acts go through, marked "owner acted alone" on the audit trail and the loss screen, and are listed in the morning message (V3-31).
- **RB7** A time-out reminds, then climbs. It never approves. Unanswered for 7 days, or approved and untouched for 14: Expired, and the requester is told.
- **RB8** A Business starts with the rule set of table 2. The Owner edits amounts, not logic. A "test request" proves the chain before go-live.
- **RB9** A request, order or approved payment holds a hash of its lines. Any edit after approval cancels the approval and asks again (GE T40).

| Default [P] | Value | Source |
|---|---|---|
| Bands | A 200,000 · B 1,000,000 · C 5,000,000 · D above | W6 §3 |
| Time limits | Issue 15 minutes · urgent buy 10 minutes · purchase 4 working hours · equipment 2 working days · till acts 3 minutes. No push 23:00 to 07:00, except urgent types to the manager on duty | W6 §5.4; GG §2 row 40 |
| Overdue issue or transfer | 2 hours inside a Branch; both sides and the manager are told; day close lists it | GG §2 row 29 |
| Price and quantity at receiving | Price within 5 % a line and UGX 20,000 a delivery: post with a flag; above: Held. Up to 5 % over on weighed goods | W6 §4.7, §9 row 12 |
| Order changed after approval | Back to approval if the total rises over 5 % or UGX 50,000, whichever is larger | W6 §4.2 |
| Market run | Up to 10 % over the approved cash; line price flagged outside ±15 % of last price | W6 §7.2, §9 row 10 |
| Invoice match | Price within 2 % of the order; total within UGX 1,000 of its lines | W6 §8.4 |
| Budget | Warn at 80 %; at 100 % add the next approver (a Business may choose Stop) | W6 §8.1 |

**The conflict the cold read recorded.** W5 §3.9 let a manager give the first approval up to UGX 5,000,000 with no accountant step; W6's Band A is UGX 200,000: 25 times apart (GG §1 F1; §2 row 27). GG recommended W6's bands as the shipped default. This document follows that: the limits on W5's two approval keys are set to match, and the one Limits screen in `04` shows them. Petty cash differs the same way (manager UGX 200,000 here; UGX 500,000 on W5's `cash:payout`); the default is UGX 200,000.

### 4. One tap, links, and being away
The approval card shows, without scrolling at 360 px: who asks and for which Section · total · the three largest lines · **budget left after this** · **price against last price paid** · stock on hand and days of cover · flags (over budget, new supplier, possible duplicate, urgent). [P, W6 §5.2]
- **RB10** **Approve** is the one filled button. **Reject** needs a reason (five chips or text). **Send back** asks a question. **Change** lowers a quantity or strikes a line, then approves the rest. A 5-second Undo follows Approve.
- **RB11** Bands C and D need a fresh passkey or authenticator check on the approver's own phone (V3-9). W6 proposed a PIN or fingerprint. A PIN at a shared till in the Branch approves only small on-the-spot acts up to Band A (V3-12).
- **RB12** Batch approve leaves out anything flagged or over the approver's limit, and lists what it left out (GE T39).
- **RB13** A link only selects the request. Opening it changes nothing and shows nothing before sign-in; the named approver signs in on their own device and taps the button. Token: single use, 48 hours, tied to one approver, one request, one step and its version. W6 proposed that the link shows the request; GE §2.4 T36 tightened it.
- **RB14** The log keeps who, role, decision, reason, time, channel, device, the rule that fired and the request version. Nothing is deleted.
- **RB15** Away: the stand-in record of `04` is used. An approver may set "Away from… to…, hand to…" for document approvals only (GG §2 row 57). The stand-in holds the same or a higher role and is never the requester. The log reads "X for Y".
- **RB16** A person's account cannot be switched off while their queue is not handed over. Offboarding ends sessions, kills waiting tokens, re-routes the queue and lists what the person approved in the last 24 hours for the Owner (GE §8 row 1).

### 5. Who is told: the 20 rows of the first version
Channels: **A** in-app (badge and Needs-you) · **P** push · **E** email. The in-app feed is the record; each message opens the exact document after sign-in. One event makes one message a person. The wording column is the in-app line, read after sign-in. A push or an email shows no amount before sign-in (`04` part 12): it names the event, the Section and a count ("Kitchen asks for 14 items. Open to approve."). Emails to the accountant carry request numbers, Sections and the approver's name; totals, item lines, unit prices and payment numbers show only after sign-in [P].

| No. | Event | Who is told | Channels | Wording (one line) |
|---|---|---|---|---|
| 1 | Request sent | First approver | A P | "Kitchen asks for 14 items, UGX 486,000. Approve?" |
| 2 | Urgent request sent | Manager on duty | A P | "URGENT: Bar needs ice and limes, UGX 60,000 cash." |
| 3 | Half the time limit gone; then time-out | Same approver; then the next one and the first | P; then A P E | "R-0412 moved to you: no answer in 4 h." |
| 4 | Approved, or approved with changes | Requester | A P | "Approved with changes: tilapia 20 kg cut to 12 kg." |
| 5 | Rejected, or sent back | Requester | A P | "Rejected: R-0412. Reason: use what we have." |
| 6 | **Approved, money types** | **Accountant** | **E** A | "Approved today: 3 requests, UGX 1,240,000. R-0412 Kitchen 486,000…" |
| 7 | Approved issue | Store keeper | A P | "Ready to issue: Kitchen, 14 items." |
| 8 | Issue not received in 2 hours | Giver, receiver, manager | A P | "Issue I-0231 still not received." |
| 9 | Received short | Store keeper, manager | A P | "Kitchen received 3 short on I-0231." |
| 10 | Purchase order approved | Buyer | A P | "PO-0098 approved. Send to supplier." |
| 11 | Purchase order sent | Supplier | E, or a share from the buyer's own WhatsApp | "Order PO-0098: 9 items for Tue before 10:00. View and confirm." |
| 12 | Delivery with a problem | Buyer, manager, accountant | A P E | "PO-0098: price differs on 2 lines (+UGX 36,000); 1 short." |
| 13 | Held at the gate | Manager | A P | "Delivery held: no order found. Decide." |
| 14 | Invoice exception | Accountant | A E | "Invoice 4471: billed 50 kg, received 47 kg." |
| 15 | Payment proposed | Payment approver | A P E | "Pay 6 invoices, UGX 3,480,000. Approve?" |
| 16 | Payment failed or pending | Payer, accountant | A P | "Mobile money to supplier still pending after 30 min." |
| 17 | Cash advance not accounted | Holder, manager | A P | "Market cash UGX 300,000 from this morning not yet accounted." |
| 18 | Supplier's payment number changed | Owners, accountant | A E | "Payment number changed. Confirm before paying." |
| 19 | Yesterday's requests, deliveries, payments, price jumps | Owners | E, as a block in the P5 morning message | "9 requests, 7 approved (UGX 2.1 m), 1 waiting 6 h. Owing suppliers UGX 6.2 m." |
| 20 | Accountant's weekly statement | Accountant | E | "Received not invoiced UGX…; invoices to approve…; due this week…" |

- **The other 16.** W6 §6 has 36 rows; the rest (price jump, budget at 80 %, delivery due and late, supplier confirmed, expiry, stand-in start, remittance) follow once these work. W6's 07:30 digest becomes row 19, so the Owner gets one message, not two. Outside the matrix: bills due, a time edit to accept, a casual at day 90, a document 30 days from expiry (in-app), and statutory dates three working days ahead (in-app and email).
- **Later, with cost and consent.** SMS: about UGX 20 to 35 from one local provider, UGX 40 to 80 from most, and a sender name must be registered [2H, W6 §6.1]. WhatsApp Business Platform: utility messages about USD 0.004 each for "Rest of Africa" from 1 Oct 2026 [2H]; only to people who opted in [V, W6 §6.1]. Both stay switched off; no phase builds them (RB-O8). Web push on staff phones is [PK]. No mail provider is chosen (GG §1 F2).

### 6. States, and what can go wrong
| Record | States in order | Who moves it | Side exits | What goes wrong, and the rule |
|---|---|---|---|---|
| Request | Draft → Submitted → Approved or Part approved → In progress → Part fulfilled → Fulfilled → Closed | Requester; approver; system; store keeper or receiver | Sent back · Escalated · Rejected · Withdrawn · Closed short · Cancelled · Expired | Duplicate: one key a request; a near copy within 24 hours warns both sides. Cancel after approval needs the requester's manager and cancels the linked order |
| Purchase order | Draft → Waiting approval → Approved → Sent → Acknowledged → Part received → Received → Invoiced → Closed | Buyer or store keeper; approver; supplier on a no-login page; receiver | Sent back · Rejected · Amended · Closed short · Cancelled | Skips approval only if built wholly from approved requests at the same price. Cancel is refused once anything is received; after Sent the buyer records that the supplier was told |
| Delivery (receive with count) | Arrived → Counting → Posted → Matched to invoice | Receiver, own PIN; manager or buyer on Held | Held · Refused · Reversed (same business day; later it is a return) · Part returned | **Blind:** the expected quantity is hidden until the count is typed. Line flags: full, short, over, damaged, wrong item, substitute, price differs, near expiry, no order. Short: "Rest coming? Date." A substitute waits for the requester's tap. Wrong item: refuse or return, never "adjust" |
| Supplier invoice | Captured → Matched → Approved to pay → Part paid → Paid → Closed | Store keeper or accountant captures; system matches; accountant, and a manager over B, approves | Exception · Disputed · Cancelled | Exceptions: billed more than received, price differs, total does not add up, possible duplicate (supplier, number, total, photo hash), nothing received, no order, no e-invoice. Only Matched, or an Exception released with a named reason, can be paid |
| Payment | Proposed → Waiting approval → Approved → Paid → Confirmed | Accountant proposes a run; manager or Owner by band, never the proposer; payer records method and reference | Rejected · Sent back · Failed or pending · Reversed | Mobile money pending or sent to a wrong number is never Paid until a reference is confirmed. A supplier whose payment number changed in the last 24 hours cannot be in a run |
| Cash advance | Issued → Spending → Counted in → Settled | Approver; cashier or safe keeper; buyer; store keeper | Short · Overdue | See 7 |
| Expense | Draft (photo only) → Submitted → Approved → Paid → Posted → Locked | Whoever spent; approver by amount; accountant | Paid awaiting review (petty cash under UGX 50,000) · Rejected · Reversed | Same payee, amount and date within 3 days, or the same photo hash: "Is this the same one?" |
| Time entry | Open → On break → Closed → Approved → Locked | The person by PIN; supervisor | Auto-closed · Edited → Accepted or Disputed | See 11 |

The Transfer record and its states are V3-13 and live in `03`. The days-back limits for late and back-dated entries live in `04`.

### 7. The cash market run and the cash-advance ledger [P, W6 §7.2]
(1) **List:** To buy items marked "market" become a market list, each with last price paid. (2) **Cash out:** the approver taps; the cashier or safe keeper hands cash to the buyer; the advance sits in the buyer's name. (3) **At the market** (phone, works offline): per line quantity, unit, price paid, stall name, optional photo; transport is its own line. (4) **At the gate:** the store keeper weighs and counts without seeing what the buyer typed. (5) **Settle:** advance − spent = change, counted by the cashier; a gap over UGX 5,000 needs the manager. (6) **Voucher:** a numbered cash purchase voucher with both PINs stands in place of an invoice. (7) **Checks:** price against last price, bought against received; flags go to the accountant. (8) **Entries:** stock at received quantity × price paid; transport spread across the lines by value.
- **RB17** The advance stays on the person until settled. No new advance while one is open. An open advance appears on the day-close list and in Money now.
- **RB18** A till pay-out for stock must be tied to a type 4 request; a bare one is refused.
- **RB19** Tax: a market seller under UGX 10 million a year is outside the e-invoice rule, so the voucher is ordinary proof [rule V, GC §4.2; the reading is P]. One purchase above UGX 5,000,000 from a seller with no TIN is flagged "not deductible" [V, GC §4.2]. W6 and GA left this open; GC settled it. The venue's adviser confirms.

### 8. Suppliers [P, W6 §7.1, unless marked]
- **Price list** per supplier and item (pack, price, valid from and to, minimum quantity). **Last price paid** is stored on every delivery line and shown wherever a price is typed or approved, with the lowest price in 90 days.
- **Credit terms.** Due date = invoice date + credit days. Balance = invoices − payments − credit notes. An order that takes the balance over the credit limit is flagged.
- **RB20 Payment-number guard.** A change to a supplier's bank or mobile-money number needs a second person and a call to the old number; no payment to the new number for 24 hours; Owners and the accountant are told (W6 §9 row 26; W11 §1E row 115).
- **Statements.** Opening balance, invoices, credits, payments, closing, ageing 0 to 30, 31 to 60, 61 and over. The accountant ticks the supplier's own statement against it; differences become tasks.
- **Tax fields** [V, GC §4.2]: `tin`, `efris_status` (required, not required, unknown), and the supplier's fiscal number on each invoice. No income-tax deduction and no input VAT without an e-document when the supplier must use EFRIS. A missing one is an Exception "No e-invoice: cost may not be deductible".
- **Also:** score (on time, in full, price changes, returns) · standing orders with a weekly limit for bread, milk and soda · an empties ledger for crates, kegs and cylinders · a no-login order page · status new, approved, on hold, blocked.
- **Fraud covered** (W11 §1E): short delivery signed as full (blind count) · fake invoice (three-way match) · inflated price (last price on the card) · duplicate payment · one person orders, receives and pays (RB6) · diverted payment (RB20).

### 9. Budgets and par levels [P, W6 §8]
A budget is Branch + Section + category + week or month + amount. **Fixed** (cleaning, gas, repairs) is a UGX amount. **Flexible** (food, drinks) is a target % of that Section's net sales before VAT. Three numbers always show: committed, spent, left. Par levels are built: each store has a minimum and a fill-to; suggested quantity = fill-to − (on hand + on order − promised), in whole packs. Added: a usage view from the last 28 days, shown when it differs from par by more than 20 %, and an uplift for booked events.

### 10. Expenses [P, GA §4]
| P&L group | Categories for a Kampala venue | How it arrives | Notes (mark) |
|---|---|---|---|
| Occupancy | Rent, property rates, insurance | Recurring bill with the period it covers | Rent must be set and paid in shillings since 1 Jul 2017 [V, GA §4.1] |
| Utilities | Power (Yaka), generator fuel, water, internet and airtime | Quick add with units (kWh, litres) | Staff say "Yaka"; the service is now sold as "Light" [2H, GA §9] |
| Direct operating | Gas, charcoal and firewood, cleaning, pest control, garbage, laundry, smallwares, packaging, transport and porters | From stock issues, quick add, or a voucher with two PINs | Charcoal seldom has a receipt: counted in "no receipt" |
| Entertainment | DJs, bands, MCs; sound hire; match subscriptions; music rights | Till pay-out tagged to the night or event; recurring | 6 % withheld from any payment to a resident performer from 1 Jul 2026, no minimum [V, GC §3.3]; scope is adviser question T13 |
| Marketing | Boosts, printing, promoters; comps at cost | Photo; comps come from orders | Comps sit here by default, not in cost of sales |
| Repairs | Plumber, fridge technician, generator service | Photo, or request type 6 | Often no e-receipt |
| Admin and general | Trading and liquor licences, permits, security, bank, mobile-money and card charges, software, fees, stationery | Recurring; from statements | Restaurant trading licence grade I UGX 187,500 a year [V, GA §4.1]; liquor licence fee UNKNOWN; 0.5 % duty on mobile-money cash withdrawals [V, GC §6.3] |
| Labour-related | Night transport, medical, uniforms, staff party | Quick add | Shown under Labour as "other staff costs" |
| Not an expense | Wages paid · PAYE, NSSF and local service tax paid · VAT paid · loan principal · equipment over UGX 1,000,000 [P] · Owner drawings · deposits paid | Its own button: a **movement** | Penalties are an expense on their own line below EBITDA, not deductible [V, GA §4.4] |

**Four ways in, one ledger.** (1) Photo first: Add expense → camera → amount → category suggested → paid from (till, petty cash, mobile money, bank, Owner's pocket, not yet paid). (2) Recurring bill: appears in Bills due; one tap confirms. (3) Petty cash: a float with a custodian, a voucher with photo for each spend, counted at day close like a till. (4) Till pay-out: must pick a category, or "casual labour", "advance" or "Owner". Supplier invoices, market runs, stock issues, statement fees and comps arrive by themselves.
- **RB21** Every entry has two dates (when the cost belongs; when it was entered) and a covered period. Rent paid for three months costs one month each month.
- **RB22** Under UGX 50,000 from petty cash is "paid, awaiting review"; above it approval comes first, on the same Approvals list.
- **RB23** Tax fields on each entry: supplier TIN, VAT, fiscal number, EFRIS required (yes, no, unknown), tax withheld. A monthly **at-risk list** names costs that may not be deductible.
- **RB24** Each entry carries a Section or **Shared**. Shared is not split unless the Owner sets a named rule; the rule's name prints under the column.
- **RB25** Nothing is deleted: a wrong entry is reversed by a new one. After a lock, the correction lands in the open month with a link.
- **RB26** Photos: JPEG, PNG, WebP or PDF; real type checked; images re-encoded; 10 MB cap; private storage, 5-minute signed links [P, GE §2.7 rows T65 and T67, after outside guidance]; metadata is stripped at re-encoding [P, ours: not in GE]. Kept at least five years [V, GC §4.1].
- **RB27** A movement never reaches the P&L. Paying wages or tax reduces what is owed; "Owner took money" and "Owner put money in" post to the Owner account.

### 11. Labour-lite [P, GA §3]
| Level | What the venue does | What becomes true |
|---|---|---|
| 0 "One number" | Owner or accountant types total staff cost for the month, by Section | Monthly labour % and prime cost |
| 1 "Labour-lite" (the target) | Staff list with pay type and amount (guarded); PIN clock in and out; casuals added on the day with what they were paid | Daily labour %, prime cost, sales per labour hour, attendance, overtime flags |
| 2 "Rota and pools" | Weekly rota, breaks, service-charge pool, advances ledger, pay-support sheet | Scheduled against actual; fair shares; what is owed to whom |

Every labour tile states its level ("from monthly total", "from clock and pay rates", "not set up").
- **RB28** Labour cost is cost to the business: gross pay plus the employer's 10 % NSSF [V, GA §2.1 row 7]. PAYE, the employee's 5 % and local service tax are money held for others, not costs.
- **RB29** Salaried staff: monthly cost ÷ trading days, charged each trading day to the home Section or Shared. The accountant's month-end figure posts one true-up line; past days are not rewritten.
- **RB30** Clock: same PIN as sign-in; no clock-out with open tables or tabs in the person's name; an auto-close at business-day end is a flag for the supervisor, never trusted; every edit has a reason, nobody edits their own entry, and the person accepts or disputes it at the next clock-in; works offline with device and server time both kept.
- **RB31** Rates and bands (PAYE, NSSF, local service tax) are dated data the accountant edits, never code. PAYE bands changed on 1 Jul 2026 (nil to UGX 335,000 a month) [V, GA §2.1 row 1]; URA's own page still shows the old ones [V].
- **RB32** Off until a professional signs: charging breakages or shortages to staff (O14), recovery of advances from pay, PAYE and NSSF estimate columns, clock photos.

| Role | May see | Never sees |
|---|---|---|
| Owner; accountant (unless the Owner limits it to totals) | Everything | none |
| Manager (O5) | One staff-cost total a day and a Section; labour %; prime cost; hours; attendance; what each casual was paid from the till | Any salaried or hourly person's pay; advances; service-charge shares |
| Supervisor | Who is in, hours, late, missing clock-outs | Any cost |
| Staff | Own hours, edits, advance balance and share | Anyone else's |

**The three guards** that make "one total" real: (1) a Section total shows to a manager only with three or more paid people in it, else it folds into "Other"; (2) a draft rota's cost shows only on save, rounded to UGX 50,000; (3) no per-person cost in any report or file a manager can open. Every read of `staff_pay` is logged.

### 12. The management P&L, the cash bridge and break-even [P, GA §5]
Columns: each selling Section · Shared · Total · % of net sales before VAT (the label on screens is "net sales ex VAT") · last period · budget. Every line opens its entries, and an entry opens its photo (V3-6).

| Line | Formula | Source in Nimbus |
|---|---|---|
| **Sales** by Section | Line value after discounts and comps, before VAT, without service charge | Order lines, by "who made it" (V3-4) |
| Service charge collected (memo) | Sum on bills | Payments; not sales when shared out to staff |
| **Cost of sales** by Section; waste and variance shown apart | Usage at average cost: sales − reversals + remakes + waste + missing − found ± count adjustments | Stock ledger; true when counts are regular |
| **Gross profit** | Sales − cost of sales | computed |
| Labour: wages and salaries; casual labour; employer NSSF | RB28, RB29; sum of casual days; 10 % of eligible pay | `labour_day` (level 0 monthly, level 1 daily); till pay-outs; `staff_pay` flags |
| Staff meals; other staff costs | At cost; group Labour-related | Stock ledger; expense ledger |
| **Prime cost** | Cost of sales + labour | computed |
| Controllable expenses | Direct operating, utilities, marketing, entertainment, repairs, admin, spread by days covered | Expense ledger, consumable issues, statement fees |
| Cash over and short | Sum of till differences | Till closes |
| **Controllable profit** | Gross profit − labour − controllable expenses | The manager's bottom line |
| Occupancy | Rent, rates, insurance, spread | Recurring bills |
| **EBITDA** (operating profit before interest, tax and depreciation) | Controllable profit − occupancy | The Owner's headline |
| Depreciation, interest, income tax; penalties | Typed monthly by the accountant, else "from your accountant"; category Penalties | `accountant_line`; expense ledger |
| **Net profit** | Only when the lines above are filled | computed |

Daily is "Estimate"; weekly is "Provisional"; monthly is "Provisional" until the month is Locked. VAT is never on the P&L. At month close the system offers accruals: goods received not invoiced, wages owed, recurring bills not yet entered. **The cash bridge** sits under the monthly P&L as a waterfall:

| Row | Sign | Source |
|---|---|---|
| EBITDA for the month | start | P&L |
| Stock went up | − | Stock value, opening to closing |
| Paid in advance (rent, licences, insurance, deposits) | − | Covered period beyond month end |
| Owed to suppliers went up; wages, PAYE and NSSF owed went up | + | Supplier ledger; labour accrual less payments |
| VAT collected not yet paid over; service charge and tips held | + | VAT position; held-for-guests and staff ledgers (P4) |
| Guests and companies owe us more; mobile money and card not yet settled | − | House accounts; payment states (P4) |
| Equipment bought; loan principal and interest; tax and penalties paid | − | Capital flag; movements |
| Owner took out (put in) | − (+) | Owner account |
| **Change in cash** | result | Must equal closing less opening of tills, safe, petty cash, wallets and bank. Any gap shows as **Unexplained**, in red |

**Break-even.** Fixed costs F = occupancy + salaried labour + recurring bills + loan interest. Variable rate v = cost of sales % + casual and hourly labour % + variable expenses %, over the last 8 weeks. Break-even sales = F ÷ (1 − v). The card reads: "Break-even this month: UGX 54.5 m. Sold so far: UGX 38.2 m (day 19). At this pace you pass it on the 27th." (figures made up). Before 8 weeks of data it says "Estimate from 3 weeks" and names the missing inputs.

### 13. What the accountant gets (V3-14) [P, GA §6.5, §7, unless marked]
W6 proposed a purchase ledger with no general ledger; GA found the ledger already built and proposed reusing it, hidden; V3-14 follows GA.

| Feature | What it does | Rule |
|---|---|---|
| Close checklist | One screen a month: days closed, counts posted, deliveries without invoices, expenses waiting, bills not entered, wallets and bank unmatched, unanswered time edits | A month cannot lock with red rows unless the Owner overrides with a reason |
| Locks | Day states follow V3-10 (Closed, Signed). A month is Locked by the accountant. A **tax lock** is set on a Locked month once its VAT return is filed; only an Owner lifts it. It is a flag on a Locked month, not another state (V3-37) | A correction after a lock is a new dated entry in the open month, linked to the old one |
| Posting engine | At day close it writes balanced journals from the day's entries into the built ledger tables (`PostingRun`, `JournalEntry`), on a fixed chart of about 60 accounts | Journals are derived and can be rebuilt until the month is Locked. If they do not rebuild to the same totals in tests, fall back to exporting listings and totals (GA §6.5) |
| Journal export | Neutral file first (date, reference, account, debit, credit, tax code, Section, Branch, source). Numbered, hashed, stamped "sent" | Blocked while a used account is unmapped. A re-export shows only the difference. Tally format next, then others by demand |
| VAT pack | Output VAT from fiscalised receipts by rate; input VAT with TIN and fiscal number; a "not claimable" list; Nimbus sales against the EFRIS total | Nimbus prepares; the accountant files. Input VAT must be claimed within six months [V, GA §0 item 10] |
| Withholding tracker | "Held from us": a client pays less 6 %; certificate chased; a tax credit, not a discount. "We must pay": performers, and all suppliers if the Business is a designated agent; due by the 15th | 6 % by a designated agent on payments over UGX 1,000,000 in aggregate [V, GC §3.1]. VAT withholding no longer applies where an e-invoice is issued, from 1 Jul 2026 [V, GC §3.5] |
| Statements, calendar, register | Supplier and debtor statements; wallet and bank matching reused from P4; statutory dates (15th: PAYE, VAT, withholding, NSSF); licences and consents with expiry dates | Push three working days ahead; 30 days before an expiry |
| Audit file and monthly pack | One download a period: journals, listings, photos, counts, approvals log, lock log, edits after close, users and rights, mapping. A read-only auditor role with an end date. The pack goes by email each month | Records kept five years after the tax period [V, GC §4.1] |

### 14. Deliberately not built
| Not built | Why | What would change that |
|---|---|---|
| Payroll, payslips, filing PAYE or NSSF | The accountant does it in a package they know; rates change (RB31) | A tax partner; then revisit |
| Balance sheet, trial balance screens, year-end | Opening balances, fixed assets, loans and equity are not born in a POS; Nimbus would answer for the books | Over a third of pilot venues have no accountant and no package: offer it as a tier from the same engine |
| Manual journals | Every entry must come from a document with a source | The same tier, with a named bookkeeper role |
| Live links to accounting packages | One connector a package; evidence on what Ugandan venues use is from 2016 and thin [V, GA §6.2] | Three or more venues ask for the same package |
| Multi-currency ledger; depreciation | Record the shillings paid and the rate; the rest is the accountant's | A Branch outside Uganda (`03`) |
| The 29 old accounting screens (12,627 lines) | Pre-kit; not rebuilt one for one: they stay behind a flag, code kept, while P4 and P6 build the screens V3-14 keeps (V3-32) | The tier above |

### 15. Screens
Each has empty, loading, error and offline states at 360 to 390 px, one filled button and 44 px targets. Tap paths start from each role's home in `02` (the accountant lands on Money, the store keeper on Stock); on the Owner's bar (V3-30) Money is a page under Reports, one tap more. Receiving and a market run are one tap a line by nature; the three-tap rule holds for starting and finishing them (W6 §11).

| Screen | Who | On it | Main action | Tap path from the role's home | Phone and laptop |
|---|---|---|---|---|---|
| Ask the store; Buy now | Chef, bartender, supervisor | Suggested list from levels; where else the item sits ("Back bar has 9"); cash needed and reason for an urgent buy | Send | Store → Ask the store → Send (2); Store → Buy now (3) | Phone and tablet |
| Approvals | Supervisor, manager, accountant, Owner | Cards as in 4; flagged first | Approve | Today → Needs you → Approve (2); 1 from a push | Phone first; a table on laptop |
| Requests | Store keeper | Ready, on its way, short | Issue (own PIN) | Store → Requests → Issue (2 + PIN) | Tablet |
| To buy | Store keeper, buyer | Lines by supplier and delivery day; cut-off clock | Send for approval | Stock → To buy → Send for approval (2) | Laptop first |
| Receive | Store keeper | Today's orders; count sheet with flags | Post | Store → Receive → pick the order (3), then one a line | Tablet or phone |
| Market run | Buyer | List, last price, cash left | Done | To buy → Market list; one tap a line | Phone, offline |
| Invoices; Pay | Accountant, store keeper | Photo, match result, exceptions; due this week and the run total | Approve to pay; Propose run | Books → Invoices → photo (3); Books → Pay → Propose (2) | Laptop first; capture on phone |
| Supplier | Accountant, buyer | Prices, balance, statement, score, guarded payment number | New order | Stock → Suppliers → one supplier (3) | Laptop |
| Add expense; Bills due; Petty cash | Manager, accountant, custodian | Camera, amount, category, paid from | Save; Confirm | Money → Add expense (3 + amount); Money → Bills due → Confirm (2) | Phone |
| Clock; Me | All staff | In, out, break; own hours and edits | Clock in | Lock screen → Clock (1 + PIN) | Lock screen |
| Team | Supervisor, manager | Who is in; casuals today; staff-cost total | Fix; Add casual | Team → Who is in → Fix (3) | Phone, tablet |
| Profit | Owner, accountant | Answer (EBITDA), trend, lines by Section, exceptions, entries | none (reads) | Money → Profit (2); a line opens its entries (3) | Table on laptop; cards on phone |
| Cash and Owner account | Owner | Position, bridge, Unexplained; "I took money" | Record a movement | Money → Cash, or Money → Owner account (2) | Phone |
| Books | Accountant | Close checklist, export, VAT pack, withholding, statements, audit file | Lock month | Books → Close month (2) | Laptop |

### 16. Measures and right keys
- **Measures** (ids from W3; all join the registry of `02`): J1 to J11 purchasing (purchases, price movers, delivered in full, three-way match, payables ageing, cash purchases, request cycle time, fill rate) · F1 to F11 labour · K1 to K14 profit and cash (controllable profit, break-even, spend by category, VAT position, Section contribution, budget variance) · G10 pay-outs. New [P]: time to approve · market-run share · goods received not invoiced · cash advances outstanding · credits expected · wages owed · at-risk deductions · no-receipt total · Unexplained cash.
- **Right keys** (colon form; mapped in `04`'s key file; limits live on the role's key row): `purchasing:requisition:create`, `:approve:first`, `:approve:final` · `purchasing:order:create`, `:approve`, `:send`, `:edit_approved`, `:close_short` · `purchasing:cash_purchase` (UGX a day) · `purchasing:invoice:record`, `:mismatch:accept` · `purchasing:payment:request`, `:approve`, `:record` · `purchasing:budget:set`, `:override` · `purchasing:chain:edit` · `supplier:pay_details:edit` (always a second person) · `stock:delivery:receive`, `:receive:no_order`, `:reverse` · `cash:payout` · `pos:expense:create`, `:approve` · `pos:labour:clock`, `:time:edit`, `:cost-total:read`, `:casual:pay` · `pos:hr:compensation:read`, `:write` · `pos:money:owner-account` · `period:month:lock`, `:unlock` · `pos:accounting:export`, `:rates:write` · `pos:audit:read`. O15 rewords R14 so that a supervisor may ask the store, raise type 4 and approve petty cash to UGX 50,000, and still never holds orders, suppliers, invoices or ledgers.

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Request | Store, Stock, Event, Me, Till | `request`, lines, steps | Nothing until the next document; budget "committed" on approval | Approvals; Needs-you; the requester's list | Cycle time, fill rate, time to approve | Matrix rows 1 to 7 | Raise by type key; approve by band and limit | Send back, change, withdraw; copy a rejected one | Closed, Closed short, Expired; in the audit file |
| Purchase order | To buy | `purchase_order` (supplier joined) | Budget; expected deliveries | To buy; the gate list; the supplier's page | Open orders in Money now; delivered in full | Rows 10 to 12 | Buyer builds; approver by band; supplier confirms | Amended (re-approval over tolerance) | Closed; PDF to the supplier |
| Delivery | Receive, at the gate | `delivery`; stock ledger `RECEIVE` | Stock on hand; average cost; "cost changed" dishes; received not invoiced | Receive; Stock; the order | Purchases (J1); stock value | Rows 12, 13 | Receiver posts; manager decides Held | Reversed same business day; else a return | Matched to an invoice; listing in the pack |
| Supplier invoice | Invoices (photo or typed) | `supplier_invoice` on the AP tables | Payables; input VAT list; at-risk list | Invoices; supplier statement; Money now "we owe" | Payables ageing (J8); three-way match (J7) | Row 14 | Accountant; manager accepts a mismatch | Credit note; Disputed; Cancelled | Paid; journal; VAT pack |
| Payment | Pay | `payment` + allocations | Supplier balance; cash, wallet or bank; withholding entry | Pay; statement; cash bridge | Net cash flow (K10) | Rows 15, 16; remittance later | Proposer never approves | Reversed, with an Owner | Confirmed against the statement (P4) |
| Cash advance | Approvals, then cashier | `cash_advance` | Till or safe expected balance; the buyer's balance | Money now; day-close list | Advances outstanding | Row 17 | Manager approves; cashier issues and counts in | Short, with the manager's note | Settled; voucher in the audit file |
| Expense | Add expense, Bills due, Petty cash, Till | `expense` | P&L by Section; cash position; at-risk list | Spend by category (K8); P&L drill | K2, K8, K14 | Approver; accountant | Create by key; approve by limit | Reversing entry, linked | Posted, Locked; journal; photo kept 5 years |
| Time entry | Lock screen → Clock | `time_entry`, `time_edit` | `labour_day`; staff-meal heads | Team; Me; People page | F1 to F9 | The person on an edit; supervisor on auto-close | Own PIN; supervisor edits, never own | Edit with reason, accepted or disputed | Locked; pay-support sheet (level 2) |
| Journal and locks | Day close; Books | Built ledger tables; `period_lock`; `journal_export` | Stops changes inside the period | Books; "changed after close" marks | Control totals; nightly tie-out | Accountant; Owner on an override | `period:month:lock`; Owner lifts the tax lock | New dated entry; re-export of the difference | Export file; audit file |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | The same request is sent twice (double tap, or a phone that was offline) | One idempotency key; a near copy (same Section, 80 % same items, 24 hours) warns requester and approver |
| 2 | Two approvers decide at once | First decision wins; the second sees "Already decided by…". Document approvals are online acts, so an offline approver cannot race |
| 3 | The approver opens an old link after the request changed | Sign-in first; the page says "Changed since you were asked" and shows the change (RB9, RB13) |
| 4 | The approver has left, or is sacked, with requests waiting | RB16 |
| 5 | The timer runs out | Reminder, then the next person; never approved by silence; Expired at 7 days (RB7) |
| 6 | A sent-back request that nobody answers | Reminder at 24 hours; Expired at 7 days [P] |
| 7 | The Owner is the last step and is away for a month | A stand-in is named before "away" starts; the on-site urgent rule still works to Band A. A sole Owner with no stand-in: **OPEN**, Moses (RB-O2) |
| 8 | Husband and wife are requester and approver | An Owner marks the pair; they cannot approve each other above Band A; a pair report shows it (GE §8 row 7) |
| 9 | Internet is down at the store | Requests are saved on the device, numbered from a device range, and sent later. On a device working alone an issue and a receipt are blocked; through the venue hub both work with a PIN (`09` G.4 row 14). Remote approvals wait. The urgent rule by PIN at a shared till to Band A works through the hub; on a device working alone it is blocked unless the Owner's switch is on (V3-26) |
| 10 | An order is cancelled after it was sent and the goods come anyway; or the gate device was offline and missed the cancellation | The gate list shows "cancelled": refuse. A count already posted offline lands as Held, "order cancelled"; the manager accepts under a new approval or raises a return [P] |
| 11 | Stock issued on an offline device is received before the issue has synced | `09` G.4 row 14 rules it out inside a Branch: a device working alone may ask but may not issue or receive, and through the venue hub both acts sit on the same hub, so the issue is always there first. Between Branches see `03` scenario 16 |
| 12 | The supplier delivers a different brand or size | Substitute line; the requester accepts on their phone; the right item is received; price compared |
| 13 | A delivery comes with no order (bread, milk, the soda truck) | "Receive without order" makes an after-the-fact order for approval; regular ones become standing orders |
| 14 | The invoice says 50 kg, the scale says 47 kg | Receive by the scale; the driver signs; a debit note for 3 kg |
| 15 | Receiver and driver sign for goods that never came | Blind count, photo of the note, random second counts, orderer is not receiver |
| 16 | A delivery arrives when the store keeper is off | Named stand-ins receive; goods "received, unchecked" must be counted before day close, where they are listed [P] |
| 17 | Yesterday's delivery is entered today and the day is Closed | A back-dated entry with the right (store keeper 2 days, manager 7 for stock; `04` RS35), a reason and the "dated back" mark with both dates; cost is reworked. A Signed day takes a prior-day adjustment. A Locked month refuses (V3-10). OPEN (pass 3, GAPS G-78): "cost is reworked" meets a frozen cost. Lines sent before the correction keep the cost frozen at Send (V3-7), so a crate price typed as a bottle price at receipt stays on that night's lines, and no "cost restated" entry exists. Planner, before P2 (`02` scenario 12) |
| 18 | A delivery was posted in error | Reversed the same business day by a manager; later it is a return (GG §2 row 41) |
| 19 | The market price is 20 % above what was approved | The buyer may spend 10 % over; beyond that, buy less or get a new tap |
| 20 | Market cash is not accounted for by evening; or the buyer leaves holding an advance | RB17. On leaving it stays on the exit checklist; an Owner writes it off as "staff debt written off", a visible P&L line (GA §8 row 28) |
| 21 | The market seller has no TIN and no receipt, every day | RB19 |
| 22 | A supplier "changes" the mobile-money number by message | RB20 |
| 23 | A supplier invoice arrives after the month is Locked | Posted in the open month; its own date is kept for reference |
| 24 | A supplier takes a deposit, then fails holding it and 40 crates of empties | The supplier advance has its own approval and is flagged at 14 days. Write-off by an Owner, shown on its own line. Tax treatment: **OPEN**, accountant (GG §4 no. 77) |
| 25 | A supplier is also a customer with a house account | No netting inside Nimbus; one party, two balances side by side. **OPEN**, accountant (GG §4 no. 38) |
| 26 | A year-end rebate on volume | A supplier credit note with reason "rebate"; it lowers cost of sales in the month received; past days are not re-costed [P] |
| 27 | Tapas Kololo asks Tapas Downtown for stock, or both want one supplier order | P6 stores the Branch and `fulfil_from` on every record. Grouping, cut-off and allocation are P9 (`03`); until then each Branch orders alone |
| 28 | The Owner takes cash from the drawer, or pays the electrician from a personal phone | Owner account movements; the second raises what the business owes the Owner; neither is an expense twice |
| 29 | A receipt turns up after the month is Locked | Entered in the open month with its real date and a link; reports show "as closed" or "as now known" |
| 30 | The DJ is paid cash at 3 a.m. | The business day decides, not the calendar. A till pay-out tagged Entertainment and to the event; the withholding split opens and the net leaves the till |
| 31 | A casual is paid from the till at 2 a.m., and reaches day 90 | Pay-out "casual labour": labour of that business day and Section. The month's total is kept; over UGX 335,000 is flagged for PAYE [V, GA §2.1]. At 90 days in a row the Owner is warned about the four-month rule [2H, GA §2.1] |
| 32 | Salary is paid in two parts, or late | Cost accrues daily; each payment lowers "wages owed"; the P&L does not move |
| 33 | The till is short and the cashier is told to pay; a tray of glasses is dropped | The cost posts on the day. "Charge to staff" stays off (O14); the Employment Act does not list it as a permitted deduction [V, GA §0 item 6] |
| 34 | A company pays its event invoice less 6 % | Recorded in full with a "tax held by customer" part; the certificate is chased |
| 35 | Journals were exported, then a past day changes | The next export shows only the difference, as reversing and new entries |
| 36 | Service charge is shared out at month end | **OPEN**: how Kampala venues share it is UNKNOWN (GA §1.3). Level 2 offers equal, by days, by hours or by points; Moses and each venue decide (RB-O6) |
| 37 | A supplier gives "buy ten, one free", or a brand's rep leaves promotion bottles, on an ordinary trading day | **OPEN** (pass 3, GAPS G-79): bonus stock has a rule only for events (`08` EG-15: received at nil cost with a purpose, never moving the average cost; P8). At the first venue it is received at nil and drags the average cost down, or is not received and shows as stock "found". Planner, with `06`; P2 or P7 |
| 38 | A tax officer asks for the day's Z report; or EFRIS is down | **OPEN** (pass 3, GAPS G-91): a Z daily report made at each day close and a price look-up report for EFRIS downtime (regulation 10 [2H, GC §4.1]) are in no document, Design 13 included. The adviser confirms; the planner places them beside the Day report of `02`, P4 |

## Build steps
| Step | Content | Phase | Prompts | Done when | Test |
|---|---|---|---|---|---|
| B1 | Expense ledger: categories, photo-first add, paid from, pay-out categories, petty cash, safe uploads, duplicate guard | P6 | 2 | A pay-out cannot be saved without a category | Bad-file set refused; same photo twice asks |
| B2 | Recurring bills, covered periods, movements, Owner account | P6 | 1 | Quarterly rent costs one month each month | Spread adds to the bill to the shilling |
| B3 | Labour-lite levels 0 and 1: guarded pay, clock, edits, casual days, `labour_day`, the three guards | P6 | 2 | Daily labour % shows with its level | A manager's route returns no pay field |
| B4 | Request record, rule engine, approvals on the built engine with an Owner level, types 1, 2, 9, 10, 12 | P6 | 2 | A kitchen request over Band B waits for the manager | Self-approval refused on app, till and link |
| B5 | Suppliers joined to deliveries, price lists, To buy → order, approve, send, supplier page | P6 | 2 | An order skips approval only when RB4 allows | Edit after approval returns to waiting |
| B6 | Receive with a blind count, nine flags, rest coming, substitute, returns | P6 | 1 | Expected quantity is absent before the count | Field snapshot of the receive route |
| B7 | Market run, cash advance, urgent buy, reimbursement (types 4, 5, 14) | P6 | 1 | A second advance is refused while one is open | Bare stock pay-out refused |
| B8 | Supplier invoice, three-way match, payment run, supplier ledger and statement, payment-number guard | P6 | 2 | Billed 50, received 47 cannot be paid | Changed number blocked from a run for 24 hours |
| B9 | The 20 messages, timers, away, link tokens | P6 (mailer and job runner from P2; push from P5) | 1 | The accountant's email arrives on approval | 100 GET and HEAD calls to a link change nothing |
| B10 | Management P&L, cash bridge, break-even, in the registry | P6 (kit from P5) | 2 | Every line opens its entries | Remove one expense fixture: Unexplained turns red |
| B11 | Posting engine, chart, mapping, close checklist, month and tax locks, neutral export | P6 (days model from P3) | 2 | A closed day rebuilds to the same hash twice | Unmapped account blocks export; write into a Locked month refused |
| B12 | VAT pack, withholding tracker, audit file, auditor role, monthly pack | P6 | 1 to 2 | The pack ties to EFRIS totals from P4 | Planted missing fiscal number appears as not claimable |
| B13 | Budgets, standing orders, empties ledger, the other 16 messages, types 6, 7, 11, 13, 15 | P6 | 1 to 2 | Over budget adds an approver | Request at 101 % of budget shows the extra step |
| B14 | Labour level 2: rota, breaks, service-charge pool, advances, pay-support sheet | P6; rota and pools are not named in P6's row | 2 | Rota cost never shows an exact change | Add one person: total moves by a rounded step |

B1 to B11 are 18 prompts and B12 to B14 add 4 to 6: 22 to 24 in all, inside P6's 20 to 25, whose row now names B12 and B13 but not the rota and pools of B14 (RB-O9). Type 8 (event stock) is counted in P8; the group order, cut-off, allocation and group P&L in P9. The first venue does not get P6 (O2). V3-35 gives it a monthly staff-cost number (level 0) and its five largest recurring bills: one prompt, taken from B2 and B3 into the first venue's cut of P5, so "spending" is not blank on day one.

## Checks and gates (each must be red on a planted fault)
| No. | Gate | Planted fault |
|---|---|---|
| 1 | Self-approval is impossible for every request type on app, till PIN and link | A new type without the check |
| 2 | No GET or HEAD changes state (approval links covered); a time-out never approves | An "approve by GET" link; a timer that sets Approved |
| 3 | An edit after approval cancels the approval | Lines changed between approve and order |
| 4 | Split watch | Three requests of UGX 90,000 to one supplier in a day stay in Band A |
| 5 | Blind receiving | Expected quantity added to the count sheet response |
| 6 | Pay only Matched, or released with a reason | An Exception invoice inside a payment run |
| 7 | Payment-number guard | A changed number paid within 24 hours, or changed by one person |
| 8 | Pay privacy: field snapshot per role; group of three; rounding | `amount` from `staff_pay` in a manager's list |
| 9 | Journals balance, rebuild to the same hash, and tie to the sub-ledgers nightly | A posting rule that drops a VAT line |
| 10 | A Locked month refuses; the correction lands in the open month, linked | A direct write with a date inside the lock |
| 11 | The cash bridge closes to zero on the demo Branch | A movement left out of the bridge |
| 12 | Uploads: bad files refused; metadata stripped; another Business cannot fetch | SVG added to the allowed types |
| 13 | Daily shares of salary add to the month, including a 29 February month; one event sends one message a person | Division by calendar days; an approver emailed twice |

## For the owner
| No. | Decision | Default |
|---|---|---|
| O2 | The first venue goes live without P6 | Yes; V3-35 pulls level 0 and the five largest recurring bills into the first venue's P5, so "spending" is not blank |
| O5 | Managers see one staff-cost total, never a person's pay | Yes, with the three guards |
| O12, O14 | Charging breakages or shortages to staff; recovering advances from pay | Off, hidden, until the lawyer rules |
| O15 | Reword R14 so a supervisor may raise a cash market run that a manager approves | Reword |
| RB-O1 | The four bands and who sits in each | W6's: 200,000 · 1,000,000 · 5,000,000 · above |
| RB-O2 | Who stands in for a sole Owner on the last step | The accountant up to Band C; Band D waits for the Owner |
| RB-O3 | Three switches: budget reached (add an approver, or stop); comps (marketing, or cost of sales); Shared costs (split by a rule, or not) | Add an approver; marketing; not split |
| RB-O4 | Labour level at the start | Level 0 on day one; level 1 within a month |
| RB-O5 | Performer withholding switched on | On at 6 %, once the adviser answers T13 |
| RB-O6 | Service-charge sharing method, and whether the house keeps a part | Not built before level 2; then equal by days worked, house share nil |
| RB-O7 | Which package each pilot venue's accountant uses | Ask the first ten; neutral file until three agree |
| RB-O8 | Mail provider and sender address; when SMS and WhatsApp are switched on | One provider chosen in P2; SMS and WhatsApp stay off |
| RB-O9 | P6 is now 20 to 25 prompts in `10` and holds B12 to B14; build B13 and B14 with the rest, or let them wait | B12 with the rest; B13 and B14 after the first month of use |

## Still unverified
- Odoo was read through a fetch tool, three long files were cut, and Enterprise code is private (W6 §14). Nothing was tested against a signed-in Odoo or ERPNext.
- Bands, tolerances and time limits are starting points; no venue has tried them (W6 §14 item 13).
- SMS and WhatsApp prices rest on one provider's blog and one reseller's page [2H]. Web push on staff phones is [PK]. No mail provider is chosen.
- Whether a restaurant must stock ingredients into EFRIS (adviser T1); the current list of designated withholding agents; the date of assent of the Income Tax (Amendment) Act 2026; whether a DJ on a wage or a sound-hire firm is a "public entertainer" (T13): all UNKNOWN (GC §12). The no-TIN rule was read in the Act as at 23 Dec 2024; W6 found a note that it changed on 1 Jul 2025; GC treats it as in force.
- The Employment (Amendment) Act 2025 was not read; the casual period may move from four months to six (GA §12).
- How Kampala restaurants share service charge; whether advances, breakages and shortages may be recovered from pay; whether shared service charge is wages for PAYE and NSSF: UNKNOWN (GA §2.4).
- Which accounting packages Ugandan restaurants use: UNKNOWN; the only figures are from 2016 (GA §6.2). No East African benchmark exists for labour % or prime cost (W3; GA §12).
- Whether the built posting engine rebuilds journals to the same totals is untested; the code was read by D1 only. How uploads are stored today is UNKNOWN (GE §11).
