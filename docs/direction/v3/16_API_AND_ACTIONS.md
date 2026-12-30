# Every act, its button and its endpoint

Made by `books/make_16.py` from `books/actions.json` (28 Dec 2026). **801 acts** on 126 pages: 191 have their endpoint in the code today, 195 have part of it, 415 are new. 30 more rows repeat an act of another role and point to it.

## The rules

1. **No act without all of these:** a page, a button, a role, an endpoint, a right, the tables it writes, who is told and where, the report it lands in, what it posts, what it does with no internet, and what undoes it. The list is the contract: a run that adds an act adds its row, and `books/check_actions.py` fails when a field is empty, a role or a page does not exist, two rows share an address, or a posting names a rule that is not in `posting_rules.json`.
2. **Addresses:** `/v1/` and a plural noun; an id; an act that is not a plain change is `POST …/{id}/void`. `/v1/orders/{id}` is the guest's bill, `/v1/supplier-invoices/{id}` the supplier's. No address says "bills".
3. **Every write** carries a key that makes a second press harmless, the version it was read at, the machine and the person. It answers with the new state, never "ok".
4. **Every read of a figure** answers value, comparison, "as at" and whether it is whole ("38 of 41 tills"), and the address of its own rows.
5. **An answer that needs a second person** is one record, a question: who asks, of whom, about what, until when. It stands in that person's Needs you, and the answer in the asker's.
6. **Pay is never in a shared answer.** An endpoint that a manager may read has no field for one person's pay; it is absent, not empty.

## Counted by run

| Run | Acts |
|---|---|
| S1 | 128 |
| S2B | 64 |
| S2 | 57 |
| T39 | 46 |
| L3 | 42 |
| L4 | 37 |
| S3 | 35 |
| T45 | 25 |
| L5 | 21 |
| L1 | 20 |
| T23 | 20 |
| T21 | 19 |
| T43 | 19 |
| L6 | 18 |
| T28R | 17 |
| T22 | 16 |
| L7 | 14 |
| T48 | 14 |
| T46 | 14 |
| S4 | 13 |
| L2 | 13 |
| T38 | 13 |
| T30 | 12 |
| T20 | 12 |
| T27 | 11 |
| T18P | 11 |
| T57 | 9 |
| T19 | 8 |
| T40 | 6 |
| T26 | 6 |
| T18A | 6 |
| T28 | 5 |
| T54 | 4 |
| T17 | 4 |
| T36 | 4 |
| T59 | 4 |
| T58 | 4 |
| T44 | 3 |
| T35 | 3 |
| T37B | 3 |
| T33 | 3 |
| T47 | 2 |
| T34 | 2 |
| T18B | 2 |
| T18W | 2 |
| T50 | 2 |
| T51 | 2 |
| T55 | 2 |
| T60 | 2 |
| T29 | 1 |
| T16A | 1 |

## Page by page

"In code": yes, part, or new. "Posts" names the rule in `posting_rules.json`.

### F1 Floor

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-ORD-009 | Take back a Send within some seconds | Undo | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/sends/{sendId}/undo` | part | P-44 | A-ORD-008 | S1 |
| A-ORD-042 | Find an order, a tab or an old bill | Find | waiter, cashier, supervisor, host, runner, bartender, headbar, manager, accountant, auditor | `GET /v1/orders` | yes | none | read only | S1 |
| A-TBL-001 | See every table as it stands | Floor | waiter, cashier, supervisor, host, runner, bartender, headbar, manager | `GET /v1/tables` | yes | none | read only | S1 |
| A-TBL-002 | Hear of every change on the floor within a second | By itself: Live | waiter, cashier, supervisor, host, runner, bartender, headbar, manager, chef, headchef | `GET /v1/updates` | part | none | read only | T18A |
| A-ORD-036 | Start a takeaway for a person or an app | New bag | cashier, supervisor, waiter, bartender, headbar, manager | `POST /v1/orders/takeaways` | part | P-20, P-01, P-03 | A-ORD-033 | S1 |
| A-ORD-037 | Say the bag is packed | Bagged | cashier, runner | `POST /v1/orders/{orderId}/bagged` | new | none | A-ORD-039 | S1 |
| A-ORD-044 | Ask a station how long a table will take | Ask the kitchen how long | waiter, supervisor | `POST /v1/stations/{stationId}/questions/how-long` | new | none | it closes by itself when the food is ready | S1 |
| A-TBL-003 | Open a tab for people with no table | New tab | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/tabs` | yes | none | A-TBL-005 | S1 |
| A-TBL-018 | Close a part of the house for tonight | Close the garden | supervisor, manager | `POST /v1/areas/{areaId}/closures` | part | none | A-TBL-019 | S1 |
| A-TBL-019 | Open it again | Open the garden again | supervisor, manager | `POST /v1/areas/{areaId}/closures/end` | new | none | A-TBL-018 | S1 |
| A-TBL-020 | Take one table out of use tonight | Out of use tonight | supervisor, manager | `POST /v1/tables/{tableId}/out-of-use` | part | none | A-TBL-021 | S1 |
| A-TBL-021 | Use the table again | Use it again | supervisor, manager | `POST /v1/tables/{tableId}/in-use` | part | none | A-TBL-020 | S1 |
| A-TBL-022 | Say a table is clean | It is clean | waiter, runner, host, cashier, supervisor, manager | `POST /v1/tables/{tableId}/clean` | part | none | none: it is taken again by seating | S1 |
| A-TBL-023 | Seat people who walk in | Seat them here | host, supervisor, waiter, manager | `POST /v1/seatings` | new | none | A-TBL-024 | S1 |

### F2 Order

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-007 | Read the menu a waiter sells from | The menu, by group | waiter, cashier, supervisor, bartender, headbar, manager, chef, headchef, accountant, owner | `GET /v1/menus/current` | yes | none | read only | S1 |
| A-MNU-008 | Find a dish by its first letters or by an ingredient | Search | waiter, cashier, supervisor, bartender, headbar, manager | `GET /v1/menu-items/search` | new | none | read only | S1 |
| A-ORD-001 | Open an order on a table by choosing guests or an allergy, or by the first dish | Guests | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders` | yes | none | A-ORD-033 | S1 |
| A-ORD-004 | Add a dish or a drink to the order | Add | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/lines` | yes | none | A-ORD-006 | S1 |
| A-ORD-005 | Change a line that is not sent | Change | waiter, cashier, supervisor, bartender, headbar, manager | `PATCH /v1/orders/{orderId}/lines/{lineId}` | yes | none | the same action | S1 |
| A-ORD-006 | Take off a line that was never sent | Remove | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/lines/{lineId}/remove` | yes | none | A-ORD-004 | S1 |
| A-ORD-007 | The same round of drinks again | Same again | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/same-again` | new | none | A-ORD-006 | S1 |
| A-ORD-008 | Send what is written to the kitchen and the bar | Send | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/send` | yes | P-44 | A-ORD-009 | S1 |
| A-ORD-011 | Send what was held | Send what waits | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/fire` | yes | P-44 | A-ORD-009 | S1 |
| A-ORD-027 | Print the bill, and again when it changed | Print the bill | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/bill-prints` | yes | none | none: a printed bill stays; a new version follows | S1 |
| A-TBL-016 | Ask to take over a colleague's table | Ask for this table | waiter, bartender | `POST /v1/orders/{orderId}/take-over-requests` | new | none | A-ORD-025 | S1 |
| A-ORD-002 | Set or change how many guests | Guests | waiter, cashier, supervisor, bartender, headbar, manager | `PATCH /v1/orders/{orderId}` | new | none | the same action with the old number | S1 |
| A-ORD-003 | Write an allergy for the table or for one guest | Allergy | waiter, cashier, supervisor, bartender, headbar, manager | `PUT /v1/orders/{orderId}/allergies` | part | none | the same action with it taken away, and the cook reads "Chan | S1 |
| A-ORD-010 | Hold a dish back until later | Hold back | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/lines/{lineId}/hold` | yes | none | A-ORD-011 | S1 |
| A-ORD-012 | Send a whole course for the table ("mains now") | Mains now | waiter, bartender, headbar, supervisor, manager | `POST /v1/orders/{orderId}/courses/{courseNo}/fire` | new | P-44 | A-ORD-009 | S1 |
| A-ORD-013 | Write in something that is not on the menu | Not on the menu | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/open-lines` | yes | P-01, P-84 | A-ORD-016 | S1 |
| A-ORD-014 | Tell the kitchen a sent dish must be made another way | Change, tell the kitchen | waiter, bartender, headbar, supervisor, manager | `POST /v1/orders/{orderId}/lines/{lineId}/change` | new | none | the same action | S1 |
| A-ORD-015 | Ask to take off a sent dish | Void a dish | waiter, cashier, bartender | `POST /v1/orders/{orderId}/lines/{lineId}/void-requests` | yes | none | A-ORD-025 | S1 |
| A-ORD-016 | Take off a sent dish, all of it or some of it | Take it off | supervisor, headbar, manager | `POST /v1/orders/{orderId}/lines/{lineId}/void` | part | P-10 | a new line; the old one stays with its name | S1 |
| A-ORD-018 | Change the price of one line | Change a price | supervisor, manager | `POST /v1/orders/{orderId}/lines/{lineId}/price` | yes | P-05 | the same action back to the menu price | S1 |
| A-ORD-019 | Give a dish on the house | On the house | waiter, bartender, supervisor, manager | `POST /v1/orders/{orderId}/lines/{lineId}/on-the-house` | yes | P-06, P-08 | A-ORD-020 | S1 |
| A-ORD-021 | Ask for or give a discount on what is on the bill | Discount | waiter, cashier, bartender, supervisor, manager | `POST /v1/orders/{orderId}/discounts` | yes | P-05 | A-ORD-022 | S1 |
| A-ORD-024 | Answer by PIN on the machine of whoever asked | Your PIN | supervisor, manager | `POST /v1/approvals/{approvalId}/pin` | yes | none | the opposite act | S1 |
| A-ORD-030 | Move a dish to the right table | Wrong table | waiter, cashier, supervisor, manager | `POST /v1/orders/{orderId}/lines/{lineId}/move` | yes | none | the same action back | S1 |
| A-ORD-033 | Cancel a whole order | Cancel the order | waiter, supervisor, manager | `POST /v1/orders/{orderId}/void` | yes | P-10 | a new order; the old one stays | S1 |
| A-ORD-040 | Report a dish that never came though the ticket says it was taken | It never came | waiter, supervisor | `POST /v1/orders/{orderId}/lines/{lineId}/not-served` | new | none | say it came | S1 |
| A-ORD-045 | Ask a station whether a sold-out dish is really finished | Is it really finished? Ask | waiter, cashier, bartender, supervisor | `POST /v1/stations/{stationId}/questions/still-have` | new | none | withdraw it | S1 |
| A-TBL-004 | Change how a tab is found | Change the note | waiter, cashier, supervisor, bartender, headbar, manager | `PATCH /v1/tabs/{tabId}` | part | none | the same action | S1 |
| A-TBL-005 | Put an empty tab away | Put the tab away | waiter, bartender, supervisor, manager | `POST /v1/tabs/{tabId}/put-away` | yes | none | open a tab | S1 |
| A-TBL-006 | Move the guests to another table | Move to another table | waiter, cashier, supervisor, manager | `POST /v1/tables/{tableId}/move` | yes | none | the same action back | S1 |
| A-TBL-007 | Give a tab a table | Give it a table | waiter, bartender, supervisor, manager | `POST /v1/tabs/{tabId}/to-table` | part | none | A-TBL-006 | S1 |
| A-TBL-008 | Push two tables together, one bill | Join a table | waiter, cashier, supervisor, manager | `POST /v1/tables/{tableId}/join` | yes | none | A-TBL-009 | S1 |
| A-TBL-009 | Take tables apart again | Take tables apart | waiter, cashier, supervisor, manager | `POST /v1/tables/{tableId}/split` | yes | none | A-TBL-008 | S1 |
| A-TBL-010 | Give a table to a colleague | Give to a colleague | waiter, bartender, headbar | `POST /v1/handovers` | yes | none | A-TBL-011 | S1 |
| A-TBL-014 | Change who serves a table | Change waiter | supervisor, manager | `POST /v1/tables/{tableId}/waiter` | yes | none | the same action | S1 |
| A-TBL-024 | They sat down and left before ordering | They left before ordering | host, waiter, supervisor, manager | `POST /v1/orders/{orderId}/left-before-ordering` | new | none | seat again | S1 |
| B-APR-005 | Stop asking | Stop asking | waiter, cashier, bartender, headbar, supervisor | `POST /v1/approvals/{approvalId}/cancel` | new | none | ask again | S1 |
| B-APR-007 | Do a small thing alone after three minutes, and say so | Do it alone, and say so | supervisor | `POST /v1/approvals/{approvalId}/act-alone` | new | none | the act's own undo | T19 |
| B-PAY-020 | Close a bill as left without paying | Left without paying | supervisor, manager | `POST /v1/orders/{orderId}/left-without-paying` | part | P-15 | B-PAY-021 | S1 |
| C-GAP-028 | Say that a table left without paying, and ask a supervisor to close it | They left without paying | waiter, cashier, bartender, headbar | `POST /v1/orders/{orderId}/left-without-paying/requests` | new | none | B-APR-005 | S1 |
| A-ORD-020 | Take back something given on the house before the bill is paid | Not on the house after all | supervisor, manager | `POST /v1/orders/{orderId}/lines/{lineId}/on-the-house/undo` | new | P-06 | A-ORD-019 | S1 |
| A-ORD-022 | Take a discount off again before payment | Take the discount off | supervisor, manager | `POST /v1/orders/{orderId}/discounts/{discountId}/remove` | new | none | A-ORD-021 | S1 |

### F3 Pay

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-ORD-038 | Give the bag to a name, refused until it is paid | Give the bag to them | cashier | `POST /v1/orders/{orderId}/handed-over` | new | none | reopen the bill | S1 |
| B-DEP-002 | Take a deposit off the bill | By itself: Deposit taken off | system | `POST /v1/orders/{orderId}/deposits/{depositId}/apply` | new | P-25 | B-PAY-012 | T35 |
| B-PAY-001 | Take cash for a bill and give the change | Take | cashier, bartender, supervisor, manager | `POST /v1/orders/{orderId}/payments/cash` | part | P-01 | B-PAY-012 | S1 |
| B-PAY-002 | Take mobile money that was seen to arrive | I saw it arrive | cashier, bartender, supervisor, manager | `POST /v1/orders/{orderId}/payments/mobile-money` | part | P-02 | B-PAY-012 | S1 |
| B-PAY-003 | Take mobile money nobody saw arrive | Nobody saw it, ask | cashier, bartender | `POST /v1/orders/{orderId}/payments/mobile-money-not-seen` | part | P-16 | B-MTC-007 | S1 |
| B-PAY-004 | Take a card payment | The machine said yes | cashier, bartender, supervisor, manager | `POST /v1/orders/{orderId}/payments/card` | part | P-03 | B-PAY-012 | S1 |
| B-PAY-005 | Say that the card was refused | It was declined | cashier, bartender | `POST /v1/orders/{orderId}/payment-attempts` | new | none | none: an attempt is a note, not money | S1 |
| B-PAY-006 | Close a bill that a delivery app pays us for | The app pays us | cashier, supervisor | `POST /v1/orders/{orderId}/payments/delivery-app` | new | P-20 | B-PAY-012 | S1 |
| B-PAY-007 | Let a guest pay later | Pays later | cashier, supervisor | `POST /v1/orders/{orderId}/pay-later` | new | P-22 | B-PAY-015 | S1 |
| B-PAY-019 | Take a tip with a payment | Tip | cashier, bartender | `POST /v1/orders/{orderId}/tip` | yes | P-01 | B-PAY-012 | S1 |
| A-BKG-015 | Charge what is missing to the agreed sum | Charge the rest | cashier, supervisor, manager | `POST /v1/orders/{orderId}/agreed-sum/charge` | new | P-14 | A-BKG-014 | S1 |
| A-ORD-028 | Split the bill evenly, by guest, by item or by amount | Split it | waiter, cashier, supervisor, bartender, headbar, manager | `POST /v1/orders/{orderId}/splits` | part | none | A-ORD-029 | S1 |
| A-ORD-029 | One bill again | One bill again | cashier, supervisor, manager | `POST /v1/orders/{orderId}/split/undo` | new | none | A-ORD-028 | S1 |
| B-PAY-022 | Ask the guest's phone to pay | Ask their phone to pay | cashier | `POST /v1/orders/{orderId}/payment-prompts` | yes | none | B-PAY-023 | T34 |
| B-PAY-023 | Stop waiting for a prompt | Stop waiting | cashier | `POST /v1/payment-prompts/{paymentPromptId}/cancel` | yes | none | B-PAY-022 | T34 |
| C-GAP-022 | Take dollars for a bill, at the rate of the day | Dollars | cashier, supervisor, manager | `POST /v1/orders/{orderId}/payments/dollars` | new | P-01 | B-PAY-012 | L4 |

### F4 Paid

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-GST-004 | Print or send the question to a guest | Ask how it was | cashier, waiter | `POST /v1/orders/{orderId}/feedback-request` | yes | none | none: it stands | T48 |
| B-PAY-018 | Send a receipt to a guest's phone or mail | Send it to their phone | cashier, waiter | `POST /v1/orders/{orderId}/receipt/send` | part | none | none: it stands | T18P |

### F5 Bookings

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BKG-001 | Write a booking | New booking | host, waiter, supervisor, manager | `POST /v1/bookings` | yes | none | A-BKG-009 | S1 |
| A-BKG-006 | Seat a booking | Seat at table | host, waiter, supervisor, manager | `POST /v1/bookings/{bookingId}/seat` | yes | P-25 | A-TBL-006 | S1 |
| A-BKG-016 | See who comes tonight, tomorrow and later | Tonight · Tomorrow · Later | host, waiter, supervisor, manager | `GET /v1/bookings` | yes | none | read only | S1 |
| A-BKG-002 | Change a booking | Change | host, waiter, supervisor, manager | `PATCH /v1/bookings/{bookingId}` | new | none | the same action | S1 |
| A-BKG-003 | Give a booking another table, or two pushed together | Another table | host, supervisor, waiter, manager | `PUT /v1/bookings/{bookingId}/tables` | yes | none | the same action | S1 |
| A-BKG-004 | Say a booking is sure | They said yes, it is sure | host, supervisor, manager | `POST /v1/bookings/{bookingId}/confirm` | yes | none | A-BKG-009 | S1 |
| A-BKG-005 | Ring the guest and keep that it was done | Ring | host, supervisor, waiter, manager | `POST /v1/bookings/{bookingId}/calls` | new | none | none: an entry stays | S1 |
| A-BKG-007 | They did not come | Did not come | host, supervisor, manager | `POST /v1/bookings/{bookingId}/no-show` | yes | P-25 | A-BKG-008 | S1 |
| A-BKG-009 | Cancel a booking and say what happens to the deposit | Cancel the booking | host, supervisor, manager | `POST /v1/bookings/{bookingId}/cancel` | yes | P-25 | book again | S1 |
| A-BKG-011 | Tell a till that a party of 8 or more must leave a deposit | Ask the till for a deposit | host, supervisor, manager | `POST /v1/bookings/{bookingId}/deposit-requests` | new | none | withdraw it | T35 |
| A-BKG-017 | Read what happened to one booking | What happened to this booking | supervisor, manager, accountant | `GET /v1/bookings/{bookingId}/history` | yes | none | read only | T28R |
| B-DEP-004 | Keep a deposit when they did not come | Keep the deposit | supervisor, manager | `POST /v1/deposits/{depositId}/keep` | part | P-25 | B-DEP-003 | T35 |
| C-GAP-016 | Look up a guest: visits, allergies, deposits, what is still owed | This guest before | host, supervisor, manager | `GET /v1/guests/{guestId}` | new | none | none: it only reads | T48 |
| A-BKG-008 | They came after all | They came after all | host, supervisor, manager | `POST /v1/bookings/{bookingId}/reopen` | new | P-25 | A-BKG-007 | S1 |

### F6 Waiting

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-WAI-001 | Add a party at the door | Add to the list | host, supervisor, manager | `POST /v1/waiting-parties` | new | none | A-WAI-004 | S1 |
| A-WAI-002 | Ring or message a party: a table is free | Ring | host, supervisor, manager | `POST /v1/waiting-parties/{waitingPartyId}/calls` | new | none | none: it stays | S1 |
| A-WAI-003 | Seat a party that waited | Seat at table | host, supervisor, manager | `POST /v1/waiting-parties/{waitingPartyId}/seat` | new | none | A-WAI-005 | S1 |
| A-WAI-004 | They left without a table | They left | host, supervisor, manager | `POST /v1/waiting-parties/{waitingPartyId}/left` | new | none | A-WAI-005 | S1 |
| A-WAI-005 | Put a party back on the list | Undo | host, supervisor, manager | `POST /v1/waiting-parties/{waitingPartyId}/reopen` | new | none | A-WAI-004 | S1 |
| A-WAI-006 | See who waits, which table is nearly done, and who fits | Waiting | host, supervisor, manager | `GET /v1/waiting-parties` | new | none | read only | S1 |
| A-WAI-007 | Wipe the phone numbers when the day closes | By itself: Numbers are wiped when the day closes | system | `POST /v1/jobs/waiting-wipe/runs` | new | none | none | S1 |

### F7 Ready

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-011 | Take food from the pass | I took it | waiter, runner, chef, headchef | `POST /v1/tickets/{ticketId}/collected` | yes | none | A-ORD-039 | S1 |
| A-ORD-039 | Say "I did not take it" after a wrong tap | I did not take it | waiter, runner | `POST /v1/tickets/{ticketId}/collected/undo` | new | none | A-KIT-011 | S1 |
| C-REA-002 | See what is ready, what to clean and what waits at the store | Ready | runner, waiter | `GET /v1/tickets/ready` | part | none | none: it only reads | S1 |

### F8 Receipts

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-PAY-010 | Say that late mobile money has arrived | I see it now | cashier, supervisor, manager | `POST /v1/payments/{paymentId}/seen` | yes | P-16 | B-MTC-007 | S1 |
| B-PAY-014 | Say that a refund was not sent | It was never sent | cashier, supervisor | `POST /v1/refunds/{refundId}/not-sent` | yes | none | B-PAY-013 | S1 |
| C-REA-003 | See the receipts of the evening | Receipts | cashier, supervisor, manager | `GET /v1/receipts` | part | none | none: it only reads | S1 |
| B-PAY-011 | Change how a paid bill was paid | Paid another way | cashier, supervisor | `POST /v1/payments/{paymentId}/change-way` | part | P-87 | the same act the other way round | S1 |
| B-PAY-012 | Give money back on a paid bill | Give money back | cashier, supervisor, manager | `POST /v1/orders/{orderId}/refunds` | part | P-12, P-13 | none: money given back is taken again as a new payment | S1 |
| B-PAY-013 | Type the reference of mobile money that was sent back | It was sent back | cashier, supervisor, manager | `POST /v1/refunds/{refundId}/sent` | yes | P-13 | mark it "not sent" again | S1 |
| B-PAY-015 | Open a paid bill again | Open it again | cashier, supervisor, manager | `POST /v1/orders/{orderId}/reopen` | new | none | close it again | S1 |
| B-PAY-017 | Print a copy of a receipt | Print a copy | cashier, waiter, supervisor | `POST /v1/orders/{orderId}/receipt/copies` | part | none | none: it stands | T18P |
| B-PAY-021 | Take money from somebody who left and came back | Somebody came to pay an old bill | cashier, supervisor, manager | `POST /v1/orders/{orderId}/left-without-paying/paid` | new | P-15 | B-PAY-012 | S1 |
| B-PAY-016 | Void a bill that was closed by mistake | Closed by mistake, void it | supervisor, manager | `POST /v1/orders/{orderId}/void-closed` | yes | P-12 | a new bill | S1 |

### F9 Till

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-TIL-003 | Move cash from the drawer to the safe | To the safe | cashier, bartender, supervisor | `POST /v1/tills/{tillId}/safe-drops` | part | P-31 | a drop back, with two names | S1 |
| B-TIL-015 | See my own till while it is open | Till | cashier, bartender | `GET /v1/tills/active` | yes | none | none: it only reads | S1 |
| B-DEP-001 | Take a deposit for a booking | Take a deposit | cashier, supervisor | `POST /v1/bookings/{bookingId}/deposits` | part | P-25 | B-DEP-003 | S1 |
| B-DEP-003 | Give a deposit back | Give a deposit back | cashier, supervisor | `POST /v1/deposits/{depositId}/give-back` | part | P-25 | B-DEP-001 | S1 |
| B-OWE-019 | Sell a voucher, and take one as payment | Sell a voucher | cashier, manager | `POST /v1/vouchers` | new | P-26 | give the money back | L4 |
| B-SAF-013 | Write a petty cash spend with its photo | Paid from petty cash | manager, supervisor, cashier | `POST /v1/petty-cash-boxes/{pettyCashBoxId}/spendings` | new | P-34 | B-EXP-003 | T38 |
| B-TIL-004 | Pay something out of the drawer | Pay out | cashier, supervisor | `POST /v1/tills/{tillId}/pay-outs` | new | P-30 | B-TIL-005 | S1 |
| B-TIL-005 | Put back what a pay-out left over | Money left over, back in | cashier, supervisor | `POST /v1/tills/{tillId}/pay-outs/{payOutId}/return` | new | P-30 | B-TIL-004 | S1 |
| B-TIL-006 | Bring change money into the drawer | Change brought in | cashier, supervisor | `POST /v1/tills/{tillId}/change-in` | new | P-28 | B-TIL-003 | S1 |
| B-TIL-007 | Open the drawer without a sale | Open the drawer | cashier, supervisor | `POST /v1/tills/{tillId}/no-sale` | yes | none | none: it stands | T18P |
| B-TIL-008 | Take money for an old bill | Old bill paid | cashier, supervisor | `POST /v1/tills/{tillId}/debt-payments` | new | P-22 | B-OWE-010 | S1 |

### F10 Count

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-TIL-011 | Count the drawer without being told what should be there | Start the count | cashier, bartender, supervisor | `PUT /v1/tills/{tillId}/count` | part | none | start again before handing in | S1 |
| B-TIL-012 | Hand the count in | Hand in | cashier, bartender, supervisor | `POST /v1/tills/{tillId}/hand-in` | yes | none | B-TIL-014 | S1 |

### F11 Approvals

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BKG-014 | Let a party go that spent less than it agreed | Let it go | manager, owner | `POST /v1/orders/{orderId}/agreed-sum/waive` | new | none | A-BKG-015 | S1 |
| B-APR-001 | See what waits for my answer | Approvals | supervisor, manager, owner, accountant | `GET /v1/me/approvals` | yes | none | none: it only reads | S1 |
| B-APR-002 | Say yes | Yes | supervisor, manager, owner, accountant | `POST /v1/approvals/{approvalId}/yes` | yes | none | the act's own undo | S1 |
| B-PAY-024 | Say that mobile money messages are slow tonight | Mobile money messages are slow | supervisor, manager | `POST /v1/branches/{branchId}/slow-messages` | new | none | let it run out, or press it again | S1 |
| B-APR-003 | Say no, with a reason | No, why | supervisor, manager, owner, accountant | `POST /v1/approvals/{approvalId}/no` | yes | none | ask again | S1 |
| B-APR-004 | Send a question back with a question | Ask back | manager, owner, accountant | `POST /v1/approvals/{approvalId}/return` | new | none | none: it stands | T27 |

### F12 Team

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-004 | See the team of tonight: tables, guests, tills | Team | supervisor, manager | `GET /v1/shifts/on-now` | part | none | none: it only reads | S1 |
| A-TBL-015 | Move all tables of one person to another | Move all the tables to | supervisor, manager | `POST /v1/people/{personId}/tables/move` | part | none | the same action back | S1 |
| A-TBL-017 | Say which part of the house sends new guests to a person | New guests come to them from | supervisor, manager | `PUT /v1/shifts/{shiftId}/areas` | new | none | the same action | S1 |
| B-CLK-004 | Clock somebody else in or out | Clock in or out | supervisor | `POST /v1/people/{personId}/clock` | new | none | B-CLK-005 | T39 |

### F13 Tabs

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-005 | See the tabs: mine, others' | Tabs | bartender, headbar | `GET /v1/tabs` | part | none | none: it only reads | S2 |

### F15 Me

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-CLK-003 | Take a break and come back | Take a break | team | `POST /v1/me/breaks` | new | none | B-CLK-005 | T39 |
| B-LEV-004 | See how many days of leave are left | Days of leave left | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team, manager, accountant | `GET /v1/me/leave-balance` | new | none | none: it only reads | T39 |
| B-ROT-001 | See my shifts for the coming days | My shifts | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `GET /v1/me/shifts` | yes | none | none: it only reads | T39 |
| B-SGN-003 | Sign out or lock the screen | Sign out | owner, manager, accountant, auditor, waiter, cashier, supervisor | `POST /v1/me/sign-out` | yes | none | sign in | S1 |
| B-TIL-018 | See the tips that are mine | My tips | waiter, bartender, cashier | `GET /v1/me/tips` | part | none | none: it only reads | S1 |
| B-WAG-014 | See my payslips | My pay | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team, manager, accountant | `GET /v1/me/payslips` | yes | none | none: it only reads | T39 |
| A-KIT-020 | Leave a note for the next shift | Anything the next person should know | chef, headchef, bartender, headbar | `POST /v1/shifts/{shiftId}/handover-note` | new | none | a second note | S2 |
| B-CLK-002 | End my shift | End my shift | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/clock-outs` | part | none | B-CLK-005 | S1 |
| B-EXP-005 | Ask for money I paid out of my own pocket | I paid for something | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, manager, team | `POST /v1/me/claims` | new | P-92 | take it back before the answer | T38 |
| B-LEV-001 | Ask for leave | Ask for leave | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/leave-requests` | yes | none | B-LEV-002 | T39 |
| B-LEV-002 | Take a request for leave back | Take it back | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/leave-requests/{leaveRequestId}/cancel` | new | none | B-LEV-001 | T39 |
| B-ROT-008 | Ask a colleague to swap a shift | Swap a shift | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/swaps` | yes | none | B-ROT-011 | T39 |
| B-ROT-011 | Take a swap back | Take it back | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/swaps/{swapId}/cancel` | new | none | B-ROT-008 | T39 |
| B-SGN-006 | Change my PIN | Change my PIN | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `PUT /v1/me/pin` | part | none | change it again | T20 |
| B-SGN-007 | Change my password | Change my password | owner, manager, accountant, auditor, buyer | `POST /v1/me/password-links` | part | none | none: it stands | T20 |
| B-SGN-008 | See the machines I am signed in on | Where I am signed in | owner, manager, accountant, auditor | `GET /v1/me/sessions` | yes | none | none: it only reads | T20 |

### F16 My papers

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-HND-001 | Write a report about something that happened | Write a report | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/handed-in-reports` | new | none | a second report; the first stays | T28R |
| B-HND-005 | Say yes, I saw it | Yes, I saw it | waiter, cashier, supervisor, bartender, chef, keeper | `POST /v1/confirmations/{confirmationId}` | new | none | none: it stands | T21 |
| C-REA-006 | See my papers: to write, sent, sent back | My papers | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, manager, accountant, team | `GET /v1/me/papers` | new | none | none: it only reads | T21 |

### F17 One paper: written, then checked

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-HND-002 | Fill in the form my role hands in at the end | Hand in | waiter, cashier, bartender, headbar, chef, headchef, keeper, storeman, supervisor, manager, accountant | `PUT /v1/handed-in-reports/{handedInReportId}` | new | none | taken back until it is read | T21 |
| B-HND-003 | Accept a report or send it back with a question | Accept · Send it back | supervisor, manager, owner | `POST /v1/handed-in-reports/{handedInReportId}/check` | new | none | a follow-up | T21 |
| B-OWN-004 | Answer what the manager asks in her day report | Answer her question | owner | `POST /v1/handed-in-reports/{handedInReportId}/decisions` | new | none | a new decision | T21 |
| C-REA-007 | Open one paper that was handed in | One paper | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, manager, accountant, owner | `GET /v1/handed-in-reports/{handedInReportId}` | new | none | none: it only reads | T21 |
| B-GST-003 | Say what we did about it | What we did about it | manager, supervisor | `POST /v1/guest-answers/{guestAnswerId}/settle` | yes | none | open it again | T48 |
| B-HND-004 | Follow something up until it is settled | Still open | supervisor, manager, owner | `POST /v1/follow-ups` | new | none | close it with what was done | T21 |

### F18 Lock, and Start of shift

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-CLK-001 | Clock in when my shift starts | Start my shift | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/clock-ins` | part | none | B-CLK-005 | S1 |
| B-SGN-001 | Sign in with a PIN on a till or tablet | Six digits | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/sessions/pin` | yes | none | B-SGN-003 | S1 |
| B-SGN-004 | Say that I forgot my PIN | I forgot it | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/pin-help-requests` | new | none | none: it stands | T20 |
| B-TIL-001 | Open a till with a counted float | Start my shift | cashier, bartender, headbar, supervisor, manager | `POST /v1/tills/open` | yes | P-28 | B-TIL-012 | S1 |

### F19 Sign in at the office

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SGN-002 | Sign in with a passkey or a password and a code | Come in | owner, manager, accountant, auditor, buyer | `POST /v1/sessions/password` | part | none | B-SGN-003 | T20 |
| B-SGN-009 | Accept an invitation to an office role | Say yes to the invitation | manager, accountant, auditor, buyer | `POST /v1/public/invitations/{invitationId}/accept` | yes | none | none: it stands | T22 |

### F20 Counter

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-ORD-041 | Sell at a counter without a table, one tap a thing | Sell | cashier, bartender | `POST /v1/quick-sales` | yes | P-01, P-03, P-44 | a refund | S1 |
| C-REA-048 | See what the counter sells, as buttons | Counter | cashier, bartender | `GET /v1/menus/counter` | part | none | none: it only reads | S1 |

### K1 Tickets

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-001 | See every ticket of a station in its lane | Tickets | chef, headchef, bartender, headbar | `GET /v1/stations/{stationId}/tickets` | part | none | read only | S2 |
| A-KIT-002 | Say a ticket is ready | Ready | chef, headchef, bartender, headbar | `POST /v1/tickets/{ticketId}/ready` | yes | none | A-KIT-004 | S2 |
| A-KIT-010 | Say the allergy was read | Allergy seen | chef, headchef, bartender, headbar | `POST /v1/orders/{orderId}/allergies/seen` | new | none | none: it stays | S2 |
| A-ORD-017 | Say whether a cancelled dish was already started | Was it started? No · Yes, made | chef, headchef, bartender, headbar | `POST /v1/tickets/{ticketId}/lines/{lineId}/stop-answer` | new | P-10 | a correcting answer inside the day | S2 |
| A-KIT-005 | One dish of a ticket is up | This one is up | chef, headchef, bartender, headbar | `POST /v1/ticket-lines/{ticketLineId}/up` | new | none | the same action | S2 |
| A-KIT-007 | Tell the waiter 10 minutes more without being asked | 10 minutes more | chef, headchef, bartender, headbar | `POST /v1/tickets/{ticketId}/eta` | new | none | a new time | S2 |
| A-KIT-008 | Make a dish again | Make it again | chef, headchef, bartender, headbar | `POST /v1/orders/{orderId}/lines/{lineId}/remake` | yes | P-11 | a correcting take-out reversal | S2 |
| A-KIT-009 | Cook this first, with a reason | Cook this first | headchef, headbar, supervisor | `POST /v1/tickets/{ticketId}/first` | new | none | Back in its place | S2 |
| A-KIT-013 | Close a station tonight and send its tickets to another | Close a station tonight | chef, headchef, manager | `POST /v1/stations/{stationId}/redirect` | new | none | the same action, Open | S2 |
| A-KIT-014 | Close the kitchen for food, or open it again | Close the kitchen | chef, headchef, manager | `POST /v1/stations/{stationId}/close` | new | none | Open it | S2 |
| A-KIT-015 | Tell every waiter: last orders in 15 minutes | Last orders in 15 minutes | chef, headchef, manager | `POST /v1/stations/{stationId}/last-orders` | new | none | none | S2 |
| A-ORD-043 | Reprint a kitchen ticket that never came out | Print this ticket | waiter, supervisor, chef, headchef, bartender, headbar | `POST /v1/tickets/{ticketId}/print` | new | none | none, the paper says it is a second one | T18P |

### K2 Pass, To make, Done

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-004 | Not ready after all | Not ready | chef, headchef, bartender, headbar | `POST /v1/tickets/{ticketId}/recall` | yes | none | A-KIT-002 | S2 |
| A-KIT-012 | Call the waiter to the pass | Call the waiter | chef, headchef | `POST /v1/tickets/{ticketId}/call` | new | none | none | S2 |
| A-KIT-016 | See the sum of what is still to make | To make | chef, headchef, bartender, headbar | `GET /v1/stations/{stationId}/to-make` | new | none | read only | S2 |
| A-KIT-017 | See the last hour of a station | Done | chef, headchef, bartender, headbar | `GET /v1/stations/{stationId}/done` | part | none | read only | S2 |

### K3 What we can sell

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-005 | An ingredient is finished: mark every dish with it | An ingredient is finished | chef, headchef, bartender, headbar | `POST /v1/stock-items/{stockItemId}/finished` | new | P-48 | Undo | S2 |
| C-REA-008 | See what we can sell: on, how many left, sold out | What we can sell | chef, headchef, bartender, headbar, supervisor, manager | `GET /v1/menu-items/availability` | part | none | none: it only reads | S2 |
| A-MNU-001 | Mark a dish or a drink sold out | Sold out | chef, headchef, bartender, headbar, supervisor, manager | `POST /v1/menu-items/{menuItemId}/sold-out` | yes | none | A-MNU-002 | S2 |
| A-MNU-002 | Put it back, with a number or without | Put it back on | chef, headchef, bartender, headbar, supervisor, manager | `POST /v1/menu-items/{menuItemId}/available` | yes | none | A-MNU-001 | S2 |
| A-MNU-003 | Say only so many are left | Only so many left | chef, headchef, bartender, headbar, supervisor, manager | `PUT /v1/menu-items/{menuItemId}/portions-left` | yes | none | No limit | S2 |
| A-MNU-004 | The page says none, and we have it | There is more | chef, headchef, bartender, headbar | `POST /v1/menu-items/{menuItemId}/we-have-it` | yes | P-48 | A-MNU-001 | S2 |
| A-MNU-006 | Take a finished dish off the tickets and tell their waiters | Tell the waiters | chef, headchef, bartender, headbar | `POST /v1/finished-dish-notices` | new | P-44 | a new line | S2 |

### K4 Our dishes

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-009 | See our dishes, and what waits for a yes or a price | Our dishes | chef, headchef, bartender, headbar, manager, accountant | `GET /v1/dish-drafts` | new | none | none: it only reads | S2 |
| A-RCP-003 | Change a dish that was already sent | Change it | chef, headchef, bartender, headbar | `PATCH /v1/dish-drafts/{dishDraftId}` | new | none | the same action | S2 |
| A-RCP-004 | Say a dish is good and send it to the office | Good, to the office | headchef, headbar, manager | `POST /v1/dish-drafts/{dishDraftId}/approve` | new | none | A-RCP-005 | S2 |
| A-RCP-005 | Send a dish back with a reason | Send it back | headchef, headbar, accountant, manager | `POST /v1/dish-drafts/{dishDraftId}/return` | new | none | send it again | S2 |
| A-RCP-013 | Give up a draft | Give it up | chef, headchef, bartender, headbar | `POST /v1/dish-drafts/{dishDraftId}/drop` | new | none | write it again | S2 |

### K5 Write a dish

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-RCP-001 | Write a new dish or drink and keep it for later | Keep for later | chef, headchef, bartender, headbar | `POST /v1/dish-drafts` | new | none | A-RCP-013 | S2 |
| A-RCP-002 | Send it to the head chef, or straight for a price | Send it | chef, headchef, bartender, headbar | `POST /v1/dish-drafts/{dishDraftId}/submit` | new | none | A-RCP-003 | S2 |
| A-RCP-014 | Add drinks from the list Nimbus keeps | Pick from the list | bartender, headbar | `POST /v1/dish-drafts/from-catalogue` | new | none | A-RCP-013 | T29 |

### K6 Weigh a plate

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-RCP-009 | Weigh one plate and compare it with what is written | Send what I weighed | chef, headchef, bartender, headbar, keeper | `POST /v1/menu-items/{menuItemId}/weighings` | new | none | weigh again | S2 |
| C-GAP-006 | Write a yield test: what is left of a kilo after cleaning | What is left after cleaning | chef, headchef, keeper, storeman | `POST /v1/stock-items/{stockItemId}/yield-tests` | new | none | a second test | S2 |

### K7 What do we have today

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-021 | Write the fridge temperatures | Colder · Warmer | chef, headchef, bartender, headbar | `POST /v1/fridge-readings` | new | none | a second reading | S2 |
| A-KIT-022 | Answer what we have today before opening | Tell the floor | chef, headchef, bartender, headbar | `POST /v1/stations/{stationId}/opening-checks` | part | none | A-MNU-002 | S2 |
| C-REA-010 | See what we have today: finished yesterday, fridges, low here | What do we have today | chef, headchef, bartender, headbar | `GET /v1/stations/{stationId}/opening-checks/today` | part | none | none: it only reads | S2 |

### K8 Stock here

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-STK-018 | See where more was sold than the shelf had | More went out than the shelf had | storeman, headchef, headbar | `GET /v1/stock-levels/below-nothing` | part | none | read only | S2B |
| A-STO-001 | Ask the store for things | Ask the store | chef, headchef, bartender, headbar, manager | `POST /v1/store-requests` | yes | none | A-STO-002 | S2 |
| A-STO-003 | See what a station should ask for | Low | chef, headchef, bartender, headbar | `GET /v1/stores/{storeId}/suggestion` | yes | none | read only | S2 |
| A-STO-008 | Say it is here, and what is missing | I have it | chef, headchef, bartender, headbar | `POST /v1/store-requests/{storeRequestId}/receive` | yes | none | A-STO-010 | S2 |
| A-RCP-012 | Make a batch: a sauce, dough, stock; it goes into dishes | Make a batch | chef, headchef | `POST /v1/batches` | new | P-45 | a correcting batch | T37B |
| A-STK-008 | Throw something away, with a reason | Throw something away | chef, headchef, bartender, headbar, keeper, storeman, manager | `POST /v1/stock-take-outs` | yes | P-46 | A-STK-009 | S2 |
| A-STK-010 | We found more than the page says | We found more | chef, headchef, bartender, headbar, keeper, storeman, manager | `POST /v1/stock-finds` | yes | P-48 | A-STK-008 | S2 |
| A-STK-011 | Write staff food, a buffet or the owner's guests | Staff food or buffet | chef, headchef, bartender, headbar | `POST /v1/staff-meals` | part | P-07, P-44, P-08 | A-STK-009 | S2 |
| A-STK-017 | Move stock straight between the kitchen, the bar and another store | Send it to another place | chef, headchef, bartender, headbar, keeper, storeman | `POST /v1/stock-movements/between-places` | part | none | the other way | S2B |
| A-STO-002 | Take a request back before it is given | Take it back | chef, headchef, bartender, headbar | `POST /v1/store-requests/{storeRequestId}/withdraw` | new | none | A-STO-001 | S2 |
| A-STO-009 | Say it never arrived | It never arrived | chef, headchef, bartender, headbar | `POST /v1/store-requests/{storeRequestId}/not-arrived` | yes | none | A-STO-008 | S2 |

### K9 Count and hand over

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BAR-007 | Count and hand the bar over, blind, two PINs | We both counted | bartender, headbar | `POST /v1/counts/hand-overs` | part | P-48 | a new count | S2 |

### K10 Open bottles and kegs

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-011 | See the open bottles and the kegs | Open bottles and kegs | bartender, headbar | `GET /v1/open-bottles` | new | none | none: it only reads | S2 |
| A-BAR-001 | Open a bottle that is poured by the tot | Open a bottle | bartender, headbar | `POST /v1/open-bottles` | new | none | close it again | S2 |
| A-BAR-002 | Say how full a bottle is | It is at half | bartender, headbar | `POST /v1/open-bottles/{openBottleId}/level` | new | P-48 | say it again | S2 |
| A-BAR-003 | A bottle is finished | Finished | bartender, headbar | `POST /v1/open-bottles/{openBottleId}/finished` | new | P-48 | Undo | S2 |
| A-BAR-004 | Poured another bottle than was ordered | Poured another | bartender, headbar | `POST /v1/open-bottles/substitutions` | new | P-44 | the other way round | S2 |
| A-BAR-005 | An open bottle broke | It broke | bartender, headbar | `POST /v1/open-bottles/{openBottleId}/broken` | yes | P-47 | A-STK-009 | S2 |
| A-BAR-006 | A keg is finished, the next one is on or it is sold out | The next one is on | bartender, headbar | `POST /v1/kegs/{kegId}/finished` | new | P-48 | Undo | S2 |

### K11 Kitchen tonight

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-019 | Read how the kitchen did tonight: late, made again, promises, thrown away | Kitchen tonight | headchef, manager, owner | `GET /v1/reports/kitchen-shift` | part | none | read only | T28R |
| A-STK-015 | Compare what was used with what should have been used | Used against the recipe | headchef, headbar, storeman, manager, accountant, owner | `GET /v1/reports/use-against-recipe` | yes | none | read only | T28 |

### K12 Bar tonight

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BAR-008 | Read what the bar sold, cost, kept and lost | Bar tonight | headbar, manager | `GET /v1/reports/bar-shift` | part | none | read only | S2 |

### K13 The walls (kitchen, bar)

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-003 | Say ready from the number pad under the wall | Number, then Enter | system | `POST /v1/stations/{stationId}/ready-by-number` | new | none | A-KIT-004 | S2 |

### T1 Store manager's Today

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-CNT-005 | Accept a count that differs, with a reason | Take it as counted | storeman, manager, headchef, headbar | `POST /v1/counts/{countId}/accept` | part | P-48 | a new count | S2B |
| A-STK-005 | Say a new item is right, or join it to one we had | The new item is right | storeman | `POST /v1/stock-items/{stockItemId}/checked` | new | P-85 | none, a merge is for good and says so | S2B |
| A-STK-014 | Read what the stock is worth and what moved it this month | What the store holds | accountant, manager, owner, storeman | `GET /v1/reports/stock-value` | part | none | read only | T28 |
| C-REA-025 | See the store manager's day: what waits, runs out and comes | Today | storeman | `GET /v1/homes/store` | part | none | none: it only reads | S2B |
| A-CNT-006 | Ask for it to be counted again | Count it again | storeman, manager | `POST /v1/counts/{countId}/recount` | new | none | withdraw it | S2B |

### T2 Requests

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-STO-004 | Give what was asked, all or part, and say who carries it | Give | keeper, storeman, manager | `POST /v1/store-requests/{storeRequestId}/issue` | yes | none | A-STO-010 | S2B |
| A-STO-007 | Give now to somebody at the door who did not ask first | Give now | keeper, storeman, manager | `POST /v1/store-issues` | part | none | A-STO-010 | S2B |
| C-REA-012 | See what the stations ask for | Requests | keeper, storeman, manager | `GET /v1/store-requests` | part | none | none: it only reads | S2B |
| A-STO-005 | Say when the rest comes: to buy, tomorrow, or not needed | What about the rest | keeper, storeman, manager | `POST /v1/store-requests/{storeRequestId}/rest` | new | none | the same action | S2B |
| A-STO-006 | Say not today, with a reason | Not today | keeper, storeman, manager | `POST /v1/store-requests/{storeRequestId}/decline` | yes | none | ask again | S2B |
| A-STO-010 | Settle what went missing between the store and the station | Settle it | storeman, manager | `POST /v1/store-requests/{storeRequestId}/settle` | new | P-48 | a new settling line | S2B |
| A-STO-011 | Open the store when the keeper is away, with two names | Give with two names | manager | `POST /v1/store-issues/with-two-names` | part | none | A-STO-010 | S2B |
| C-GAP-020 | Send a load to another branch | Send it off | keeper, storeman, manager | `POST /v1/branch-transfers/{transferId}/send` | new | P-49 | bring it back before it is counted in | T54 |

### T3 Stock

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BUY-003 | Tell the buyer things are short | Tell the buyer | keeper | `POST /v1/buying-lines/notify` | new | none | none | S2B |
| A-STK-001 | See what is on every shelf, in every place | Stock | chef, headchef, bartender, headbar, keeper, storeman, buyer, manager, accountant | `GET /v1/stock-levels` | yes | none | read only | S2B |
| A-STK-016 | See what goes out of date soon, and use it first | Use these first | keeper, headchef, storeman | `GET /v1/stock-batches/expiring` | part | none | read only | T37B |
| A-RCV-013 | Send goods back to a supplier later | Send back to a supplier | keeper, storeman, manager | `POST /v1/supplier-returns` | part | P-41 | A-RCV-014 | L3 |
| A-STK-003 | Add a new stock item | Add a new item | storeman, manager, keeper, chef, headchef, bartender, headbar | `POST /v1/stock-items` | yes | none | A-STK-006 | S2B |
| C-GAP-019 | Ask another branch for stock | Ask another branch | storeman, buyer, manager | `POST /v1/branch-transfers` | part | none | withdraw it before it leaves | T54 |
| A-STK-009 | Put right something written as thrown away by mistake | It was not thrown away | storeman, headchef, headbar, manager | `POST /v1/stock-movements/{stockMovementId}/reverse` | new | P-46 | none | S2B |

### T4 Receive

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MKT-005 | Count the market goods at the gate, blind | Peter is back from the market | keeper, storeman | `POST /v1/market-runs/{marketRunId}/deliveries` | yes | P-43 | A-RCV-010 | T40 |
| A-RCV-001 | See what should come today and what is late | Due today | keeper, storeman, buyer, manager | `GET /v1/deliveries/expected` | new | none | read only | S2B |
| A-RCV-002 | Say the truck is here | It is here | keeper, storeman, manager | `POST /v1/deliveries` | yes | none | A-RCV-004 | S2B |
| A-RCV-003 | Count everything first, blind | I have counted it all | keeper, storeman, manager | `PUT /v1/deliveries/{deliveryId}/lines` | part | none | count again; both numbers are kept | S2B |
| A-RCV-005 | For each difference: later, never, we keep it, it goes back | It comes later · It will not come · It goes back | keeper, storeman, manager | `POST /v1/deliveries/{deliveryId}/differences` | part | none | A-RCV-010 | S2B |
| A-RCV-007 | Take it in: it is in the store | Take it in | keeper, storeman, manager | `POST /v1/deliveries/{deliveryId}/take-in` | yes | P-37, P-43 | A-RCV-010 | S2B |
| C-GAP-021 | Count a load in that came from another branch | Count it in | keeper, storeman, manager | `POST /v1/branch-transfers/{transferId}/receive` | new | P-49 | a correction, as for a delivery | T54 |
| A-RCV-004 | Leave a delivery half counted and go on later | Leave it, go on later | keeper, storeman | `POST /v1/deliveries/{deliveryId}/pause` | new | none | go on | S2B |
| A-RCV-006 | Refuse bad goods at the gate, with a photo | Not all of it is good | keeper, storeman, headchef | `POST /v1/deliveries/{deliveryId}/refusals` | new | none | A-RCV-010 | S2B |
| A-RCV-008 | Take in goods nobody ordered, two names | Nobody ordered this | keeper, storeman | `POST /v1/deliveries/not-ordered` | part | P-39 | A-RCV-013 | S2B |
| A-RCV-009 | Write the date on the box: use before | Use before | keeper, storeman | `PUT /v1/deliveries/{deliveryId}/lines/{lineId}/use-by` | part | none | the same action | T37B |

### T5 Count

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-CNT-001 | Start a count: tonight's twelve, the whole store, drinks | Tonight's twelve | keeper, storeman | `POST /v1/counts` | yes | none | A-CNT-007 | S2B |
| A-CNT-002 | Save what was counted | Save and next | keeper, storeman | `PUT /v1/counts/{countId}/lines/{lineId}` | yes | none | save again; the first stays | S2B |
| A-CNT-003 | Skip a thing you cannot reach | Skip | keeper, storeman | `POST /v1/counts/{countId}/lines/{itemId}/skip` | new | none | count it | S2B |
| A-CNT-004 | Close the count | Close the count | keeper, storeman | `POST /v1/counts/{countId}/close` | yes | none | a new count | S2B |
| A-CNT-010 | See what must be counted, and why | What must be counted, and why | keeper, storeman, headchef, headbar | `GET /v1/count-tasks` | yes | none | read only | S2B |
| A-CNT-007 | Stop a count and throw it away | Stop and throw it away | keeper, storeman | `POST /v1/counts/{countId}/abandon` | new | none | start again | S2B |
| A-EVT-022 | Count back what the event's bar has left | Count back from the event | keeper, storeman, headbar | `POST /v1/events/{eventId}/stock-returns` | new | P-48, P-44 | count again | T46 |

### T6 Crates

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-CRT-001 | See crates and empties by brewery | Crates | storeman, manager, keeper | `GET /v1/crates` | new | none | read only | S2B |
| A-CRT-002 | Say the empties from the bar are in the store | The empties are here | storeman, keeper, bartender | `POST /v1/crate-moves` | new | none | the other way | S2B |
| A-CRT-003 | Give empties back to the truck | The truck takes them back | storeman, keeper | `POST /v1/crate-returns` | new | P-42 | a correcting move | S2B |
| A-CRT-004 | A crate is broken or gone | Broken | storeman, keeper | `POST /v1/crate-losses` | new | P-42 | Undo | S2B |
| A-CRT-005 | Set the deposit of a crate, a keg, a gas cylinder | What a crate costs us | accountant, manager | `PUT /v1/crate-kinds/{crateKindId}/deposit` | new | none | the same action | L3 |

### T7 Count days

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-CNT-008 | Set the count days: what, when, which two people | Another count | storeman, manager | `PUT /v1/count-days` | new | none | the same action | S2B |
| A-CNT-009 | Tell the two people that today is a count day | By itself: Told on the morning of the day | system | `POST /v1/jobs/count-days/runs` | part | none | none | S2B |
| C-REA-013 | See who counts what, and when | Count days | storeman, keeper, manager | `GET /v1/count-days` | new | none | none: it only reads | S2B |

### T8 To buy

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BKG-020 | Tell the kitchen and the store what tomorrow's bookings need | By itself: Tomorrow, 96 guests booked | system | `GET /v1/forecasts/bookings` | part | none | read only | T28 |
| A-BUY-001 | See what must be bought, by supplier, with the last hour to order | To buy | buyer, storeman, manager, keeper, accountant | `GET /v1/buying-lines` | yes | none | read only | S2B |
| A-BUY-002 | Add something to the buying list | Add something | buyer, storeman, manager, keeper | `POST /v1/buying-lines` | new | none | take it off the list | S2B |
| A-BUY-004 | Turn lines into an order; above 200,000 it is asked | Order it | buyer, storeman, manager | `POST /v1/purchase-orders` | yes | none | A-BUY-009 | S2B |
| A-MKT-001 | Ask for cash for the market, with a list | Ask for the cash | buyer | `POST /v1/market-runs` | new | none | A-MKT-007 | T40 |
| A-BUY-022 | An order that repeats: bread, milk, ice, gas | Order this every week | buyer, manager | `POST /v1/standing-orders` | new | none | stop it | L3 |

### T9 Orders

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BUY-005 | See every order and where it stands | Orders | buyer, storeman, manager, accountant, owner | `GET /v1/purchase-orders` | new | none | read only | S2B |
| A-BUY-006 | Say yes to an order | Yes, order it | manager, owner | `POST /v1/purchase-orders/{purchaseOrderId}/approve` | new | none | A-BUY-013 | S2B |
| A-BUY-007 | Say no to an order, with a reason | No, why | manager, owner | `POST /v1/purchase-orders/{purchaseOrderId}/reject` | new | none | A-BUY-008 | S2B |
| A-BUY-008 | Change a refused order and ask again | Change it and ask again | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/resubmit` | new | none | A-BUY-009 | S2B |
| A-BUY-009 | Take an order back before it is sent and change it | Take it back | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/withdraw` | new | none | order again | S2B |
| A-BUY-010 | Change the day it should come | Change the day | buyer, storeman, manager | `PATCH /v1/purchase-orders/{purchaseOrderId}` | new | none | the same action | S2B |
| A-BUY-011 | Send the order to the supplier | Send | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/send` | new | none | A-BUY-013 | S2B |
| A-BUY-012 | Write what the supplier answered: yes, less, or a new price | They said yes | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/answer` | new | none | the same action | S2B |
| A-BUY-013 | Cancel an order that was sent | Cancel the order | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/cancel` | new | none | order again | S2B |
| A-BUY-014 | The rest of an order will not come | The rest will not come | buyer, storeman, manager | `POST /v1/purchase-orders/{purchaseOrderId}/close-short` | new | none | order again | S2B |
| A-RCV-011 | Add the supplier's paper to a delivery | Add their paper | buyer, accountant, keeper, manager | `PUT /v1/deliveries/{deliveryId}/paper` | new | P-37, P-40 | A-RCV-012 | L3 |

### T10 Market

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MKT-003 | Write each thing as it is bought | Bought | buyer | `POST /v1/market-runs/{marketRunId}/lines` | new | none | take it off | T40 |
| A-MKT-004 | Back with the change | Back with the change | buyer | `POST /v1/market-runs/{marketRunId}/return` | new | none | none | T40 |
| C-REA-014 | See my market run: the list, the money, what is bought | Market | buyer, manager | `GET /v1/market-runs/{marketRunId}` | new | none | none: it only reads | T40 |
| A-MKT-007 | Call off a market run and give all the money back | Hand all of it back | buyer | `POST /v1/market-runs/{marketRunId}/cancel` | new | P-43 | A-MKT-001 | T40 |

### T11 Deliveries

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-RCV-015 | See what came, what came short and who took it in | Deliveries | buyer, storeman, manager, accountant, auditor | `GET /v1/deliveries` | part | none | read only | S2B |
| A-RCV-010 | Put right a delivery that was taken in wrong | It was taken in wrong | storeman, manager | `POST /v1/deliveries/{deliveryId}/correct` | new | P-37 | a new correction | S2B |
| A-RCV-016 | Say how a supplier who is paid at once was paid | How was it paid? | manager, accountant, buyer | `POST /v1/deliveries/{deliveryId}/paid-at-once` | new | P-51 | a refund entry | L3 |

### T12 Suppliers

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BUY-016 | See suppliers: days, terms, what we buy there, how well they deliver | Suppliers | buyer, storeman, manager, accountant | `GET /v1/suppliers` | yes | none | read only | S2B |
| A-BUY-017 | Add a supplier | Add a supplier | buyer, storeman, accountant, manager | `POST /v1/suppliers` | yes | none | A-BUY-020 | S2B |

### O1 Home

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-AUD-009 | Find any bill, payment or entry by number, amount, name or four digits | Search | owner, manager, accountant, auditor | `GET /v1/search-results` | new | none | none: it only reads | T26 |
| B-OWN-001 | See how it goes tonight | Home | owner | `GET /v1/homes/owner` | part | none | none: it only reads | T26 |

### O2 Sections: Bar, Kitchen, Coffee

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-015 | See what one section makes: bar, kitchen, coffee | Sections | owner, manager | `GET /v1/sections/{sectionId}/figures` | new | none | none: it only reads | T26 |

### O3 Alerts

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-EVT-004 | Say yes to an event's budget | Yes to this event | owner | `POST /v1/events/{eventId}/approve` | new | none | A-EVT-025 | T45 |
| A-MNU-010 | Say yes or no to a price that moves more than 20% | Yes, this price · No | owner, accountant | `POST /v1/menu-prices/{menuItemPriceId}/decide` | new | none | a new price | S3 |
| B-ALR-002 | Say that I have looked at it | I looked at it | owner, manager, accountant | `POST /v1/alerts/{alertId}/seen` | yes | none | open it again | T27 |
| B-BUD-004 | Agree a budget so that it counts | Yes to this plan | owner | `POST /v1/budgets/{budgetId}/agree` | new | none | agree another version | T43 |
| B-WAG-010 | Say yes to a pay run | Yes, pay them | owner | `POST /v1/pay-runs/{payRunId}/approve` | part | P-63 | B-WAG-009 | T39 |

### O4 Sales

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-016 | Read sales by day, item, hour and bill | Sales | owner, manager, accountant | `GET /v1/sales-figures` | part | none | none: it only reads | T28 |

### O5 Reports

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-RPT-001 | Open the reports: each question with today's answer | Reports | owner, manager, accountant, supervisor, auditor | `GET /v1/reports` | yes | none | none: it only reads | T28R |

### O6 One report

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-TBL-027 | Read who has sat longest and how many tables turned | How often a table turns | supervisor, manager, owner | `GET /v1/reports/table-turns` | new | none | read only | T28R |
| B-GST-001 | Read what guests said | What guests said | manager, owner, supervisor | `GET /v1/guest-answers` | yes | none | none: it only reads | T48 |
| B-RPT-002 | Open one report for a period | One report | owner, manager, accountant, supervisor, auditor | `GET /v1/reports/{reportKey}` | yes | none | none: it only reads | T28R |
| B-RPT-003 | Open the rows behind a figure and the bill behind a row | What it is made of | owner, manager, accountant, auditor | `GET /v1/reports/{reportKey}/rows` | part | none | none: it only reads | T28R |
| B-XPT-001 | Take a report or a list as PDF, Excel, CSV or a slip | Download | owner, manager, accountant, auditor, supervisor | `POST /v1/exports` | part | none | none: it stands | T28R |
| B-PRI-007 | Look at any paper again as it was printed | See it as it was printed | manager, accountant, auditor, owner | `GET /v1/papers/{paperId}` | yes | none | none: it only reads | T18P |
| B-RPT-004 | Keep a report the way I like it | Keep it this way | owner, manager, accountant | `POST /v1/saved-reports` | new | none | take it off | T28R |
| B-RPT-007 | Write a note on a figure, kept with the report | Write a note | accountant, manager, owner | `POST /v1/reports/{reportKey}/notes` | new | none | a second note; the first stays | T28R |
| B-XPT-002 | Send a report by mail to somebody | Send it | owner, manager, accountant | `POST /v1/exports/{exportId}/send` | new | none | none: it says so before sending | T28R |
| B-XPT-003 | Send a report every day, week or month | Send it every week | owner, manager, accountant | `POST /v1/export-schedules` | part | none | stop it | T28R |

### O7 Handed in

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-HND-006 | See which reports nobody has checked | Nobody checked these | manager, owner | `GET /v1/handed-in-reports/waiting` | new | none | none: it only reads | T21 |

### O8 Where the money is

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SAF-010 | Count a drop that arrives at the safe | Count what arrived | manager, supervisor | `POST /v1/safes/{safeId}/drops/{dropId}/receive` | new | P-29 | none: it stands | T23 |
| B-SAF-011 | Count the safe with two people | Count the safe, two people | manager, owner | `POST /v1/safes/{safeId}/counts` | new | P-29 | count again; both stay | T23 |
| C-REA-017 | Read what went in and out of the safe | The safe, in and out | owner, manager, accountant, auditor | `GET /v1/safes/{safeId}/movements` | new | none | none: it only reads | T23 |
| B-SAF-002 | Take cash out of the safe to the bank | To the bank | manager, owner | `POST /v1/safes/{safeId}/movements/to-the-bank` | new | P-32 | B-SAF-004 | T23 |
| B-SAF-004 | Bring back cash that was not banked | Bring it back | manager | `POST /v1/safes/{safeId}/movements/{movementId}/bring-back` | new | P-32 | none: it stands | T23 |
| B-SAF-005 | Give somebody cash to buy something | To buy something | manager, owner | `POST /v1/safes/{safeId}/movements/to-buy` | new | P-43 | B-SAF-006 | T23 |
| B-SAF-006 | Settle money somebody carried: what was bought and the change | Settle | manager | `POST /v1/cash-advances/{cashAdvanceId}/settle` | new | P-43 | a new line the other way | T23 |
| B-SAF-007 | Give staff cash from the safe | To staff | manager, owner | `POST /v1/safes/{safeId}/movements/to-staff` | new | P-66, P-30, P-35, P-65 | a new line the other way | T23 |
| B-SAF-008 | Take money out as the owner | I take money | owner, manager | `POST /v1/safes/{safeId}/movements/owner-takes` | new | P-70 | B-SAF-009 | T23 |
| B-SAF-009 | Put my own money in | I put money in | owner | `POST /v1/safes/{safeId}/movements/owner-puts-in` | new | P-70 | B-SAF-008 | T23 |
| B-SAF-012 | Set up a petty cash box with a keeper | A petty cash box | manager, accountant | `POST /v1/petty-cash-boxes` | new | P-34 | close it: the money goes back to the safe | T38 |
| B-SAF-014 | Fill petty cash up again | Fill petty cash up | manager | `POST /v1/petty-cash-boxes/{pettyCashBoxId}/top-ups` | new | P-34 | none: it stands | T38 |
| B-TIL-017 | Pay the tips out to the staff | Pay the tips out | manager | `POST /v1/tips/pay-outs` | new | P-35 | a new line the other way | T39 |

### O9 More

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SET-009 | Ask Nimbus for help | Ask Nimbus | manager, owner | `POST /v1/support-tickets` | new | none | say that it is solved | T30 |

### O10 People and rights

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-PPL-001 | See who works here | People and rights | manager, owner, accountant, supervisor | `GET /v1/people` | yes | none | none: it only reads | T22 |
| B-PPL-002 | Add a person | Add a person | manager, owner | `POST /v1/people` | yes | none | B-PPL-004 | T22 |
| B-AUD-008 | Let an outside accountant or an auditor in until a day | Let somebody in until a day | owner, manager | `POST /v1/people/outsiders` | new | none | B-PPL-004 | T22 |
| B-PPL-005 | Take somebody back who had left | Take them back | manager, owner | `POST /v1/people/{personId}/return` | part | none | B-PPL-004 | T22 |
| B-PPL-008 | Set up the jobs and sections people belong to | Jobs and sections | owner, manager | `POST /v1/house-jobs` | yes | none | put it away | T22 |
| B-RGT-001 | Ask who can do something | Who can | manager, owner, auditor | `GET /v1/rights/who-can` | part | none | none: it only reads | T33 |
| B-RGT-005 | Name somebody to stand in while a person is away | Somebody stands in | manager, owner | `POST /v1/stand-ins` | new | none | end it early | T19 |
| B-RGT-009 | Look at rights that nobody uses any more | Rights nobody uses | owner | `GET /v1/rights/review` | new | none | none: it only reads | T33 |
| B-RGT-010 | Change what a role may do in this house | What a role may do | owner | `PUT /v1/roles/{roleId}` | new | none | the old version | T33 |
| B-SGN-010 | Send an invitation again or take it back | Send it again | manager, owner | `POST /v1/invitations/{invitationId}/resend` | yes | none | take it back: PATCH /onboarding/invitations/:id/revoke | T22 |

### O11 What changed

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-AUD-001 | Read who did what, on any record | What changed | owner, manager, auditor, accountant | `GET /v1/audit-events` | yes | none | none: it only reads | S3 |
| B-AUD-002 | See the whole history of one record | Everything about this one | owner, manager, accountant, auditor | `GET /v1/audit-events/by-record` | yes | none | none: it only reads | S3 |
| B-AUD-010 | See entries that look odd | Looks odd | accountant, owner, auditor | `GET /v1/audit-events/unusual` | new | none | none: it only reads | T36 |

### O12 Business

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-OWN-006 | Let Nimbus look in for some hours | Nimbus may look in | owner | `POST /v1/support-grants` | yes | none | the same switch | T59 |
| B-OWN-007 | See and pay what we owe Nimbus | What we owe Nimbus | owner, accountant | `GET /v1/subscriptions/{subscriptionId}` | yes | none | none: it only reads | T57 |
| B-BRN-001 | Add a branch | Add a branch | owner | `POST /v1/branches` | yes | none | close it | T50 |
| B-OWN-005 | Change the name, tax number and the hour a night ends | Change these | owner | `PATCH /v1/companies/{companyId}` | part | none | the old value | S3 |
| B-OWN-008 | Pay the Nimbus invoice | Pay | owner | `POST /v1/subscriptions/{subscriptionId}/payments` | yes | P-55, P-51 | none: it stands | T57 |
| B-OWN-009 | Change the plan or stop | Change the plan | owner | `PATCH /v1/subscriptions/{subscriptionId}` | yes | none | change it back | T57 |
| B-SGN-011 | Add a second owner | Add a second owner | owner | `POST /v1/owners` | new | none | both owners take one away | T22 |
| B-XPT-004 | Take all our data out | Take all our data out | owner | `POST /v1/exports/everything` | new | none | none: it stands | T30 |
| C-GAP-009 | Say who owns the company, and with what share | Who owns it | owner | `PUT /v1/companies/{companyId}/owners` | new | none | the shares before, from a day | L1 |
| B-BRN-008 | Close a branch | Close this branch | owner | `POST /v1/branches/{branchId}/close` | new | P-49, P-33 | open it again | T50 |

### O13 What to tell me

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-ALR-003 | Choose what I am told, and when | What to tell me | owner, manager, accountant | `PUT /v1/me/alert-settings` | new | none | change it back | T27 |
| B-ALR-005 | Get the morning message | By itself: The morning message, 08:00 | system | `POST /v1/jobs/morning-message/runs` | part | none | none: it stands | T27 |
| C-REA-018 | See what I am told, and when | What to tell me | owner, manager, accountant | `GET /v1/me/alert-settings` | part | none | none: it only reads | T27 |

### O14 The branches

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BRN-002 | See all branches side by side | The branches | owner, manager, accountant | `GET /v1/groups/{groupId}/overview` | part | none | none: it only reads | T51 |
| B-BRN-006 | See which branches have finished their day | Day-end | owner, manager | `GET /v1/groups/{groupId}/days` | part | none | none: it only reads | T51 |
| B-BRN-003 | Follow a load between two branches | On the road | owner, manager, storeman | `GET /v1/branch-transfers/{branchTransferId}` | yes | none | none: it only reads | T54 |
| B-BRN-004 | Post stock and money between branches | By itself: Written in both branches | system | `POST /v1/jobs/post-transfer/runs` | new | P-49, P-33 | B-JRN-006 | T55 |
| B-BRN-005 | Read profit of the whole group | Profit of all branches | owner, accountant | `GET /v1/groups/{groupId}/profit-and-loss` | part | none | none: it only reads | T55 |

### O15 Targets

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BUD-006 | Set the sales target of a day, week and month | Save | owner | `PUT /v1/targets/{month}` | new | none | the old one, from What changed | T26 |
| C-REA-019 | See the targets | Targets | owner, manager | `GET /v1/targets` | new | none | none: it only reads | T26 |

### M1 Manager's Today

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-012 | Price a new dish for one night | Price it for tonight | manager | `POST /v1/dish-drafts/{dishDraftId}/tonight-price` | new | none | A-MNU-014 | S3 |
| B-DAY-002 | Open a day | By itself: The day opens with the first shift | system | `POST /v1/jobs/open-day/runs` | new | none | none: it stands | T21 |
| B-WAG-015 | See one staff cost for the day or month | Staff cost, one sum | manager, owner, accountant | `GET /v1/people/cost` | new | none | none: it only reads | T27 |
| C-REA-023 | See the manager's day: what needs me, service, cash, goods | Today | manager | `GET /v1/homes/manager` | part | none | none: it only reads | S3 |

### M2 Menu and prices

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-022 | See every item: price, cost, what is kept, what earns too little | Items | manager, accountant, owner | `GET /v1/menu-items` | yes | none | read only | S3 |
| A-MNU-014 | Take a dish off the menu for now, or put it back | Take it off the menu | manager | `POST /v1/menu-items/{menuItemId}/rest` | part | none | the same action | S3 |
| A-MNU-016 | Change a dish's name, kitchen name, photo, group, station, minutes, allergies, hours | Change the dish | manager, headchef, headbar | `PATCH /v1/menu-items/{menuItemId}` | part | none | the same action | S3 |
| A-MNU-017 | Write the choices of a dish: cooked how, with what, extras and their price | Choices and extras | manager, headchef, headbar, accountant | `PUT /v1/menu-items/{menuItemId}/choices` | yes | none | the same action | S3 |
| A-MNU-018 | Add, name, order or put away a menu group | Groups | manager | `PUT /v1/menu-groups` | yes | none | the same action | S3 |
| A-MNU-015 | Retire a dish for good; its past stays | Never again | manager | `POST /v1/menu-items/{menuItemId}/retire` | new | none | A-MNU-014 | S3 |

### M3 Who is on

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DAY-005 | Name who closes tonight | Who closes tonight | manager | `PUT /v1/days/{day}/closer` | new | none | name somebody else | T21 |
| B-LEV-003 | Answer a request for leave | Yes · No | manager | `POST /v1/leave-requests/{leaveRequestId}/answer` | part | none | the drawn Undo | T39 |
| B-ROT-010 | Say yes to a swap | Yes to the swap | manager, supervisor | `POST /v1/swaps/{swapId}/approve` | part | none | swap back | T39 |
| C-REA-020 | See who is on, who comes, who wants away | Who is on | manager, supervisor | `GET /v1/shifts/by-day` | part | none | none: it only reads | T22 |
| B-LEV-006 | Write down that somebody is sick today | Sick today | supervisor, manager | `POST /v1/people/{personId}/sick` | part | none | B-LEV-002 | T39 |
| B-PPL-010 | Add somebody for today only | Add for today | manager, supervisor | `POST /v1/casual-days` | new | P-66 | B-PPL-011 | T22 |
| B-PPL-011 | Take a casual off again | Not today after all | manager | `POST /v1/casual-days/{casualDayId}/remove` | new | P-66 | B-PPL-010 | T22 |

### M4 The rota

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-ROT-002 | Make the rota for a week | Make a week | manager, supervisor | `POST /v1/rotas` | yes | none | throw the draft away | T39 |
| B-ROT-003 | Copy last week | Copy last week | manager, supervisor | `POST /v1/rotas/{rotaId}/copy` | new | none | throw the draft away | T39 |
| B-ROT-004 | Send the rota out | Send it to everybody | manager | `POST /v1/rotas/{rotaId}/publish` | yes | none | a new version | T39 |
| C-REA-021 | See the rota of a week | The rota | manager, supervisor | `GET /v1/rotas/{rotaId}` | part | none | none: it only reads | T39 |
| B-ROT-005 | Change one shift after the rota went out | Change this shift | manager, supervisor | `PATCH /v1/rotas/{rotaId}/shifts/{shiftId}` | new | none | the old one | T39 |
| B-ROT-006 | Set up the shifts we work in | The shifts we work in | manager | `POST /v1/shift-kinds` | yes | none | put it away | T39 |
| B-ROT-007 | Say how many we need at each hour | How many we need | manager, owner | `POST /v1/staffing-needs` | yes | none | put it away | T39 |

### M5 Close the day

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DAY-001 | See what is left before the day can close | What is left | manager, supervisor, owner | `GET /v1/days/{day}` | yes | none | none: it only reads | T21 |
| B-DAY-003 | Close the day | Close the day | manager, owner | `POST /v1/days/{day}/close` | part | none | B-DAY-009 | T21 |
| B-TIL-016 | Read the MTN phone, the Airtel phone and the card machine once for the house | Read the phones and the card machine | cashier, supervisor | `POST /v1/days/{day}/phone-readings` | new | none | read them again; the first reading stays | T23 |
| C-GAP-026 | Accept what the phones and the card machine took, as it was read | Take it as read | manager | `POST /v1/days/{day}/phone-readings/accept` | new | none | ask for a second reading | T23 |
| A-ORD-034 | Carry an open tab over to tomorrow | Move the open tabs to tomorrow | supervisor, manager | `POST /v1/orders/{orderId}/carry-over` | yes | P-83, P-44 | close it | T21 |
| B-DAY-004 | Close the day with things left, with two names | Close it with two names | manager, supervisor | `POST /v1/days/{day}/force-close` | new | none | B-DAY-009 | T21 |

### M6 The day, closed

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DAY-007 | Read the day report | Day report | owner, manager, accountant, auditor | `GET /v1/days/{day}/report` | yes | none | none: it only reads | T21 |
| B-DAY-008 | Sign a closed day | Sign the day | accountant, owner | `POST /v1/days/{day}/sign` | new | P-01, P-22, P-44, P-50, P-83 | B-DAY-010 | T21 |
| B-DAY-009 | Write something into a day that is closed | Something came late | manager, accountant | `POST /v1/days/{day}/late-entries` | new | P-81 | its own reversal | T21 |
| B-DAY-010 | Open a signed day again | Open the day again | manager, accountant | `POST /v1/days/{day}/reopen` | new | none | B-DAY-008 | T21 |

### M7 Settings

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SET-001 | See how the house works | Settings | manager, owner | `GET /v1/settings` | yes | none | none: it only reads | S3 |
| B-SET-002 | Change a setting | Save | manager, owner | `PATCH /v1/settings` | yes | none | Undo on the line at the foot | S3 |
| A-BKG-019 | Set how bookings work: hours, how long kept, deposit from how many | Bookings | manager | `PUT /v1/settings/bookings` | part | none | the same action | S3 |
| A-KIT-018 | Say how a station screen sounds and when it shouts late | When a ticket is late | manager, headchef | `PUT /v1/stations/{stationId}/late-rules` | part | none | the same action | S3 |
| A-MNU-024 | Say whether nothing on the shelf blocks a sale, for the house or one item | Zero on the shelf means sold out | manager | `PUT /v1/settings/stock-mode` | yes | none | the same action | S3 |
| A-STO-012 | Say which stores there are and which station takes from which | Stores and who takes from them | manager | `PUT /v1/stores/{storeId}` | yes | none | the same action | S2B |
| B-ALR-004 | Set the limit that makes an alert | A till may differ by | owner, manager | `PUT /v1/alert-limits/{limitKind}` | part | none | the old value | T36 |
| B-APR-008 | Set who answers what, and up to how much | Who answers what | owner | `PUT /v1/approval-rules` | part | none | the old version | T19 |
| B-CLK-008 | Set what counts as late | What counts as late | manager, owner | `PUT /v1/settings/late-rules` | yes | none | the old value | T39 |
| B-PRI-006 | Change the logo, the lines on top and the line at the foot | Our papers: logo and lines | manager, owner | `PUT /v1/settings/papers` | part | none | the old one, from What changed | T18P |
| B-SET-003 | Say which ways to pay this house takes | Ways to pay, and our codes | manager, owner, accountant | `PUT /v1/settings/ways-to-pay` | part | none | the old one | S3 |
| B-SET-004 | Set the currency and how sums are rounded | Money and rounding | owner, accountant | `PUT /v1/settings/currency` | yes | none | the old value | S3 |
| B-SET-005 | Set the rate of the day for dollars | A dollar today | accountant, manager | `POST /v1/exchange-rates` | yes | none | a new rate | S3 |
| B-SET-006 | Set the service charge and who gets it | Service charge | owner, manager | `PUT /v1/settings/service-charge` | part | none | the old value | S3 |
| C-GAP-015 | Add a station, rename it, put it away, and say which section it belongs to | Stations of the house | manager | `PUT /v1/stations/{stationId}` | new | none | bring it back | S3 |

### M8 Machines and printers

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DEV-001 | See every machine and what is wrong with it | Machines and printers | manager, owner | `GET /v1/machines` | part | none | none: it only reads | T18A |
| B-DEV-002 | Add a machine | Add a machine | manager, owner | `POST /v1/machines` | yes | none | B-DEV-011 | T18A |
| B-DEV-003 | Let a new machine in | Let it in | manager, owner | `POST /v1/machines/{machineId}/admit` | new | none | B-DEV-008 | T18A |
| B-DEV-005 | Try a machine: sound, screen, paper | Try it | manager | `POST /v1/machines/{machineId}/try` | new | none | none: it stands | T18A |
| B-DEV-006 | Put a machine in training | Training | manager, owner | `POST /v1/machines/{machineId}/training/start` | part | none | B-DEV-007 | T30 |
| B-DEV-007 | End training | End training | manager, owner | `POST /v1/machines/{machineId}/training/end` | part | none | B-DEV-006 | T30 |
| B-DEV-012 | See what waits to be sent and what was refused | What waits to be sent | manager, owner, accountant | `GET /v1/sync-items` | part | none | none: it only reads | T18B |
| B-PRI-003 | See the papers that did not come out | Papers that did not come out | manager, cashier, supervisor | `GET /v1/print-jobs` | yes | none | none: it only reads | T18P |
| B-PRI-004 | Print them now, or on another printer | Paper is in | manager, supervisor | `POST /v1/print-jobs/{printJobId}/move` | part | none | none: it stands | T18P |
| B-DEV-004 | Rename a machine, move it or give it another printer | Rename or move | manager | `PATCH /v1/machines/{machineId}` | new | none | the old value | T18A |
| B-DEV-008 | Shut out a machine that is lost or stolen | Lost or stolen | manager, owner, supervisor | `POST /v1/machines/{machineId}/lost` | part | none | B-DEV-010 | T20 |
| B-DEV-009 | Look at what a lost machine sent afterwards | What it sent afterwards | manager | `GET /v1/machines/{machineId}/late-lines` | new | none | take the line out by its own act | T20 |
| B-DEV-010 | Take a lost machine back | It is found | manager, owner | `POST /v1/machines/{machineId}/return` | part | none | B-DEV-008 | T20 |
| B-DEV-013 | Settle something two machines wrote differently | Which one is right? | manager | `POST /v1/sync-conflicts/{syncConflictId}/settle` | yes | P-81 | B-DAY-009 | T18B |
| B-PRI-001 | Say which printer prints what, and the second one | What it prints | manager | `PUT /v1/stations/{stationId}/printers` | yes | none | the old route | T18P |
| B-PRI-002 | Print a test | Print a test | manager | `POST /v1/printers/{printerId}/test` | new | none | none: it stands | T18P |
| B-PRI-005 | Throw a paper away that nobody needs any more | Nobody needs it | manager, supervisor | `POST /v1/print-jobs/{printJobId}/cancel` | new | none | B-PRI-004 | T18P |
| B-DEV-011 | Retire a machine | Never again | manager, owner | `POST /v1/machines/{machineId}/retire` | part | none | add it again | T20 |

### M9 The Nimbus box

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DEV-014 | See the Nimbus box, and try the second one | Try the second one | manager, owner | `POST /v1/boxes/{boxId}/switch` | new | none | switch back | T18W |
| B-DEV-015 | See which version runs and when it changes | Which version runs | manager, owner | `GET /v1/versions` | new | none | none: it only reads | T18W |

### M10 The floor plan

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-TBL-025 | Draw the floor: move, add, put away a table, change seats | Use it from tomorrow | manager | `PUT /v1/floor-plans/{floorPlanId}` | yes | none | the earlier version | S3 |
| C-REA-022 | See the floor plan as drawn | The floor plan | manager | `GET /v1/floor-plans/{floorPlanId}` | part | none | none: it only reads | S3 |
| A-TBL-026 | Add, name or put away a part of the house | Add a part of the house | manager | `POST /v1/areas` | yes | none | A-TBL-018 | S3 |

### M11 First days

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SET-007 | Go through the first days | First days | manager, owner | `GET /v1/set-up-steps` | yes | none | none: it only reads | T30 |
| B-SET-008 | Open for real | Open for real | manager, owner | `POST /v1/branches/{branchId}/go-live` | new | none | none: it stands | T30 |
| A-MNU-025 | Bring in a menu from a sheet or another system | Bring in a menu | manager, system | `POST /v1/imports/menu` | new | none | A-MNU-015 | T30 |
| A-STK-013 | Bring in the first count and the first costs | Open stock | storeman, accountant | `POST /v1/opening-counts` | yes | P-82 | a count | T30 |
| C-GAP-024 | Bring in people, suppliers and stock items from a sheet | Bring in a list | manager, accountant | `POST /v1/imports` | new | none | take the whole list out again on the same day | T30 |

### M12 An event

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-EVT-001 | Plan an event: name, day, hours, parts of the house | Plan an event | manager, supervisor | `POST /v1/events` | yes | none | A-EVT-025 | T45 |
| A-EVT-018 | Go through the list before the doors open | Before the doors open | manager, supervisor | `PUT /v1/events/{eventId}/checklist` | new | none | untick | T45 |
| A-EVT-021 | End the event: no new sale carries its name | End the event | manager | `POST /v1/events/{eventId}/end` | yes | P-27 | open again, two names | T45 |
| A-EVT-024 | Read how an event did against its budget and the last one | How it did | owner, manager, accountant | `GET /v1/events/{eventId}/report` | part | none | read only | T45 |
| C-REA-046 | See the events, and open one | Events | manager, supervisor, accountant, owner | `GET /v1/events` | part | none | none: it only reads | T45 |
| A-EVT-002 | Change an event | Change | manager, supervisor | `PATCH /v1/events/{eventId}` | yes | none | the same action | T45 |
| A-EVT-003 | Write what it will cost and what it must bring in | What it costs and brings | manager, accountant | `PUT /v1/events/{eventId}/budget` | part | none | the same action | T45 |
| A-EVT-005 | Make ticket types: price, how many, from when, what is in it | Tickets and prices | manager, supervisor | `POST /v1/events/{eventId}/ticket-types` | yes | none | close the type | T45 |
| A-EVT-006 | Put it on sale | Put it on sale | manager, supervisor | `POST /v1/events/{eventId}/on-sale` | yes | none | A-EVT-007 | T45 |
| A-EVT-007 | Stop selling, or change how many | Stop selling | manager | `POST /v1/events/{eventId}/sales/stop` | part | none | A-EVT-006 | T45 |
| A-EVT-012 | Give free tickets, with a name and a limit | Free tickets | manager, supervisor | `POST /v1/events/{eventId}/free-tickets` | new | none | A-EVT-014 | T47 |
| A-EVT-013 | Write a guest list, with extra guests | Guest list | manager, supervisor, host | `PUT /v1/events/{eventId}/guest-lists` | new | none | the same action | T46 |
| A-EVT-017 | Ask for stock for the event's own bar | Ask for stock for this night | manager, headbar | `POST /v1/events/{eventId}/stock-requests` | part | none | A-EVT-022 | T46 |
| A-EVT-019 | Write what a sponsor gives and gets | Sponsors | manager, accountant, owner | `POST /v1/events/{eventId}/sponsor-deals` | new | P-93 | end the deal | T47 |
| A-EVT-020 | Write what an artist, a DJ or security is paid, and hold the tax | Artists and security | manager, accountant | `POST /v1/events/{eventId}/costs` | part | P-53, P-55 | a credit | T45 |
| A-EVT-023 | Agree the money of the event and lock it | Agree the money and lock it | accountant, manager, owner | `POST /v1/events/{eventId}/settle` | new | P-95, P-27 | a dated correction | T45 |
| A-EVT-026 | Say that a big day is coming: match, holiday, private party | A big day is coming | owner, manager, accountant | `POST /v1/calendar-days` | part | none | take it off | T45 |
| A-EVT-027 | Read everything that happened to an event | What changed on this event | manager, owner, accountant, auditor | `GET /v1/events/{eventId}/history` | new | none | read only | T45 |
| A-EVT-011 | Bring in a list of tickets sold elsewhere | Bring in tickets sold elsewhere | manager | `POST /v1/events/{eventId}/imports` | new | P-27 | bring in the file before it | T45 |
| A-EVT-025 | Call an event off, or put it on another day | Call it off · Another day | owner, manager | `POST /v1/events/{eventId}/cancel` | new | P-27 | a new event | T45 |

### M13 What runs by itself

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MSG-003 | A message or question nobody answers goes to the next person up | By itself: Goes to the next person after 10 minutes | system | `POST /v1/jobs/climb/runs` | part | none | none | T17 |
| B-ALR-006 | Raise an alert when a rule is broken | By itself: Looks for what is wrong | system | `POST /v1/jobs/alert-watch/runs` | part | none | clears itself when the cause is gone | T36 |
| B-ALR-007 | See which messages never arrived | Messages that never arrived | manager, owner | `GET /v1/outbox-messages/failed` | part | none | none: it only reads | T17 |
| C-GAP-025 | See what runs by itself, when it last ran, and run it again | Run it again | manager, owner | `GET /v1/jobs` | new | none | none: it only reads | T17 |
| B-ALR-008 | Send a failed message again | Send it again | manager, owner | `POST /v1/outbox-messages/{outboxMessageId}/retry` | part | none | none: it stands | T17 |

### M14 Hours and leave

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-CLK-006 | See hours of a week or month | Hours | manager, supervisor, accountant, owner | `GET /v1/hours` | yes | none | none: it only reads | T39 |
| B-CLK-007 | Say that the hours of a week are right | These hours are right | manager | `POST /v1/hours/approve` | new | none | open the week again | T39 |
| B-LEV-005 | See who is away in a month | Who is away | manager, owner, accountant | `GET /v1/leave-requests` | yes | none | none: it only reads | T39 |
| B-CLK-005 | Put a wrong clock time right | Put the time right | supervisor, manager | `POST /v1/hours/{hourId}/corrections` | new | none | a second correction | T39 |

### A1 Accountant's Today

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-024 | See the accountant's day: the month as days, what needs me | Today | accountant | `GET /v1/homes/accountant` | new | none | none: it only reads | S4 |

### A2 Prices: dishes and drinks

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-009 | Set or change a price, with its first day | Save the price | accountant, manager, owner | `POST /v1/menu-items/{menuItemId}/prices` | part | none | A-MNU-011 | S4 |
| C-GAP-004 | Change many prices as one sheet, with one yes | Save the prices | accountant | `POST /v1/price-sheets` | new | none | take the sheet back before its first day | S4 |
| C-GAP-002 | Set what a group should leave, what is small, usual waste and how a price ends | What each group should leave | accountant | `PUT /v1/price-groups/{priceGroupId}/rules` | new | none | the rules before | S4 |
| C-GAP-003 | Set the box and the bag that go with take-away | Box and bag for take-away | accountant, manager | `PUT /v1/packing-rules/{packingRuleId}` | new | none | the rule before | S4 |

### A3 What things cost us

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-RCV-017 | See that a price is not the one we ordered at, before it is paid | Changed | accountant, buyer | `GET /v1/supplier-prices/changed` | yes | none | read only | S4 |
| A-STK-012 | Set what a thing costs, or take the supplier's new price | Take it | accountant, manager | `PUT /v1/stock-items/{stockItemId}/cost` | yes | P-85 | the same action | S4 |

### A4 Items without a cost

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-026 | See what sells without a cost, and set one by hand | One costs us | accountant | `PUT /v1/menu-items/{menuItemId}/guessed-cost` | new | none | the recipe replaces it | S4 |
| A-RCP-011 | Ask a cook to write a missing recipe | Ask for the recipe | accountant, manager | `POST /v1/recipe-requests` | new | none | withdraw it | S4 |
| C-REA-026 | See what sells without a cost, dearest first | Items without a cost | accountant | `GET /v1/menu-items/without-cost` | part | none | none: it only reads | S4 |

### A5 Keep or change

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-027 | See what to push, price up, or drop | Keep or change | accountant, owner, manager | `GET /v1/menu-items/keep-or-change` | new | none | none: it only reads | T28 |

### A6 Offers

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-MNU-020 | Start an offer: a lower price on some days and hours | Add an offer | manager, headbar | `POST /v1/offers` | part | none | A-MNU-021 | T44 |
| C-REA-028 | See the offers: now, later, over | Offers | accountant, manager, headbar | `GET /v1/offers` | part | none | none: it only reads | T44 |
| A-MNU-021 | Stop an offer | Stop the offer | manager | `POST /v1/offers/{offerId}/stop` | new | none | A-MNU-020 | T44 |

### A7 Money: every place

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BNK-002 | Add a bank, wallet, card or safe account | Add a place | accountant, manager, owner | `POST /v1/money-accounts` | part | none | B-BNK-003 | T23 |
| B-BNK-008 | Move money between two of our own accounts | Move money | accountant, manager | `POST /v1/money-moves` | new | P-33 | B-JRN-006 | L4 |
| B-SAF-001 | See where the money is now | Where our money is | owner, manager, accountant | `GET /v1/money-accounts` | part | none | none: it only reads | T23 |

### A8 One place, line by line

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| C-REA-029 | Read one place line by line: the safe, a wallet, a bank account | One place | accountant, owner | `GET /v1/money-accounts/{moneyAccountId}/lines` | new | none | none: it only reads | T23 |
| B-PAY-025 | Say that a note was false, or that the bank took a payment back | False note, or taken back | cashier, supervisor, accountant | `POST /v1/reversals` | new | P-88 | a new line the other way | T16A |
| B-BNK-003 | Close an account that is no longer used | Close this account | accountant, owner | `POST /v1/money-accounts/{moneyAccountId}/close` | new | none | open it again | L4 |
| B-MTC-010 | Throw away a statement brought in by mistake | Wrong file, take it out | accountant | `POST /v1/bank-statements/{bankStatementId}/void` | new | P-16, P-18 | B-MTC-001 | L4 |

### A9 Match

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BNK-007 | Write a bank charge or interest straight from its line | Make an entry of this line | accountant | `POST /v1/statement-lines/{statementLineId}/entries` | part | P-89 | B-JRN-006 | L4 |
| B-BNK-009 | Start a reconciliation up to a day | Match up to a day | accountant | `POST /v1/reconciliations` | part | none | throw it away before it is finished | L4 |
| B-BNK-010 | Leave a line for later | Later | accountant | `POST /v1/statement-lines/{statementLineId}/skip` | yes | none | B-MTC-003 | L4 |
| B-BNK-011 | Finish a reconciliation when the difference is zero | It agrees | accountant | `POST /v1/reconciliations/{reconciliationId}/complete` | part | none | B-BNK-012 | L4 |
| B-DEP-006 | Name a deposit that came with no booking | It is a deposit | accountant, manager | `POST /v1/unknown-receipts/{unknownReceiptId}/name` | new | P-17, P-25 | put it back to "not known" | L4 |
| B-MTC-001 | Bring in a wallet statement | Bring in the statement | accountant, manager | `POST /v1/money-accounts/{moneyAccountId}/statements` | part | none | B-MTC-010 | L4 |
| B-MTC-002 | Match lines by number, amount and time | By itself: Matched by number, amount and time | system | `POST /v1/bank-statements/{bankStatementId}/match` | new | P-18, P-16 | B-MTC-004 | L4 |
| B-MTC-003 | Match one line by hand | These two belong together | accountant | `POST /v1/statement-lines/{statementLineId}/matches` | part | P-18, P-16 | B-MTC-004 | L4 |
| B-MTC-005 | Ask the cashier about money that never came | Ask the cashier | accountant, manager, owner | `POST /v1/payments/{paymentId}/questions` | new | none | none: it stands | L4 |
| B-MTC-006 | Say that money on the statement is not ours | Not ours | accountant | `POST /v1/unknown-receipts/{unknownReceiptId}/not-ours` | new | P-17 | B-MTC-003 | L4 |
| C-REA-030 | See theirs beside ours, and what is left over | Match | accountant, manager | `GET /v1/money-accounts/{moneyAccountId}/matching` | part | none | none: it only reads | L4 |
| B-BNK-005 | Keep a rule: lines like this go to that account | Always put lines like this there | accountant | `POST /v1/statement-rules` | new | none | B-BNK-006 | L4 |
| B-MTC-004 | Take a match apart | Take the match apart | accountant | `POST /v1/statement-lines/{statementLineId}/matches/{matchId}/undo` | new | P-16, P-18 | B-MTC-003 | L4 |
| B-MTC-007 | Write off mobile money that never came | Write it off | accountant, manager | `POST /v1/payments/{paymentId}/write-off` | part | P-16 | B-MTC-008 | L4 |
| B-MTC-008 | Money arrives after it was written off | It came after all | accountant | `POST /v1/payments/{paymentId}/recovered` | new | P-16 | B-MTC-007 | L4 |
| B-MTC-011 | Send back money that came to us by mistake | Send it back | accountant, manager | `POST /v1/unknown-receipts/{unknownReceiptId}/send-back` | new | P-17 | none: it stands | L4 |
| B-BNK-006 | Stop a rule | Stop this rule | accountant | `POST /v1/statement-rules/{statementRuleId}/stop` | new | none | B-BNK-005 | L4 |
| B-BNK-012 | Open a finished reconciliation again | Open it again | accountant, owner | `POST /v1/reconciliations/{reconciliationId}/reopen` | new | none | B-BNK-011 | L4 |

### A10 To the bank

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-SAF-003 | Say that the cash reached the bank, with the slip | It is in the bank | manager | `POST /v1/safes/{safeId}/movements/{movementId}/banked` | new | P-32 | B-SAF-004 | T23 |
| C-REA-031 | See whether all the cash reached the bank | To the bank | accountant, manager, owner | `GET /v1/safes/{safeId}/bankings` | new | none | none: it only reads | T23 |

### A11 Card money

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-MTC-009 | Match the card batch to what the bank paid | Match the day's cards | accountant | `POST /v1/card-batches/{cardBatchId}/match` | new | P-19 | B-MTC-004 | L4 |
| C-REA-032 | See the card days: taken, fee, arrived | Card money | accountant | `GET /v1/card-batches` | new | none | none: it only reads | L4 |
| C-GAP-001 | Say what the card company, the wallet or the delivery app keeps, and after how many days it pays | What they keep, and when they pay | accountant | `PUT /v1/money-accounts/{moneyAccountId}/settlement-terms` | new | none | the terms before, from a day | L4 |

### A12 Deposits held

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DEP-005 | See whose money we hold | Deposits held | manager, accountant, owner | `GET /v1/deposits/held` | part | none | none: it only reads | T28R |

### A13 Who owes us

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-OWE-001 | See who owes us and how old it is | Who owes us | manager, accountant, owner | `GET /v1/customers/owing` | yes | none | none: it only reads | T23 |
| B-OWE-002 | Open an account for a customer | Open an account | accountant, manager | `POST /v1/customers` | yes | none | B-OWE-004 | T48 |
| B-OWE-009 | Write down that somebody paid what they owed | They paid | accountant, manager, owner | `POST /v1/customers/{customerId}/receipts` | part | P-22, P-24 | B-OWE-010 | T23 |
| B-OWE-012 | Copy or send a reminder | Copy the message | accountant, manager | `POST /v1/customers/{customerId}/reminders` | new | none | none: it stands | T23 |
| B-OWE-017 | See what each delivery app owes us and match its pay-out | Delivery apps: match what they paid | accountant | `GET /v1/app-payouts` | new | none | B-MTC-004 | L4 |
| B-OWE-016 | Set up a house account: directors, staff, a company that eats on account | A house account | manager, owner | `POST /v1/customers/house-accounts` | part | none | B-OWE-004 | T48 |
| C-GAP-027 | Match what a delivery app paid with what it owes us | It agrees | accountant | `POST /v1/app-payouts/{appPayoutId}/match` | new | P-21 | take the match apart | L4 |

### A14 One customer

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-LED-006 | Read one customer's ledger | Everything between us | accountant, manager | `GET /v1/customers/{customerId}/ledger` | part | none | none: it only reads | T48 |
| B-OWE-006 | Save an invoice as a draft | Write an invoice | accountant, manager | `POST /v1/customer-invoices` | new | none | throw the draft away | L4 |
| B-OWE-011 | Send a customer a statement | Send the statement | accountant | `POST /v1/customers/{customerId}/statements` | new | none | none: it stands | L4 |
| B-OWE-003 | Change a customer's limit, days or details | Limit, days and details | accountant, manager | `PATCH /v1/customers/{customerId}` | new | none | the old value, from What changed | T48 |
| B-OWE-004 | Stop credit for a customer | Stop credit | manager, accountant | `POST /v1/customers/{customerId}/stop` | new | none | the same act the other way round | T48 |
| B-OWE-005 | Send an invoice to a customer | Send the invoice | accountant, manager | `POST /v1/customer-invoices/{customerInvoiceId}/send` | part | P-24 | B-OWE-007 | L4 |
| B-OWE-007 | Give a customer a credit note | Give a credit | accountant, manager | `POST /v1/customer-credits` | part | P-13 | a new invoice | L4 |
| B-OWE-008 | Use a credit note against an invoice | Use the credit | accountant | `POST /v1/customer-credits/{customerCreditId}/apply` | new | none | take it off again | L4 |
| B-OWE-013 | Write down when they promised to pay | They promised to pay on | accountant, manager | `POST /v1/customers/{customerId}/promises` | new | none | a new promise | L4 |
| B-OWE-014 | Write a debt off | Write it off | accountant, manager | `POST /v1/customers/{customerId}/write-offs` | new | P-23 | B-OWE-015 | L4 |
| B-OWE-015 | Money arrives for a debt that was written off | Money came for an old debt | accountant | `POST /v1/customers/{customerId}/recoveries` | new | P-23 | B-OWE-010 | L4 |
| B-OWE-018 | Send a quote for a party and turn it into an invoice | Send a quote | accountant, manager | `POST /v1/quotes` | new | none | take it back | T45 |
| B-TAX-011 | Write down tax a customer kept back from us | They kept tax back | accountant | `POST /v1/customers/{customerId}/withheld` | new | P-24 | reverse it | T43 |
| B-OWE-010 | Take back a receipt that was wrong | This payment was wrong | accountant | `POST /v1/customer-receipts/{customerReceiptId}/reverse` | new | P-22 | B-OWE-009 | L4 |
| C-GAP-017 | Say that a guest and a customer are the same person | It is the same person | accountant, manager | `POST /v1/guests/{guestId}/join` | new | none | take them apart | T48 |
| C-GAP-018 | Take a guest's name and number out when he asks | He asks us to forget him | manager, owner | `POST /v1/guests/{guestId}/forget` | new | none | none: it cannot be brought back | T48 |

### A15 To pay

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BIL-001 | See what we owe, to whom and when | To pay | accountant, manager, owner | `GET /v1/payables` | part | none | none: it only reads | L3 |
| B-BIL-009 | Be told before an invoice is due | By itself: Due in 3 days | system | `POST /v1/jobs/invoices-due/runs` | part | none | B-BIL-010 | L3 |
| B-LED-010 | See the money of the next 30 days: what falls due and what comes in | Next 30 days | accountant, owner, manager | `GET /v1/forecasts/cash` | new | none | none: it only reads | L5 |
| B-BIL-010 | Put a reminder away | I know, put it away | accountant | `POST /v1/payment-reminders/{paymentReminderId}/dismiss` | yes | none | it comes back the next day while the bill is open | L3 |

### A16 Invoices

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-ATT-005 | See every entry that has no paper | Without a paper | accountant, auditor | `GET /v1/files/missing` | new | none | none: it only reads | L3 |
| B-BIL-002 | Write down an invoice: rent, power, repairs, a band | Write down an invoice | accountant, manager | `POST /v1/supplier-invoices` | part | none | B-BIL-007 | L3 |
| B-BIL-003 | Turn a photo or a PDF of an invoice into a draft | Take a photo of the paper | accountant, manager, keeper, buyer | `POST /v1/supplier-invoices/from-file` | new | none | throw the draft away | L3 |
| C-REA-033 | See the invoices: to check, to pay, paid | Invoices | accountant, manager | `GET /v1/supplier-invoices` | part | none | none: it only reads | L3 |

### A17 One invoice

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BIL-004 | Make the invoice from a delivery and check order, delivery and paper against each other | Make the invoice from what came | accountant | `POST /v1/deliveries/{deliveryId}/supplier-invoice` | new | P-37, P-40 | B-BIL-007 | L3 |
| B-BIL-005 | Change a draft invoice | Change | accountant, manager | `PATCH /v1/supplier-invoices/{supplierInvoiceId}` | new | none | the old value | L3 |
| B-BIL-006 | Say yes to an invoice | It is right | manager, owner | `POST /v1/supplier-invoices/{supplierInvoiceId}/approve` | part | P-55, P-37 | B-BIL-007 | L3 |
| C-REA-034 | Open one invoice beside what was ordered and what came | One invoice | accountant, manager, owner | `GET /v1/supplier-invoices/{supplierInvoiceId}` | part | none | none: it only reads | L3 |
| B-BIL-008 | Hold an invoice while we argue about it | Hold it, we argue | accountant, manager | `POST /v1/supplier-invoices/{supplierInvoiceId}/hold` | new | none | the same act the other way round | L3 |
| B-BIL-014 | Share one invoice over sections or branches | Share it over sections | accountant | `PUT /v1/supplier-invoices/{supplierInvoiceId}/shares` | new | P-55 | the old shares, while it is a draft | L3 |
| B-CRD-002 | Use a credit against an invoice | Use a credit | accountant | `POST /v1/supplier-credits/{supplierCreditId}/apply` | new | none | take it off again | L3 |
| B-BIL-007 | Take an invoice back | Take this paper back | accountant | `POST /v1/supplier-invoices/{supplierInvoiceId}/void` | new | P-55, P-37 | write it again | L3 |

### A18 Pay the suppliers

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-PRN-001 | Choose which invoices to pay this week | Send for a yes | accountant | `POST /v1/payment-runs` | new | none | change it before it is agreed | L3 |
| B-PRN-003 | Write down that a supplier was paid | Paid | accountant | `POST /v1/payment-runs/{paymentRunId}/paid` | part | P-51, P-52 | B-PRN-005 | L3 |
| B-PRN-004 | Ask the manager to pay a supplier in cash | Cash from the safe | accountant | `POST /v1/payment-runs/{paymentRunId}/cash-request` | new | P-51 | take the question back | L3 |
| B-PRN-005 | Say that a payment did not arrive | It did not arrive | accountant | `POST /v1/supplier-payments/{supplierPaymentId}/failed` | new | P-51 | B-PRN-003 | L3 |
| B-PRN-006 | Send the supplier a paper of what was paid | Tell them what we paid | accountant | `POST /v1/supplier-payments/{supplierPaymentId}/remittance` | new | none | none: it stands | L3 |
| B-PRN-007 | Make the bank's bulk payment file | The file for the bank | accountant | `POST /v1/payment-runs/{paymentRunId}/bank-files` | new | none | make it again before it is sent | L3 |
| B-PRN-008 | Write a cheque and see which were not cashed yet | A cheque | accountant | `POST /v1/cheques` | new | P-51 | B-PRN-005 | L3 |

### A19 Costs that come back

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-CUR-001 | Set a cost that comes back: rent, internet, security | Add one | accountant, manager | `POST /v1/recurring-costs` | part | none | B-CUR-002 | T38 |
| B-CUR-003 | Make this month's cost | Write this month's | system, accountant | `POST /v1/recurring-costs/{recurringCostId}/make` | yes | none | B-BIL-007 | T38 |
| C-REA-035 | See the costs that come back every month | Costs that come back | accountant, manager | `GET /v1/recurring-costs` | part | none | none: it only reads | T38 |
| B-CUR-002 | Change or stop a cost that comes back | Change or stop | accountant, manager | `PATCH /v1/recurring-costs/{recurringCostId}` | yes | none | the old value | T38 |

### A20 Write down a cost

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-EXP-001 | Add an expense with a photo | Save | manager, accountant, owner | `POST /v1/expenses` | new | P-55, P-30 | B-EXP-003 | T38 |
| C-REA-036 | See the words for our costs, with their accounts | For what? | accountant, manager, supervisor, cashier | `GET /v1/expense-categories` | new | none | none: it only reads | T38 |
| B-EXP-002 | Look at expenses that others wrote and set the account | Costs others wrote | accountant | `POST /v1/expenses/{expenseId}/review` | new | P-30 | B-EXP-003 | T38 |

### A21 People's pay

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-WAG-008 | Make the pay run of a month or a week | Work out December | accountant, owner | `POST /v1/pay-runs` | part | none | B-WAG-009 | T39 |
| B-WAG-011 | Write down that wages were paid | Paid | accountant, owner | `POST /v1/pay-runs/{payRunId}/paid` | part | P-64 | say who was not paid | T39 |
| C-REA-037 | See one pay run, person by person | December's pay | accountant, owner | `GET /v1/pay-runs/{payRunId}` | part | none | none: it only reads | T39 |
| B-PPL-006 | Write down a contract | The contract | owner, accountant | `POST /v1/people/{personId}/contracts` | yes | none | end it on a day | T39 |
| B-WAG-001 | Set what a person earns | What they earn | owner, accountant | `POST /v1/people/{personId}/pay-rates` | part | none | a new rate | T39 |
| B-WAG-002 | See what one person earns | One person's pay | owner, accountant | `GET /v1/people/{personId}/pay` | part | none | none: it only reads | T39 |
| B-WAG-003 | Set up allowances and deductions | Allowances and what comes off | accountant, owner | `POST /v1/pay-parts` | yes | none | put it away | T39 |
| B-WAG-005 | Add a bonus, overtime or a deduction for this month | Extra, or less, this month | accountant, owner | `POST /v1/pay-adjustments` | yes | none | B-WAG-006 | T39 |
| B-WAG-009 | Throw a pay run away and make it again | Throw this run away | accountant, owner | `POST /v1/pay-runs/{payRunId}/cancel` | new | P-63 | B-WAG-008 | T39 |
| B-WAG-012 | Make the bulk pay file for the bank or mobile money | The file for the bank | accountant | `POST /v1/pay-runs/{payRunId}/bank-files` | new | none | make it again | T39 |
| B-WAG-017 | See one staff cost typed for the month before pay runs exist | Type the month's staff cost | accountant, owner | `PUT /v1/people/cost/{month}` | new | P-63 | a new number | T27 |
| B-WAG-018 | Share the service charge by the written rule | Share the service charge | accountant, owner | `POST /v1/service-charge-pools` | new | P-67, P-94 | thrown away before it is agreed; after that a new line | T39 |
| B-WAG-006 | Take an adjustment back | Take it out again | accountant, owner | `POST /v1/pay-adjustments/{payAdjustmentId}/remove` | new | none | B-WAG-005 | T39 |

### A22 Taxes

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-TAX-004 | See the VAT of a month: on sales, to claim, what is left | VAT of the month | accountant, owner | `GET /v1/taxes/vat/{month}` | new | none | none: it only reads | T43 |
| B-TAX-005 | Take the VAT list as a file | VAT list as Excel | accountant, manager | `POST /v1/taxes/vat/{month}/files` | new | none | make it again | T43 |
| B-TAX-010 | See what we kept back for URA and give the certificate | What we kept back | accountant | `GET /v1/taxes/withholding` | new | none | none: it only reads | T43 |
| B-TAX-012 | See what is due on wages: PAYE, NSSF, local service tax | PAYE, NSSF, local service tax | accountant, owner | `GET /v1/taxes/payroll/{month}` | new | none | none: it only reads | T39 |
| B-TAX-013 | See every tax day and be told before it | Tax days | accountant, owner | `GET /v1/taxes/calendar` | new | none | none: it only reads | T43 |
| A-MNU-019 | Say which tax a dish carries | Tax of a dish | accountant | `PUT /v1/menu-items/{menuItemId}/tax-group` | part | none | the same action | S4 |
| B-ATT-006 | Keep a letter from an office, with the day to answer it | A letter, answer by | owner, accountant, manager | `POST /v1/letters` | part | none | a new version; never thrown away | L3 |
| B-EXP-006 | See costs we may not be able to claim | Costs we may not claim | accountant | `GET /v1/expenses/at-risk` | new | none | none: it only reads | T43 |
| B-LED-008 | Read the VAT account line by line | VAT, line by line | accountant | `GET /v1/taxes/vat/lines` | new | none | none: it only reads | T43 |
| B-TAX-001 | Say from which day we are registered for VAT | Registered for VAT, since | owner, accountant | `PUT /v1/companies/{companyId}/vat-registration` | new | none | a new line with a new day | S4 |
| B-TAX-002 | See and change tax rates with their first day | A rate, from a day | accountant | `PUT /v1/tax-codes/{taxCode}` | part | none | a new version | S4 |
| B-TAX-006 | Close the VAT of a month | Close this VAT month | accountant | `POST /v1/taxes/vat/{month}/close` | new | P-73 | B-TAX-009 | T43 |
| B-TAX-007 | Write down that a return was filed, with URA's number | It was filed, their number | accountant | `POST /v1/taxes/returns/{returnId}/filed` | new | none | B-TAX-009 | T43 |
| B-TAX-008 | Write down that a tax was paid | It was paid | accountant, manager | `POST /v1/taxes/returns/{returnId}/payments` | new | P-73, P-74, P-76, P-75 | reverse the entry | T43 |
| B-TAX-014 | See the estimate of the income tax for the year | Income tax, estimate | accountant, owner | `GET /v1/taxes/income/{year}` | new | none | none: it only reads | T43 |
| B-TAX-015 | See what papers without an e-invoice cost us, by supplier | VAT we could not claim | accountant, owner, buyer | `GET /v1/taxes/vat/{month}/not-claimed` | new | none | none: it only reads | T43 |
| B-WAG-007 | Keep the tables of PAYE, NSSF and local service tax with their days | Tables of PAYE and NSSF | accountant | `PUT /v1/statutory-rates` | new | none | the old version | T39 |
| B-WAG-013 | Make the PAYE and NSSF files of the month | The PAYE and NSSF files | accountant | `POST /v1/pay-runs/{payRunId}/return-files` | new | none | make it again | T39 |
| B-XPT-005 | Make the pack an inspector asks for | The pack for an inspector | accountant, owner | `POST /v1/exports/inspector-pack` | new | none | none: it stands | L5 |
| B-TAX-009 | Change a return that was already filed | Change what was filed | accountant | `POST /v1/taxes/returns/{returnId}/amend` | new | P-81 | none: it stands | T43 |

### A23 Accounts

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-AUD-005 | Read the books as an auditor: journals, accounts, bills, statements | Books | auditor | `GET /v1/audit-records/books` | new | none | none: it only reads | L6 |
| B-COA-001 | See the chart of accounts with balances | Accounts | accountant, owner, auditor | `GET /v1/accounts` | part | none | none: it only reads | L1 |
| B-COA-003 | Add an account | Add an account | accountant | `POST /v1/accounts` | yes | none | B-COA-005 | L1 |
| B-COA-002 | Start from a ready chart for a restaurant and bar | Start from a ready list | accountant, owner | `POST /v1/accounts/ready-list` | new | none | B-COA-005 | L1 |
| B-COA-007 | See the sections (cost centres) | Sections | accountant | `GET /v1/sections` | yes | none | none: it only reads | L1 |
| B-COA-008 | Add a section money can be charged to | Add a section | accountant | `POST /v1/sections` | yes | none | B-COA-005 | L1 |

### A24 One account

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-LED-001 | Open one account and read every line in it | One account | accountant, owner, auditor | `GET /v1/accounts/{accountId}/ledger` | new | none | none: it only reads | L5 |
| B-COA-004 | Rename an account or move it under another | Rename or move | accountant | `PATCH /v1/accounts/{accountId}` | new | none | the old value, from What changed | L1 |
| B-JRN-015 | Move many lines to another account, section or tax code at once | Move these lines | accountant | `POST /v1/journals/recode` | new | P-90 | B-JRN-006 | L1 |
| B-COA-005 | Put an account away | Put this account away | accountant | `POST /v1/accounts/{accountId}/put-away` | new | none | the same act the other way round | L1 |
| B-COA-006 | Merge two accounts that mean the same | Join it to another | accountant | `POST /v1/accounts/{accountId}/merge` | new | P-90 | none, so it asks twice | L1 |

### A25 Entries

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-JRN-001 | See every journal and where it came from | Entries | accountant, owner, auditor | `GET /v1/journals` | yes | none | none: it only reads | L1 |
| B-JRN-009 | Post a signed day to the books | By itself: Written by the house | system | `POST /v1/jobs/post-day/runs` | new | P-01, P-05, P-14, P-16, P-20, P-22, P-83, P-06, P-11, P-44, P-50 | B-JRN-006 | L2 |
| B-JRN-010 | See which days, deliveries, pay runs and bills are in the books and which are not | What is in the books | accountant | `GET /v1/postings` | part | none | none: it only reads | L2 |
| B-CUR-005 | Stop a journal that comes back | Stop repeating it | accountant | `POST /v1/recurring-journals/{recurringJournalId}/stop` | new | none | B-CUR-004 | L5 |
| B-JRN-016 | Bring journals in from a file | Bring entries in from a file | accountant | `POST /v1/journals/import` | new | none | throw the drafts away | L1 |

### A26 Write an entry

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-JRN-003 | Write a journal by hand | Write an entry | accountant | `POST /v1/journals` | yes | none | B-JRN-006 | L1 |
| B-JRN-004 | Post a journal | Post it | accountant | `POST /v1/journals/{journalId}/post` | part | P-90 | B-JRN-006 | L1 |
| B-CUR-004 | Set a journal that comes back: depreciation, rent paid in advance | Every month | accountant | `POST /v1/recurring-journals` | new | P-61, P-57 | B-CUR-005 | L5 |
| B-JRN-008 | Write a journal that reverses itself on the first of next month | Turn it back next month | accountant | `POST /v1/journals/turning-back` | new | P-58 | B-JRN-006 | L1 |
| B-YER-003 | Post what the auditor asks for into a closed year | The auditor asks for this | accountant | `POST /v1/years/{year}/adjustments` | new | P-90 | B-JRN-006 | L6 |

### A27 Did not post

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-JRN-011 | Post again what failed | Try again | accountant | `POST /v1/postings/{postingId}/retry` | part | none | B-JRN-006 | L2 |
| B-JRN-012 | See what could not be posted and settle it | Did not post | accountant | `GET /v1/postings/errors` | yes | none | none: it only reads | L2 |
| B-JRN-014 | See what still stands under "To be sorted" | To be sorted | accountant | `GET /v1/postings/to-sort` | new | none | none: it only reads | L2 |
| B-JRN-013 | Close a posting error with a reason | Settled, and why | accountant | `POST /v1/postings/errors/{errorId}/resolve` | yes | none | B-JRN-011 | L2 |

### A28 Ledgers of people and things

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-LED-009 | Read the stock account against the shelves | Stock: shelves against books | accountant | `GET /v1/tie-outs/stock` | new | none | none: it only reads | L5 |
| C-REA-038 | See whether each list agrees with the books | Ledgers | accountant, auditor | `GET /v1/tie-outs` | new | none | none: it only reads | L2 |
| C-GAP-007 | Settle a difference between a list and the books | Say why, and settle it | accountant | `POST /v1/tie-outs/{tieOutId}/settle` | new | P-90 | turn the entry back | L2 |

### A29 Things we own

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-AST-001 | See the register of things we own | Things we own | accountant, manager, owner, auditor | `GET /v1/assets` | new | none | none: it only reads | L6 |
| B-AST-002 | Add a thing we bought: fridge, chairs, till | Add a thing | accountant, manager | `POST /v1/assets` | new | P-60 | B-AST-004 | L6 |
| B-AST-003 | Work out what everything lost this month | Wear of this month | system, accountant | `POST /v1/jobs/depreciation/runs` | new | P-61 | reverse the run | L6 |
| B-AST-004 | Say that a thing was sold, broken or stolen | Sold, broken or stolen | accountant, manager | `POST /v1/assets/{assetId}/dispose` | new | P-62 | reverse the entry | L6 |
| B-AST-005 | Move a thing to another place or branch | Move it | manager, accountant | `POST /v1/assets/{assetId}/move` | new | P-49 | move it back | L6 |
| B-AST-006 | Check that the things we own are still here | Is it still here? | manager, auditor | `POST /v1/asset-counts` | new | none | count again | L6 |
| B-AST-009 | Write down a repair of a thing we own | It was repaired | manager, accountant | `POST /v1/assets/{assetId}/repairs` | new | P-55 | correct it by a new line | L6 |
| C-GAP-008 | Set the kinds of equipment and how many years each lasts | Kinds and years | accountant | `PUT /v1/asset-kinds/{assetKindId}` | new | none | the years before, from a day | L6 |

### A30 Loans and paid ahead

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-AST-007 | Write down a loan: from a bank, an owner or a SACCO | Add a loan | accountant, owner | `POST /v1/loans` | new | P-71, P-70 | reverse the entry | L6 |
| B-CUR-006 | Spread a payment over the months it covers | Paid ahead, spread it | accountant | `POST /v1/prepayments` | new | P-57 | stop it and post the rest | L5 |
| C-REA-039 | See the loans and what is paid ahead | Loans and paid ahead | accountant, owner | `GET /v1/loans` | new | none | none: it only reads | L6 |
| B-AST-008 | Pay a loan back: what is debt and what is interest | We paid some back | accountant | `POST /v1/loans/{loanId}/repayments` | new | P-71 | reverse the entry | L6 |

### A31 Budget

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-BUD-001 | See the budget against what was spent | The plan and what was spent | owner, manager, accountant | `GET /v1/budgets/{budgetId}` | part | none | none: it only reads | T43 |
| B-BUD-002 | Make a budget for a month or a year | Make a plan | owner, manager, accountant | `POST /v1/budgets` | yes | none | a new version | T43 |
| B-BUD-005 | Be told at 80% and at 100% | By itself: Told at 80 and at 100 of 100 | system | `POST /v1/jobs/budget-watch/runs` | new | none | raise the line | T43 |
| B-BUD-003 | Change a budget: a new version, the old one stays | Change the plan | owner, accountant | `POST /v1/budgets/{budgetId}/versions` | new | none | the version before | T43 |
| B-BUD-007 | Set a cost in the budget as a share of sales | As a share of sales | accountant | `PUT /v1/budgets/{budgetId}/lines/{lineId}/share` | new | none | the old value | T43 |
| B-LED-011 | See what must be sold in a day to cover the month's fixed costs | What a day must sell | accountant, owner, manager | `GET /v1/forecasts/break-even` | new | none | none: it only reads | L5 |

### A32 Statements

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-LED-002 | Read the trial balance | Do the books balance | accountant, manager, owner, auditor | `GET /v1/financial-statements/trial-balance` | new | none | none: it only reads | L5 |
| B-LED-003 | Read profit and loss | What was left | accountant, manager, owner, auditor | `GET /v1/financial-statements/profit-and-loss` | new | none | none: it only reads | L5 |
| B-LED-004 | Read the balance sheet | What we own and owe | accountant, manager, owner, auditor | `GET /v1/financial-statements/balance-sheet` | new | none | none: it only reads | L5 |
| B-LED-005 | Read where the cash went | Where the cash went | accountant, manager, owner | `GET /v1/financial-statements/cash-flow` | new | none | none: it only reads | L5 |

### A33 Close the month

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-DAY-011 | See every day of the month and its state | Days closed and signed | accountant, manager, owner, auditor | `GET /v1/days` | new | none | none: it only reads | T21 |
| B-MON-001 | See the month-end list and what is left | Close the month | accountant, manager, owner | `GET /v1/months/{month}/checklist` | new | none | none: it only reads | L5 |
| B-MON-002 | Tick a task, give it to somebody, or say why not | Done, or who does it | accountant | `PATCH /v1/months/{month}/tasks/{taskId}` | new | none | untick it | L5 |
| B-MON-003 | Accept what the system proposes for month end | Take what the house proposes | accountant | `POST /v1/months/{month}/proposals/{proposalId}/accept` | new | P-58, P-57, P-59, P-61, P-69, P-78, P-73, P-75 | B-JRN-006 | L5 |
| B-MON-004 | Close the month | Close December | accountant | `POST /v1/months/{month}/close` | part | none | B-MON-006 | L5 |
| B-MON-005 | Lock the month | Lock December | accountant, owner | `POST /v1/months/{month}/lock` | part | none | B-MON-006 | L5 |
| B-MON-007 | Hand the month in to the owner | Hand in | accountant | `POST /v1/handed-in-reports/month-close` | new | none | taken back before it is read | T28R |
| B-MON-006 | Open a locked month for 24 hours | Open for 24 hours | owner, accountant | `POST /v1/months/{month}/unlock` | new | none | it locks itself again | L5 |
| B-MON-008 | Make the month's pack for the accountant or the bank | The month as one pack | accountant, owner | `POST /v1/months/{month}/packs` | new | none | make it again | T28R |
| B-MON-009 | Sign the balance of each account off, one by one | This account is right | accountant | `POST /v1/months/{month}/accounts/{accountId}/agreed` | new | none | take the name back with a reason, until the month is locked | L5 |
| B-MON-010 | Value dollars at the rate of the last day of the month | Dollars at the month's last rate | accountant | `POST /v1/months/{month}/revaluations` | new | P-77 | B-JRN-006 | L5 |
| B-YER-001 | Set the first month of our year and make its months | Our year starts in | accountant, owner | `POST /v1/years` | part | none | change it before the first posting | L6 |
| B-YER-002 | Close the year | Close the year | owner, accountant | `POST /v1/years/{year}/close` | new | P-80 | B-YER-003 | L6 |
| B-YER-004 | Lock the year for good | Lock the year for good | owner | `POST /v1/years/{year}/lock` | new | none | none: it stands | L6 |
| B-YER-005 | Move the owner's drawings and profit share | Profit to the owners | owner, accountant | `POST /v1/years/{year}/shares` | new | P-72 | B-JRN-006 | L6 |

### A34 Where things post

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-COA-009 | See and set which account each kind of event goes to | Save | accountant | `PUT /v1/posting-rules/{postingRuleId}` | part | none | the old version | L2 |
| B-COA-010 | Try a posting rule on yesterday without posting | Try it on yesterday | accountant | `POST /v1/posting-rules/try` | new | none | none: it only reads | L2 |
| C-REA-040 | See where each act of the house posts | Where things post | accountant | `GET /v1/posting-rules` | part | none | none: it only reads | L2 |
| B-CUR-007 | Share a cost over sections by a saved rule | How a cost is shared | accountant | `POST /v1/share-rules` | new | P-91 | stop the rule; reverse the entry | L5 |
| B-EXP-004 | Set up the expense categories and their accounts | Words for our costs | accountant | `PUT /v1/expense-categories` | new | none | the old list | T38 |
| C-GAP-010 | Set a choice of the house that has a first day: worth of a staff plate, tax on a gift | Our rules, with their first day | accountant, owner | `PUT /v1/dated-settings/{settingKey}` | new | none | a new value from a day | L2 |
| C-GAP-011 | Let a rule post by itself, or stop it | Post by itself | accountant | `POST /v1/posting-rules/{postingRuleId}/switch` | new | none | switch it back | L2 |

### A35 Connections

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-CON-001 | Connect QuickBooks or Xero | Connect | owner, accountant | `POST /v1/connections` | new | none | B-CON-008 | L7 |
| B-CON-002 | Say which of our accounts is which of theirs | Which account is which | accountant | `PUT /v1/connections/{connectionId}/map` | new | none | the old map | L7 |
| B-CON-004 | Send a signed day over, or a small correction | Send now | system, accountant | `POST /v1/connections/{connectionId}/runs` | new | none | B-CON-005 | L7 |
| B-CON-007 | See when each side last spoke and what waits | In step, or not | accountant, owner | `GET /v1/connections` | new | none | none: it only reads | L7 |
| B-CON-003 | Decide which side leads: ours sends, or theirs is read | Which side leads | accountant, owner | `PUT /v1/connections/{connectionId}/direction` | new | none | the same act the other way round | L7 |
| B-CON-005 | Put right what was sent | Put right what was sent | accountant | `POST /v1/connections/{connectionId}/runs/{runId}/undo` | new | none | B-CON-004 | L7 |
| B-CON-006 | Read their chart, balances and open invoices | Read theirs | accountant | `POST /v1/connections/{connectionId}/pulls` | new | none | throw the read away | L7 |
| B-CON-008 | Cut a connection | Cut the connection | owner, accountant | `POST /v1/connections/{connectionId}/disconnect` | new | none | B-CON-001 | L7 |
| B-CON-009 | Make a key for other software to read our figures | Make a key | owner, manager | `POST /v1/api-keys` | yes | none | B-CON-010 | L7 |
| B-CON-010 | Stop a key | Stop this key | owner, manager | `POST /v1/api-keys/{apiKeyId}/revoke` | yes | none | B-CON-009 | L7 |
| C-GAP-012 | Hold a day back, send it again, or post it into another month | Hold this day back | accountant | `POST /v1/connections/{connectionId}/posts/{postId}/hold` | new | none | send it | L7 |
| C-GAP-013 | Compare our accounts with theirs now, and settle a difference | Compare now | accountant | `POST /v1/connections/{connectionId}/comparisons` | new | none | none: it only reads | L7 |
| C-GAP-014 | Take the entries as a file, and say "I have put it in" | Take it as a file | accountant | `POST /v1/connections/{connectionId}/files` | new | none | say it was not put in | L7 |
| B-CON-011 | Tell other software when something happens | Tell other software when something happens | owner, manager | `POST /v1/webhooks` | part | none | switch it off | L7 |

### A36 Opening balances

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-OPN-001 | Type the balances of the day we start | Type the balances | accountant, owner | `POST /v1/opening-balances` | new | none | change the draft | T30 |
| B-OPN-002 | Bring opening balances in from a file or from QuickBooks | Bring them in from a file | accountant | `POST /v1/opening-balances/import` | new | none | throw the file away | L1 |
| B-OPN-003 | Agree the opening balances and post them | Lock them | accountant, owner | `POST /v1/opening-balances/post` | new | P-82 | B-JRN-006 | T30 |
| C-REA-041 | See the opening balances | Opening balances | accountant, owner | `GET /v1/opening-balances` | new | none | none: it only reads | T30 |

### P1 The bill

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-ORD-035 | Read everything that happened to one bill | Who touched this bill | supervisor, manager, accountant, owner, auditor | `GET /v1/orders/{orderId}/history` | part | none | read only | T28R |
| C-REA-001 | Open one order or bill, whole | The bill | waiter, cashier, supervisor, bartender, headbar, manager, accountant, owner, auditor | `GET /v1/orders/{orderId}` | part | none | none: it only reads | S1 |

### P2 The day

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-OWN-002 | See why a figure moved | See why | owner, manager | `GET /v1/figures/{figureKey}/why` | new | none | none: it only reads | T36 |
| C-REA-052 | See one day by the hour, and what it was made of | The day | owner, manager, accountant, auditor | `GET /v1/days/{day}/figures` | part | none | none: it only reads | T26 |

### P3 The dish or drink

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-RCP-006 | Give a new dish its price: it is on the menu now | Save the price | accountant, manager | `POST /v1/dish-drafts/{dishDraftId}/publish` | new | none | A-MNU-014 | S3 |
| A-RCP-010 | Read what one plate costs, line by line | What goes in | headchef, headbar, accountant, manager, owner | `GET /v1/menu-items/{menuItemId}/cost` | yes | none | read only | S2 |
| A-MNU-011 | Take back a price that has not started | Take the new price back | accountant, manager | `POST /v1/menu-prices/{menuItemPriceId}/cancel` | new | none | A-MNU-009 | S3 |
| A-MNU-013 | Set each serving's own price: glass, jug, tot, bottle | Glass, jug, tot, bottle | accountant, manager | `PUT /v1/menu-items/{menuItemId}/servings` | yes | none | the same action | S3 |
| A-MNU-023 | Say how an item is sold: as bought, by the measure, by recipe, or not counted | How it is sold | manager, headbar | `PUT /v1/menu-items/{menuItemId}/sold-as` | yes | none | the same action | S3 |
| A-RCP-007 | Change the recipe of a dish that is sold | From now on | chef, headchef, bartender, headbar, manager | `POST /v1/menu-items/{menuItemId}/recipe-versions` | part | P-84 | the version before | S2 |
| A-RCP-008 | Accept a new recipe without touching the price | Take the new recipe, keep the price | accountant, manager | `POST /v1/recipe-versions/{recipeVersionId}/accept` | new | none | the version before | S3 |
| A-RCP-015 | Follow one dish: who wrote it, looked at it, priced it, what changed | What changed on this dish | headchef, headbar, accountant, manager, owner, auditor | `GET /v1/menu-items/{menuItemId}/history` | new | none | read only | S3 |
| C-GAP-005 | Say that a recipe was written wrong, since a day | It was written wrong | headchef, headbar, accountant | `POST /v1/menu-items/{menuItemId}/recipe-corrections` | new | P-84 | a second correction | S3 |

### P4 The ingredient

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-STK-002 | Read every move in and out of one thing | In and out | storeman, keeper, manager, accountant, auditor | `GET /v1/stock-movements` | yes | none | read only | S2B |
| C-REA-045 | Open one ingredient | The ingredient | chef, headchef, bartender, headbar, keeper, storeman, buyer, manager, accountant | `GET /v1/stock-items/{stockItemId}` | part | none | none: it only reads | S2B |
| A-STK-004 | Change an item: unit, pack, supplier, allergy, where it is used | Change the item | storeman, manager | `PATCH /v1/stock-items/{stockItemId}` | yes | none | the same action | S2B |
| A-STK-007 | Say how much we keep: least, and fill up to | Keep these | storeman, manager | `PUT /v1/stores/{storeId}/levels/{stockItemId}` | yes | none | the same action | S2B |
| A-STK-006 | Put away an item we no longer buy | We do not buy it any more | storeman, manager | `POST /v1/stock-items/{stockItemId}/put-away` | part | none | put it back | S2B |

### P5 The supplier

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BUY-015 | Ring the supplier and keep that it was done | Ring them | buyer, storeman, manager, keeper | `POST /v1/suppliers/{supplierId}/calls` | new | none | none | S2B |
| B-LED-007 | Read one supplier's ledger and set it beside their statement | Our account with them | accountant, manager | `GET /v1/suppliers/{supplierId}/ledger` | part | none | none: it only reads | L3 |
| C-REA-044 | Open one supplier | The supplier | buyer, storeman, manager, accountant | `GET /v1/suppliers/{supplierId}` | part | none | none: it only reads | S2B |
| A-BUY-018 | Change a supplier: days, last hour, person, terms | Change | buyer, accountant, manager | `PATCH /v1/suppliers/{supplierId}` | new | none | the same action | S2B |
| A-BUY-021 | Write a supplier's price list, and compare suppliers for one thing | Their prices | buyer, accountant | `PUT /v1/suppliers/{supplierId}/prices` | new | none | the same action | L3 |
| A-RCV-014 | The supplier paid back, gave new goods, or refuses | They paid back · New goods · They refuse | accountant, buyer | `POST /v1/supplier-returns/{supplierReturnId}/settle` | part | P-41 | reopen it | L3 |
| B-BIL-012 | Change the number a supplier is paid on | A new number to pay them on | accountant, owner | `POST /v1/suppliers/{supplierId}/payment-number` | new | none | B-BIL-012 | L3 |
| B-BIL-013 | Stop using a supplier | Stop using them | accountant, manager | `POST /v1/suppliers/{supplierId}/stop` | new | none | the same act the other way round | L3 |
| B-CRD-001 | Write down a credit a supplier owes us | They owe us a credit | accountant | `POST /v1/supplier-credits` | part | P-41 | B-CRD-004 | L3 |
| B-CRD-003 | Write down money a supplier paid back | They paid us back | accountant | `POST /v1/supplier-credits/{supplierCreditId}/refunded` | new | P-41 | reverse the entry | L3 |
| B-CRD-005 | Pay a supplier before the goods come | Pay before it comes | accountant, manager | `POST /v1/suppliers/{supplierId}/advances` | new | P-54 | used against the next bill | L3 |
| B-CRD-004 | Take back a credit that was wrong | This credit was wrong | accountant | `POST /v1/supplier-credits/{supplierCreditId}/void` | new | P-41 | B-CRD-001 | L3 |

### P6 The person

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-RGT-006 | Stop somebody at once | Stop at once | manager, owner, supervisor | `POST /v1/people/{personId}/suspend` | part | none | let in again | T20 |
| B-RGT-007 | Let somebody in again | Let them in again | manager, owner | `POST /v1/people/{personId}/unsuspend` | part | none | B-RGT-006 | T20 |
| B-SGN-005 | Let somebody choose a new PIN | New PIN | manager, owner, supervisor | `POST /v1/people/{personId}/pin-reset` | yes | none | none: it stands | T22 |
| C-REA-042 | Open one person | The person | manager, owner, supervisor | `GET /v1/people/{personId}` | part | none | none: it only reads | T22 |
| B-PPL-003 | Change a person's name, phone, address or next of kin | Change their details | manager, owner | `PATCH /v1/people/{personId}` | yes | none | the old value | T22 |
| B-PPL-004 | Say that somebody has left | Left us | manager, owner | `POST /v1/people/{personId}/leave` | part | none | B-PPL-005 | T22 |
| B-PPL-007 | Keep a person's papers with their end dates | Their papers | manager, owner, accountant | `POST /v1/people/{personId}/files` | part | none | take it off | T39 |
| B-PPL-009 | Write a note about a person | Write a note | supervisor, headchef, manager | `POST /v1/people/{personId}/notes` | new | none | a second note | T28R |
| B-RGT-002 | Change somebody's role | Change the role | manager, owner | `POST /v1/people/{personId}/roles` | part | none | change it back | T22 |
| B-RGT-003 | Give one right until a day | Give a right until a day | manager, owner | `POST /v1/people/{personId}/grants` | new | none | B-RGT-004 | T19 |
| B-RGT-004 | Take a right back | Take it back | manager, owner | `POST /v1/people/{personId}/grants/{grantId}/take-back` | new | none | B-RGT-003 | T19 |
| B-RGT-008 | Sign somebody out everywhere | Sign out everywhere | manager, owner | `POST /v1/people/{personId}/sign-out` | part | none | they sign in again | T20 |
| B-RGT-011 | Be warned before one person gets two duties that must be apart | Two duties that must be apart | owner, manager | `POST /v1/people/{personId}/rights/check` | new | none | none: it stands | T19 |
| B-WAG-004 | Give an advance on pay | Give an advance | manager, owner, accountant | `POST /v1/people/{personId}/advances` | part | P-65 | paid back by hand | T39 |
| B-WAG-016 | Work out the last pay of somebody who leaves | Work out the last pay | accountant, owner | `POST /v1/people/{personId}/final-pay` | new | P-63 | B-WAG-009 | T39 |

### P7 The till

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-TIL-009 | Count somebody's drawer without warning | Check the drawer now | supervisor, manager | `POST /v1/tills/{tillId}/checks` | new | none | none: it stands | T19 |
| B-TIL-010 | Take over somebody's till | Take it over | supervisor, manager | `POST /v1/tills/{tillId}/take-over` | new | P-28, P-29 | none: the next hand-over | T19 |
| B-TIL-013 | Accept a till that was counted | Accept it | supervisor, manager | `POST /v1/tills/{tillId}/accept` | part | P-29 | B-TIL-014 | S1 |
| B-TIL-014 | Send a count back | Count again | supervisor, manager | `POST /v1/tills/{tillId}/recount` | new | none | B-TIL-013 | S1 |
| C-REA-043 | Open one till | The till | supervisor, manager, accountant, auditor, owner | `GET /v1/tills/{tillId}` | part | none | none: it only reads | S1 |

### P8 The entry in the books

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-ATT-001 | Put a photo or a file with an invoice, a journal, a payment | Add the paper | accountant, manager, buyer, keeper | `POST /v1/files` | yes | none | B-ATT-004 | L3 |
| B-ATT-003 | Open a file | See the paper | accountant, manager, owner, auditor | `GET /v1/files/{fileId}` | yes | none | none: it only reads | L3 |
| B-JRN-002 | Open one journal | The entry | accountant, manager, owner, auditor | `GET /v1/journals/{journalId}` | yes | none | none: it only reads | L1 |
| B-ATT-002 | Tie a file to one more record | It belongs here too | accountant, manager | `POST /v1/files/{fileId}/links` | yes | none | take the link away | L3 |
| B-ATT-004 | Take a file off a record, keep it in the archive | Not this paper | accountant, manager | `POST /v1/files/{fileId}/links/{linkId}/remove` | part | none | B-ATT-002 | L3 |
| B-EXP-003 | Take an expense back | Take this cost back | accountant, manager | `POST /v1/expenses/{expenseId}/reverse` | new | P-55, P-30 | B-EXP-001 | T38 |
| B-JRN-006 | Reverse a journal | Turn it back | accountant | `POST /v1/journals/{journalId}/reverse` | part | P-90 | reverse the reversal | L1 |
| B-JRN-007 | Copy a journal as a new draft | Copy it | accountant | `POST /v1/journals/{journalId}/copy` | new | none | throw the draft away | L1 |

### P9 Needs you: one thing

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-KIT-006 | Answer how many minutes | 5 · 10 · 20 minutes | chef, headchef, bartender, headbar | `POST /v1/station-questions/{stationQuestionId}/answer` | new | none | a new answer | S2 |
| A-MSG-001 | Read what is waiting for me, on whatever page I stand | Needs you | waiter, cashier, supervisor, host, runner, bartender, headbar, manager, chef, headchef, keeper, storeman, buyer, accountant, owner, auditor | `GET /v1/me/needs` | yes | none | read only | T27 |
| A-MSG-002 | Say I read it | I read it | waiter, cashier, supervisor, host, runner, bartender, headbar, manager, chef, headchef, keeper, storeman, buyer, accountant, owner | `POST /v1/messages/{messageId}/read` | yes | none | none | T27 |
| A-TBL-011 | Take the offer back before it is answered | Take the offer back | waiter, bartender, headbar | `POST /v1/handovers/{handoverId}/cancel` | yes | none | offer again | S1 |
| A-TBL-012 | Say yes to a table that is offered | Yes, I take it | waiter, bartender, headbar | `POST /v1/handovers/{handoverId}/accept` | yes | none | give it back | S1 |
| A-TBL-013 | Say no to a table that is offered | No, I cannot | waiter, bartender, headbar | `POST /v1/handovers/{handoverId}/decline` | yes | none | ask again | S1 |
| B-JRN-005 | Say yes to a journal above the limit | Yes to this entry | owner, manager | `POST /v1/journals/{journalId}/approve` | new | P-90 | B-JRN-006 | L1 |
| B-PRN-002 | Say yes to a payment run | Yes, pay them | manager, owner | `POST /v1/payment-runs/{paymentRunId}/approve` | new | none | say no before it is paid | L3 |
| B-ROT-009 | Answer a swap that a colleague asked for | Yes, I take it · No | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, team | `POST /v1/me/swaps/{swapId}/answer` | new | none | say no before the manager answers | T39 |
| B-RPT-006 | Answer a question I was asked | Answer | waiter, runner, host, cashier, supervisor, bartender, headbar, chef, headchef, keeper, storeman, buyer, manager, accountant | `POST /v1/messages/{messageId}/answer` | new | none | a second answer | T27 |
| A-MSG-004 | Tell somebody something in words: the kitchen to the floor, the store to the bar | Tell somebody | waiter, cashier, supervisor, host, runner, bartender, headbar, manager, chef, headchef, keeper, storeman, buyer, accountant, owner | `POST /v1/messages` | new | none | take it back unread | T27 |
| C-GAP-023 | Agree in writing to pay back what was short | I agree, and sign | waiter, cashier, bartender, headbar, keeper, buyer | `POST /v1/me/pay-back-agreements` | new | P-68 | the manager lets it go, with a reason | T39 |

### U1 Records

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-CNT-011 | Compare the counts of one thing over time and by person | Counts | storeman, manager, accountant, owner, auditor | `GET /v1/reports/count-differences` | yes | none | read only | S3 |
| B-AUD-003 | Read every bill as an auditor | Bills | auditor, owner | `GET /v1/audit-records/orders` | part | none | none: it only reads | S3 |
| B-AUD-004 | Read every till, the safe and every count | Money | auditor, owner | `GET /v1/audit-records/money` | part | none | none: it only reads | S3 |
| B-AUD-006 | Ask a question about a record and get an answer | Ask about this | auditor | `POST /v1/audit-questions` | new | none | taken back | L6 |

### D1 The door

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-DOR-001 | Load the ticket list on a door phone and see that it is whole | Load the list | host, supervisor | `GET /v1/events/{eventId}/door-list` | part | none | read only | T46 |
| A-DOR-002 | Open the doors | Open the doors | supervisor, manager | `POST /v1/events/{eventId}/open` | yes | none | A-EVT-021 | T46 |
| A-DOR-003 | Let somebody in on a ticket | Scan · Type the number | host, supervisor, cashier | `POST /v1/events/{eventId}/admissions/ticket` | yes | none | A-DOR-008 | T46 |
| A-DOR-004 | Sell at the door: cash or mobile money that was seen | Sell at the door | cashier, supervisor | `POST /v1/events/{eventId}/door-sales` | part | P-01, P-02 | A-DOR-005 | T46 |
| A-DOR-006 | Let somebody in from the guest list | On the list | host, supervisor | `POST /v1/events/{eventId}/admissions/guest-list` | new | none | A-DOR-008 | T46 |
| A-DOR-007 | Let in a party with a booked table | Has a table | host, supervisor | `POST /v1/events/{eventId}/admissions/table` | new | P-25 | A-DOR-008 | T46 |
| A-DOR-010 | See how many are inside against how many may be | Inside now | supervisor, manager, owner, host | `GET /v1/events/{eventId}/live` | part | none | read only | T46 |
| A-DOR-005 | Give door money back before they go in | Give it back | supervisor, cashier | `POST /v1/door-sales/{doorSaleId}/refund` | part | P-12 | sell again | T46 |
| A-DOR-008 | Out and in again, or let in by mistake | Going out · Let in by mistake | host, supervisor | `POST /v1/admissions/{admissionId}/out` | new | none | the other way | T46 |
| A-DOR-009 | Let somebody in though the ticket says no | Let them in, and why | supervisor, manager | `POST /v1/admissions/{admissionId}/override` | new | none | A-DOR-008 | T46 |
| A-DOR-012 | Write the second count: the clicker of security | The clicker says | supervisor | `POST /v1/events/{eventId}/head-counts` | new | none | a new count | T46 |

### D2 Tickets and tables sold

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-EVT-008 | Sell a ticket, a table or a package before the day | Sell a ticket or a table | cashier, waiter, host, supervisor, manager | `POST /v1/events/{eventId}/bookings` | yes | P-27 | A-EVT-016 | T45 |
| C-REA-047 | See who holds a ticket or a table | Tickets | cashier, host, supervisor, manager | `GET /v1/events/{eventId}/bookings` | part | none | none: it only reads | T45 |
| A-EVT-009 | Give or send the tickets | Send the tickets | cashier, host, supervisor, manager | `POST /v1/event-bookings/{eventBookingId}/tickets` | yes | none | A-EVT-014 | T45 |
| A-EVT-014 | Cancel one ticket | Cancel this ticket | supervisor, manager | `POST /v1/event-tickets/{eventTicketId}/void` | new | none | a new ticket | T45 |
| A-EVT-015 | Cancel a booking for an event | Cancel the booking | supervisor, manager | `POST /v1/event-bookings/{eventBookingId}/cancel` | yes | P-27 | book again | T45 |
| A-EVT-016 | Give ticket money back | Give the money back | cashier, manager | `POST /v1/event-bookings/{eventBookingId}/refund` | new | P-27 | none | T45 |

### G1 The guest's own page

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| A-BKG-018 | A guest books from the venue's own page | Book a table | system | `POST /v1/public/bookings` | yes | none | A-BKG-009 | T48 |
| A-EVT-010 | A guest buys a ticket from their phone | Buy a ticket | system | `POST /v1/public/event-bookings` | yes | P-27 | A-EVT-016 | T45 |
| B-GST-002 | A guest answers on the paper's square code | How was it? | system | `POST /v1/public/guest-answers` | yes | none | none: it stands | T48 |
| C-REA-049 | See the free hours, the menu and the events of a house | Book · Menu · Events | system | `GET /v1/public/branches/{branchId}` | part | none | none: it only reads | T48 |

### N1 Nimbus: Home

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-NIM-001 | See venues, money and health | Home | nimbus | `GET /v1/ops/overviews` | part | none | none: it only reads | T60 |

### N2 Nimbus: one venue

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-NIM-002 | Open one venue | One venue | nimbus | `GET /v1/ops/branches/{branchId}` | yes | none | none: it only reads | T60 |
| B-NIM-006 | Call a venue and keep the call | Call them | nimbus | `POST /v1/ops/branches/{branchId}/calls` | new | none | none: it stands | T58 |
| B-NIM-007 | Pause the reports of a venue that has not paid | Pause the reports | system, nimbus | `POST /v1/ops/branches/{branchId}/pause` | new | none | B-NIM-008 | T58 |
| B-NIM-008 | Lift the pause | Lift the pause | system, nimbus | `POST /v1/ops/branches/{branchId}/unpause` | new | none | B-NIM-007 | T58 |
| B-NIM-009 | Tell a venue that a machine is silent | Tell the venue | nimbus | `POST /v1/ops/branches/{branchId}/messages` | new | none | none: it stands | T58 |
| B-NIM-010 | Look into a venue that let us in | Look in | nimbus | `POST /v1/ops/support-sessions` | yes | none | end it | T59 |

### N3 Nimbus: money

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-NIM-003 | Make the invoices of the month | Make this month's invoices | system, nimbus | `POST /v1/ops/invoice-runs` | new | none | a credit note | T57 |
| C-REA-050 | See the invoices of every venue | Money | nimbus | `GET /v1/ops/invoices` | part | none | none: it only reads | T57 |
| B-NIM-004 | Record a payment from a venue | Record a payment | nimbus | `POST /v1/ops/customer-invoices/{customerInvoiceId}/payments` | new | none | take it back with a reason | T57 |
| B-NIM-005 | Mark that the tax certificate came | Certificate received | nimbus | `POST /v1/ops/customer-invoices/{customerInvoiceId}/certificate` | new | none | take it off | T57 |

### N4 Nimbus: plans, switches, notices

| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |
|---|---|---|---|---|---|---|---|---|
| B-NIM-011 | Set plans and prices | Plans and prices | nimbus | `POST /v1/ops/plans` | yes | none | the old version | T57 |
| B-NIM-012 | Switch a function on for one venue | Switch a function on | nimbus | `PATCH /v1/ops/flags/{flagKey}` | yes | none | switch it back | T59 |
| B-NIM-013 | Announce work on the system | Tell them about work on the system | nimbus | `POST /v1/ops/maintenance-notices` | yes | none | cancel it | T59 |
| C-REA-051 | See the plans, the switches and the notices | Plans | nimbus | `GET /v1/ops/plans` | part | none | none: it only reads | T57 |
