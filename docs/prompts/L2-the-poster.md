# L2: the poster. The books write themselves (server)

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/L2_GAPS.md` before the first code).
Model: Opus. Size: 6 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-l2`, branch `l2/poster`, cut from `rebuild/main` after T16B and S0 were merged.
Ports: API 5600, web 4500. Databases: `nimbus_event_l2_…`. Redis: none.
**You run beside S0F.** S0F owns `apps/web/**`; you own `apps/api/**`, `packages/**`, `docs/MODULES.md` and your own files in `reports/**`. You open nothing in `apps/web`, not even a test. Every answer that a screen reads today keeps its fields and their meaning; what is new stands beside them.
Ship policy: commit after every part, push only `l2/poster`, and only when `pnpm verify` is green on that commit. You never merge into `rebuild/main`, and you never deploy.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. No new package.

**Before anything else:** `test -f reports/T16B_REPORT.md`, `test -f reports/S0_REPORT.md`, and a green `loadmaster run api-e2e` on your own fresh database.

## Why

- "Let's add a very premium, detailed, full accounting suite… It's the heart and soul." (Moses, 28 Dec 2026)
- L1 made books that cannot be wrong, and they are empty. No sale, delivery, waste, count or till has ever posted. After this run nobody retypes the night.
- The planner read and ran T16B. It is good work and it is merged, but eight faults in it were shown on a running server, and an older one can stop a day from closing. The books would copy every one of them. They are part 0.

The real case, your first end-to-end test, with the test clock. Tapas Downtown Ltd, books open since 31 October, cut-off 05:00.
- **Saturday 5 December.** 40 bills: cash, MTN, Airtel, a card, one paid in two ways, one by a delivery app, one that the guest pays later. One discount, one dish on the house, one staff plate, one dish made again, one beer bottle broken, two plates thrown away. Service charge and tips. A deposit of 200,000 for next week. 60,000 paid out of the drawer for charcoal. A refund of 25,000 on the night. One mobile payment of 48,000 that nobody saw arrive.
- The brewery brings 6 crates; the price is known, the invoice is to come. Mercy's till is 4,000 short: her first count said 9,000, Ruth sent it back, the second count was accepted.
- Esther closes and signs on Sunday at 06:20. **One sales entry and one stock entry** stand in the books for Saturday, and one entry for each of the delivery, the deposit, the pay-out and the till. The till's entry says 4,000, not 9,000.
- On Monday a late bill of 32,000 for Saturday is accepted. Saturday's entry is turned back and written again; its first entry still reads as it was.
- One drink has no goods group. Its sale is not lost: it stands under "To be sorted", the accountant gives it a group, tries again, and it posts once.
- At 04:30 each night the lists are compared with the books: stock, tills, wallets, customers, goods owed, deposits, tips and VAT. All differences are zero. Somebody then changes one stock row in SQL; the next morning that one list shows the difference and where it is.

## Read

`docs/direction/v3/15_ACCOUNTING.md` (laws 1 to 8). In `docs/direction/v3/books/`: `data_model.prisma`, the pieces marked **B2** and **B3** and the rules G-1 to G-15; `posting_rules.json`, the rules named in parts 3 and 4; `chart_of_accounts.csv`; in `actions.json` the 13 rows whose `run` is `L2`. `13_WHOLE_APPLICATION.md` part 2: V3-91, V3-96, V3-108 to V3-115. `GAPS.md`, "Found by reading T16B" (G9-37 to G9-50, G9-55), G8-18, G9-36. `reports/L1_REPORT.md` and `reports/T16B_CONNECTIONS.md`.

## What the planner saw (2 Jan 2027, on `1838d639` with `d21d2619` and `f2944cf0` merged; check each)

- L1's one door is `modules/books/journal-door.ts`. Two callers post by themselves: a supplier's payment and a customer's receipt.
- `day_signatures` is the record of what was signed. Nothing reads it to post.
- `PostingSourceMap` holds one debit and one credit. A sale needs at least four lines. It cannot be stretched; `PostingRule` and its lines replace it, and the old route answers from them.
- `ledger.service.ts` `replayPosting`: L1's list says it once posted UGX 0.01 as a placeholder. Check what it does now, and leave no way to post a made-up sum.
- **No thing knows which group of goods it is.** `InventoryItem.category` is free text, so nothing can choose between the stock accounts 1610, 1621, 1622 and the next, nor between the sales accounts 4010 to 4060 for a dish.
- Stock is kept at six decimals a unit (`cost_per_base`); the books take whole shillings (G-5). The day's entry must round once, and say where the shilling went.
- No model of a safe was seen. Cash that leaves a drawer stands as a `CashMovement`.
- A count that was sent back keeps its first figure on the drawer; the second stands on the paper only (G9-36).

## Parts

**0. Put right what was found in T16B, and one thing older.** Each red first, as a test. G9 numbers are in `GAPS.md`.
- a. **A price stays in its own house** (G9-37). `POST /dishes/:id/prices` takes an `optionId` of another branch, or of another company, and changes its price. Every id in a body belongs to the dish, the branch and the company of the caller, or the answer is 404. Go through every route T16B added with the same question, and write down the list.
- b. **The day can always close** (G9-38). `closeCore` holds the day's lock, then `MeasuresService.values` asks for the closing hour outside the transaction (`endsHour`, `this.prisma`). When sales that wait for the lock hold every connection, the close waits for a connection that never comes: after 10 seconds it answers 500 and the day stays open. Shown with 5 and with 9 connections; gone with 30, which is why a Mac with many cores never shows it. Everything asked inside a transaction goes through that transaction. Look for the same mistake in every transaction that takes a lock, and run the 1,000-writes test with `connection_limit=5`.
- c. **One door for a price** (V3-114, G9-39). `PATCH /menu/items/:id`, its servings, its choices and `POST /menu/items` change a price with no history and no owner. They call the same function as `POST /dishes/:id/prices`. A rise that waits answers 200 with the item at the price it has now and, beside it, `priceWaits: { price, from, waitsFor: 'OWNER' }`, otherwise `priceWaits: null`. S0F shows that field: do not change its name.
- d. **The 20 % cannot be walked up in steps** (V3-115, G9-40). Five raises in one day took a dish from 20,000 to 39,900 with no owner. Measure against the last price the owner said yes to, or else the price of 30 days ago.
- e. **A price, a one-night price and a rest go by the date** (V3-113, G9-41, G9-42). They start and end with the business day named, also when nobody closed the night before. A one-night price on a serving, a choice, or a dish with no earlier price row ends like any other. Give servings and choices their first price row in a new migration.
- f. **Takeaway and app prices are used** (G9-43): set at 25,000, the line said 20,000.
- g. **One delivery is one delivery** (G9-44). Three presses with the same `draftId` made three; stock stood at 18,000 for 6,000. One wins, the others get its answer.
- h. **Finished bacon does not finish the burger** (G9-45). An ingredient that is only in a choice puts out that choice. A ticket with nothing left on it leaves the board. Every dish put out or back writes its row in the availability log, so the waiters' screens hear it.
- i. A late close of Saturday does not open the kitchen that Sunday closed (G9-46). An older approved price never replaces a newer one, and answering or taking back a price happens once (G9-47). A cost with one ingredient unknown says "at least", never "known" (G9-48).
- j. Bottles, crates, another bottle poured, goods nobody ordered (G9-49): the state is read inside the transaction; a broken bottle above 50,000 takes two names; crates never go under zero; the line named is a line of this house.
- k. **A first day accepted wrong has a way back** (G8-18): two people, before anything else has posted; afterwards, only by turning it back. **The accepted count is the count** (G9-36): the drawer, the day's report and the books read the same figure.
- l. **A big order goes out fast on a small computer** (G9-55). Eight lines that share three ingredients took 2.7 to 4.1 seconds on a busy machine with 4 cores, and the limit is 5. Count the questions one send asks, and ask them together. A send of 20 tracked lines asks no more than twice what a send of 2 asks.

**1. What a thing is** (G9-50). A goods group for each thing in stock and each dish, drink and serving, taken from a list that points to the stock, cost and sales accounts of the chart. Old rows get one from their category and station where it is certain; the others stand in a list for the accountant, with how much they sold. Never guess: what has no group posts to "To be sorted".

**2. The outbox and the rules.** `PostingEvent`, written in the same transaction as the act, with a key that makes a second one impossible. `PostingRule` and its lines: dated, never edited, ours or hers, posting by itself or asking first. 95 rules are loaded from `posting_rules.json` for each company, and a new company gets them when it is made. A job of T17's clock takes what is ready, one at a time for each company, and posts through L1's door in one transaction with the event's new state. Failed is a state with a reason and a name, and the next event goes on. Nothing posts before the books' first day.

**3. The day's two entries.** When the day is signed: **sales** (P-01 to P-05, P-12, P-14, P-15, P-16, P-20, P-22, P-83, P-86, P-87), by section, way of paying, group and tax rate; and **stock** (P-06 to P-08, P-10, P-11, P-44, P-46, P-47, P-50), by section, group and which of the six places it went to. Every line opens the bills or moves it was made of, and they add up to it. Cost is the cost frozen on the line. What is rounded stands on its own line, never more than one shilling for each line. A day changed after the signature (late entry, opened again) is turned back and written again, in the same act.

**4. The papers that post by themselves.** Goods taken in with the price known, with the invoice to come, and before their paper (P-37a, P-37c, P-38a, P-39a): owed at receipt. Goods sent back (P-41), crates (P-42), a count that was accepted (P-48), a till short or over (P-29), paid out of a drawer (P-30), float and cash to the safe (P-28, P-31), deposits taken, used, given back and kept (P-25), a refund on a later day (P-13), tips paid out (P-35), a wrong cost or recipe put right (P-84, P-85). Each only when its record is complete; the others wait and say for what. Anything you cannot post because its record does not exist is named under "Left out" with the run that brings it.

**5. Do they agree?** Each night, and on demand: each list against its control account, for each branch: stock by group, each till, each wallet, who pays later, goods owed, deposits, tips, service charge, VAT. A difference stands with its sum, since when, and the records that make it up. It goes to the accountant, and settling it takes an entry and a reason. **Rebuild:** a dry run makes every entry again from the records for any span and compares it with the books, writing nothing.

**6. Her side.** The 13 acts of `actions.json`: what is in the books and what is not, what failed and why, try again, settled and why, to be sorted, where each act posts, a new version of a rule from a day, try a rule on yesterday without posting, switch a rule, house choices with a first day, the lists, settle one. Rights through `rights.ts`; the manager holds what V3-105 gives him, and no answer shows one person's pay.

**7. Connections.** `reports/L2_CONNECTIONS.md`: each new record and act, what it changes, who is told, where they see it, the report it lands in.

## Not in it

Supplier invoices, payment runs, held tax (L3). Statements from banks and wallets, matching, card batches, the safe as a place (L4). Profit and loss, balance sheet, the month's checklist (L5). Pay, assets, loans, vouchers and tickets. Any screen (S4, S5).

## Done when

1. The real case is one end-to-end test, three runs in a row, and Saturday's two entries are printed in the report.
2. Each repair of part 0 was seen red first; the report shows before and after. For a: the list of every route that was asked, with what it answered to a foreign id.
3. 1,000 writes while the day closes, with `connection_limit=5`: the day closes, and no answer is 500.
4. Thirty nights of the demo venue are posted: each day's sales entry equals the signed report to the shilling, each stock entry equals the day's moves within its rounding line, and every trial balance is level.
5. The same event sent ten times at once makes one entry. The job killed in the middle, ten times, loses nothing and doubles nothing.
6. Each rule named in parts 3 and 4 posts its worked example from a real act through the routes, not from a made-up row, or is under "Left out" with the reason.
7. Every list of part 5 agrees over the thirty nights; a row changed in SQL in each is found the next morning, with the right list and the right sum.
8. The rebuild of the thirty nights finds no difference; it takes under two minutes (say on what load).
9. A send of 20 tracked lines stays under 1 second with two others at work (say on what machine). Signing a day does not get slower by more than 300 ms, and a failure in posting never stops a sale, a close or a signature.
10. New migrations on an empty database and on a copy of the demo venue made before this run; nothing lost.
11. The API suite in both orders 0 failed; the browser run 137 of 137 with `apps/web` untouched, except D30 and D31, which S0F mends; `pnpm verify` and `verify:web` green.
12. `reports/L2_CONNECTIONS.md` complete.

## Report

`reports/L2_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
