# The accounting suite

Written 28 Dec 2026, night, from Moses's voice note of the same evening (`01_REQUIREMENTS.md` section M), nine research lanes and six cross-checks (`research/w3/`, about 20,000 lines, every claim marked). Where this file and an older one differ, this file wins. It overturns "no balance sheet, no manual journals" (V3-14, and part 10 of `13`).

## In short
1. **A full set of books inside the product**: accounts, journals, ledgers, supplier invoices, bank and wallets, taxes, pay, assets, budget, statements, month end, year end. Of QuickBooks' 362 features we take 212, change 64, do 44 later and leave out 42 (American tax forms, cheques, lending).
2. **The books write themselves.** A sale, a delivery, waste, a count, a till, a payment: each posts by a written rule (95 rules, each with a worked example that balances). The accountant decides, corrects and closes; she does not retype the night.
3. **The dish is where we win.** A chef writes a dish with its portions; it stands on Irene's first page with every ingredient's cost, the price that would earn enough, the VAT and what is left; she types a price and the till follows. One tap from her first page. None of the nine systems compared does that whole path.
4. **What exists is not enough.** There is a ledger in the code (77 routes, 29 old pages, 14,894 lines), but no sale, delivery, waste, count or wage has ever posted into it. The tables are extended, the pages go.
5. **An honest mark.** On a sheet of 100 that a stranger can apply, a drawing can earn at most 65, because ease and trust need real users. **A fresh accountant gave ours 47.3 of those 65 for a restaurant in Uganda** (31 Dec), and 70 of 100 as a place to work. On paper the best rival for a restaurant in Uganda stands at 43.6 of those 65 (Odoo), and the best parts of all nine together at 57.1. Real marks of finished products: Odoo 70, NetSuite 61, Zoho 59, QuickBooks 58, Restaurant365 58, Xero 51. "Top 1 %" may be said only with proven books in real venues.

## The six words of the accountant
Today · Prices · Money · To pay · Books · Reports, and one button "Write down" on every page. On a phone: Today · Prices · Money · To pay · More. The drawing brief for every page, with columns, keys and states, is `research/w3/PAGES_ACCOUNTANT.md`.

| Word | The trade word | What stands under it |
|---|---|---|
| **Today** | | The month as a wall of days (signed, cash in the bank, phones and card matched, papers in), what needs her, where the money is, what is due, VAT so far, what the house wrote in the books today |
| **Prices** | Costing | Dishes and drinks with cost, price, what is left · what things cost us · things sold without a cost · keep or change · offers |
| **Money** | Cash and bank | Every place money rests, ours against theirs · one place line by line · matching · cash to the bank · card money · deposits held · who owes us |
| **To pay** | Payables | What falls due by day · supplier invoices · a payment run · costs that come back · a cost with no order · people's pay · taxes |
| **Books** | General ledger | Accounts · one account · entries · write an entry · what did not post · ledgers that must agree · things we own · loans and paid ahead · budget · close the month · where things post · connections · opening balances |
| **Reports** | Statements | Profit and loss, what we own and owe (balance sheet), where the cash went (cash flow), do the books balance (trial balance), then every other report |

## The laws
1. **Double entry, append-only.** Every entry balances; the database refuses one that does not. Nothing is edited: it is turned back and written again. No entry falls into a locked month.
2. **Three kinds of posting.** *Facts* from the till, the kitchen and the store post by themselves. *Her rules* (a line in the bank that is always the power bill) post only if she allows it. *Guesses* never post.
3. **One sales entry and one stock entry a day for each branch**, when the day is signed. Before that every page says "so far". One entry for each paper that names a company. Pay goes in as one run, and no person's name stands in the ledger.
4. **The double entry is a tab on every record**, and every line of a statement leads to its bill or paper in three presses.
5. **Three costs, three names.** *Recipe cost* posts at the sale. *Cost to price with* adds the group's allowance and the packing and never posts. *Used cost* is what the counts say; only the difference posts.
6. **Two ways to change a recipe:** "From now on" and "It was written wrong". A sold plate keeps its cost.
7. **Each plate goes to one of six places:** sold, on the house, owner, staff, thrown away, made again.
8. **Control accounts are closed to hands.** Suppliers, customers, stock, tills, wallets, VAT, tips, deposits and pay each have their own ledger, and the two agree every night or the difference stands on a page with its cause.
9. **"Matched" means the real bank or wallet.** Theirs, ours and the difference are always on the page.
10. **Rates are dated.** A tax rate is closed and a new one begins; nothing old moves.
11. **Two people** for a payment run, a supplier's pay number, a locked month opened again. Up to UGX 5,000,000 the manager says yes, above it the owner; people's pay always the owner.
12. **Nobody but the owner and the accountant sees one person's pay**, not in a ledger line and not in a bank line.

The database laws are written as tests in `books/data_model.prisma` (G-1 to G-15); 22 of 22 passed on a throwaway database, and 184 worked examples posted and balanced.

## The life of a dish
| Step | Who | Where | What happens in the books |
|---|---|---|---|
| Written with portions, each amount as bought, cleaned, cooked or on the plate | Chef | Menu → Write a dish | Nothing |
| Looked at, weighed | Head chef | Kitchen → Our dishes | Nothing |
| **Arrives on her first page**, costed; an ingredient with no price says "not known", never 0 | Irene | Today → the dish | Nothing |
| Priced: she types a price, a margin or a cost of 100, and the other two follow | Irene | the same panel | The price has a first day and a name |
| A price that moves more than 20 % | Naomi | Home → Needs you | |
| Sold | Waiter | Order | At Send the line keeps price, VAT, cost and recipe version |
| Night signed | Esther | Close the day | Sales, VAT and cost of sales in two entries |
| Beef gets dearer | Store, by receiving | Today: "four dishes fell under" | The average cost moves; the sold plates do not |
| Counted | Store | Count | Only the difference posts, on the day of the count |
| Month end | Irene | Reports | Recipe cost + waste + staff + given away + count = cost of sales, to the shilling |

Worked: smoked goat tacos. Recipe cost UGX 7,735, cost to price with 8,137. At UGX 28,000 (23,729 without VAT) they cost 34.3 % and leave UGX 15,592.

## Files a builder loads
| File | What |
|---|---|
| `books/chart_of_accounts.csv` | 222 accounts for a restaurant and bar in Uganda: number, name, type, normal side, who may post, tax code, lines on the three statements |
| `books/posting_rules.json` | 186 events over 95 rules (P-01 to P-95): debits, credits, when, paper, how it is turned back |
| `books/data_model.prisma` | 96 new and 42 changed tables with the run that needs each, and 15 database guards |
| `books/actions.json` | Every act of the whole product: 831 rows with page, button, role, endpoint, right, tables, who is told, which report, posting, what undoes it (`16_API_AND_ACTIONS.md`) |

## Taxes in Uganda, as designed
The product works the figures out and gives the lists to type or upload; it does not talk to URA (V3-57). VAT 18 %; staff food carries VAT; PAYE by the bands in force since 1 July 2026; NSSF 5 and 10 %; 6 % held on professional fees and, since 1 July 2026, on performers; local service tax; cheques above UGX 5,000,000 refused from 1 January 2027. Thirty questions wait for a practising adviser, each with a default (`research/w3/X4_uganda_books_and_taxes.md` part 7). **A registered accountant must sign the rules before a venue relies on them.**

## QuickBooks and the others
Our suite is the books. An outside program is an add-on that receives one journal for each signed day, and small corrections when a signed day changes. Worth pulling once: their accounts, suppliers, open invoices and opening balances; every night: a check that both agree. Not worth pulling: their profit and loss, every sale, stock; and bank lines cannot be pulled.
- **Order:** files first (neutral, Tally, QuickBooks, Xero), then Xero, then QuickBooks.
- **The open question:** Intuit's partner terms name only the USA, the UK, Australia and Canada. Whether a company in Kampala gets live keys is not known. Nobody promises a QuickBooks link before Moses has opened a developer account with the Kampala address and asked.

## What the code needs, and when
| Run | What | Size | Stands on | When |
|---|---|---|---|---|
| T16A | Money columns wide enough; the false replay route gone; tax, cost, sections, company in the names of the data model | 6 to 7 | K5 | Next |
| **L1** the floor of the books | Company, chart, periods, guards in the database, opening balances | 2 to 3 | T16A | Before the first venue |
| **L2** the poster | One outbox, dated rules, the day's entries, cost of sales, waste, counts, goods owed at receipt; rebuild; nightly agreement | 4 to 5 | L1, T16B | Before |
| **L3** suppliers | Invoices against deliveries, credits, two names, payment run, costs that come back (was T41, part of T38) | 3 to 4 | L2, S2B | Before |
| **L4** money places | Safe, tills, wallets, card, bank; statement files; matching (takes in T25; the map of T23 stands on it) | 3 to 4 | L2 | Before |
| **L5** statements and the month | Trial balance, ledger, profit and loss, balance sheet, cash flow; close, lock, open again (was T42) | 3 to 4 | L2 | Before |
| **S4** the accountant's desk | Today, Prices, Money, To pay | 3 | S3, L3, L4 | Before |
| **S5** her books | Books and statements | 3 | L5 | Before |
| T39, T43 | Pay with PAYE and NSSF; VAT pack; budget | as listed | L5 | After |
| **L6** rare books | Things we own, loans, paid ahead, year end, auditor's pack | 2 to 3 | L5 | After |
| **L7** outside programs | Files, Xero, QuickBooks | 2 to 3 | L5; keys | After |

**This brings seven runs forward** and takes T25, T41 and T42 into them: 39 named runs to the first venue instead of 33, about 52 with fixes. The reason: books begun on the first night need no going back; books begun later need every closed night posted again. Moses may overturn it.

## Put right in the drawing on 1 January 2027
Month end is a real one (Monday 7 December, closing November). Income tax opens its working: UGX 69,252,000 for July to December on UGX 230,838,812 taxed. Debts due within a year are one sum in both forms of the balance sheet. Three new papers: the VAT return in nine lines, tax kept back from a person, the bank against our books. An entry above UGX 5,000,000 waits for the owner, and so does turning it back. Fixed costs open into twelve. No accountant has marked it since.

## Not proven
No server was run with these books. No Ugandan accountant has read the design; five of them, twenty minutes each, would raise its worth most. Statement files of MTN and Airtel merchants and of the banks have not been seen. Rates in the examples for cards, wallets and apps are illustrations.
