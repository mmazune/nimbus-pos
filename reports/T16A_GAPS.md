Model: Opus 5.5 (claude-opus-5-5). anticipate-gaps, small mode, before the first code. Grades: [V] read in the code, [P] my proposal.

# T16A gaps: a sale, from the first order to the morning after

## His promise
"Taxes, everything. All this should be implemented." The dashboard must show true numbers: VAT by line, guests, cost, who allowed what, and whether a mobile money message was really seen.

## The grid: states of a bill × who or what acts

| State \ actor | Waiter | Cashier | Supervisor / manager | Kitchen / bar | Timer / day close | A second device at the same moment |
|---|---|---|---|---|---|---|
| Opened, no lines | guest count asked, never blocking [P] | — | can change guest count | — | belongs to the trading day it opened on [P] | two opens of one table: existing table lock [V] |
| Lines added, not sent | lines priced; tax worked out live [P] | sees running tax | — | — | — | a line added during an approval: discount keeps its own snapshot [P] |
| Sent | sections and cost frozen at Send [P] | — | — | ticket made | — | double send: one ticket per line, unique index [V] |
| Bill printed | — | — | discount asked after print: snapshot of the lines then [P] | — | — | print and add at once: bill version changes [V] |
| Discount waiting | can add lines; they keep their price (S-33) [P] | cannot take money (S-20) [V] | approves; the yes covers only the snapshot [P] | — | — | approve and void at once: function of final state, same total [P] |
| Paying | — | cash + MTN 4417 seen / not seen [P] | not seen above 20,000 needs them [P] | — | — | same 4 digits on another bill: unique claim refuses one [P]; same bill paid twice: row lock on the order [V] |
| Paid / closed | — | tax and rate frozen on each line [P] | — | — | the day report sums the lines [P] | — |
| Reopened | — | asks only the difference (S-10) | reopens with a reason | — | — | — |
| Given back | — | a dish once (S-11) | approves | — | uses the tax stored on the line [P] | two give-backs at once: unique per line and quantity [P] |
| Day closed with the bill open | — | — | carry over [V] | — | bill keeps the day it opened on [P] | — |

Unknown cells: 0. Ruled by proposal [P]: 18, each recorded as a decision as it is built.

## Word check
| Word | What it must mean here |
|---|---|
| total | what the guest pays: the sum of the lines' payables; never a separate sum |
| tax | VAT inside the price, per line, whole shillings, frozen at pay |
| discount base | the lines on the bill when the discount was asked, at their price then |
| cost | worked out at Send; "not known, at least X" when an ingredient has no price; never 0 for unknown |
| margin | price without VAT minus cost |
| trading day | the day by the venue's cut-off hour (OrgSettings.businessDayEndsHour, Kampala time), stored, never derived later |
| seen | a person ticked that the network's message arrived on the venue's phone |
| used digits | the last 4 of a mobile money or card reference, per branch per trading day |

## The four closing questions
- **Nobody there for a night:** an open bill carries the day it opened on; a slow-messages window ends by itself after 15 minutes; waiting-list phones are wiped at day close.
- **Twice, and twice at once:** a payment, a give-back and a claim of four digits are guarded by a database rule, not a read-then-write.
- **Stopped half way:** every new write runs in one transaction with its change-log line; a failed payment leaves no claim.
- **What was switched off:** the replay route (it posted UGX 0.01 and marked papers posted). Its 410 keeps the right check in front of it.

## Stronger with (for the owner)
1. A tax rate that changes on a date is a new row, never an edit; the bill takes the rate of its own day.
2. Bills closed before this run are marked "before tax was kept" so no report mixes them with true tax.
3. The four digits are checked across bills, deposits and tabs, by one table, so a new money door cannot forget the check.
