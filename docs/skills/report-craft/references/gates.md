# From the drawing to the build

## What the build needs that a normal report page does not
| Need | Why |
|---|---|
| `handed_in` (kind, writer, role, shift, day, state, answers, reasons, signed at, checked by, checked for, decision) and `handed_in_event` (append only) | The history is the proof |
| The frozen copy at signing, stored, not worked out again | Law 2 |
| `count` rows never updated; `replaces_id` to the one before, `asked_by` | Law 3 |
| `confirmation` (report, person, sentence, answer, words, time) | B6 |
| `task` (from report, person, what, by when, done at, what was done, opened again) | Law 4 |
| A rota or roster, with who is on duty in each role now, and stand-ins | B3, B18 |
| Limits and reasons as settings per place, with who changed them | B5 |
| A policy per report and per role: which rows, which columns, which are hidden until when. On the server, never only on the page | A13, B4 |
| One query or function per figure, used by page, file and mail | A4 |
| Files made on the server from the same page description, stored with who downloaded them | C1 |
| Mail and WhatsApp through an outbox, each send logged with whom and what | C11 |

## Gates, each seen red once on a planted fault
| Gate | Fails when |
|---|---|
| `no-self-check` | Writer, witness or the one who allowed it can accept |
| `frozen` | Anything in a signed report changes after another record changes |
| `one-count` | A second count exists with no "sent back" before it, or the register loses the first |
| `blind` | The expected amount, or what it can be worked out from, reaches the counter by page, search, file, address or API before acceptance |
| `no-tick-to-send` | A check cannot be answered No, or a No passes without a reason |
| `urgent-list` | A form has no list of what cannot wait, or an item in it does not reach the top within a minute |
| `nothing-left-out` | An urgent report of the day is absent from the report above it |
| `one-state` | A loss, hand-over or count is in one report and not in another that adds up the same day |
| `figure-parity` | Page, PDF, Excel and CSV differ for the same report, period, filter and person |
| `own-lines` | A person gets a line of somebody else, by page, file, address, search or mail |
| `in-confidence` | Somebody a report is kept from can learn that it exists: first page, list, search, address, count of new things, mail |
| `files-open` | A PDF or workbook does not open in another program, holds "…", "NaN", a zero under an empty column, or text where a number belongs |
| `rota` | Somebody signs, sells or checks on a day off |

## In the build prompt
Name the drawing (its link and its folder), the grid, the two lists, `GAPS.md`, which forms come first (the count, the shift report and the incident), the rights each role gets, and that "done" means the bad night was lived on a phone by somebody who did not build it. Build order: the figure functions and the registers · one report page with its files · the chain with one form (the count) · the other forms · the packs and the sending.
