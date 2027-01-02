# L2: the poster. The books write themselves (server)

DRAFT until T16BF is merged and Moses has answered on the new rights.

MODEL: Opus. Size: five parts, one long session.
EFFORT: high (money, rights and migrations).
SKILLS: `build-start`, `data-money`, `prompt-frame`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8).

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.

FIRST: before the first change, say in one or two sentences what you will do.

## Defaults

Defaults: the lines below; where none fits, the smallest choice that can be undone.

- Folder `~/Code/nimbus-l2`, branch `l2/poster`, cut from `rebuild/main` after T16BF was merged.
- Ports: API 5700, web 4600. Databases: `nimbus_event_l2_…`, throwaway and local only, dropped at the end. Redis: none.
- Checks through `loadmaster`. Work to the end without asking: where this prompt is silent, take the smallest choice that can be undone and write it under "Decisions taken".
- **Beside you:** S1, which owns `apps/web/**`. Every answer that a screen reads today keeps its fields and their meaning; what is new stands beside them.
- You own `apps/api/**`, `packages/**`, `docs/MODULES.md` and your own files in `reports/**`.
- You never touch any existing migration (new ones only), `apps/web/**` (not even a test), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. No new package.

## Who rules

Who rules: the planner rules; do not ask Moses. What only Moses may say goes on the Owner list, and the work goes on without it.

1. Moses. Only he merges, deploys, pushes to `rebuild/main` or `main`, gives a role a right, or sends anything to a real person. Never the shared Neon database, never a `.env*` file, never a person's PIN.
2. Then this prompt, then the newest rulings in `13_WHOLE_APPLICATION.md`, then the older ones. Where the code and a document differ, the code says what is; write the difference down.

## Ship policy

Ship policy: push your own branch when green; no merge and no deploy.

Commit after every part. Push only `l2/poster`, and only when `pnpm verify` is green on that commit. You never merge and you never deploy.

**Before anything else:** `test -f reports/T16BF_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database. Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/L2_GAPS.md` before the first code).

## Why

- "Let's add a very premium, detailed, full accounting suite… It's the heart and soul." (Moses, 28 Dec 2026)
- L1 made books that cannot be wrong, and they are empty. No sale, delivery, waste, count or till has ever posted. After this run nobody retypes the night.

The real case, your first end-to-end test, with the test clock. Tapas Downtown Ltd, books open since 31 October, cut-off 05:00.
- **Saturday 5 December.** 40 bills: cash, MTN, Airtel, a card, one paid in two ways, one by a delivery app, one that the guest pays later. One discount, one dish on the house, one staff plate, one dish made again, one beer bottle broken, two plates thrown away. Service charge and tips. A deposit of 200,000 for next week. 60,000 paid out of the drawer for charcoal. A refund of 25,000 on the night. One mobile payment of 48,000 that nobody saw arrive.
- The brewery brings 6 crates; the price is known, the invoice is to come. Mercy's till is 4,000 short: her first count said 9,000, Ruth sent it back, the second count was accepted.
- Esther closes and signs on Sunday at 06:20. **One sales entry and one stock entry** stand in the books for Saturday, and one entry for each of the delivery, the deposit, the pay-out and the till. The till's entry says 4,000, not 9,000.
- On Monday a late bill of 32,000 for Saturday is accepted. Saturday's entry is turned back and written again; its first entry still reads as it was.
- One drink has no goods group. Its sale is not lost: it stands under "To be sorted", the accountant gives it a group, tries again, and it posts once.
- At 04:30 each night the lists are compared with the books: stock, tills, wallets, customers, goods owed, deposits, tips and VAT. All differences are zero. Somebody then changes one stock row in SQL; the next morning that one list shows the difference and where it is.

## Read

`docs/direction/v3/15_ACCOUNTING.md` (laws 1 to 8). In `docs/direction/v3/books/`: `data_model.prisma`, the pieces marked **B2** and **B3** and the rules G-1 to G-15; `posting_rules.json`, the rules named in parts 3 and 4; `chart_of_accounts.csv`; in `actions.json` the 13 rows whose `run` is `L2`. `13_WHOLE_APPLICATION.md` part 2: V3-91, V3-96, V3-105, V3-108 to V3-115. `GAPS.md`, G9-50. `reports/L1_REPORT.md`, `reports/T16B_CONNECTIONS.md` and `reports/T16BF_REPORT.md`.

## What the planner saw (2 Jan 2027, on `1838d639` with `d21d2619` and `f2944cf0` merged; check each)

- L1's one door is `modules/books/journal-door.ts`. Two callers post by themselves: a supplier's payment and a customer's receipt.
- `day_signatures` is the record of what was signed. Nothing reads it to post.
- `PostingSourceMap` holds one debit and one credit. A sale needs at least four lines. It cannot be stretched; `PostingRule` and its lines replace it, and the old route answers from them.
- `ledger.service.ts` `replayPosting`: L1's list says it once posted UGX 0.01 as a placeholder. Check what it does now, and leave no way to post a made-up sum.
- **No thing knows which group of goods it is.** `InventoryItem.category` is free text, so nothing can choose between the stock accounts 1610, 1621, 1622 and the next, nor between the sales accounts 4010 to 4060 for a dish.
- Stock is kept at six decimals a unit (`cost_per_base`); the books take whole shillings (G-5). The day's entry must round once, and say where the shilling went.
- No model of a safe was seen. Cash that leaves a drawer stands as a `CashMovement`.
- A count that was sent back keeps its first figure on the drawer; the second stands on the paper only; T16BF puts that right (G9-36).

## Parts

**1. What a thing is** (G9-50). A goods group for each thing in stock and each dish, drink and serving, taken from a list that points to the stock, cost and sales accounts of the chart. Old rows get one from their category and station where it is certain; the others stand in a list for the accountant, with how much they sold. Never guess: what has no group posts to "To be sorted".

**2. The outbox and the rules.** `PostingEvent`, written in the same transaction as the act, with a key that makes a second one impossible. `PostingRule` and its lines: dated, never edited, ours or hers, posting by itself or asking first. 95 rules are loaded from `posting_rules.json` for each company, and a new company gets them when it is made. A job of T17's clock takes what is ready, one at a time for each company, and posts through L1's door in one transaction with the event's new state. Failed is a state with a reason and a name, and the next event goes on. Nothing posts before the books' first day.

**3. The day's two entries.** When the day is signed: **sales** (P-01 to P-05, P-12, P-14, P-15, P-16, P-20, P-22, P-83, P-86, P-87), by section, way of paying, group and tax rate; and **stock** (P-06 to P-08, P-10, P-11, P-44, P-46, P-47, P-50), by section, group and which of the six places it went to. Every line opens the bills or moves it was made of, and they add up to it. Cost is the cost frozen on the line. What is rounded stands on its own line, never more than one shilling for each line. A day changed after the signature (late entry, opened again) is turned back and written again, in the same act.

**4. The papers that post by themselves.** Goods taken in with the price known, with the invoice to come, and before their paper (P-37a, P-37c, P-38a, P-39a): owed at receipt. Goods sent back (P-41), crates (P-42), a count that was accepted (P-48), a till short or over (P-29), paid out of a drawer (P-30), float and cash to the safe (P-28, P-31), deposits taken, used, given back and kept (P-25), a refund on a later day (P-13), tips paid out (P-35), a wrong cost or recipe put right (P-84, P-85). Each only when its record is complete; the others wait and say for what. Anything you cannot post because its record does not exist is named under "Left out" with the run that brings it.

**5. Do they agree, and her side.** Each night, and on demand: each list against its control account, for each branch: stock by group, each till, each wallet, who pays later, goods owed, deposits, tips, service charge, VAT. A difference stands with its sum, since when, and the records that make it up. It goes to the accountant, and settling it takes an entry and a reason. **Rebuild:** a dry run makes every entry again from the records for any span and compares it with the books, writing nothing.

The 13 acts of `actions.json`: what is in the books and what is not, what failed and why, try again, settled and why, to be sorted, where each act posts, a new version of a rule from a day, try a rule on yesterday without posting, switch a rule, house choices with a first day, the lists, settle one. Their new rights go through `rights.ts` to exactly the roles `actions.json` names, and to nobody else. **Giving a role a right needs Moses's word:** the planner asks him for this list before you start, and his yes stands in `LOCAL-RUN.md`. If it does not, build the rights and give them to nobody. No answer shows one person's pay.

`reports/L2_CONNECTIONS.md`: each new record and act, what it changes, who is told, where they see it, the report it lands in.

## Not in it

Supplier invoices, payment runs, held tax (L3). Statements from banks and wallets, matching, card batches, the safe as a place (L4). Profit and loss, balance sheet, the month's checklist (L5). Pay, assets, loans, vouchers and tickets. Any screen (S4, S5).

## Done when

1. The real case is one end-to-end test, three runs in a row, and Saturday's two entries are printed in the report.
2. Thirty nights of the demo venue are posted: each day's sales entry equals the signed report to the shilling, each stock entry equals the day's moves within its rounding line, and every trial balance is level.
3. The same event sent ten times at once makes one entry. The job killed in the middle, ten times, loses nothing and doubles nothing.
4. Each rule named in parts 3 and 4 posts its worked example from a real act through the routes, not from a made-up row, or is under "Left out" with the reason.
5. Every list of part 5 agrees over the thirty nights; a row changed in SQL in each is found the next morning, with the right list and the right sum.
6. The rebuild of the thirty nights finds no difference; it takes under two minutes (say on what load).
7. Signing a day does not get slower by more than 300 ms, and a failure in posting never stops a sale, a close or a signature.
8. New migrations on an empty database and on a copy of the demo venue made before this run; nothing lost.
9. The API suite in both orders 0 failed; the browser run 137 of 137 with `apps/web` untouched; `pnpm verify` and `verify:web` green.
10. `reports/L2_CONNECTIONS.md` complete.

## Report

`reports/L2_REPORT.md`: every line of "Done when" with its proof, the decisions taken, the commit to go back to, and the five places a second reader should attack first. Then print this block, eight lines, and STOP (it replaces the "You need to:" block of the older rules):

```
PROMPT L2, RESULT done | partly | stopped
TESTS pass | fail
QUESTION none | …
Verdict: …
Go back to: …
Attack first: …
Planner needs to: …
Owner list: …
```
