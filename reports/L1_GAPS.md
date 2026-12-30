# L1 gaps (anticipate-gaps, small mode), written before the first code

Thing: **a journal entry**, the record that lives over time on this floor, with its month and its company.
Promise (Moses, 28 Dec 2026): "the heart and soul": a ledger that cannot be wrong.

## Grid: states of an entry × who or what acts

| State \ Actor | Accountant | Owner | Manager | Auditor | The door (a rule: payable, receivable) | A second request with the same key | Raw SQL (a person at psql) | The nightly check |
|---|---|---|---|---|---|---|---|---|
| Draft | edits, posts, throws away (never deleted: it stays a draft) | reads | cannot see | reads | never makes drafts | n/a | may change (G-2 allows drafts) | ignores drafts |
| Waiting for the owner's yes (hand, > 5,000,000) | waits; cannot approve her own (G-10) | approves → posted, number taken then | cannot | reads | n/a | n/a | approving yourself is refused (G-10) | ignores |
| Posted, open month | turns it back (a second entry), copies it | reads | reads through the account and the trial balance, pay as one sum | reads | writes it, once per key | gets the first entry back, nothing new | UPDATE / DELETE / extra line refused (G-2) | adds its lines up against the kept balances |
| Posted, locked month | turns it back: the turning-back is dated in an open month | reopens with a second person and a reason | cannot | reads | a posting dated there is refused (G-3), the document stays not posted | same | refused (G-2, G-3) | same |
| Turned back | cannot turn it back twice (unique `reversed_from_id`) | reads both | reads | reads | n/a | second reverse refused | refused | both entries counted |
| Opening entry | makes the draft (typed or CSV) | accepts (not the maker) | reads | reads | n/a | a second opening for the company refused | refused once posted | counted |

Unknown cells: 0 (each is ruled above; "cannot see" is a rights test in part 7).

## Word check

| Word | What it means here, exactly |
|---|---|
| posted | `status = 'POSTED'`, a number from the company's run for that year, lines balanced at commit |
| reversed | another posted entry has `reversed_from_id` = this id. The stored status of the first never changes. The answer shows `reversedBy` |
| locked month | `fiscal_periods.status = 'LOCKED'` for that company and that date. Nothing with a `journal_date` inside it may be written |
| by hand | `by_hand = true`: a person typed every line (P-90). An entry a rule made from a paper is not by hand, even when a person pressed the button |
| control account | `allow_manual_posting = false` (the CSV's "system only") |
| balanced | sum of DEBIT = sum of CREDIT = `total_debit` = `total_credit`, at least two lines, every amount > 0 and whole shillings in UGX |
| the first day | `legal_entities.books_start_on`. Only the opening entry is dated before it, on the day before |

## The four closing questions

- **When nobody is there for a night:** the nightly check runs at 02:00 Kampala. A difference writes an alert to the owner and the accountant, and the alert stays until a person reads it. Nothing posts by hand at night. Automatic postings for a date in a locked month are refused and leave their document `PENDING` with an audit line; they are not lost.
- **The second time, and twice at once:** the same key returns the first entry (an advisory lock on the key, then a read). Twenty at once take twenty numbers in order, because the counter row is locked until each commits. A second reverse or a second opening is refused by a unique index.
- **Left behind when it stops half way:** nothing. The entry, its lines, its number, its balances and the document's `POSTED` are written in one transaction. A rollback returns the counter too, so no number is lost.
- **What we switched off to make it work:** nothing. The old reversal that flipped the original's status in place is removed, not bypassed. The test cleanups that deleted posted lines are changed to leave them, because nothing is hard-deleted. The old ledger tests that deleted entries change for that reason (rule 23).

## Gap rows

| # | How bad | What | Where it is settled |
|---|---|---|---|
| G1 | money | The bank and VAT on purchases are closed to hands, so the real case cannot be typed as written | L1-D4 |
| G2 | money | A receipt can stand `POSTED` with no journal | L1-D10 |
| G3 | money | The automatic postings never name a month, so a lock is never asked | G-3 in the database (part 3) |
| G4 | legal | One person can write and approve | G-10 (part 3); suppliers' four-eyes are L3 |
| G5 | service | No alert when the kept balances and the lines differ | part 5, nightly check + alert |
| G6 | money | The manager could write the books (R14) | L1-D11, for Moses to confirm |
| G7 | annoyance | No screen shows any of this yet | S5 brings the screens; the old pages stay behind their flag |
