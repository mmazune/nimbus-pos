# T8 — each screen beside its drawing

Drawings copied to `drawings/` (main size and `-Phone`); the built screen's screenshots are the files named. Differences and their reasons (decision numbers are the report's).

| Phase | Drawing | Built (screenshots) | Differences |
|---|---|---|---|
| 2 | `Lock-PIN` | `phase2-Lock-PIN-1280x800.png`, `phase2-Lock-PIN-390x844.png` | Dots follow what is typed (6 or 8 digits, not 4) and a filled Sign in sends the PIN (decision 11). "Her table 23 has 3 items not sent" left out: unsent lines leave with the session (decision 13). A second text button, Set your own PIN, sits beside Forgot your PIN?. |
| 2 | `Lock-Wrong-PIN` | `phase2-Lock-Wrong-PIN-1280x800.png`, `phase2-Lock-Wrong-PIN-390x844.png` | "2 tries left, then a 5-minute wait" left out: a wrong PIN names nobody, the server answers every wrong PIN the same (decision 12). |
| 2 | `PIN-Set-Own` | `phase2-PIN-Set-Own-1280x800.png`, `phase2-PIN-Set-Own-code-1280x800.png`, `phase2-PIN-Set-Own-code-390x844.png` | Six digits for a waiter (the server's length), not four (decision 5). A setup-code step comes first when the link carried no code (decision 15). |
| 2 | `Shift-Start` | `phase2-Shift-Start-1280x800.png`, `phase2-Shift-Start-390x844.png` | Roster time and area left out: no roster row a waiter can read (decision 14). |
| 2 | `Floor-Shift-Not-Started` | `phase2-Floor-Shift-Not-Started-1280x800.png`, `phase2-Floor-Shift-Not-Started-390x844.png` | The banner sits under the header as T1 placed it, with the drawing's words and Start my shift. |
| 2 | `Cashier-Floor` | `phase2-Cashier-Floor-1280x800.png`, `phase2-Cashier-Floor-390x844.png` | "Bill · 3" chip left out: "bill asked" is only an audit row (T5 left-out list, E4). |
| 2 | `Tab-Name` | `phase2-Tab-Name-1280x800.png`, `phase2-Tab-Name-390x844.png` | Built by T5; shown here as part of the start of a shift. |
| 3 | `Pay-Bill-Changed` | `phase3-Pay-Bill-Changed-1280x800.png`, `phase3-Pay-Bill-Changed-390x844.png` | Compares with the total printed on this terminal only (decision 17). |
| 3 | `Pay-Mobile-Money` | `phase3-Pay-Mobile-Money-1280x800.png`, `phase3-Pay-Mobile-Money-390x844.png` | Networks are not named (T7 decision 22); the share chips show because the bill was split. |
| 3 | `Pay-Mobile-Pending` | `phase3-Pay-Mobile-Pending-1280x800.png`, `phase3-Pay-Mobile-Pending-390x844.png` | Pending means recorded by its code, not yet checked against the statement; a request that waits for the network is E13 (decision 24). The table tile does not say Paying. |
| 3 | `Pay-Card` | `phase3-Pay-Card-1280x800.png`, `phase3-Pay-Card-390x844.png` | One step: run the card, type the approval code. The drawn two-step card is one form. |
| 3 | `Pay-Split-Part` | `phase3-Pay-Split-Part-1280x800.png`, `phase3-Pay-Split-Part-390x844.png` | Paid part in an amber line above the methods; cash for a share before the rest is left out (no route). |
| 3 | `Pay-Paid` | `phase3-Pay-Paid-1280x800.png`, `phase3-Pay-Paid-390x844.png` | The receipt is shown as the server holds it. |
| 3 | `Refund-Supervisor` | `phase3-Refund-Supervisor-1280x800.png` | T6 took refunds from the cashier: the supervisor refunds; after the day it needs a manager, whose PIN is typed on the supervisor's device (decision 6). |
| 4 | `Kitchen-Low-Stock` | `phase7-buns-Kitchen-Low-Stock-1920x1080.png`, `phase4-Kitchen-Low-Stock-1280x800.png` | The banner sits under the station chips, above the tickets, not at the very top; no count badge on the Store section (the bar takes no badge for a ready request yet). Items and minimums as drawn, with Look at the request. |
| 4 | `Kitchen-Remake` | `phase4-Kitchen-Remake-1920x1080.png` | How many (1 of 2) left out: the route remakes the whole line (decision 18). |
| 4 | `Kitchen-Opening` | `phase4-Kitchen-Opening-1920x1080.png` | No "by Ruth A.": the reset rows carry no person (decision 19). A card above the tickets, not a sheet. |
| 4 | `Bar` | `phase4-Bar-1920x1080.png`, `phase4-Bar-1280x800.png`, `phase4-Bar-390x844.png` | Built by T5; the bar gains Store. |
| 4 | `Kitchen-Done` | `phase4-Kitchen-Done-1920x1080.png`, `phase4-Kitchen-Done-1280x800.png`, `phase4-Kitchen-Done-390x844.png` | Built by T5. |
| 4 | `Kitchen-Sold-Out` | `phase4-Kitchen-Sold-Out-1920x1080.png`, `phase4-Kitchen-Sold-Out-1280x800.png`, `phase4-Kitchen-Sold-Out-390x844.png` | Built by T5. |
| 5 | `Kitchen-Store` | `phase5-Kitchen-Store-1280x800.png` | No Low / Everything switch: the stock card lists the store's items with a Low or In stock pill. Units on every amount. |
| 5 | `Chef-Request-Phone` | `phase5-Chef-Request-Phone-390x844.png` | The chef asks with the suggested request, ready made (T6 builds it), not by searching and stepping each item; a request of chosen items by hand is left out (the screen offers the server's suggestion only). |
| 5 | `Request-Received-Short` | `phase5-Request-Received-Short-1280x800.png` | Two steps in one sheet: what arrived, line by line, then the receiver's own PIN. No summary card of the loss on the sheet; the loss shows on the request afterwards. |
| 5 | `Chef-Waste-Phone` | `phase5-Chef-Waste-Phone-390x844.png` | No "Worth UGX … / left in the kitchen" summary before taking out (no route values a take-out before it is made); the server answers the limit and the PIN pad opens. Reasons as five fixed tiles; "We found more" is a separate route not offered here. |
| 5 | `Store-Requests` | `phase5-Store-Requests-1280x800.png`, `phase5-Store-Requests-loss-1280x800.png`, `phase5-Store-Requests-390x844.png` | As drawn, with the open losses below. |
| 5 | `Store-Stock` | `phase5-Store-Stock-1280x800.png`, `phase5-Store-Stock-390x844.png` | Minimum and fill-to show only for items below minimum (decision 20); every item's movements across all stores, each with its store. |
| 5 | `Take-Out-Terminal` | `phase5-Take-Out-Terminal-1280x800.png`, `phase5-Take-Out-Terminal-390x844.png` | As Chef-Waste-Phone: no worth summary before the take-out. |
| 5 | `Store-Receive` | `phase5-Store-Receive-1280x800.png`, `phase5-Store-Receive-result-1280x800.png`, `phase5-Store-Receive-390x844.png` | No purchase order to pick (decision 21); a form of lines (item, amount, price with the line's UGX value), not the drawn table with a totals panel; the outcome of each line (received, dearer, short of an order) after saving. |
| 5 | `Store-Count` | `phase5-Store-Count-1280x800.png`, `phase5-Store-Count-start-1280x800.png`, `phase5-Store-Count-start-390x844.png` | All items on one screen with a field each; no keypad and no one-item-at-a-time step on the phone. Close is filled only once every item is counted. |
| 5 | `To-Buy` | `phase5-To-Buy-1280x800.png`, `phase5-To-Buy-390x844.png` | Turned into an order by the manager only (decision 22); no supplier or price columns (To buy answers none). Stock stays lit in the bar; Back to Stock at the top. |
| 6 | `Supervisor-Team` | `phase6-Supervisor-Team-1280x800.png`, `phase6-Supervisor-Team-move-1280x800.png`, `phase6-Supervisor-Team-390x844.png`, `phase6-Supervisor-Team-move-390x844.png` | On now / Later / Off and On since left out (decision 23); picks tinted with a check (T7 decision 9); the Move button stays in view at the panel's foot. |
| 6 | `Supervisor-Me` | `phase6-Supervisor-Me-1280x800.png`, `phase6-Supervisor-Me-390x844.png` | Usual time to answer and Voids I approved left out (no route sums them); Change my PIN left out (no self-service route). |
| 6 | `Booking-New` | `phase6-Booking-New-1280x800.png`, `phase6-Booking-New-390x844.png` | Built by T1 to an older drawing: plain fields (name, phone, guests, day, time), no time chips, guest stepper or table pick; dates as the browser's date field. Not rebuilt by T8 (decision 29). |
| 6 | `Booking-Edit` | `phase6-Booking-Edit-1280x800.png`, `phase6-Booking-Change-Table-1280x800.png`, `phase6-Booking-Edit-390x844.png` | Built by T1: time and guests cannot be edited (no route); Change table works. Not rebuilt (decision 29). |
| 6 | `Booking-Cancel` | `phase6-Booking-Cancel-1280x800.png`, `phase6-Booking-Cancel-390x844.png` | Built by T1. |
| 6 | `Booking-No-Show` | `phase6-Booking-No-Show-1280x800.png`, `phase6-Booking-No-Show-390x844.png` | Offered only once a booking is late (backend transitions). |
| 6 | `Booking-History` | `phase6-Booking-History-1280x800.png`, `phase6-Booking-History-390x844.png` | Built by T1: a list of decided bookings without day/time/guests columns or a day filter. Not rebuilt (decision 29). |
| 6 | `Booking-Attention` | `phase6-Booking-Attention-1280x800.png`, `phase6-Booking-Attention-390x844.png` | Built by T1, as drawn in content (late, no table); a late booking made for the proof. |
