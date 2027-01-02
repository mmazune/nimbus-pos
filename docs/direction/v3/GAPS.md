# GAPS: the gap register, the situations with no rule, and the rating (gap pass 2, 26 Dec 2026)

Written by a reviewer who took no part in the research or the planning. Lens of this pass: the six round-2 reports (GA to GF) and the decisions (V3-1 to V3-24, O1 to O17) laid against the pass-1 register in `research/GG_cold_read_gaps.md`, using the `anticipate-gaps` method (states, actors, layers, words, the four closing questions). Pass 1 was the cold read of round 1.

**How to read.** Every statement names its report and section, or its decision number. [me] marks this reviewer's own judgement. "Ruled" means a rule is written somewhere, even as a proposal marked [P] in a report; it does not mean decided by Moses, built or tested.

**Limits of this pass.** (1) Read in full: the brief, the requirements, GG, `00_DIRECTION.md`, `10_MILESTONES_AND_PROMPTS.md`. Read in each round-2 report: the top findings, proposals, scenario lists and "could not verify"; the rest by search. (2) Documents `03`, `06` and `08` appeared on disk while this pass ran. They were searched for the items listed here, not read. `02`, `04`, `05`, `07` and `09` were not on disk. A rule may sit in a document I did not see; where I searched and found one, I say so. (3) No code was opened and nothing was walked by hand. Step 7 of the method (do it yourself, in every state) has not been done by anyone for any feature.

## 1. In short

| Measure | Pass 1 | Pass 2 | Change |
|---|---|---|---|
| Research coverage, all 55 requirements | 69 of 100 | 75 of 100 | +6 |
| Readiness to plan and write prompts | 58 of 100 | 76 for phases P0 to P2; 54 for phases P3 to P12 | Split, because the two are very different |
| Contradictions between reports | 57 | 21 settled by a decision, 2 settled only inside a domain document, 20 partly settled, 14 open | 22 new ones found |
| Grid cells with no rule | 223 of 1,233 | 136 | 87 closed |
| Grid cells in conflict | 19 | 19 | 5 settled, 5 new |
| Situations with no rule | 96 | 63 still open, 33 ruled | 44 new ones listed |
| Unproven claims that decisions rest on | 30 | 5 settled, 4 partly, 21 open | A new list of 30 in section 7 |
| Rows in the gap register | none kept | 75, all open at pass 2 | First numbered register. After pass 3: 96 rows (see "After pass 3" below) |

1. Round 2 did real work. It settled four disputed facts (VAT threshold, the two EFRIS offline limits, the two MTN fee products, the spirits pack rule: GC §0), found that a device register and the server half of sync already exist (GB §0 items 1, 2), and wrote rules for labour, expenses, tabs, credit, sign-in and offline.
2. It also showed that the hardest remaining gaps cannot be closed from files. They need a tax adviser, a lawyer, MTN, URA's test portal, two wallet statements, five venues and three signed-in products. None of that has started.
3. The plan (`10`) is the right shape and is too light. It leaves out things a venue needs on day one, puts two gates before the wrong phase, and its two files give different counts for the first venue (section 9).
4. **Clean passes so far: 0 of the 5 the stop rule asks for.** This pass was not clean: 22 new contradictions, 44 new situations, 75 register rows.

**After the LoanDisk scan (same day).** LoanDisk was seen signed in (`research/L1_loandisk_first_hand.md`): every register row, claim or checklist line below that waits on it is answered there, except what an approver and a narrow user see. Not re-rated.

**After pass 3 (26 Dec 2026; added by the editor from `REVIEW_PASS_3.md`, whose reviewer took no part in the work).** Lens: one venue from go-live to day 90, its first Friday hour by hour, and eight outsiders at the door. Ratings: research coverage 78 of 100; ready to write prompts for P0 to P2, 80; for P3 to P12, 63. Pass 2 gave 75, 76 and 54; pass 1 gave 69 and 58 (one readiness figure). The pass found 21 new gaps, now rows G-76 to G-96, and made G-9 and G-28 sharper. The register holds 96 rows: 12 settled (9 by rulings V3-25 to V3-37, 3 by the corrected plan and files), 3 settled in part (G-15, G-16, G-25), and 81 open (60 from pass 2 and the 21 new ones). Clean passes in a row: still 0 of 5. Only the register (section 6) was brought up to date; sections 2 to 5 and 7 to 10 stand as written at pass 2, apart from four marked notes (rows A3 and I3 in section 2, situation 36 in section 5.2, and one rule number put right in section 5.1). One fact in them has moved: the drawings have now had two fresh reviews (6.0 to 7.5, then 8.0 to 8.5 after a redraw), a finish round is under way, and no screen is yet at the 9 of 10 pass mark (G-62). On how far this is from the owner's "99 %", the reviewer wrote: "Far: the paper is about four fifths of the way to being a sound plan and no part of it has met a real file, a real law office, a merged tree or a real Friday. Only Moses can close most of what is left: sign in to LoanDisk for an hour, name a tax adviser and a lawyer, get two wallet statements and five venue conversations, and say yes or no to O1, O2 and the true prompt count."

## 2. The rating, requirement by requirement

Score = how completely the research and decisions answer the requirement, 0 to 100. 90 or more means a builder could start from it.

| Id | Pass 1 | Pass 2 | What moved it | What still holds it down | Who can close it |
|---|---|---|---|---|---|
| A1 | 78 | 84 | Expense ledger, labour-lite and a P&L are designed (GA §3 to §5); covers and cost at Send decided (V3-7) | Nothing built. Spending is left out of the first-venue cut (`10`, "does not get… the P&L") | Planner; build session P2, P6 |
| A2 | 30 | 30 | Nothing | LoanDisk's portfolio pages still unseen (O13) | Moses |
| A3 | 80 | 86 | Seven screens drawn (`design/`) | Scored 9.0 by their own builder only (`design/REVIEW.md`); V3-21 asks for a fresh reviewer. Since this pass: two fresh reviews, 6.0 to 7.5 and then 8.0 to 8.5 after a redraw; none at 9 of 10 (G-62) | Planner |
| A4 | 82 | 88 | `dashboard-craft` skill written, with motion rules | Not yet used on a build; motion not seen moving | Build session P5 |
| A5 | 85 | 88 | The honest "no" is in finding F11 | Moses has not yet been told it | Planner |
| A6 | 60 | 66 | V3-9, V3-12, O5 | No list of what the owner does from each block; A6 ("perform anything") meets GE §3.1 ("the PIN opens the floor, never the office") with no ruling | Planner (`02`, `04`) |
| A7 | 72 | 80 | V3-14 and V3-6; `connected-systems` skill | The posting engine has never been run (GA §12 item 13) | Build session P6 |
| A8 | 70 | 72 | The real rivals named (GF §0; F15) | No screen of Toast or Simphony seen | Venue visit |
| A9 | 85 | 88 | Labour, expense and guest measures (GA, GD §8) | No East African benchmark (GA §12 item 14); forecasting thin | Venue data after go-live |
| B1 | 60 | 72 | V3-22 and O1 set the scope | No screen inventory on a merged tree; O1 awaits Moses | Moses; build session P0 |
| B2 | 88 | 88 | Nothing | Drawings and pilot of the benchmark not opened | Planner |
| B3 | 62 | 66 | P5 names seven section pages | No content list per role home on disk | Planner (`02`) |
| B4 | 88 | 88 | P0 and P1 planned | Nothing run; the fifth-run prompts point at removed folders (`10`, "Not verified") | Build session P0 |
| B5 | 75 | 76 | Nothing decided | No tap budget table; adding an expense breaks three taps (GA §9 item 8) | Planner |
| C1 | 82 | 83 | Offline designs of six vendors read (GB §1) | Source code still read through an extraction tool | Build session |
| C2 | 80 | 80 | Nothing | Two lists of 25 features never merged or ranked | Planner |
| C3 | 15 | 20 | Export guides for both systems (GF §4.2, §4.3) | No visit; no tap-everything checklist for either venue | Moses; planner |
| D1 | 72 | 80 | V3-8 and V3-10 | LoanDisk unseen; limits table, role list, key map not made | Moses; build session P3 |
| D2 | 20 | 20 | Nothing | Not done | Moses |
| D3 | 78 | 82 | The map file is decided (V3-8) | It does not exist yet | Build session P3 |
| D4 | 78 | 83 | Masking, reveal log, pay guards (GE §8 rows 9, 10; GA §3.6) | No "who may see this number" column in the registry | Planner (`02`) |
| E1 | 74 | 80 | V3-2, V3-13, V3-16, V3-17 | Tax on stock between companies (GC T18); GF §9 row 28 bills three companies as three accounts | Adviser; Moses |
| E2 | 70 | 76 | V3-8 scope | No drawn flow for creating a command-centre user | Planner (`03`, `04`) |
| E3 | 85 | 88 | Compare view drawn; "adds up across branches" flag (`03` CC23) | Like-for-like rule is our own | Planner |
| E4 | 76 | 82 | V3-13; transit store per legal entity (`03`) | Overdue timer, who decides a variance case | Planner (`03`) |
| E5 | 62 | 64 | Franchise put last (P9) | Franchise law not researched; consent rule only in GF §9 row 27 | Lawyer, later |
| E6 | 90 | 90 | Nothing needed | Nothing | None |
| F1 | 76 | 82 | V3-11, V3-12, O15 | Approval bands differ 25 times and are undecided (GG row 27) | Moses |
| F2 | 72 | 76 | Mailer is in P2; message costs known (GD §1.5) | No provider chosen; no email written in full | Planner; Moses |
| F3 | 80 | 80 | Nothing needed | Enough | None |
| F4 | 85 | 86 | V3-11; a department is a section that does not sell (`03`) | Nothing large | Planner |
| G1 | 65 | 72 | Door inside, lists by file (V3-19) | Which ticket platforms venues use; who fiscalises an agent's ticket (GC T11) | Venue interviews; adviser |
| G2 | 78 | 83 | V3-19; performer withholding found (GC §3.3) | No brand manager has seen the sponsor report | One brand manager |
| H1 | 68 | 74 | V3-18, O9; the law read (GC §9, §10; GE §4) | Lawyer; nobody has asked a buyer | Lawyer; Moses |
| H2 | 75 | 77 | Gate before P7 | Seed mostly unverified | One distributor's price list |
| H3 | 86 | 90 | Flow fixed in P7 | Nothing large | Build session P7 |
| I1 | 82 | 85 | Market, costs and break-even (GF §5.8) | Every cost line is an assumption | Moses |
| I2 | 75 | 80 | V3-23; device health fields (GB §7) | Built billing never mapped; how Nimbus is paid is open (GC §8) | MTN; build session P10 |
| I3 | 72 | 78 | Console drawn at two widths | The reference app never opened; drawings self-scored at this pass (since then two fresh reviews: 6.0, then 8.0 with the laptop home held at 6 by a cap) | Moses (ten screenshots) |
| J1 | 70 | 78 | `anticipate-gaps` restructured; this pass uses it | No hand walk done on the POS | Build session |
| J2 | 80 | 86 | Fifteen "you asked for X, stronger with Y" lines in `00` | Nothing large | None |
| J3 | 65 | 75 | Two passes, rated row by row | No weights; 0 clean passes | Later passes |
| J4 | 55 | 58 | Skills written to be general | Never run on a second project | Planner |
| J5 | 82 | 88 | `connected-systems` skill written | Not yet used | Build session |
| J6 | 75 | 82 | 121 new scenario rows in round 2; one register here | Rules are proposals, spread over six reports | Planner (`02` to `09`) |
| J7 | 40 | 65 | A `deep-direction-research` skill is installed | Not opened by this reviewer; not proven on another project | Planner |
| J8 | 35 | 55 | Same skill | No rule seen in any project file | Planner |
| J9 | 50 | 80 | The skill now has ten steps and a stop rule | "Perfect" is unproven until it finds nothing new | Later passes |
| J10 | 60 | 76 | Questions-first method and notes for other products in `dashboard-craft` | No separate analytics method | Planner |
| K1 | 80 | 86 | Six gap lanes | Lanes still did not read each other (section 3.3) | Planner |
| K2 | 65 | 72 | GC re-checked four disputes; GB read the code | Every quoted law passed through a summarising reader (GC, limits) | Adviser; lawyer |
| K3 | 50 | 50 | Nothing | No report names the model it ran on | Planner |
| K4 | 70 | 80 | Two ratings | No independent red team yet | Planner |
| K5 | 35 | 70 | `00` and `10` exist | No prompt for P2 to P12 written; counts light; five documents not on disk | Planner |
| K6 | 45 | 78 | One order of work (V3-1) | Faults in section 9 | Planner |

Mean of the 55 rows: 75. Product rows A to I: 76. Skills and process J and K: 74. The three weakest are unchanged: A2 (30), D2 (20), C3 (20). All three wait on Moses's access.

## 3. Contradictions

### 3.1 Pass-1 rows now settled (21)

| Rows | Issue | Settled by |
|---|---|---|
| 1, 8, 9 | The spine above a branch; Owner and Director; the two command centres | V3-2, V3-23 |
| 12, 13, 17 | Back-dating; states of a day; the sales base | V3-10, V3-3 |
| 16 | The day's boundary | V3-5 (per branch, default 04:00) |
| 19, 21 | Content of the owner's home; the pass mark | V3-21, O16, and the drawings in `design/` |
| 22, 24 | Keep the 328 keys; full words for roles | V3-8; the writers' brief |
| 28 | Supervisors and purchasing | O15, by default until Moses speaks |
| 30, 31, 32 | One Request; how much accounting; the Event Till | V3-11, V3-14 with GA §6.5, V3-19 |
| 36, 37 | Offline design; two devices on one table | V3-20; GB §3.4 [P] |
| 44 | VAT threshold: UGX 300 million a year, UGX 75 million a quarter | GC §0, §1.1 |
| 48, 50, 51 | One build order; what "the reports" are; staff hours | V3-1; V3-6; V3-14 with P0 and GA §3 |

### 3.2 Pass-1 rows partly settled (20), settled only in a domain document (2), or still open (14)

| Row | Issue | State | What is still missing |
|---|---|---|---|
| 2 | Section | Partly | V3-2 and V3-4 fix it for sale lines. Area, place and module are not ruled as words |
| 4 | Store and its keeper | Partly | One role name on screen not chosen; "supply branch" appears only in `03` |
| 5 | Branch or venue | Partly | V3-2 says Branch; `00` and `10` say "venue" throughout |
| 6, 7 | Tab; Event | Partly | "Covered tab" is defined; the other uses of both words are not banned |
| 10 | Account | Partly | V3-23 itself writes "an account above the branch" |
| 11 | Approval | Partly | V3-11, V3-12. "Done, waiting for sign-off" and offline approval are not ruled (section 3.3 row 1) |
| 18 | When a price is fixed | Partly | Ruled at Send in `06` scenario 6; GB §3.4 adds "the price in the device's menu version", unreconciled |
| 23, 25 | Role list; how a person holds rights | Partly | V3-8 gives the mechanism. No role table; personal removals not ruled |
| 29 | Transfer | Partly | V3-13. No state list, no overdue time |
| 33 | Event records | Partly | V3-19; the mapping onto the six built models is in `08`, not read |
| 39 | Unproven mobile money | Partly | V3-15. Whether a bill may close on a claim is not ruled (section 3.3 row 2) |
| 41 | How far back a correction reaches | Partly | V3-10 names the rights. No table of days; GC blocks reopening altogether (section 3.3 row 10) |
| 43 | Plan limits | Partly | V3-23 covers locks. "Bill, do not block" is not decided; GF §5.2 adds a device allowance |
| 45 | EFRIS offline | Partly | The facts are settled (GC §2.5). Which rule applies to a cloud till is not (GC T4) |
| 46 | Smallest group published | Partly | V3-18. The brands-per-category rule and a sponsor's own prices are not in it |
| 52 | How people are told | Partly | Mailer in P2, push in P5. WhatsApp undecided |
| 54, 57 | A branch changes company; standing in | Partly | `03` CC3 rules the first; GF §9 row 28 contradicts it. Stand-in model not chosen |
| 3 | Department | Settled in `03` only | Not in `00` |
| 14, 15 | Day-close gates; who opens and closes a day | Open | Gates now come from six places (D1, W11, GB §8, GC §14.3 rule 6, GD §13.6 rule 12, `08` EG-8). Nobody says whether a day ever closes by itself |
| 20 | Owner's bottom bar | Open | `03` says Today · Branches · Reports · Alerts · More. The one-venue drawing says Today · Sections · Reports · Alerts · More |
| 26, 27 | Where a limit lives; purchase bands | Open | No decision |
| 35 | Sold out | Open | No decision on storing the source |
| 38 | What a device alone may do | Open | Worse: section 3.3 rows 1 and 7 |
| 40, 56 | Approval waits; tolerances | Open | No table |
| 42 | Subscription states | Open | Seven built, ten proposed, no map |
| 47 | What LoanDisk does | Open | O13 |
| 49 | Three taps | Open | No tap budget |
| 53 | Do waiters hold cash | Open | GB §8 assumes a "waiter bank" exists |
| 55 | How long records are kept | Open | Worse: section 3.3 row 8 |
| 34 | Event stock "belongs to" | Settled in `08` only | EG-17, EG-18 |

### 3.3 New contradictions (22)

| No. | Issue | What each side says | State |
|---|---|---|---|
| 1 | Approvals on a device that is alone | GB §8: blocked by default; an owner setting allows a supervisor's PIN, at most 10 an outage. GE §9 row 4: only "approve-after" for the small band. Event Till ruling: none, "a PIN cannot be checked offline" (GB §2). V3-12 and V3-20 are silent | Open; both reports ask Moses |
| 2 | Mobile money with no proof | GB §8: record it, "to check", with a ceiling Moses sets. W11: cash only offline. GC §14.3 rule 11: never paid without a final status or a matched line. GD §2.3: serve only UGX 30,000 until confirmed. V3-15 does not say whether a bill may close on a claim | Open |
| 3 | A device register | Round 1: none. GB §0 item 1: built, 12 files, no screen. GE §10 and GF §12.1 each list "Device" as a new record with different fields | Open: three field lists beside one built table |
| 4 | "Tax: 18 % VAT" | The brief treats it as given. GC §1.2: a venue under the threshold charges no VAT and must still issue e-receipts. V3-3 names every base "before VAT" | Fact settled; wording and the "VAT off" mode not in any decision |
| 5 | Breach notice | GC §9.4: "immediately", no hours in the Act. GE §4.9: venue told within 24 hours, filed the same day; a secondary source says 48 to 72 hours | Open; lawyer |
| 6 | Trial | W8 §4.2: full product for 30 days. GF §12.4 rule 4: no live trial; 14 days on a demo venue and a 60-day refund. `trialDays` is built (D1 §5.9) | Open; Moses |
| 7 | How long a device may work alone | GB §11.6: one business day plus 6 hours. GE §3.4: end of the business day or 12 hours. W11: 24 hours. Licence lease: 14 days (W8 §4.3) | Open |
| 8 | Records after a venue leaves | GF §9 row 3: export for 90 days. GE §8 row 14: 180 days read-only, then deletion. W8 §4.2: 60 and 90 days. GC §11 rule 11: no hard delete for at least six years. GE §4.4 keeps 7 years; the law says 5 | Open; lawyer (GC L3, L9) |
| 9 | Export while unpaid | W8 §4.2: exports locked when restricted. GE §8 row 14: "Export always works, suspended or not" | Open |
| 10 | Reopening a paid bill | GC §11 rule 4: after fiscalising "reopening a paid bill is blocked". W5 §3.3 and W1 §9.3 allow it with a second person | Open; depends on GC T7 |
| 11 | One owner, several companies | V3-2 and `03` CC3: one Business holding legal entities. GF §9 row 28: "Three accounts and three EFRIS invoices, linked into one group view" | Open |
| 12 | Locks | V3-10: five day states ending in Locked. W5 §5.2: six, with month and year. GA §11.1 item 8: three locks (day, month, tax) | Open |
| 13 | The cut-off hour | V3-5: 04:00. GG row 16 and W2: 05:00. GF §12.4 rule 11 staffs support to 05:00 at weekends because bars trade until then | Decided; the default is likely wrong for late bars |
| 14 | Where unmatched mobile money goes | GB §8: after 24 hours, the cashier's list. GC §14.2: after day close, the accountant's exceptions. W11: signed as unverified by a named manager | Open |
| 15 | EFRIS on a pilot with no hub | V3-20: no hub before the third venue. GC §2.5: with no enabler on the venue's network a receipt issued offline is a manual receipt with 24 hours to upload | Open; adviser (T4) |
| 16 | Wrong PINs | GB §7.5: a wait that doubles; 20 tries wipes the cache. GE §3.3: lock after 5, reset by token. Built: 5 in 15 minutes, then a wait (GB §2) | Open |
| 17 | Plans against the engine | GF §5.2: the Service plan has no stock, recipes or analytics. V3-7 freezes cost on every line, and the first-venue cut includes a stock page and the catalogue | Open; Moses (O8) |
| 18 | Pesapal | Rival: sells Simphony (GF §0 item 2). Partner: the only documented card link (GC §7). Built: a module that collects Nimbus's own fees through it (D1 §5.9), but its recurring charge is "Visa and Mastercard only" (GC §6.7) | O10 covers the first two, not the third |
| 19 | When billing starts | W8 §4.2: go-live or 30 days after signing. GF §12.2: sign-off (day 14) or 30 days after signing | Open; minor |
| 20 | Nimbus staff and stock | GE §5 rule 6: acting for a venue never includes stock adjustments. GF §4.5: a Nimbus person is at the opening count | Reconcilable: Nimbus watches, the venue posts. Say so |
| 21 | Staff accounts | GD §13.5: limit 25 % of monthly pay. GA §2.1 row 27 and O14: recovery from pay is not a permitted deduction | Open; labour lawyer |
| 22 | Supervisors on their own phones | V3-12 makes the approver's phone the default. V3-9 gives passkeys only to owners and money roles. GE §3.2 gives supervisors a passkey on their phone | Open |

## 4. The grids

Re-counted against round 2 and the decisions. A cell is closed only where a rule is written; most closures are proposals in GB §3.4, GB §8, GD §2, GD §13.5 and GE §3.5, not decisions.

| Grid | Record | Unknown, pass 1 | Unknown, pass 2 | Conflict, pass 1 | Conflict, pass 2 | Main source of closures |
|---|---|---|---|---|---|---|
| 1 | Order line | 18 | 14 | 2 | 2 | GB §3.4; V3-7 |
| 2 | Bill and payment | 24 | 12 | 1 | 2 | GB §3.4, §8; GD §2.3, §13.5 |
| 3 | Mobile-money payment | 38 | 29 | 1 | 2 | GC §14.2; GD §11 row 8 |
| 4 | Stock item in a store | 24 | 15 | 1 | 1 | GB §3.4, §8; GF §4.5 |
| 5 | Transfer | 26 | 12 | 2 | 2 | GB §8; V3-13 |
| 6 | Request | 11 | 5 | 3 | 2 | GB §8; O15 |
| 7 | Purchase order and delivery | 20 | 15 | 1 | 1 | GB §8 hard rule 3 |
| 8 | Business day | 15 | 9 | 2 | 1 | V3-5; GB §3.5 |
| 9 | Staff member and rights | 15 | 6 | 3 | 2 | GE §3.5, §8 row 21; GB §7.5 |
| 10 | Event | 10 | 3 | 1 | 1 | GB §4.4; `08` EG-20 |
| 11 | Catalogue item and mapping | 13 | 1 | 1 | 0 | V3-16; `06` CD17, CD26 |
| 12 | Subscription and the Business | 9 | 6 | 1 | 3 | GF §4.5 |
| | **All twelve** | **223** | **136** | **19** | **19** | 11 % of 1,233 cells still unknown |

Mobile money is still the least ruled record (29 % unknown). The reason has changed: in pass 1 nobody had looked; now the reports looked and the networks' own answers are missing (GC §12.3).

### The five worst grids: every cell still unknown, as a question

**Grid 3, mobile money (29 cells).**

| No. | Cells | Question | Who must answer |
|---|---|---|---|
| 1 | Reference typed · back office (1) | What file does each network give a merchant, with which fields, how far back, how often? | A venue's two real statements |
| 2 | Reference typed · owner away (1) | The network's SMS reaches only the owner's phone. What must he do with it, by when? | Moses; planner (`02`) |
| 3 | Reference typed, Matched, Same reference twice · second branch (3) | Two branches share a merchant code. Which branch owns a credit, and is a reference unique per branch or per Business? | Planner (`02`, `03`) |
| 4 | Prompt sent · owner away (1) | Can he see or cancel a waiting prompt? | Planner |
| 5 | Prompt sent · Nimbus (1) | Does any contract or money pass through a Nimbus account, and does that need a licence? | MTN (GC P1); lawyer (GC L8) |
| 6 | Failed · owner away, timer (2) | How long before a prompt times out, and who is told? | MTN (GC P3) |
| 7 | Succeeded late · offline (1) | A late success reaches a till that is alone. What does the cashier see? | Build session P4 |
| 8 | Sent to a staff member's own number · supervisor, manager, owner (3) | Who is told, and what is done to the bill and to the person? | Moses |
| 9 | Reversed by the sender days later · floor, supervisor, manager, back office, owner, timer (6) | Who answers the network, how does the closed bill become a debt, and in which day? | MTN; adviser (GC T7) |
| 10 | Money in the wallet with no bill · supervisor, manager, second branch (3) | Who chases it, and when does it become income? | Planner; adviser (GC T8) |
| 11 | Same reference twice · offline (1) | Two tills alone accept one reference. What happens at sync? | Build session P4 |
| 12 | Unmatched in a closed day · timer (1) | After how many days is it written off, by whom? | Moses |
| 13 | The network is down · supervisor, manager, back office, owner, timer (5) | What replaces mobile money for the night, and what does the owner see? | Venue interviews; planner |

**Grid 4, stock in a store (15 cells).**

| No. | Cells | Question | Who must answer |
|---|---|---|---|
| 1 | Zero in the books, on the shelf · owner away (1); Wasted · owner away (1) | What is he told, above what value? | Planner (`02`) |
| 2 | Counted, difference waiting · timer (1) | How long may a count difference wait before someone is chased? | Planner (`05`) |
| 3 | Reported missing · back office (1) | May the accountant report stock missing? | Planner (`04`) |
| 4 | Near or past its date · floor, supervisor, manager, owner, second branch, timer (6) | Dates are taken at receipt only (W6). Track them after, or say plainly that Nimbus does not? | Moses; venue interviews |
| 5 | Sponsor or consignment stock · supervisor, manager, second branch, offline (4) | Who may move or sell it, may a sister branch borrow it, and what may a till alone do? | Planner (`08`, after EG-18) |
| 6 | Item retired with stock left · offline (1) | A till alone still lists it. Does the sale stand? | Build session |

**Grid 7, purchase order and delivery (15 cells).**

| No. | Cells | Question | Who must answer |
|---|---|---|---|
| 1 | Changed after approval · second branch (1) | One branch's share of a group order changes. Who re-approves? | Planner (`03`) |
| 2 | Part received, Posted, Held at the gate, Cancelled then the goods come · offline (4) | May a delivery be received on a device that is alone? GB §8 has no row for it | Moses; planner (`09`) |
| 3 | Being counted · timer (1) | How long may goods sit "received, unchecked"? | Planner (`05`) |
| 4 | Held at the gate · owner away, timer (2) | Manager and buyer are both away. How long does the lorry wait, and who decides? | Moses |
| 5 | The supplier fails · all seven columns (7) | What happens to an advance, a deposit, empties and an open order? | Planner (`05`); accountant |

**Grid 1, order line (14 cells).**

| No. | Cells | Question | Who must answer |
|---|---|---|---|
| 1 | Added, not sent · supervisor, manager, owner away (3) | Should anyone see lines another device has not sent? | Planner |
| 2 | Added, not sent · timer (1) | Unsent lines are left on a device overnight. Kept, cleared or flagged? | Planner (`09`) |
| 3 | Sent · owner away (1) | May the owner void a line himself from his phone? (A6) | Moses |
| 4 | Ready, not collected · supervisor, manager, timer (3) | Food waits at the pass. Who is told, after how long? | Venue visit |
| 5 | On a printed bill · owner away, timer (2) | How old may an unpaid printed bill grow before someone is told? | Planner (`02`) |
| 6 | Its waiter has gone · floor, owner away, timer (3) | A waiter clocks out with tables open. GA §8 row 11 covers the clock only | Planner (`04`) |
| 7 | Open at day close · timer (1) | The day is never closed. Does Nimbus ever close it? | Moses |

**Grid 2, bill and payment (12 cells).**

| No. | Cells | Question | Who must answer |
|---|---|---|---|
| 1 | Printed, unpaid · owner away, timer (2) | As grid 1 question 5 | Planner (`02`) |
| 2 | Part paid · supervisor, back office, owner away, timer (4) | Who may take a part payment, and what does a part-paid bill do at day close? | Planner (`02`) |
| 3 | Paid by card · supervisor, back office, owner away, timer (4) | A terminal payment is not matched to a bill. Who attaches it, by when? What are the bank's rate and delay? | Pesapal (GC P6); planner |
| 4 | Refunded · second branch (1) | A bill paid at one branch is refunded at another | Planner (`03`) |
| 5 | Taken twice · owner away (1) | Is he told of a double payment? | Planner |

Grid 5 (12 cells, in brief): Asked · owner away; Changed · timer; Received short · second branch (who decides a variance case) and timer; Issuer or receiver has left · six columns; Sent twice · back office and second branch. Owner: planner (`03`).

## 5. Situations with no rule

### 5.1 Pass-1 situations now ruled (33)

| No. | Situation | Ruled where |
|---|---|---|
| 1 | Opening count spread over days | GF §4.5: one supervised blind count the night before go-live is the opening balance |
| 2 | Old sales history | GF §4.2 item 8: leave it in the old system; import monthly totals only if asked |
| 4 | No internet at set-up | GB §8: enrolling a device "needs internet" |
| 5 | Menu on paper | GF §4.5, §5.4: keyed by Nimbus inside the set-up fee |
| 7 | No email for a PIN reset | GE §3.5: token to the person's phone, or spent on one enrolled till in front of them |
| 10 | Training on the live menu | GF §12.3: training mode touches no kitchen, stock, EFRIS or report. It is in no phase (G-25) |
| 15 | Sharing service charge | GA §8 row 5: pool, a method the venue chooses, staff see it. Tax status unknown (G-48) |
| 16 | Delivery app orders | GD §10.2, §11 row 28 |
| 17 | A client holds back 6 % | GA §8 row 27; GC §11 rule 13 |
| 18 | Disputed tab lines | GD §11 row 3 |
| 22 | A friend's standing discount | GD §3.6 and §13.1: an account with a price list, or a comp against an allowance |
| 25 | A phone dies with unsent lines | GB §4.9 step 4: lines survive a restart; a dead device is an accepted loss |
| 27 | URA audit export | GC §16 item 7; GA §7. Format unknown (GC T20) |
| 30 | Crossing the VAT threshold | GC §14.1 dated tax profile; §14.4 threshold meter |
| 32, 33 | A lender's login; an outside accounting firm | GA §13 item 15 (auditor role with an end date); GE §8 row 21 (one account per organisation) |
| 34 | Casuals paid in cash | GA §8 rows 2, 24 |
| 37 | Owner takes cash | GA §8 row 3: the owner account |
| 39 | Shortage taken from pay | GA §8 row 18; O14: off |
| 57 | SIM swap | GE §0.1 item 9; §3.5 |
| 60 | A licence lapses | GC §14.1 compliance item; GA §13 item 12. In no phase (G-58) |
| 63 | One person, two clients | GE §8 row 21 |
| 66 | A dismissed manager's links | GE §8 rows 1, 18 |
| 67 | Staff ask what is held on them | GE §8 rows 8, 23; "Me › My numbers" |
| 71 | A sole owner dies | GE §8 row 12 |
| 73 | Partners split | GE §8 row 13; GF §9 row 9 |
| 74 | Was anything restated | V3-10: "changed after close" and a signed late-entries report |
| 76 | Hidden monitoring | GE §4.6: staff must be told |
| 81 | A count half done | GB §8: saved as a draft with its own time |
| 85 | A vendor with no receipt | GA §8 row 21; GC §11 rule 10 |
| 92 | Two sponsors in one category | V3-19 and `00`: the report never names competitors |
| 93 | A sponsor asks for a correction | `06` CD24: a new version; the old one kept |
| 96 | Nimbus stops trading | GE §12 item 16: export plus 90 days. A promise, not yet a contract clause |

### 5.2 Pass-1 situations still open (63)

Severity: **money** = stops money or makes a money figure wrong · **service** = stops service · **legal** · **annoyance**.

| No. | Situation | Document | Severity |
|---|---|---|---|
| 3 | A soft-opening week of free meals sets every baseline wrong | `02` | Annoyance |
| 6 | The restaurant is inside a hotel: "charge it to my room" | `08` | Annoyance |
| 8 | Two businesses share one floor and one bill | `03` | Legal |
| 9 | The bar goes first, the restaurant stays on the old till | `07` | Annoyance |
| 11 | A guest pays in dollars; the rate changes at 9 pm | `02` | Money |
| 12 | The bank rejects a note next morning | `02` | Money |
| 13, 14 | No small change; a guest overpays by mobile money | `02` | Money |
| 19 | Proving what the kitchen was told after an allergic reaction | `08` | Legal |
| 20 | A guest leaves a phone as security | `08` | Annoyance |
| 21 | Yesterday's walk-out comes back and pays | `02` | Money |
| 23 | The cashier goes home sick and the manager is off | `04` | Service |
| 24 | One bottle split over four bills paid four ways | `08` | Annoyance |
| 26 | A timed item (a pool table) runs past day close | `08` | Annoyance |
| 28 | Forty receipts with no fiscal number after an outage | `02` | Legal |
| 29 | A tax rate changes at midnight with bills open | `02` | Legal |
| 31 | The landlord wants a certified turnover figure | `02` | Annoyance |
| 35 | Financial years that differ by client | `05` | Legal |
| 36 | Two branches, one merchant code, one bank account (ruled after this pass by V3-36) | `03` | Money |
| 38 | A supplier who is also a customer | `05` | Annoyance |
| 40 | A cheque bounces after the bill closed | `05` | Money |
| 41, 42, 45, 50, 51 | Ramadan, a first December, a curfew, a flooded terrace, a new rival: every comparison alarm is false | `02` | Annoyance |
| 43 | Christmas: hampers, bulk vouchers, a staff party from stock | `05`, `08` | Annoyance |
| 44 | The internet is shut for five days | `09` | Service |
| 46 | Supplier prices rise 15 % in a month; 80 prices to change | `02` | Money |
| 47, 48 | The shilling slides; beer is short across the city | `05` | Annoyance |
| 49 | A two-day power cut | `09` | Service |
| 52, 53 | An armed robbery; the manager robbed on the way to the bank | `02` | Money |
| 54 | A break-in clears the spirits store | `05` | Money |
| 55 | Fire destroys the venue and every device | `09` | Service |
| 56 | The landlord or a bailiff locks the premises | `07` | Service |
| 58 | The kitchen is closed for a week; the bar trades | `02` | Annoyance |
| 59 | An inspector asks for temperature and cleaning logs | `05` | Legal |
| 61 | The whole floor walks out mid-shift | `04` | Service |
| 62, 68 | Fifteen leave and fifteen join; a rehire | `04` | Annoyance |
| 64 | One supervisor approved one waiter's voids for six months | `04` | Money |
| 65 | A staff member dies holding an advance and an open till | `05` | Money |
| 69 | Tips sent straight to a waiter's own number | `02` | Annoyance |
| 70 | The owner travels for a month and is the last approver | `04` | Service |
| 72 | A silent partner who may see profit only | `04` | Annoyance |
| 75 | A manager on profit share: which profit | `05` | Annoyance |
| 77 | A supplier goes bust holding a deposit and the empties | `05` | Money |
| 78, 79, 80 | Counterfeit spirits; a recalled batch; stock past its date | `05` | Legal |
| 82, 83, 84 | Crates lent outside the group; a brewery's fridge on loan; a year-end rebate | `05` | Annoyance |
| 86 | One branch on last week's version | `03` | Annoyance |
| 87 | A first branch in another country | `03` | Legal |
| 88, 89 | A second brand; a manager who sees the league but not the figures | `03` | Annoyance |
| 90 | The supply branch runs out | `03` | Service |
| 91 | An event off the premises with no network | `08`, `09` | Service |
| 94 | Moving live venues from 11 fixed roles to the new model | `04` | Service |
| 95 | Nimbus moves its database or region | `07` | Service |

### 5.3 New situations (44)

Surfaced by round 2, or visible now that the decisions are written.

| No. | Situation | Evidence | Document | Severity |
|---|---|---|---|---|
| N1 | A device has been alone for more than a business day plus 6 hours. It "demands contact" and stops selling | GB §11.6 | `09` | Service |
| N2 | The venue's internet is down for 25 hours. Every receipt printed is a manual receipt, now late | GC §2.5 | `02` | Legal |
| N3 | A fiscal receipt needs a void while the guest waits. The credit note is an application; who approves it and how long it takes is unknown | GC §2.7 | `02` | Legal |
| N4 | A forgotten drink must be added to a paid, fiscalised bill | GC §11 rule 4 | `02` | Money |
| N5 | A bill is fiscalised at payment on a mobile-money claim that never matches. A tax receipt exists for money never received | GC §14.3 rules 2, 11 | `02` | Money |
| N6 | Drinks are "goods" in EFRIS and Nimbus's stock is negative. EFRIS refuses the receipt at 11 pm; the rule says a sale is never blocked | GC §2.8; D1 R18 | `02` | Service |
| N7 | A venue left VAT on 1 Jul 2026 with VAT-inclusive menu prices and stock on hand | GC T17 | `02` | Legal |
| N8 | The cashier keys the amount on the card terminal and forgets the bill code | GC §7 | `02` | Money |
| N9 | A guest's first pay prompt asks for a six-digit code read back to the cashier | GC §6.5 (seen in another market) | `02` | Service |
| N10 | The venue is a contracted merchant and loses up to 2.5 % of each payment; the till expects the full amount | GC §6.1 | `02` | Money |
| N11 | The DJ is paid from the till at 3 am and 6 % must be held back | GC §11 rule 12; T13 | `05`, `08` | Legal |
| N12 | A void is needed during an outage. The approver's phone has signal, the till does not, and PIN approval alone is blocked | GB §8 | `04`, `09` | Service |
| N13 | A limit tab hits its ceiling on a till that is alone | GD §2.1; GB §8 | `08` | Service |
| N14 | A guest pays a UGX 500,000 deposit by mobile money. Until the pay prompt is built, proof arrives next morning, so the UGX 30,000 serving cap holds all night | GD §2.3; V3-15 | `08` | Service |
| N15 | A deposit is never claimed. It is released to income after 30 days; the tax point passed at receipt | GD §13.5; GC T8 | `08` | Legal |
| N16 | A voucher sold by one company of the Business is spent at another | GD §0 item 5 | `03`, `08` | Legal |
| N17 | The account holder who must confirm a charge is abroad with no signal | GD §3.3 | `08` | Annoyance |
| N18 | The first guest phone number is saved before the venue has registered | GD §15 item 1 | `07` | Legal |
| N19 | The owner's phone cannot make a passkey | GE §3.3 (UNKNOWN) | `04` | Service |
| N20 | A manager with no smartphone signs in at a till. For that session he is a floor user and cannot do the office task | GE §3.1 | `04` | Service |
| N21 | The service that checks rights live is down. Fail closed and nobody takes payment; fail open and the rule is void | V3-9 | `04` | Service |
| N22 | The only owner is unreachable and an owner-only act is needed | O5 | `04` | Service |
| N23 | A browser update changes the local-network permission. Printing stops at every venue one morning | GB §0 item 6 | `09` | Service |
| N24 | The venue owns the cheapest raw printers. With no hub and no helper a tablet cannot print to them at all | GB §0 item 6 | `09` | Service |
| N25 | A waiter's own phone, enrolled as an order device, goes home holding unsent sales | GF §9 row 30; GB §7.5 | `09` | Money |
| N26 | The hub is stolen from the bar | GB §13 item 11 | `09` | Legal |
| N27 | Go-live fails and the night runs on paper dockets. Are they late, back-dated or today's, and what receipt did the guests get? | GF §4.6; V3-10 | `07`, `04` | Legal |
| N28 | Open tabs from the old system are keyed in as opening balances. Some were already receipted there | GF §4.5 | `07` | Legal |
| N29 | A guest disputes a bill from before the switch | GF §4.6 | `07` | Annoyance |
| N30 | Nimbus's first set-up fee must go out as an EFRIS invoice, months before the console exists | GC §8; `10` P10 | `07` | Legal |
| N31 | A venue in arrears needs its figures for a tax deadline; exports are locked | Section 3.3 row 9 | `07` | Legal |
| N32 | Branch A's company is VAT-registered, branch B's is not. The side-by-side "before VAT" figures do not mean the same thing | V3-3; GC §1.2 | `03` | Money |
| N33 | A change set is rolled back after two branches sold under it | V3-16; `03` | `03` | Money |
| N34 | One branch is offline for two days. The group month stays Provisional; who may close it? | V3-17 | `03` | Annoyance |
| N35 | A staff member works two branches in one day | GA §3 | `05` | Annoyance |
| N36 | URA's acceptance test fails, or takes eight weeks, with a venue signed | GC §2.3 | `07` | Service |
| N37 | A breach is found at 2 am in a company of two founders | GC §9.4; GE §4.9 | `07` | Legal |
| N38 | The first Friday: support until 05:00 and two people on site, promised by a team not yet hired | GF §12.4 rules 8, 11 | `07` | Service |
| N39 | The dollar rises 15 % in four months; price rises are capped at 10 % a year | GF §9 row 16 | `07` | Money |
| N40 | The bar closes at 05:00; the day cut-off is 04:00. One till count covers two business days | V3-5 | `02`, `04` | Money |
| N41 | Covers are required to open a table. A standing tab, a takeaway and a delivery have no rule | V3-7 | `02` | Annoyance |
| N42 | A dish is sent in week one before its recipe is loaded. A cost of nothing is frozen on the line for good | V3-7; GF §4.5 | `02` | Money |
| N43 | The nightly tie-out fails. What does the owner's home show that morning? | `10` P2 | `02` | Annoyance |
| N44 | The day is never closed, so the morning message never comes; or it arrives at 05:30 | `00` item 3; GG row 15 | `02` | Annoyance |

## 6. Gap register

One row per open gap, most severe first. Every later pass edits this list. "Where" is a phase in `10`, a decision for Moses, or an adviser. State is **open** unless marked. After pass 3 (26 Dec 2026): rows that rulings V3-25 to V3-37 settle are marked with the ruling and kept; rows G-76 to G-96 are the 21 gaps of `REVIEW_PASS_3.md` section 3, in the order found (R3-1 is G-76, R3-21 is G-96).

| No. | Severity | What happens | Evidence | Where it will be fixed | State |
|---|---|---|---|---|---|
| G-1 | Money | A bill can close on a typed reference. No decision says when a claim may close a bill, on line or off | V3-15; GB §8; GC §14.3 | Moses; P4 | Settled by V3-25 (a bill may close on Claimed up to the owner's ceiling, default UGX 500,000) |
| G-2 | Money | The morning match rests on a file nobody has seen | GC §6.4, §15 | Two statements before P4 | Open |
| G-3 | Money | The pay prompt's fee, time-out, limit, first-payment step and contract shape are unknown | GC §6.5, §12.3 | MTN, Airtel; P4 | Open |
| G-4 | Money | Money sent to a staff number, or reversed days later, has no rule | Grid 3 | `02`; P4 | Open |
| G-5 | Money | A card payment with no bill code sits unmatched with no owner and no age limit | GC §7 | P4 | Open |
| G-6 | Money | Cost is frozen at Send before recipes exist (N42) | V3-7; GF §4.5 | P2 | Settled by V3-44: no recipe means "not known", never zero |
| G-7 | Money | The 04:00 cut-off splits a late bar's night (N40) | V3-5; GF §12.4 | Venue interviews; P2 | Settled by V3-66 |
| G-8 | Money | Purchase approval bands differ 25 times between two reports | GG row 27 | Moses; P6 | Open |
| G-9 | Money | Whether waiters hold cash is undecided; the offline rules assume they may. Sharper after pass 3: with the waiter bank off by default and no hub, an order rung on a waiter's tablet cannot be paid during an outage at all (`09` G.4 rows 2 and 7); that is the pilot's own kit | GG row 53; GB §8; `REVIEW_PASS_3` §3 | Moses; P4 | Settled by V3-46: the Nimbus box comes before the first venue |
| G-10 | Money | Robbery, a bad note, a bounced cheque, a returning walk-out: no record type | Section 5.2 | `02`, `05`; P4, P6 | Settled in part: a returning walk-out (V3-64); robbery and a false note have entries (`13` part 5) |
| G-11 | Money | A failed supplier, a dead staff member with an advance: no write-off path | Grid 7; section 5.2 | `05`; P6 | Open |
| G-12 | Money | The cheaper plan has no stock or recipes, so no margin and no loss screen | GF §5.2; V3-7 | Moses (O8) | Open |
| G-13 | Money | How Nimbus collects its own fees is open: card-only recurring, no known mobile-money debit | GC §8; D1 §5.9 | MTN; P10 | Open |
| G-14 | Money | Break-even needs about 83 venues, 21 to 28 months at 3 to 4 go-lives a month, on untested prices | GF §5.8 | Moses | Open |
| G-15 | Money | No single list of day-close gates | Section 3.2 rows 14, 15 | `02`, `04`; P3, P4 | Settled in part by V3-37: `04` owns the list; the list itself is not written and is the first step of P3 |
| G-16 | Money | The first-venue home cannot show spending: expenses and labour are in P6 | `10`; A1 | Planner: add GA's step L0 | Settled in part by V3-35: a monthly staff-cost number and the five largest recurring bills from day one; full spending and profit stay in P6 |
| G-17 | Money | Mixed VAT status across branches makes "before VAT" comparisons wrong (N32) | V3-3 | `03`; P9 | Open |
| G-18 | Service | A device alone stops after a day plus 6 hours, or 12 hours; a long cut stops the venue (N1) | GB §11.6; GE §3.4 | Moses; P2 | Settled by V3-27 (the business day's end plus 6 hours; a "long outage" setting, off by default) |
| G-19 | Service | No ruling on approvals during an outage; a wrong item cannot be removed (N12) | Section 3.3 row 1 | Moses; P2, P3 | Settled by V3-26 (blocked by default; one owner switch, 10 per device per outage, a manager confirms) |
| G-20 | Service | Printing from a tablet with no hub is unproven on local devices and impossible on raw printers | GB §0 item 6, §12 item 1 | A spike before P2; hardware list | Settled by V3-45: printing goes through the desktop app or the Nimbus box, any make of printer |
| G-21 | Service | URA's acceptance test: steps, time, cost, per vendor or per venue, all unknown | GC §2.3; GF §13 item 6 | URA test portal; adviser | Closed by V3-57 |
| G-22 | Service | EFRIS may refuse a receipt for short stock while the till never blocks a sale (N6) | GC §2.8 | Adviser (T1); P4 | Closed by V3-57 |
| G-23 | Service | Passkeys untested on the phones owners and managers carry | GE §3.3 | Hand test before P3 | Open |
| G-24 | Service | No rule for when the live rights check is itself down | V3-9 | `04`; P3 | Open |
| G-25 | Service | Training mode, demo data, import, the set-up checklist and full export are in no phase | GF §12.5 | Planner; P12 | Settled in part by V3-35: training mode, demo data, import and the set-up checklist are part of go-live (P12); full export is not named there, and who may switch training mode on is G-77 |
| G-26 | Service | Device enrolment is in P3 but the P2 outbox needs it, and it is not in the first-venue cut | GB §11.5; `10` | Planner | Settled by V3-29 (device key, heartbeat and enrolment land in P2) |
| G-27 | Service | The merged tree does not exist; its three prompts point at removed folders | `10` "Not verified" | P0 | Open |
| G-28 | Service | A day that is never closed: no rule, and no morning message. Sharper after pass 3: made likely on any night with one stuck gate, because force-close needs a second person (G-82) | GG row 15; `REVIEW_PASS_3` §3 | Moses; P3 | Settled by V3-66 |
| G-29 | Service | Nobody on shift may take payment or approve (situations 23, 61, 70) | Section 5.2 | `04`; P3 | Settled by V3-62 |
| G-30 | Service | Covered tabs and house accounts on a till that is alone (N13, N14) | GD §2.1; GB §8 | `08`; P8 | Open |
| G-31 | Service | Night support and on-site go-live are promised with no team | GF §12.4 | Moses; P12 | Open |
| G-32 | Service | Row security goes under live routes and under workers that cross tenants | GE §0.1 item 4; `10` P2 | P2, with its own review | Open; now also V3-58 |
| G-33 | Service | Session version and live checks are outside the first-venue cut: a sacked cashier keeps rights for up to 15 minutes on line, a day off line | GE §0.1 item 3; `10` | Planner | Settled by V3-29 (live rights checks are in the first venue's cut of P3) |
| G-34 | Service | Moving live venues to the new rights model has no plan (situation 94) | V3-8 | `04`; P3 | Open |
| G-35 | Service | An event off the premises: every till alone (situation 91) | GB §13 item 14 | P8, P11 | Open |
| G-36 | Legal | A cloud till with no enabler on site can issue only manual receipts off line: 24 hours | GC §2.5; V3-20 | Adviser (T4); P4, P11 | Closed by V3-57 |
| G-37 | Legal | Credit notes: approver, delay and time limit unknown; void and refund after payment hang on it | GC §2.7 | Adviser (T7); P4 | Closed by V3-57 |
| G-38 | Legal | Deposits, vouchers, service charge, tips, tickets and comps in EFRIS: unknown | GC §2.9, §2.10 | Adviser (T8 to T12) | Closed by V3-57 for URA; VAT on a deposit and on service charge is one question for an accountant |
| G-39 | Legal | The rounding rule is unknown; totals may differ from URA's | GC T5 | Test portal; P4 | Closed by V3-57 |
| G-40 | Legal | Penalty per receipt or per period: unknown, though `00` states it | GC §2.6 | Adviser (T6) | Open |
| G-41 | Legal | Nimbus and each venue must register with the data protection office before the first staff or guest record. The plan gates it at P8 and P10 | GC §9.1; GD §15; O11 | Moses; gate before P12 | Settled by V3-33 and O11 as a plan fault: registration is a go-live gate (P12) in `10`. The registration itself is not done |
| G-42 | Legal | Hosting country not chosen | GC §9.3; GE §4.8 | Moses (O11); lawyer (L2) | Open |
| G-43 | Legal | Pay and a payer's mobile-money number are special data from day one; notices, consent record and contract are in no first-venue step | GE §0.1 item 6 | Lawyer (L1); P12 | Open |
| G-44 | Legal | The breach duty is "immediately" and falls on Nimbus too; no runbook, no on-call, no per-tenant log | GC §9.4; GE §4.9 | Before P12 | Open |
| G-45 | Legal | Four different answers on keeping records after a venue leaves | Section 3.3 row 8 | Lawyer (L3, L9) | Settled by V3-34 (records kept 5 years after the tax period; 180 days read-only with export for a leaving venue). The sealed archive stays a lawyer's question (L9) |
| G-46 | Legal | A voucher or balance used at a second company may be electronic money; fine up to UGX 140 million | GD §0 item 5 | Lawyer (L8); P8, P9 | Open |
| G-47 | Legal | Deductions from pay for breakages, shortages, advances and staff accounts | GA §2.1 row 27; O14 | Labour lawyer | Open |
| G-48 | Legal | Service charge and tips: VAT, PAYE, NSSF and the sharing rule | GA §0 item 9, §2.4 | Accountant; P6 | Open |
| G-49 | Legal | Casuals: PAYE above UGX 335,000 a month, NSSF, the four- or six-month rule | GA §2.1 rows 6, 8, 21, 22 | Accountant; lawyer | Open |
| G-50 | Legal | PAYE bands: two sources disagree and the Act was not opened | GA §12 item 2 | Accountant | Open |
| G-51 | Legal | Performer withholding: scope and date of assent unclear | GC T13 | Adviser; P8 | Open |
| G-52 | Legal | Stock between two companies of one owner | GC T18, T2 | Adviser; P9 | Open |
| G-53 | Legal | The data product: sole traders, consent, contract, competition | GC L4, L5; O12 | Lawyer; P10 | Open |
| G-54 | Legal | Nimbus must invoice through EFRIS from its first invoice; the console comes in P10 | GC §8 | Moses: by hand on URA's portal until then | Moses: outside the system |
| G-55 | Legal | Withholding on foreign software and by clients changes Nimbus's costs and cash | GC T14, T15 | Adviser; O8 | Open |
| G-56 | Legal | Every law was read through a summarising tool | GC limits; GE §11 | Lawyer reads the originals | Open |
| G-57 | Legal | Device-prefixed bill numbers on a tax receipt; clock photos; PIN approvals as evidence | GB §12 item 11; GA §2.4 row 11; GC L10 | Adviser; lawyer | Open |
| G-58 | Legal | Licences, permits and alcohol hours: the compliance calendar is in no phase | GC §5, §14.1 | Planner; P6 | Open |
| G-59 | Legal | Food safety: dates on stock, recalls, inspection logs | Grid 4; section 5.2 | Moses decides in or out | Open |
| G-60 | Annoyance | LoanDisk unseen; its gate stands before P9, not P3 or P5 | A2, D2; `10` | Moses; planner | Settled as a plan fault: the gate now stands before P3 (`10`, gates; O13). The scan itself is still owed (O13) |
| G-61 | Annoyance | Simphony and SambaPOS unseen; no checklist for either visit | C3 | Moses; planner | Open |
| G-62 | Annoyance | Drawings scored only by their builder. After pass 3: two fresh reviews have been done (6.0 to 7.5, then 8.0 to 8.5 after a redraw); no screen is at 9 of 10 and a finish round is under way | `design/REVIEW.md`; `design/LOOK_REVIEW_1.md`, `LOOK_REVIEW_2.md` | Planner | Open until a fresh review passes each screen |
| G-63 | Annoyance | The one-venue bottom bar differs between the drawing and `03` | Section 3.2 row 20 | Planner | Settled by V3-30 (Today · Sections · Reports · Alerts · More for one venue; Branches replaces Sections from the second branch) |
| G-64 | Annoyance | Loose words: area, place, module, store keeper, venue, account, entry | Section 3.2 | Planner | Open |
| G-65 | Annoyance | No role table and no key map | V3-8 | P3, first prompt | Settled in part: the role table is `13` part 3; the key map is T19 |
| G-66 | Annoyance | Tables not written: days back, approval waits, tolerances, where limits live, sold-out source, subscription states, plan limits, trial | Sections 3.2, 3.3 | Planner | Open |
| G-67 | Annoyance | No tap budget | GG row 49 | Planner | Open |
| G-68 | Annoyance | The morning message has no channel an owner reads: email now, push unproven, WhatsApp undecided | GG row 52; GD §1.5 | Moses; P5 | Open |
| G-69 | Annoyance | Covers on tabs, takeaway and delivery (N41) | V3-7 | P2 | Open |
| G-70 | Annoyance | 63 old and 44 new situations have no rule | Section 5 | `02` to `09` | Open |
| G-71 | Annoyance | 136 grid cells unknown | Section 4 | `02` to `09`, then builders | Open |
| G-72 | Annoyance | The prompt count is light and the two files disagree | Section 9 | Planner | Settled after pass 3: `00` and `10` now give one count, 240 to 300 in all and 95 to 120 to the first venue (`REVIEW_PASS_3` §5). The follow-up rate is still to be measured on P0 and P1 |
| G-73 | Annoyance | `skills/` holds two of "the three skills"; none run on a second project; no hand walk done | `00`; J4 | Planner | Settled for the count: `skills/` now holds all three. None is installed or run on a second project, and no hand walk is done: that stays open as J4 in section 2 |
| G-74 | Annoyance | No lane recorded its model (K3); no East African benchmark | GG; GA §12 item 14 | Planner; venue data | Open |
| G-75 | Annoyance | Five domain documents were not on disk; `06` is 549 lines against the 420 limit of its brief | `research/DRAFTER.md` | Planner | Settled: all eight domain documents are on disk, each at 420 lines or fewer, and harmonised (V3-37; `HARMONISE_LOG.md`) |
| G-76 | Money | Mobile money can never read "matched" on the night. The match is the next morning's import, `money.momo_unmatched` counts every Claimed payment and the morning message leaves 30 minutes after close; at the first venue (no pay prompt) every morning says all of last night's mobile money is not matched, and nobody is named to import at the weekend. The drawing shows "61 of 63 matched" | `REVIEW_PASS_3` §3 no. 1 | `02` scenario 24; planner and owner; P4 | Open |
| G-77 | Money, legal | Training mode keeps a sale out of the kitchen, stock, EFRIS and every report. No document says who may switch it on, on which device, in which hours, or who is told; W11 scheme 40's controls reached none of `02`, `04`, `07` | `REVIEW_PASS_3` §3 no. 2 | `02` scenario 35 (an exception kind), `04` (a key), `07` scenario 29; planner; P3 for the key, P12 for the mode | Settled by V3-67 |
| G-78 | Money | A frozen cost has no way to be put right: a crate price typed as a bottle price is frozen on every line sent that night. `05` says cost is reworked, `04` that stock is recalculated forward, `02`'s gate that a past day's margin must not move. No "cost restated" entry exists | `REVIEW_PASS_3` §3 no. 3 | `02` scenario 12, `05` scenario 17; planner; P2 | Open |
| G-79 | Money | Bonus stock in ordinary trade ("buy ten, one free", a rep's promotion bottles) has a rule only for events (`08` EG-15, P8). At the first venue it drags the average cost, or shows as stock "found" | `REVIEW_PASS_3` §3 no. 4 | `05` scenario 37, `06` scenario 37; planner; P2 or P7 | Open |
| G-80 | Money | Person-level loss scoring has no rule for a person's first twelve weeks (OM-38 needs "their own 12-week level"), the weeks when staff test a new system | `REVIEW_PASS_3` §3 no. 5 | `02` scenario 5; planner; P5 | Open |
| G-81 | Service | The first-venue cut of P3 had the rights engine and not the means to use it: no screens, no review, a strong sign-in for the Owner only, though adding a device and importing a statement are office acts | `REVIEW_PASS_3` §3 no. 6 | `04` build steps; `10`, whose corrected cut (11 prompts) adds the screens, the review and a manager's strong sign-in. The accountant's sign-in for the statement import is still unnamed; planner; P3 | Open |
| G-82 | Service | Force-close needs a second person. At 05:00 a venue with one manager has nobody who can be that person; the day stays open | `REVIEW_PASS_3` §3 no. 7 | `04` scenario 10; owner decision; P3 | Settled by V3-66: the owner by phone before noon |
| G-83 | Service | A device alone lets in only people who signed in on it that business day. The spare tablet and the late shift cannot sign in during an outage, and the first venue has no hub | `REVIEW_PASS_3` §3 no. 8 | `09` G.4 row 1; planner; P2, and the decision on a hub at the first venue | Settled by V3-46 for a venue with a Nimbus box; alone, the rule in `09` stands |
| G-84 | Service | "Shift" carries four rules in P3 (RS24, RS28, RS46, RS53). A person's shift record arrives with the clock in P6, and the first venue starts at labour level 0 | `REVIEW_PASS_3` §3 no. 9 | `04` scenario 32; planner; P3 | Open |
| G-85 | Legal | Before P10 there is no venue grant, no access page and no console role; Nimbus's people will read production directly on the first Friday. V3-23 and the contract wording promise what the first venues cannot be given | `REVIEW_PASS_3` §3 no. 10 | `07` scenario 34; planner: pull a minimum into P12. Until then by hand and in writing (`10`) | Open |
| G-86 | Service | After go-live every later phase lands on a live venue, and no phase has a migration or rehearsal prompt; release rings are P10 work | `REVIEW_PASS_3` §3 no. 11 | `09` scenario 31; `10` now counts a "Later go-lives" row (6 to 8 prompts) with no content yet; planner; before P6 | Open; T18W rehearses an update on a live box |
| G-87 | Service | The venue's URA and EFRIS sign-in is usually held by an outside accountant. No rule says who must hold it at set-up, how long regaining it takes, or what happens when that person leaves | `REVIEW_PASS_3` §3 no. 12 | `07` scenario 33, `02` scenario 24; planner and owner; before the first survey | Open |
| G-88 | Service, money | Tills, tablets and printers on the same Wi-Fi as guests and former staff: a network printer prints for anyone, so a false bill can be printed. "Tills off the guest Wi-Fi" is in neither the 20 checklist items nor the kit | `REVIEW_PASS_3` §3 no. 13 | `09` G.9, `07` §15; planner; P12 | Settled in part: only enrolled machines may print (V3-61); T32: a staff network |
| G-89 | Annoyance, sales | At the day-14 sign-off the dashboard's selling points are dark: no comparison for two weeks, alerts learning for eight, labour and profit not set up. Nobody proposes seeding the baseline from the old system's daily totals | `REVIEW_PASS_3` §3 no. 14 | `02` scenario 5, `07` scenario 27; planner and owner; P5, P12 | Open |
| G-90 | Legal | A business guest asks for a receipt bearing the company's TIN or registration number (GC §1.2). No field at payment, and no rule once the receipt is fiscalised | `REVIEW_PASS_3` §3 no. 15 | `02` scenario 36; adviser; P4 | Closed by V3-57 |
| G-91 | Legal | A daily Z report at close and a price look-up report for EFRIS downtime (GC §4.1, regulation 10) are in no document | `REVIEW_PASS_3` §3 no. 16 | `02` scenario 36, `05` scenario 38; adviser; P4 | Half closed: the day report slip is numbered (`13` part 7); the price look-up for URA is closed by V3-57 |
| G-92 | Legal | Figures on a locked screen and in email: the morning message and the approval pushes carried amounts anyone holding the phone can read | `REVIEW_PASS_3` §3 no. 17 | Ruled on paper on 26 Dec in `04` part 12, `02` OM-17 and `05` Design 5 (no amount before sign-in); Moses has not confirmed it; P5, P6 | Open |
| G-93 | Money | The Owner's passkey step-up is the phone's own unlock: whoever knows it holds the six owner-only acts, and "owner acted alone" cannot tell them apart. No standing view-only role for family exists | `REVIEW_PASS_3` §3 no. 18 | `04` scenario 23; owner decision; P3 | Open |
| G-94 | Annoyance | Days that are Closed and never Signed: nobody is told that 30 days wait, and the month cannot lock | `REVIEW_PASS_3` §3 no. 19 | `04` RS37; planner; P3 | Open |
| G-95 | Annoyance | A guest rings: "I was charged twice on mobile money". Bill search does not take a payer's reference, last four digits or amount | `REVIEW_PASS_3` §3 no. 20 | `02` scenario 37; planner; P4 | Open |
| G-96 | Annoyance | A card payment charged back by the bank weeks later: "Reversed" is defined for mobile money only | `REVIEW_PASS_3` §3 no. 21 | `02` scenario 37; planner; P4 | Open |
| G-97 | Annoyance | The first prototype was correct and dull: two thin lines as the first chart, a black tick for "last time", one form for everything, phone charts as tall as a laptop's | Moses, 26 Dec 2026: "a solid 7" | V3-39; `design/dashboards/` | Closed in the drawings; open until T26 matches them |
| G-98 | Stops money | Twelve new measures need facts nobody captures today: guest count, seats per table, sent and ready times, targets, wages, recurring bills | `02` Design 5, the "needs" table | T16, T17, T27 | Open |
| G-99 | Annoyance | A forecast on the lead card can be wrong on a rainy or strange night, and he will act on it | [me] | T26: hide it before 18:00 and until four usual days exist; print how it was worked out; log forecast against result and show the average miss | Open |
| G-100 | Annoyance | "Clean nights" can be gamed by closing late or not at all | [me] | T21, T23: a day not closed by its cut-off breaks the run and is named | Open |
| G-101 | Annoyance | Sales by waiter on the owner's page can turn into a public league table | V3-24 | T26: owner and manager only; no rank number, no badge; a waiter sees only his own | Open |
| G-102 | Annoyance | No reader has seen the last round of fixes, and none gave the set 9 | `design/v2/GAPS_VS_THE_BEST.md` | Moses opened it on 27 Dec 2026: "Yes, we have no complaints" | Closed |
| G-103 | Stops money | No tax is worked out on any sale; "net sales" is the full price | `13` part 1, fact 1 | V3-49; T16 | Ruled |
| G-104 | Stops service | Nothing takes a paper to a printer; the kitchen gets no paper at all | Fact 2 | V3-48; T18P, T18D | Ruled |
| G-105 | Annoyance | No logo, and nowhere to keep one | Fact 3 | T16 (the file), T18P | Ruled, drawn |
| G-106 | Service | A change on one screen takes up to 30 seconds to reach another | Fact 4 | V3-47; T18A | Ruled |
| G-107 | Service | The chef cannot write a dish, start a shift or ask for leave | Fact 6 | V3-44; T16, S2 | Ruled |
| G-108 | Money | The supervisor may change the menu and the tax by the seed (`pos:menu:write`, `pos:tax:write`) | `rights-matrix.json` | T16 for the two keys; T19 for the rest | Ruled |
| G-109 | Service | Four fixed stations: two bars or a grill cannot be told apart | Fact 7 | V3-51; T16 | Ruled |
| G-110 | Money | A takeaway cannot be started, so it is sold on a false table or not at all | Fact 8 | V3-50; T16, S1 | Ruled |
| G-111 | Money | The cashier sees what should be in the drawer before counting | Fact 9 | S1, T23 | Ruled |
| G-112 | Annoyance | A new business starts on London time and US dollars | Fact 10 | T16 | Ruled |
| G-113 | Annoyance | The manager's bar has different words on a laptop and a phone | `bars.ts`, `sections.ts` | V3-52; W3, S3 | Ruled |
| G-114 | Annoyance | No second language, no text size, colour alone in places | No word of it in 00 to 12 | V3-53; S0 | Ruled |
| G-115 | Legal | Alcohol hours were found in research and never reached a run | `research/GC` question L7 | V3-54; T16, S3 | Ruled; the lawyer still answers which hours bind |
| G-116 | Legal | Two documents offered shisha for sale by the hour; it is banned | Tobacco Control Act, 2015 | V3-54 | Closed |
| G-117 | Service | No waiting list for walk-ins, so lost guests are not counted | Life of a walk-in, `13` part 5 | S1 | Ruled |
| G-118 | Service | No screen for whoever puts a table's plates together | Role 11 | V3-51; S2 | Ruled |
| G-119 | Money | Sauces, dough and stock are made in batches and the system cannot say so, so ingredient counts never agree | No sub-recipe in the schema | V3-44; T16, S2 | Ruled |
| G-120 | Service | A Windows PC sleeps, restarts for updates at 8 pm, and has a wrong clock | `13` part 6 | T18D | Ruled |
| G-121 | Stops service | The Nimbus box is stolen or its disk dies | `09` G.7; `13` part 6 | T18V: the locked disk, a new one in under 20 minutes, the cloud takes over | Ruled |
| G-122 | Money | A false bill can be printed by anyone on the Wi-Fi (G-88) | G-88 | T18P: only the Nimbus box may print; T32: a staff network | Ruled: only enrolled machines may print (V3-61); T32: a staff network |
| G-123 | Annoyance | Cleaners, guards and porters have no place in the roles | Role 14 | T39 | Ruled |
| G-124 | Service | A report nobody checks waits for ever | R-8 in `12` | V3-55; T21 | Ruled |
| G-125 | Legal | A venue that URA requires to issue e-receipts will not get them from us | V3-57 | Moses decided; the seller tells the venue | Accepted |
| G-126 | Stops the build | Nothing said how the Nimbus box and the cloud copy each other: ids, numbers, who owns which record | Reader B, A1 | V3-58; T16A, T18V | Ruled |
| G-127 | Stops service | A dead Nimbus box meant no paper, though the plan promised paper | B, A2 | V3-61; T18P | Ruled |
| G-128 | Stops service | A change of who is in charge would sign the whole floor out, and one stolen box would open every venue | B, A3 | V3-59; T18V | Ruled |
| G-129 | Stops the build | No page opens without the web server, and no run owned that | B, A4 | V3-60; S0 | Ruled |
| G-130 | Stops service | A newer app against an older Nimbus box is refused; a changed database cannot go back | B, A5 | `13` part 5, App version; T18W | Ruled |
| G-131 | Stops the build | The Nimbus box inside a Store app loses its data when the app is removed | B, A6 | V3-46: a small computer of its own | Ruled |
| G-132 | Stops the build | Printing stood before anything that could drive a printer; the cloud came last though every trial needs it | B, A7, A8 | `11`: T18P builds the program; C1 and C2 come first | Ruled |
| G-133 | Stops service | The cashier goes home and nobody can take money | Reader A, 1 | V3-62 | Ruled |
| G-134 | Money | Whether the bar takes money had no default | A, 2 | V3-62 | Ruled |
| G-135 | Stops service | The kitchen screen locks after 45 seconds | A, 3 | V3-67; `04` part 8 to be read with it | Ruled |
| G-136 | Money | Mobile money closes on a typed number and nobody owns the weekend statement | A, 4 | V3-63 | Ruled |
| G-137 | Money | A guest who pays on Monday cannot be closed honestly | A, 5 | V3-64 | Ruled |
| G-138 | Money | Market cash and the owner's takings leave the safe with no record | A, 7 | V3-64; T23 | Ruled |
| G-139 | Money | The head chef writes his own recipe weights and nobody checks | A, 10 | V3-44 | Ruled |
| G-140 | Money | A store-to-kitchen shortage belonged to nobody | A, 18 | V3-65; three names on the note | Ruled |
| G-141 | Money | Staff food and a buffet had no way out of stock | A, 19 | V3-65 | Ruled |
| G-142 | Money | The refund and deposit papers helped a thief | A, 12 | `design/papers/`: number, time, phone, reference, name | Closed in the drawing |
| G-143 | Service | The first real waiter touched it at the last step | A, 23 | `11`: a quiet evening at one bar after step 14; interviews now | Ruled |
| G-144 | Service | PINs would cross the Wi-Fi in the open | B, B5 | V3-59 | Ruled |
| G-145 | Service | A tablet asleep in a pocket cannot be woken with no internet | B, B8 | Role 6 says so | Accepted |
| G-146 | Legal | A VAT venue's receipt looks like a tax receipt and is not a URA one; reader A asked for the words "Not a URA receipt" on it | A, 6 | Moses took URA out; the words are his to add | Open, Moses |

## 7. Claims that decisions rest on and that are still unproven

Of pass 1's thirty: settled are the VAT threshold, the EFRIS offline limits, MTN's merchant fee, the device queue (none exists: GB §0 item 3) and Nimbus's own EFRIS duty (GC §0, §8). The thirty that matter most now:

| No. | Claim | Where | What rests on it | Cheapest proof |
|---|---|---|---|---|
| 1 | LoanDisk lets rights be handed down, copied and limited | W5 §1.3; D3 §1.7 | P3, A2, D1 to D3 | Moses signs in; one hour on the W5 §8 checklist |
| 2 | Menu items may all be "services" in EFRIS | GC §2.8 | The item map, the stock mirror, P4's size | Adviser question T1; ask URA's EFRIS desk |
| 3 | One acceptance test covers every Nimbus client | GC §2.3 | The first venue's date; onboarding time | Register on URA's test portal; ask one listed integrator |
| 4 | The offline enabler may run in Nimbus's cloud | GC §2.5 | Whether venue one needs a box | Download the enabler guide from the test portal; T4 |
| 5 | A credit note is quick enough for a void at the till | GC §2.7 | Voids and refunds after payment | Raise one in the test environment and time it |
| 6 | Our totals equal EFRIS's in whole shillings | GC T5 | Every receipt | Send 20 test receipts |
| 7 | The penalty is per receipt | `00` F9; GC §2.6 | The exposure figure shown to owners | Adviser question T6 |
| 8 | A wallet statement carries payer, reference and time, daily | GC §6.4 | V3-15 step 2 | Two real statements from one venue |
| 9 | The pay prompt goes live in about 10 days, per venue, at a fee a restaurant accepts | GC §6.5 | V3-15 step 3 | MTN's business desk; open a sandbox account |
| 10 | No API sees a payment to the merchant code | GC §6.5 | Whether step 3 replaces step 2 | Ask MTN (P2); same call |
| 11 | Airtel offers the same | GC §6.6 | Half the wallets | Sign in to Airtel's developer portal |
| 12 | A cloud till cannot push an amount to a card terminal | GC §7 | The card flow | Ask Pesapal for the wired-mode papers and its rates |
| 13 | Cost is not yet frozen on the line | W3 §6; D1 §5.5 | P2's size | Open the order-line model and `stock.service.ts:164` |
| 14 | The three branches merge cleanly and the tests pass | D1 | Every date in the plan | Merge on a scratch branch and run the gates |
| 15 | The replay guard and sync routes still work after the rebuild | GB §12 item 10 | The outbox design | Run the 15 keyed routes and one replay |
| 16 | A tablet can call a printer on the venue's network from a secure page | GB §12 item 1 | Offline kitchen tickets | One afternoon: a low-cost Android tablet, an iPad, one receipt printer |
| 17 | Managers' phones can hold passkeys | GE §3.3 | V3-9, O6 | Try three handsets |
| 18 | The unused ledger posts and rebuilds to the same totals | GA §12 item 13 | V3-14 | Post one closed test day twice and compare |
| 19 | The hosting country meets section 19 | GE §4.8 | O11 | Name the region; lawyer question L2 |
| 20 | A company's sales data may be sold in groups | W7 §3.1; GC L4 | The data product | Lawyer |
| 21 | Benchmarks do not fix prices "indirectly" | GC §10 | "How you compare" | Lawyer question L5 |
| 22 | Drinks companies will pay | W7 §5 | H1 as a business | Five conversations |
| 23 | Owners will pay UGX 250,000 to 450,000 a month and a set-up fee | GF §5 | O8; break-even | Ask in the five venue interviews |
| 24 | How Kampala bars run tabs, credit and service charge | GD §14; GA §12 item 4 | P8; the tab defaults | The same five interviews |
| 25 | Internet and power fail often enough to need a hub | GB §0 item 8 | V3-20; P11 | Read the pilot venue's router uptime log for two weeks |
| 26 | The seed's pack sizes | W7 seed | Every volume in ml | One distributor's price list |
| 27 | What a brand wants from an event | W10 §11 | The sponsor report | Show it to one brand manager |
| 28 | Four prompts in five pass first time | `10` | The count | Measure it on P0 and P1 before giving a date |
| 29 | PAYE bands and the deduction rules as read | GA §12 items 2, 6 | Labour-lite; O14 | Accountant; labour lawyer |
| 30 | A device-prefixed bill number is lawful on a receipt | GB §12 item 11 | Offline bills | Adviser |

## 8. What must be seen first-hand, in order

Ordered by the phase each one blocks.

| Order | What | Where the list is | Effort | What it unlocks |
|---|---|---|---|---|
| 1 | LoanDisk, signed in | W5 §8, "Checklist for the logged-in LoanDisk scan". Add its dashboards and portfolio pages (GG, row A2) | 1 hour with Moses | A2, D1, D2, D3; the P3 screens; the look of P5 |
| 2 | Two real wallet statements, one from each network | GC §6.4; GC §12.3 question P5 | One request to a friendly venue | The morning match (P4); claim 8 |
| 3 | The tax adviser's 20 questions | GC §12.1 (T1 to T20); the payroll questions in GA §2.4 | T1, T3, T4, T5, T7 first | P4; G-21, G-36 to G-40 |
| 4 | Five venue interviews | GD §14 (tabs, credit); GA §12 item 4 (service charge); W10 §11 (ticket platforms); GF §13 item 2 (present system, price) | Five visits of an hour | Cut-off hour, covers, waiters and cash, tab defaults, price; P2 and P8 |
| 5 | The lawyer's 12 questions | GC §12.2 (L1 to L12); GE §12 item 6; GA §2.4 rows 6 to 9, 11 | L1 to L3 before go-live | Registration, contract, hosting; later the data product and vouchers |
| 6 | One distributor's price list | W7 seed, "What is weak"; `06` | One hour of checking | The gate before P7 |
| 7 | The SambaPOS venue | W2 §5 and §11; GF §4.2 | Two hours; write the checklist first | C3; the import kit |
| 8 | The Simphony venue | W1 §1.5 (15 things to tap); GF §4.3 | Two hours; write the checklist first | A8, C3 |
| 9 | One brand manager | W10 §4; W7 §2.2 | One meeting | G2; the first sponsor report |

Also first-hand, at no cost: MTN's business desk and a sandbox account (GC §12.3 P1 to P3); URA's test portal (GC §2.3); ten screenshots of the reference trading app from Moses's own phone (GG claim 28).

## 9. Is the plan itself sound?

The order is right in outline: land the code, clean, truth under the numbers, rights, money, then dashboards. These are the faults.

| No. | Fault | Evidence | What to change |
|---|---|---|---|
| 1 | The two files disagree, and neither matches its own rows | `00`: "a first venue live after about 60 to 70 of them". `10`: "62 to 72". The first-venue rows add to 52 to 57, or 61 to 67 with one follow-up in six | One figure, from the rows |
| 2 | The LoanDisk gate is before the wrong phase | `10`: "P9 … First-hand scan of LoanDisk done". Rights are built in P3 | Gate P3's screens and P5's drawings |
| 3 | Registration is gated too late | `10`: "P8 loyalty, P10 data … registration with the data protection office". O11: "before the first phone number or staff record". GC §9.1; GD §15 item 1 | Gate P12 |
| 4 | The EFRIS gate names the wrong questions | `10`: "stock in EFRIS, deposits, service charge". GC §14.5 step 4: "Answers to T1, T3, T4, T5 before anything touches stock or offline" | Gate P4 on T1, T3, T4, T5, T7 |
| 5 | Outside lead times are not in the plan | URA acceptance (GC §2.3), MTN go-live "approximately 10 days" plus papers (GC §6.5), registration 4 to 7 working days (GC §9.1), two advisers | Start all five in week one; they are the critical path |
| 6 | No gate for the wallet statements or the print spike | GC §6.4; GB §12 item 1 | Add both |
| 7 | Device enrolment is after the outbox that needs it | GB §11.5: O2 before O3. `10`: enrolment in P3, outbox in P2, enrolment absent from the first-venue cut | Move enrolment into P2 |
| 8 | P2 is undersized | Thirteen named items in "11 to 13" prompts. The outbox alone is six steps and a 25-test suite (GB §9, §11.5); row security needs a tenant sweep (GE §10) | 16 to 20 |
| 9 | Day-one needs are in no phase | Training mode, demo data, import, set-up checklist, export (GF §12.5); breach runbook, notices, the processing contract (GE §10 steps 9, 11); compliance calendar (GC §14.1); a penetration test (GE §12 item 7) | Add to P12 or a new "ready to trade" phase |
| 10 | The first venue's owner still cannot see spending | A1; `10` | One prompt for GA §11.6 step L0 |
| 11 | The hub may be needed at venue one | Section 3.3 row 15 | Decide after T4, not at "the third venue" |
| 12 | The outage drill is not in P12 | V3-20: "An outage drill is the gate for both". `10` P12 lists a rehearsal night only | Add it |

**Is the prompt count believable?** No, not yet. The only measured pace is the sister product: about 154 sessions for 109 pages, with the user interface redone four times and 19 prompts still planned (D2 §4.1, §4.7). This plan adds about 85 screens at two widths and about 90 record types, plus work that product never had: an offline outbox, tax receipts, a payments link, row security, passkeys, a posting engine and a hub. It claims that for 150 to 190 prompts on the assumption that four in five pass first time. [me] Expect 220 to 300 for the whole, which is Moses's own guess, and 80 to 100 to the first venue once fault 9 is added. Measure the pass rate on P0 and P1 before giving anyone a date.

**The most likely way this fails in six months.** [me] The code for the first venue is finished and the venue cannot open, because the acceptance test, the adviser's answers, the wallet statements, the registration and the contract were never started: they are not prompts, so nobody owned them. While it waits, work drifts to P6 and P9, because the command centre is "our big feature", and the first venue slides behind a growing scope. The second most likely: the look is redone again after P5, as it was four times on the sister product.

**What I would cut or push back.** Franchise views and group books across companies, until a client has two legal entities. The grouped-data pipeline (O9 already says about 30 venues). Loyalty, QR feedback and the delivery link from P8. The hub, until the pilot's outage log and T4 say it is needed. Passkeys for every money role at venue one: the owner only. Five day states at venue one: Open, Closed and Signed are enough (GG §7.4). The audit hash chain and anchor. The accounting-package connectors.

## 10. The honest rating

| Rating | Score | The five things that would raise it most (the points are this reviewer's estimates) |
|---|---|---|
| Research coverage | 75 of 100 | 1. LoanDisk signed in (+4). 2. The two venue visits (+3). 3. Adviser and lawyer answers (+5). 4. Five venue interviews (+3). 5. Two statements and the MTN call (+2) |
| Ready to write prompts for P0 to P2 | 76 of 100 | 1. Do the merge on a scratch branch and run the tests (+8). 2. Moses rules on offline approvals, mobile money on a claim, and how long a device may work alone (+5). 3. The print spike (+3). 4. Open the code for cost at Send, covers and the sync routes (+3). 5. Move device enrolment into P2 and resize it (+2) |
| Ready to write prompts for P3 to P12 | 54 of 100 | 1. T1, T3, T4, T5, T7 answered and the test portal opened (+10). 2. LoanDisk seen; role table and key map made (+7). 3. Statements seen and MTN's terms known (+6). 4. The eight unwritten tables in G-66 and one day-close gate list (+6). 5. `02` to `09` finished and laid against this register, with every open situation ruled or refused (+8) |

**How far is this from "99 %"?** Far. The research is about three quarters complete and no pass has yet come back clean. The first two phases can be prompted now with care. Everything after them rests on answers that only people outside this folder hold: an adviser, a lawyer, two networks, the tax authority, five venues and three products nobody has signed in to. A rating of 99 cannot honestly be claimed before the code is merged and run, those answers are in, and one real night has been walked by hand in a real venue. Until then the true statement is: the direction is sound, the first two phases are ready, and 75 named gaps stand between this plan and a venue that can legally trade on it.

**Loop state.** Pass 2 of the gap loop, by the "round 2 against the register" lens. Not clean. Clean passes in a row: 0 of 5. Lenses still unused: the merged code; each role's night walked by hand; the domain documents `02` to `09` read against this register; an outside red team.

## Pass 4 (28 Dec 2026): the whole application, `13_WHOLE_APPLICATION.md`

**Lenses:** every role through a Friday and a Sunday; the machine from the box to the bin; the code against the claims; the paper as a thief would use it; the queue against what each run needs. Two readers who took no part, one an operator, one an engineer who had the code. They read the first version of 28 Dec; what they found is above as G-126 to G-146 and is worked into the version that stands.

| Asked | First version |
|---|---|
| Roles | 7 |
| Features | 6 |
| Life cycles | 6 |
| Machines, as a venue sees them | 7 |
| Papers | 6 |
| Truth of the claims against the code | 7.5 |
| Nimbus box | 4 |
| Desktop app | 5 |
| Printing | 5 |
| Live and alone | 5 |
| Order of the queue | 4 to 5 |
| Sizes | 4 |
| **Overall** | **6 from the operator, 5 from the engineer** |

**The third reader**, fresh, marked the corrected version before opening this part: coverage 7 · roles 8 · features 6.5 · life cycles 7 · machines and offline 6.5 · papers 8 · queue 6 · plain English 6 · **overall 6.5**. One fault that stops money (the box dies and a waiter's table cannot be paid), 18 that hurt and 11 small; every one is worked into `13`, `11` and the papers except the words of part 2, which are still written for a builder. **Nobody has marked it since.** Clean passes so far: 0 of the 5 the stop rule asks for. What is left needs the real machines (C2), the venue interviews and a real evening, not more reading.

What moved after the first two: ten new decisions (V3-58 to V3-67); the Nimbus box became a computer of its own; T16, T18A and T18V were each split in two; the cloud test server and a trial on real machines moved to the front; three papers were added and every weekday corrected; batches, the Mac app and the guest screen moved behind the first venue; nine "today" marks were corrected against the code.

### J1's list for the owner, settled (28 Dec 2026)
Twelve lines; none of them stops the merge. Each has a default, so Moses does not have to go through it.

| J1's line | What we do | Where |
|---|---|---|
| Its 21 drawings; R1 to R8; the "not sent" banner nobody scored | Answered by the new drawings (V3-42) | W1 to W4 |
| Demo venue tracks no dish, so no mince line (D17) | It will track the ten best sellers | T16B |
| A refund left waiting does not stop the day closing (D20) | Agreed. It stays on the manager's list and in the day report | T21 |
| The manager reaches "Stop waiting" on the floor (D13) | Agreed | W1 |
| The rights read under load (D37) | Measured again on a quiet machine | C2 |
| Two faults fixed in the day-close page (D36) | A second reader looks at it | R1 |
| A wrong mobile money reference cannot be corrected | Can be corrected by a second person, with both kept | T23 |
| "000027" beside "27" (D31) | "27" everywhere | S1 |
| Formatting of one file | Done while passing | K4 |
| Proof files rewritten by each run | Nothing to do | |

## Pass 5 (28 Dec 2026): the service screens, `design/service/`

**Lenses:** a full evening worked by hand on a phone, a tablet and a till; three thieves (cashier, waiter, supervisor); a bad night; the look at four widths. Two readers in round one, one fresh reader in round two. None of them drew it.

| | As the person who runs the place | As a designer |
|---|---|---|
| Round one | 5 | 7.3 |
| Round two | 5.5 | 8 |
| After round two | not marked | not marked |

What round two found, all worked in the same day: 15 faults that cost money, 13 that stop service, 14 that confuse, 9 of look. The ones that change the build are rules S-10 to S-23 (V3-68) and stand in the rows of T16A, T19, T23 and S1 in `11_RUN_ORDER.md`.

| Still open | Where |
|---|---|
| One bill taken on two tills that cannot see each other, and what happens when they meet | T18V, T18W; drawn with W4's connection states |
| What a supervisor may answer for others is a limit in `04`; the drawing does not act it out | T19 |
| The manager's side of every question, and the list of what a supervisor gave on her own word | W3, S3 |
| A photo of the paper for a pay-out | T23 |
| A course sent for the whole table at once (hold is for one dish at a time) | Ask the first venue |
| "Safe rather than premium" | Moses's call, for all the drawings together |


## Pass 6 (28 Dec 2026): every role on one page, `design/venue/`

**Lenses:** the old screens read by four agents (service; kitchen, bar and store; office and roles; what others do); a whole evening worked by hand as every role, three times by three different people; the look at eight sizes, three times by three different designers; a bad hour (no network, one machine alone, a page that does not load); 75 tests that each began as a fault somebody found.

| | Could we open on Friday? | The design as a whole |
|---|---|---|
| Round one | 5.5 | 6.5 |
| Round two | 6 | 6.5 |
| Round three | 6 | 6.5 |
| After round three | not marked | not marked |

The marks by area are in `design/venue/SCREENS.md`. Round three's 15 dangers from the operator and 6 from the designer were worked in the same day, each with a test. Then the tests themselves were tested: 74 faults planted, one at a time. Two of the tests turned out to prove nothing, and behind one of them stood a real fault (an order of 18 dishes was not shown on the wall in large letters). Put right, and seen. **No clean pass yet**, so the count of clean passes stays at nought.

### Faults in the code of today that the build runs must close
| What | Where in the code | Run |
|---|---|---|
| The kitchen screen asks only for the oldest 100 tickets, so on a full night new ones never show | `kitchen-data.ts:113`, `kds.service.ts:210` | S2 |
| A guest's choices ("medium, no onions") never reach the cook; a dish written by hand shows as "Open item" | the ticket's payload | T16B, S2 |
| Moving part of a sent line drops it from the ticket; one dish moved shows one table only | order moves | T16A |
| No sound, no alert for late, and tickets of paid bills stay for ever | kitchen screen | S2 |
| Four different times for "late" in four places | web and server | T16B (one number for each dish), T17 |
| Waste at a station leaves the main store, not the station | stock moves | T16B |
| A supplier's order closes at its first delivery | receiving | S2B |
| "Suspend" does not end a sign-in that is open; a role can never be changed | `hr.service.ts:205`, `tenancy.service.ts:253` | T19, T22 |
| A manager's rights open everybody's payslips | `rights-rulings.ts` | T19 |
| A mobile money reference is refused twice only on the same bill | `payments.service.ts:330` | T16A |
| The approval page calls a void "Request" | approvals | S1, S3 |
| No screen makes a stock item, a menu group, a supplier or a role, takes a dish off or stops a happy hour | 352 of 686 routes were reached by no screen | S2B, S3, T22 |
| "Count the Main store" answers 400 "Nothing to count in this store" and the keeper is told nothing (found by K3) | `stores.service.ts:911` | K5 (the words and the sample data), S2B (the new screen) |
| The old inbox showed leave, swaps, supplier bills and branch transfers in one list; the new one shows none of them (K4, G1) | `approval-requests` | T19 (leave, swaps), T40 |
| Billing refuses every new key, branch and webhook on a fresh database, because nothing makes a plan (K4, G4) | seed | K5 seeds a test plan; the prices are Moses's |
| The eight `ops:*` keys belong to nobody (K4, D5) | rights | T57. Held by Nimbus, never by a venue |

### Still open in the drawing
| What | Where it goes |
|---|---|
| Fish by the kilo that is also counted by the fish; no way to hold both | T16B, S2B |
| "Cold or warm" on beer and soda; which drinks it is asked for | The first venue; T16B as a choice on the item |
| A new dish does not say which station cooks it | S2 |
| Which dishes are in each share of a split bill | S1 |
| The auditor reads one day only | T42 |
| An evening's sum of voids as an alert, beside the single large one | T36 |
| The refund page does not show the bill it is about | S3 |
| Two tills that cannot see each other take one bill | T18V, T18W |
| A phone shorter than 720 or with the largest letters shows the floor by area | Accepted; say so in training |
| Real machines, grease, gloves, sun and a television on a wall | C2, and the quiet evening |
| A photo of the paper for a pay-out; a course sent for a whole table | T23; ask the first venue |

## Pass 7 (28 Dec 2026, night): Moses's third look, and a full house

**Lenses:** his words, line by line; a club at 23:48 with 56 of 60 tables, 50 tabs, UGX 290 million sold and 62 tickets waiting, in every role and at every size; a night worked by hand by a fresh operator; the look at eight sizes by a fresh designer; what stands between two machines (the wall and a phone, the till and a booking). Parking was read about on others' pages and in one judgment (`14_PARKING.md`).

| | Could we open on Friday? | The design as a whole |
|---|---|---|
| Round four | 6.5 | 7.4 |
| After round four | not marked | not marked |

### What Moses did not say, and what is in the drawing now
| What | Why |
|---|---|
| Every order on the wall shows its dishes, in large or small letters; none is only a number while there is room | 16 of 30 were numbers, one a new order with an allergy |
| A chosen order comes to the front in large letters | He asked how one is selected; for a hidden one the answer was nothing |
| What is left on the number pad goes away after 8 seconds | The next cook answered the last one's question and called the wrong table |
| A party that agreed to a sum cannot leave under it without a name | 2,157,000 went and nobody was told |
| "On the table since 22:14, 1 h 34" on a void | The oldest theft in a bar |
| The kitchen is behind: the last five dishes took 25 minutes | A waiter promised 15 |
| Who the tab is, on every card and to whoever carries | Gin for nobody, among 50 tabs |
| One colour for one word in the whole house | "Ready" was orange here and green there |
| One free table for one party at the door | Two tables, three parties told to sit |
| Back on the floor after Send; the search is ready to type; the point and Enter on a keyboard | A tap or a mistake each, all night |
| What was ordered shows after the count, by a button | The blind count opened itself on the last item |
| Late says how late | 32 tickets the same red |

### Still open in the drawing
| What | Where it goes |
|---|---|
| The sound for a new and for a late order; a second screen in a loud kitchen | S2, tried in C2 |
| Letters on a real television from three metres; a cheap phone in a dark club | C2, and the quiet evening |
| A dim page for a dark room | Ask the first venue |
| Whether a tab above a sum must leave something (card, deposit, phone) | T35; today it is only said (S-46) |
| A booking for 8 or more does not take the deposit by itself; it says that a cashier must | T35 |
| The store reads in the units it buys in on some pages and in single ones on others | S2B |
| "This machine alone" together with a full house | T18B |
| The auditor's and the buyer's pages are correct and plain | S2B, S3 |
| Printed tickets carry the allergy: drawn in the papers, never seen beside the wall | T18P |
| Two people on one bill in the same second | T18A |
| Parking | T65 |

**Clean passes: still none.** This one found faults in every room, most of them on the first evening that was really full.

## Pass 8 (28 to 31 Dec 2026): every screen whole, and the accounting suite

**Lenses:** nine lanes of research and six cross-checks (`research/w3/`): QuickBooks whole, nine other systems, what accountants want, Uganda's books and taxes, connections, our own code, every table and act against the screens, the dish's life, every role as a tree. Then two fresh readers of the drawing.

| | An accountant, of 100 | A designer, of 10 |
|---|---|---|
| The office as drawn | 70 | 7 |

### What this pass closed
133 walls in the database and the plan were found (60 in service and stock, 73 in money and people); each act now has a page, a button, an endpoint and a run (`16_API_AND_ACTIONS.md`). Seventeen sentences on the screens that said "told" or "asked" and were not true. A changed recipe that made a second dish of the same name. Extras, sizes and drinks with no cost. The owner, who could not answer what waited for her. A till that was short and stood on nobody's page.

### Still open in the drawing, worst first
| No. | What | Who found it | Where it goes |
|---|---|---|---|
| G8-1 | In "Month end, 4 January" the list says done for 31 days while the statements stop on 25 December | Accountant, A | The next drawing pass, before L5 |
| G8-2 | Income tax due 31 December shows November alone and no working | Accountant, A | Before T43 |
| G8-3 | Debts due within a year differ between the two forms of the balance sheet (77.9M and 97.9M), and the bank loan's part of the year (20M, its plan says 24M) | Accountant, A | Before L5 |
| G8-4 | Cash counted in sums no notes make | Accountant, A | The simulated past; not a fault of the design |
| G8-5 | The bill shows no fiscal number | Accountant, A | Stays out (V3-57). **Buyers will ask** |
| G8-6 | A tax return in URA's own boxes, the payment slip, the income tax sheet, the year's end | Accountant | T43, L6 |
| G8-7 | An entry by hand posts at once though the menu promises a second person | Accountant, B | Next pass; L1 builds the rule |
| G8-8 | Withholding certificates, and whether the house itself must withhold | Accountant, B | T43; an adviser |
| G8-9 | The way back loses the place in More, To pay and All reports; Reports opens another page for the owner than for the rest | Designer, B | Next pass, before S3 |
| G8-10 | The owner's Money and Close the day still stand in the old grid | Designer, B | Next pass |
| G8-11 | Orders late: 4 for the owner, 3 on the tickets, 2 on Kitchen tonight, because each counts something else and does not say so | Designer, A | Next pass |
| G8-12 | Titles of three lines on the phone; up to three rows of buttons before the first fact | Designer, B | Next pass |
| G8-13 | About 80 acts the walking script could not reach for the accountant, the owner or the auditor | The machine | Next pass |

### Found by reading L1 (31 Dec 2026)
| No. | What | Where in the code | Run |
|---|---|---|---|
| G8-14 | One person turns back an entry above UGX 5,000,000 that needed the owner's yes to be written | `books-journals.service.ts`, `reverse` | T17 part 0 |
| G8-15 | A hand entry can call itself a supplier's payment and can then never be turned back | the same file, `write`, `sourceKey` | T17 part 0 |
| G8-16 | An owner who keeps his own books cannot get an entry above the limit through | the same file, `approve` | T17 part 0 |
| G8-17 | Nobody is told that an entry, a month or a first day waits for a second person | L1's own walls W1, W2 | T17 part 0 |
| G8-18 | A first day that was accepted wrong has no way back: its paper has no undo, and stock and suppliers are closed to hands | `books-opening.service.ts` | T16BF part 5, before any real first day |
| G8-19 | A supplier's payment and a customer's receipt say "undo the paper", and neither has an undo | `accounts-payable`, `accounts-receivable` | L3 |
| G8-20 | Two entries of 4,900,000 on one evening pass where one of 9,800,000 asks | the limit is for one entry | The exceptions list, T27; no block |
| G8-21 | Once mail leaves, a manager could invite an accountant at his own address and read everybody's pay | `client-onboarding.service.ts`, `inviteOne` | T17 part 3, before the first mail |
| G8-22 | The role given at an invitation names no organisation, so it counts in every one | the same, `userRole.create` | T19 |
| G8-23 | The planner said on 29 Dec that T16A held; he had not read the day's tax. L1 found three faults there and repaired them | `money-capture.service.ts` | Closed in L1 |

### Found by reading T17 (31 Dec 2026)
| No. | What | Where in the code | Run |
|---|---|---|---|
| G8-24 | Tonight's sales count closed bills only and are set beside evenings whose bills are all closed. The owner would read "behind" every night, and the forecast would be too low | `measures/sources.ts` (LINE, BILL), `usual` | T19 part 0, first |
| G8-25 | A refund of an amount, and a void after closing, give no VAT back and take the VAT off net sales | `sources.ts` (REFUND), `day-tax` | T19 part 0 |
| G8-26 | A lease and a message's lock run from the start of the beat, so a second server may take what still runs | `job-runner.ts`, `outbox.service.ts` | T19 part 0 |
| G8-27 | The clock's own beats fill the change log: about 11,000 lines a day for one venue | the triggers on `job_runs`, `day_totals` | T19 part 0 |
| G8-28 | The owner could not write in his own books | `rights.ts`, `covers-target.ts` | T19 part 0; V3-100 |
| G8-29 | An invitation and a new password can be mailed, and no page opens their link | T17's own gap T17-G7 | T22; no mail key before it |
| G8-30 | A mail's link starts with "localhost" when the venue's address is not set | `message-links.ts` | C1: the server refuses to start without it |
| G8-31 | One role list serves every business: renaming "Manager" for one would rename it for all | `Role.name` is unique | T19 part 1 |

### What only people can close
Five Ugandan accountants, twenty minutes each. Statement files of MTN, Airtel and a bank. Intuit's answer about keys for Kampala. An adviser on thirty tax points.

**Clean passes: still none.**

## Pass 9 (31 Dec 2026 to 1 Jan 2027): the second venue, and a run that lands on a live one

**Lens:** one venue is open and trading. About 33 runs and their repairs still come. Then a second venue opens, of the same owner or of another. What breaks? Read against the code on `t19/rights` (`0e8bfe6e`), documents 03, 07 and 11, and new outside reading (`research/w4/Y1_market_money_phone_tax.md`). One reader, the planner; no helper agents.

| No. | What happens | How bad | Evidence | Where it goes |
|---|---|---|---|---|
| G9-1 | **A person's PIN works in one house only.** The PIN is kept on the person, mixed with one branch's number. Naomi sets it in her second house, and it stops working in the first, with no word to anybody. A waiter lent for an evening cannot sign in. The plan says "one person, one PIN, many roles" | Stops service on the second venue's first night | `quick-pin.service.ts`: `derivePinLookupHash(branchId, pin)` is written to `User.pinLookupHash`, one slot for each person; `03` section 11 | T21A part 1: the slot moves to the person **in a house**. Cheap before the first venue; after it, everybody types a PIN again |
| G9-2 | **Nothing tells an old tablet from a new server.** No request says which version of the app sent it. A tablet that slept for a week sends the old form of a bill to a server that has moved on | Money, on the morning after an update | No version is sent or read anywhere in `apps/` or `packages/`. The plan has the rule (NC-25) and builds it in T59, about 25 runs after the first venue opens | C1, new part: each request carries the app's version; the server knows the oldest it still understands; an older one is told "update at opening", never refused in the middle of a bill |
| G9-3 | An outage's waiting list, written by last week's app, is sent to this week's server | Money lost or doubled | The list has no version of its own form | T18B: every waiting record carries the version of its form, and the server reads the last form for 30 days |
| G9-4 | A change of the database lands while the venue sells. Two changes so far drop or rename something; harmless today, because nobody is live | Stops service | About 100 migrations; no check looks for a drop or a rename | C1: a check that turns red on a drop or a rename without a numbered decision. From T32: add first, fill, switch, and take away two releases later |
| G9-5 | A new run brings new rights. The shipped roles get them; a role the owner made or changed herself does not, and a page is missing with no word why | Annoyance, then a call at 9 pm | T19 part 1 gives each business its own roles | From T19 on, each run names who gets each new right; the owner's own roles are listed to her once: "New since Monday: give it to whom?" |
| G9-6 | A run mends how a figure is counted (T19 mends tonight's sales). Yesterday's page and today's page then differ and nobody says why | Trust | `measures/sources.ts` | Signed days never change. The figure's own "i" says from which day the new way counts |
| G9-7 | Thirty-three runs change the screens of people who learned them in an hour of training | Annoyance; slower service on a Friday | No run has a line for it | Each run after T32 writes, for each role, one sentence on what is different. It shows once, at the first sign-in after the update, and never during service |
| G9-8 | Something is wrong at the first venue at 11 pm and Nimbus cannot look in: the access a venue grants is T59 | Stops service | `11`, T59 | T32: the owner lets a named helper in for one evening, reading only, with an end time; it stands in "What changed" |
| G9-9 | The first venue is the test. There is no second place with a full year of data to try a run on before it lands | Money | C1 makes a test copy, empty | T32: a nightly copy without names or phones, on which each run is first tried |

**Looked at and in order:** bill numbers, stock, books and messages all carry their house or a number of their own; the clock works through each house by its own day end and catches up; roles belong to each business since T19.

### What reading outside added
| No. | What | Where it goes |
|---|---|---|
| G9-10 | **Restaurant tills made in Kampala cost far less than we wrote.** WeafPOS Desktop: UGX 750,000 a year with the tax receipts built in, and it works offline. Our placeholder prices are two to seven times that. `07` said "2 to 5 million" and "no local till states its tax route"; both are corrected | Moses: the price level (O8), before a price is spoken to anybody |
| G9-11 | **The venue's own money phone can read its messages itself** and tick payments off, with no contract with MTN or Airtel. It was in the research (W11) and in no run | T34S, proposed after the quiet evening |
| G9-12 | From January 2027 Google asks every maker of an Android app to be known by name | Moses: a company account at Google Play, with a D-U-N-S number. Free or nearly, weeks of waiting |
| G9-13 | Whoever pays a second wage takes 30 of every 100 from the first shilling | Drawn on the person's slip; T39 |
| G9-14 | Income tax for half a year: under 90 of every 100 of the right sum costs a fifth of the gap | Drawn on Taxes; T43 |
| G9-15 | Buyers will ask for the tax number on the bill. Ours comes from the tax office's own app (V3-57 stands). A box on a paid bill where the cashier types that number, and a list of bills without one, links nothing and answers the question | **Closed 1 Jan: no** (V3-106). One tax, the VAT on food and drinks; the venue chooses where a guest reads it |

### Closed in the drawing by this pass
G8-1 (month end is now Monday 7 December, closing November), G8-2, G8-3, G8-7, G8-8 (the paper; whether the house must withhold is still an adviser's word), G8-9 (Back finds the same line again, on every page), G8-10, G8-11, G8-12 in part, and from G8-6 the return line by line and the income tax sheet.

**Clean passes: still none.** Every find of this pass is in how the thing lives after it opens. That lens has now been used once.

### Found by reading T19 (1 Jan 2027)
| No. | What | Where in the code | Run |
|---|---|---|---|
| G9-16 | **A stand-in walks through the wall of RS7.** A supervisor standing in for the manager holds buying, supplier and ledger rights for the night. The planner's own prompt named three exceptions and forgot this one | `rights-here.ts`, `standInMayCarry` | T21A part 0a |
| G9-17 | **A stopped person's password can be set by somebody below her.** She holds nothing while she is stopped, so the comparison passes; the day she is back, the manager reads the pay | `covers-target.ts`, `employee-credential-reset.service.ts` | T21A part 0b |
| G9-18 | A limit on an extra right is stored and shown, and no act obeys it | `limitAmount`, read only in `grants.service.ts` | T21A part 0c |
| G9-19 | The evening limit and "who holds a till answers nothing" look at the supervisor's level only: a cashier with the right for one night has neither | `approval-requests.service.ts`, `who.level === 3` | T21A part 0d |
| G9-20 | The manager's stand-in meets the supervisor's limit: 60,000 "goes to the manager", which is him, all night | the same, `limitCode` | T21A part 0e |
| G9-21 | Stopping has no way back, and looks at one branch while it stops a person in all of them | `people.service.ts`, `stop` | T21A part 0f |
| G9-22 | A take-over reads what should be there before it takes the lock | `drawer.service.ts`, `takeOver` | T21A part 0g |
| G9-23 | Rights cost five to seven questions to the database at each press | `rights-here.ts` | T21A part 0i |
| G9-24 | A business day exists only once it is closed, and 14 files work the day out from the clock; a night past the hour is cut in two | `business-day.ts` | T21A part 2 |
| G9-25 | In the drawing a link inside a row of a laptop table is 20 px high (bills, entries, tax lines). With a finger on a till it is missed | `check.js`, "too small to tap" | S0 part 5: the whole row is the thing pressed, 44 px |

### Found by reading T21A (1 Jan 2027, `1e496440`)

Read by the planner, not run: the day function, the close, the one list, late entries, the papers, PINs, the day stamp. The close itself holds: one lock, one list, nothing lands between the reading and the closing. The stand-in no longer passes the wall, a stopped person is compared by what she will hold again, and rights cost one question instead of seven.

| No. | What | Where in the code | Run |
|---|---|---|---|
| G9-26 | **A forgotten shift, clock-in, drawer or long sign-in holds its person on last night for ever.** Samuel forgets to close his shift on Saturday: all he sells on Sunday lands on Saturday, and Saturday cannot close by itself because his shift is on the list | `common/day/day-here.ts`, `onThatNight` has no end; `shifts.service.ts` refuses a second open shift | T16B part 0a, V3-108 |
| G9-27 | **Late cash raises what today's drawer should hold.** The payment of a late sale is written now, with its till's code; today's cashier is short by it | `quick-sale.service.ts` writes no time; `tills.service.ts`, `computeExpectedCash` goes by the clock | T16B part 0b, V3-110 |
| G9-28 | **A bill that a forced close left open cannot be paid.** The payment answers "closed" and points to late entries, which take only new sales. The way out today: a supervisor carries it over first | `dayHere` with `orderId`; `past-days.service.ts` | T16B part 0c, V3-109 |
| G9-29 | **Two of the three kinds of late entry do nothing.** A back-dated count, waste or delivery, and an adjustment, are accepted, make a new version of the report, and change no stock and no figure | `past-days.service.ts`, `decide`: only LATE writes | T16B part 0d, V3-110 |
| G9-30 | Somebody who counted a drawer with its cashier can accept that count; the second name of a forced close can sign the day; the second person on a signed day needs only the right to read | `handed-in.service.ts` `checkable`; `days.service.ts` `sign`, `reopen` | T16B part 0e, V3-111 |
| G9-31 | A paper that somebody opened never climbs again, answered or not. R-8 says "checked" | `handed-in.service.ts`, `climb` | T16B part 0f |
| G9-32 | A leaver's four digits stay taken; somebody who moves away and comes back is looked up by her old PIN; a PIN that clashes in the second house is skipped and nobody is told | `common/auth/pin-lookup.ts`, `carryPin` | T16B part 0g |
| G9-33 | A supervisor's refund after the cut-off, while the night still runs, waits for a manager (T21A-D31) | `refunds.service.ts` | T16B part 0h |
| G9-34 | Stock stands on "the newest open day": once somebody opens Sunday at 05:10, what Saturday's last table eats leaves the shelf on Sunday, while its sale is Saturday's. The register reads stock by the clock all the same | migration `t21a_day_stamps`; `measures.service.ts` | T16B part 0i |
| G9-35 | The voids browser test fails from 05:00 to 09:40 (T21A-D32) | `packages/db/demo-venue/load.ts` | T16B part 0j |
| G9-36 | A second count after a send-back stays on the paper; the drawer keeps its first figure. L2 must post from the accepted paper | `handed-in.service.ts`, `answer` | T16BF part 5 |

### Found by reading and running T16B (2 Jan 2027, `d21d2619`, with S0 merged beside it)

Read by the planner and run on a copy where both branches stand together. "Shown" means it happened on a running server; "read" means it was only read in the code. What held: the rights over walls, the four migrations, the repairs of T21A, stock from the station's own store.

| No. | What | Where in the code | Seen | Run |
|---|---|---|---|---|
| G9-37 | **A price of another house can be changed.** An `optionId` of another branch, or of another company, is taken: 201, and its 2,000 became 99,000 | `dishes.service.ts`, `setPrice` checks the serving, not the choice | Shown | T16BF part 1a |
| G9-38 | **A busy close can fail.** The close holds the day's lock, then asks for the closing hour outside its own transaction. When sales that wait for the lock hold every connection it gets none, answers 500 after 10 seconds, and the day stays open. Failed with 5 and with 9 connections, passed with 30. Older than T16B: it is in `1838d639` too | `days.service.ts`, `closeCore`; `measures.service.ts`, `values`, `endsHour` | Shown | T16BF part 2a |
| G9-39 | **The old way to change a price is still open.** A manager took a dish from 21,000 to 60,000 with no owner's yes and no history; the sold line names the 21,000 price. Today's item screen uses this way | `PATCH /menu/items/:id`; by reading also servings, choices, `POST /menu/items` | Shown | T16BF part 1b, V3-114 |
| G9-40 | The 20 % line can be walked up: 20,000 to 39,900 in five steps on one day | `dishes.service.ts` | Shown | T16BF part 1c, V3-115 |
| G9-41 | A one-night price stays for ever on a serving, and on a dish with no earlier price row | `dishes.service.ts`; the migration gives rows to dishes only | Shown | T16BF part 1d, V3-113 |
| G9-42 | When nobody closes Saturday, Sunday sells at Saturday's one-night price, and a price set from Sunday does not start | T16B-D23, `applyDue` runs at the close | Shown | T16BF part 1d, V3-113 |
| G9-43 | A takeaway price is kept and never used: set at 25,000, the line said 20,000. The app prices read the same way | `orders.service.ts` | Shown | T16BF part 1e |
| G9-44 | One delivery taken in three times at once stands three times: 18,000 on the shelf for 6,000 | `receiveDelivery`, `draftId` | Shown | T16BF part 3a |
| G9-45 | Bacon that is finished, and is only an extra, puts the whole burger out and takes it off tickets. The empty ticket stays on the board, and the waiters' screens are not told | `kitchen-acts.service.ts`, `finished` | Shown | T16BF part 4 |
| G9-46 | Closing Saturday late opens the kitchen that Sunday had closed | `stations.service.ts`, `openAfterClose` has no day | Read | T16BF part 2c |
| G9-47 | An older price that is approved late replaces a newer one; answering and taking back a price can happen twice | `answerPrice`, `takeBackPrice` | Read | T16BF part 1f |
| G9-48 | An ingredient with no cost counts as 0 and the dish's cost says "known" | `costOf` | Read | T16BF part 1f |
| G9-49 | A bottle's state is read outside the transaction; a broken bottle skips the two names; crates can go under zero; "another bottle poured" does not check whose line it is | `bar-and-store.service.ts` | Read | T16BF part 3b |
| G9-50 | No thing knows its group of goods: the category is free text, so the books cannot choose a stock or a sales account | `InventoryItem.category` | Read | L2 part 1 |
| G9-55 | **Sending a big order is slow on a small computer.** 8 lines over 4 dishes that share 3 ingredients took 2.7 to 4.1 seconds on a busy machine with 4 cores; the database gives up at 5. The same before T16B (2.7 to 3.3), so it is old. On the Mac it passes | the send and its stock moves; `t9-self-review.e2e-spec.ts` | Shown | T16BF part 2b |

### Found by reading S0 (2 Jan 2027, `f2944cf0`)

What held: the app opens without a server, a page never flashes what its person may not see, keeping your place, one way to write and one to listen.

| No. | What | Where in the code | Seen | Run |
|---|---|---|---|---|
| G9-51 | **A save can look as if it did nothing, for up to half a minute** (T16B's D30). Pressed while the page's first answer is on its way, the refresh takes that old answer. Right after 33.2 seconds with the answer held back two seconds, after 1.1 without. Older than S0 and T16B | `lib/backoffice/api.ts`, `useBoWrite`; `MenuItemScreen.tsx` | Shown | S0F part 1a |
| G9-52 | T16B's D31 is the test's own fault: between 03:00 and 03:30 its two bookings fall on two business days | `e2e/t1/reservations.spec.ts` | Read | S0F part 1b |
| G9-53 | Keeping your place reads every element at each scroll, and gives up after 3 seconds; a `nimbus.json` that failed once is not asked for again | `keep-place`, the client | Read | S0F part 1c |
| G9-54 | The gallery was marked 4, 5 and 5 of 10; the heads have no sentence and the manager's frame holds a list of tables | `/kit` | Shown | S0F parts 2 to 5 |
