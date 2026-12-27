# Milestones and the prompt count

One order of work for everything in direction v3. It replaces the separate build orders inside the research reports. Sizes are in normal prompts (one milestone, 3 to 5 parts, one session). A long run like T1 to T13 carries three or four of them, so divide by about 3.3 for long runs.

## In short

| | Normal prompts | Long runs |
|---|---|---|
| To the first venue live (P0 to P2 whole, the first-venue cut of P3, P4, P5 and P7, then P12) | 101 to 126, plan on 111 (six more since 27 Dec, for the reports section) | 31 named, about 40 with fixes |
| The whole of direction v3 (P0 to P12) | 240 to 300, plan on 270 | 61 named, about 88 with fixes |

The runs by name, in order, are in `11_RUN_ORDER.md`.

Moses's own guess was 200 to 300, and it was right. The planner's first count was 150 to 190; an independent reader (`REVIEW_PASS_3.md` section 5) found three faults in its inputs and they are corrected here: T14 and T15 are long runs, not single prompts; every later phase lands on a venue that is already live and needs its own migration and rehearsal; and the PMS's record is about one follow-up for every two prompts (81 prompt files for about 50 planned), not one in four.

For scale: the PMS took about 154 sessions and 16 weeks for 109 pages. This plan adds about 85 screens and about 90 record types to the POS.

**A venue cannot open on code alone.** The outside track (decision V3-33) runs beside every phase and is Moses's: URA's acceptance of the till, the MTN contract, the data protection registration, the two advisers, two wallet statements, a distributor's list, five venue interviews. It should start this week; it is the likeliest reason the first venue would slip.

## The order, and why

| Phase | What | Why here | Prompts |
|---|---|---|---|
| **P0 Land what exists** | Amend T15 so its clean-up no longer deletes tenancy, group, billing, event, rota and ledger code; run T14, T15 and the independent review RF; merge t11 to t15 into `rebuild/main`; rotate the signing secrets that sit in committed test dumps; fix the reset-token leak | Nothing else can be measured until there is one tree | 10 to 12 |
| **P1 Deep clean** | K1 junk at the root (about 640,000 lines) and K2 old documents and agent memory (about 130,000 lines) can run today, before the merge: no branch touches those paths. After the merge: K3 web (old pages and orphans), K4 API and rights (dead modules, unseeded keys), K5 schema split and cheap reading | Every later session costs less; Moses asked for it before the UI | 5 to 6 |
| **P2 The truth under the numbers** | A legal-entity record; covers, order type and event id on the order; two section ids per line; cost frozen at Send; business day stamped per branch; reason codes; day-flag calendar; measure registry with totals tables and a nightly tie-out; a job runner, a mailer and an outbox (none exists); organisation and branch on the audit log; row security in the database; the device outbox for offline with the device key, heartbeat and enrolment | Without it every dashboard is wrong or cannot be drawn | 13 to 16 |
| **P3 Rights and sign-in** | Key map from 328 keys; per-person grants, branch scope, limits, second person; grant ceiling and levels; temporary grants and stand-ins; session version and live checks; passkey or app sign-in for owners and money roles; device enrolment screen; the days model (Open to Locked) with late, back-dated and adjustment entries; thirteen people-and-rights screens; an independent review | The owner's dashboard is where he acts, and acting needs rights that can be handed down | 13 to 15 |
| **P4 Proof of money** | Money map with its reconciliations; drops, safe and card batch; mobile money: no reused references, statement match, then the pay prompt; held-for-guests ledger (deposits, covered tabs); EFRIS receipts for the venue; an independent review | The biggest loss and the biggest legal exposure | 11 to 13 |
| **P5 The dashboard layer** | Kit additions (chart wrapper, tiles, drill panel, range control, data colours); owner home on phone and laptop; subject pages (sales, menu, stock, people, money, loss) and Section pages (bar, kitchen); Needs-you and the loss screen; morning message and push alerts; each drawn first, then built, then held to its drawing by a fresh reader who presses it | This is what Moses sees and sells | 16 to 19 |
| **P6 Spending, requests and purchasing** | Expense ledger with photo capture and recurring bills; labour-lite (clock, guarded rates, casual days, then rota); management P&L and cash bridge; journal export; the Request record and rule engine; purchase orders, receiving with count, three-way match, supplier ledger; cash market run and advances; budgets; the VAT pack, withholding tracker and audit file for the accountant; the notification matrix | Answers "what am I spending" and the requisition notes | 20 to 25 |
| **P7 Catalogue** | Master catalogue and its seed (checked against one distributor's list); venue mapping; cocktail templates bound to the pouring brand; "bartender adds, finance prices" flow; serve sizes; happy hour as a scheduled price list; import from a spreadsheet or SambaPOS | Faster set-up for every venue, and the base of the data product | 7 to 8 |
| **P8 Events and guests** | Event record with automatic tagging; door (cash, mobile money, guest list, offline scan, file import); packages and table deposits; event report; sponsor report; house accounts and credit limits; loyalty by phone number; feedback by QR; delivery orders from an aggregator | The venues Moses named run on events | 12 to 14 |
| **P9 Command centre** | Legal entity level; Business-wide rights; shared records with one override row per branch; change sets with rollback; roll-up with the completeness line; compare, rank and like-for-like views; group stock, transit store, inter-branch transfers; order once and distribute; group P&L; group menu and recipes; franchise views last | His "big feature"; it needs P2, P3 and P6 underneath | 20 to 24 |
| **P10 Nimbus console and data product** | The Business as the billed record, plans and invoices (through EFRIS); lock rules that never bite mid-service and an offline lease; device and sync health; venue-granted support access; catalogue management; consent levels and the grouped-data pipeline with its thresholds; first sponsor and named-venue reports | Needed once there are several clients; the data product needs about 30 venues for a panel | 14 to 18 |
| **P11 Venue hub** | A small box in the venue running the same API; print agent; outage drill as the gate | Before the third venue, or for a kitchen with screens and no printer | 5 to 6 |
| **P12 Go live** | Staging; pilot data and import; rehearsal night; go-live and first-week support; training mode, demo data, import and a set-up checklist; the outage drill; status page and restore drill | Runs after P5 for the first venue, again for each later phase | 8 to 10 |
| **Later go-lives** | Each of P6 to P11 lands on a venue that is already trading: data migration, a rehearsal, a way back | One per phase | 6 to 8 |
| **Follow-ups** | Independent reviews of money, rights and stock are already counted inside P0, P3, P4. Follow-ups for misses, at the PMS's measured rate | One for every two | 80 to 97 |

Total of the phase rows: 160 to 194. With follow-ups: 240 to 291, planned as 240 to 300.

## The first venue: the smallest winning version

| Phase | What the first venue gets | Prompts |
|---|---|---|
| P0, P1 | All of it | 15 to 18 |
| P2 | All of it | 13 to 16 |
| P3 | Key map, per-person grants, limits, the days model with the day report and its sign-off, live rights checks, device enrolment, the stronger sign-in for the owner and for any manager with money rights, the people-and-rights screens needed to run it, an independent review | 11 |
| P4 | Money map, mobile money with no reused references and the statement match, EFRIS receipts | 8 |
| P5 | Owner home on phone and laptop as redrawn on the evening of 26 Dec (sixteen cards, not seven), Needs-you, morning message, one page for sales and one for stock, a staff-cost number and five recurring bills | 12 |
| P7 | Catalogue with seed and mapping | 4 to 5 |
| P12 | Staging, import, training mode, rehearsal, outage drill, go-live | 8 to 10 |
| Follow-ups | One for every two | 34 to 39 |

Total: 105 to 119, planned as 95 to 120. Deposits and covered tabs (the held-for-guests ledger, 2 prompts) join the first venue only if it takes deposits.

What the first venue does not get: requests and purchasing beyond what is built, the full P&L, events, loyalty, the command centre, the hub. It is invoiced by hand, nothing locks for non-payment, and until P10 any look into its data by Nimbus staff is agreed in writing and logged by hand.

## Which phases can run side by side

| At the same time | Because |
|---|---|
| K1 and K2 with P0 | They touch only junk and documents |
| P2 engines with P5 drawings | Drawings need the measure list, not the code |
| P3 with P4 | Different modules; both end in an independent review |
| P6 with P7 | Purchasing and catalogue meet only at the item record |
| P8 with P9 after P6 | Events use requests for event stock; command centre uses purchasing |

Three tracks at once (touch and screens, engines, back office) remains the working shape, each in its own worktree and on its own branch, as in runs one to four.

## What every prompt in this plan carries (added to the standard frame)

1. The measure ids, right keys and record types it touches, by name.
2. Its connection rows (from the `connected-systems` skill): where each new record is born, stored, shown, counted, told, corrected and how it leaves.
3. The gap grid for its feature (from `anticipate-gaps`): states by actors, with every cell ruled or listed as unknown.
4. For any screen: the drawing it must match and the reviewer's pass mark.
5. Proof: tests named in the Done-when, shown red on a planted fault.

## Gates before each phase starts

| Before | Gate |
|---|---|
| P1 K3 to K5 | The merged tree exists and its tests pass |
| P2 | Moses's word on O1 and O2: given on 26 Dec 2026, on the defaults ("this I can proceed; we shall edit as we go") |
| P3 | Met on 26 Dec 2026: LoanDisk was scanned signed in (`research/L1_loandisk_first_hand.md`) |
| P4 | The tax adviser has answered the questions that block receipts (GC questions T1, T3, T4, T5: stock in EFRIS, the acceptance steps, offline, deposits); one real MTN and one real Airtel wallet statement are in hand; the tablet-to-printer test has been run on a real tablet |
| P5 build | Met on 27 Dec 2026: Moses opened the evening version and said "Yes, we have no complaints." Nine fresh readers rated it; the last five gave 8.5 of 10 for the set, none gave 9; every fault they found was fixed. `check.js` prints "no faults" |
| P7 | One distributor's price list has been used to check the seed; a bartender has checked the recipes |
| P8 loyalty, P10 data | The lawyer's answers |
| P9 | A tax adviser on stock moving between two companies of one owner |
| P11 | The outage drill has been run on the device outbox alone |
| P12 (any real venue) | Nimbus and the venue are registered with the data protection office; hosting country chosen; URA has accepted the till; signing secrets rotated; restore drill passed |

## Not verified

The counts are estimates from the size of each research proposal and the PMS's measured pace. No prompt in P2 to P12 has been written yet. K12 was run, checked and merged on 26 Dec 2026. RF, T14 and T15 finished on 26 and 27 Dec 2026 and were checked. J1 is written.
