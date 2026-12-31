# How the accountant's pages get their figures

`BOOKS` (venue/books.js) is made from `PAST` when somebody first asks (about 50 ms), then kept. `node check_books.js` proves it; `--browser` times it. The head of books.js lists every call.

**Read once.** Days are numbers as in PAST: 0 = 31 Oct, 31 = 1 Dec, 55 = Fri 25 Dec (last signed), 56 = tonight. A month is `'nov'` or `'dec'`. A row has `day` and `date` ("Fri 25 Dec"), `no` (entry number, opens P8), `v` (whole shillings). In `profit*` a cost is **below nil**, so every column simply adds up: show it without the sign, except discounts. `rows[].kind` is line, sum, total or memo; `rows[].accs` are the accounts behind the figure (open A24). `opens` is a page code. Nothing here changes when a button is pressed (R16).
**Live.** Only `soFar()`, `places()`, `toSort()`, `month()` and `match('mtn')` move with the evening: call them at every draw. The rest is still.
**Names.** `payNames()` is for Irene's and Naomi's pages only. A manager's page calls `pay()` (five parts of the house, the smallest is three people) or the `people` row of `plan()`.
**Full house.** Sales and buying grow 16.6 times as in PAST; rent, pay and tax days do not.

| Page | Call | Shape of the answer |
|---|---|---|
| A1 Today | `wall()` | `rows[7].days[31] {state: done wrong waits today ahead, why, v}`, `done`, `of`, `wrongDays` |
| | `profitSoFar()` · `places()` · `due(14)` · `vat()` | `left` (25 days, before tax), `net`, `leftBefore` · `now`, `rows` · `days[].out`, `total` · `pay`, `outTotal`, `inTotal` |
| | `day(55)` · `soFar()` · `didNot()` · `prices()` · `outside()` | Friday in the books · written today · did not post · `change`, `asked` · `signedSince` |
| A4 Sold without a cost | `blind({month})`, or `PAST.blind(days)` | `n, rows {name, qty, net, hides}, net, hides, onShelf, atCount, nextCount`: a dish without a recipe posts no cost at all. `hides` is what it would have cost at what the other dishes cost; the books still have it on the shelf until a count |
| A2, A5, A6 | PAST and the menu | dish, price, sold; not the ledger. A dish nobody costed has `cost: null, known: false`: say so, never 0. "Where it posts": `postsTo(group)` gives `sales, cost, vat` |
| A3 What things cost | `prices()` | `name, sup, paper, costs, before, change, since, asked, shelf, worth, vat` |
| A7 Money | `places()` | `rows {name, who, friday, tonight, now, proven, notMatched}`, `notOurs {deposits, tips, vat}`, `moves` |
| A8 One place | `place('bank')` (road card mtn airtel safe till1 till2 till3 peter) | `opening, rows {words, paper, debit, credit, balance, proven, two, payments}, closing`; `match(id).linesOf(day)` opens a night |
| A9 Match | `match('mtn')` airtel bank card | `theirs {opening, in, out, closing}, ours, difference, open, unknown, notSeen, onlyOurs, fees, rules, waits`; `linesOf(day)` or `lines` |
| A10 To the bank | `toBank()` | `rows {date, v, by, paper, state}`, `onTheRoad` |
| A11 Card money | `card()` | `way`, `onItsWay`, `paidOut {taken, fee, arrived}`, `days` |
| A12 Deposits | `deposits()` | `rows {who, for, taken, how, no, v, vat, state}`, `held, vat, net, books` |
| A13 Who owes us | `owed()` | `rows {who, notDue, late30, late60, over60, owes, promised, asked, doubt}`, `total`, `weExpect`; the delivery app apart: `app() {name, owes, since {date, bill, v, no}, paid {weekFrom, weekTo, v, fee, vat, arrived, no}, next}` |
| A14 One customer | `customer('Mr Kasule')` | `rows {words, owes, paid, balance}`, `limit, days, paidBefore` |
| A15 To pay | `due(30)` · `ages()` | `days {out, in, buying, left}`, `rows {date, who, words, v, often, from, state}`, `lowest` · by supplier: `late, week, later, held, theyOwe` |
| A16 Invoices | `invoices({month, state})` | states check question pay paid nopaper place; `supplier, id, total, vat, fnWord, due, why, double` |
| A17 One invoice | `invoice('CD-212')` | `lines {thing, ordered, came, billed, agreed, asked, sum, short, dearer}`; `take` and `refuse`: `{say, lines}` = what each answer would write |
| A18 Pay the suppliers | `run()` | `rows {tick, due, total, off, offWhy, toPay, how, to, held, where}`, `chosen {n, v, yes}`, `mtnAfter` |
| A19 Costs that come back | `costs()` | `name, who, every, net, vat, off, pays, nextDate, from, to, state` |
| A20 Write down a cost | `rules()` area Suppliers, `chart()` | the account behind a word; the two sides are drawn by the page |
| A21 People's pay | `pay()` + `payNames()` | `parts, total {gross, share, extra, advance, paye, nssf5, nssf10, gets}, costsUs, lines` + one row a person |
| A22 Taxes | `vat(m)` · `vatLines(m,'out' or 'in')` · `taxes()` · `taxDays()` | `out, in, abroad, pay, notClaimed {what, vat, why, until}, shown, boxes {box, name, v}` · one row a line of the return · all taxes · dates |
| A23 Accounts | `chart()`, `acc(no)` | `no, name, formal, type, side, hand, tax, rules, balance, december`; `ties()` says which differ |
| A24 One account | `account(no, {month, section, who})` · `ledger({month})` | `opening, rows {date, no, words, paper, section, who, debit, credit, balance, side}, closing` · all accounts and `numbers {first, last, missing}` |
| A25 Entries | `entries({month, kind, by, find})` · `inBooks(m)` | `no, id, kind, words, paper, by, lines, sum, turns, turnedBy` · one row a day, seven piles that add up to its entries |
| A26 Write an entry | `chart()` where `hand` | also `didNot()[].wants` and `expected()` as drafts |
| A27 Did not post | `didNot()` · `toSort()` | `what, v, why, settles, tries, wants` · `what, v, why, opens` |
| A28 Ledgers | `lists()` | 16 rows `name, holder, list, books, diff, cause, causeName`, each with `rows` (from `ties()`), stock by store in `parts` |
| A29 Things we own | `things()` | `classes {items {name, cost, months, month, used, worth, where}}`, `total` |
| A30 Loans, paid ahead | `loans()` · `ahead()` | `rows, plan, next, owner` · `rows {paid, month, used, left, ends}` |
| A31 The plan | `plan(m)` · `breakEven()` | `rows {name, plan, books, expected, usedPct, left, word}`, `months` nov to jun · `day, keep, quietest` |
| A32 a) What was left | `profitSoFar()`; `profit({month, by})`; `yearly({month})` | `rows {name, trade, books, expected, together, pct, before, change, word, plan}`; `cols` by section, week or month |
| A32 b) Own and owe | `sheet(55, 30)` · `sheetYearly(55)` | `rows {name, v, before, change, proven}`, `own, owe, owner, difference` |
| A32 c) Cash | `cash({month})` | `rows` (profit to cash), `direct` (by whom it was for), `bridge`, `notExplained`, `withCard`. Cash leaves out the card money on its way; `withCard` is A7's Friday sum |
| A32 d) Do they balance | `trial(55)` | `rows {acc, name, openDr … closeCr}`, `total`, `difference` |
| also in A32 | `equity({month})` · `gap({month})` | `start, profit, end` · recipe cost, waste, staff, given, count = what left the shelves: `rows, total, used, costOfSales, byGroup` |
| A33 Close the month | `month()` · `wall('nov')` | `lines[30] {part, no, what, where, v, who, byDate, state, opens, today}`, `parts`, `lockDate` |
| A34 Where things post | `acts()` · `rules()` · `choices()` | by kind of act: `dr, cr, times, v, by` · 186 events with `times, v, last, bend` · what the house chose, since when |
| A35 Connections | `outside()` | `files {name, entries, v, state}`, `days {state: in step, refused, ready; why, repair}` |
| A36 Opening balances | `opening()` | `rows {name, accs, debit, credit, proven}`, `debit, credit, lists` |
| P3 The dish | `postsTo(group)` | accounts of the dish; cost and price come from the menu |
| P4 The ingredient | `prices()` one row · `bought('goat')` | price now and before · the last deliveries `date, qty, price, invoice, entry` |
| P5 The supplier | `supplier('city')` | `owe, dueNow, bought, waitsForNumber, claims, rows {words, asked, paid, owe}`; meat lake green dry adv dj … |
| P8 The entry | `entry(no)` · `mirror(no)` | the entry with `rules, bills {n, first, last}, invoice, joined` · what "Turn it back" would write |
| M6 In the books | `day(i)` | `kinds, paid, paidIn, tills {should, counted, diff, why}, sales, stock` (two entry numbers) |

**Three lists differ on Friday, each with its reason:** 3 crates (−75,000), one bottle of Jameson (−105,932), and what four desserts without a recipe took from the shelf since the count of 30 November.
**Service charge.** Off: this house asks none. Account 2310 stands at 0, `pay().serviceCharge` says it.
**Owner.** "Where the cash went" is `cash({month:'dec'}).direct`, the month's result `profitSoFar().left`, what is due `due()` (`PAST.due()` reads it).
**Bent on purpose.** VAT without a fiscal number is in the cost, so account 1515 stays empty (R19). Salt, oil and napkins have an account of our own, 6325: the list of 222 has none. An invoice with an open question is not in the books; its goods stand in 2020.
