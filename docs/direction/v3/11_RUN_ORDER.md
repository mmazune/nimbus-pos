# The run order: every session, in order

Written 26 Dec 2026, after Moses saw the working prototype: "This I can proceed. We shall edit as we go." It turns the phases of `10_MILESTONES_AND_PROMPTS.md` into named long runs for Terminal. A run is one session with one prompt file, one folder and one branch.

## In short

| | Named runs | Fix runs to expect | Together |
|---|---|---|---|
| To the first venue live | 31 | about 9 | about 40 |
| Everything after it | 32 | about 17 | about 49 |

- **State on 27 Dec 2026:** K12 is merged. RF, T14 and T15 are done and checked by the planner. J1 is running on `j1/join`. Moses said yes to the dashboards on 27 Dec ("we have no complaints"), so T26's gate is met. The reports section is drawn (`12_REPORTS.md`); it adds one run, T28R, and makes T21 larger.
- The planner writes each later prompt when the run before it has reported, so that it starts from what is true and not from a guess.
- **Two or three sessions at once at most**, never two on the same files.
- **A fix run is normal.** The sister product needed about one follow-up for every two prompts. A missed target gets a fix prompt, never a silent pass.

## How every run works

1. **The planner** writes `docs/prompts/<ID>-<name>.md` in the standard frame of `moses-build-standards`, with a `Skills:` line, and gives Moses one block to paste.
2. **The session loads its skills before it opens any code** and says so in the first line of its progress file. Three of the last five runs loaded the house standards late.
3. **The session** works alone to the end, pushes only its own branch, and prints a report of ten lines at most.
4. **Moses** pastes the report to the planner. The planner checks the branch itself, then writes the fix or the next prompt.
5. **Moses merges**, on his own word, with a command the planner gives him. Nothing else reaches `rebuild/main`.

| Skill | Which runs load it | What it must leave behind |
|---|---|---|
| `moses-build-standards` | Every run, first | The Definition of Done, answered line by line in the report |
| `anticipate-gaps` (small mode) | Every run that builds something new | The grid of states by actors, the word check and the four closing questions, before the first code |
| `connected-systems` | Every run that adds or changes a record, an action, an alert or a link | A connection row for each record, and the connected score |
| `dashboard-craft` (the version of 26 Dec, evening), with `dataviz` | Every run that puts a number, a chart or a report on a screen | `check.js` printing "no faults" on that screen at 15 widths, and a side-by-side with the prototype |
| `ui-sources` | Any run that wants an outside part | A ledger row for the part |
| A fresh reader | Every screen (opened as a page, every fault closed, the mark reported as given; the gate is 9 or Moses's own yes) and every money, rights or stock run | A review by a session that built none of it |

## To the first venue

Size is in normal prompts. "Beside" means the runs that can share the time.

| No. | Run | What you get | Steps | Size | Beside | Before it starts |
|---|---|---|---|---|---|---|
| | **1. Clean and join** | | | | | |
| 1 | **K12** clean-up, junk and memory | About 770,000 lines gone; a session starts for under 4,000 tokens, not 52,000 | `09` K1, K2 | 2 | alone | The documents committed (in the block) |
| 2 | **RF** second reader | An honest review of the money, rights and stock work already built | `09` A.1 | 1 | T14, T15 | K12 merged |
| 3 | **T14** screens final | One screens branch; every touch screen at the mark; a whole night at Tapas Downtown | P0 | 3 to 4 | RF, T15 | K12 merged |
| 4 | **T15** engines final | The reviewer's faults fixed; secrets and reset tokens safe; ready to deploy | P0 | 3 to 4 | RF, T14 | K12 merged |
| 5 | **J1** join | One tree with everything built since November; the whole night again | P0 | 1 to 2 | alone | T14, T15 done. Then Moses's word to merge, and he rotates the signing secrets |
| 5b | **T14F** screens lift | 22 of the 28 screen sizes that stayed under the mark, from T14's six rewrite notes. The other 6 are reports and owner pages that are being redrawn anyway | T14 decision 32 | 2 | K4 | J1 merged |
| 6 | **K3** web clean-up | Dead pages gone; every old address leads somewhere; the list of every action and its home | `09` K3 | 1 to 2 | alone | T14F, K4 merged |
| 7 | **K4** API and rights clean-up | Dead modules parked; every right guards something | `09` K4 | 1 | T14F | J1 merged |
| 8 | **K5** cheap to read | The database file split by subject, so that two engine runs can work side by side | `09` K5 | 1 | alone | K3, K4 merged |
| | **2. The truth under the numbers** | | | | | |
| 9 | **T16** capture | Guests per table, seats per table, sent and ready times, section sold and section made, cost frozen at the sale, reasons, the business day, day flags, the company behind each branch | OM-B1, OM-B2, `08` S1, V3-28 | 4 to 5 | D1 | K5 merged |
| 10 | **D1** drawings: people, rights, days, money | The screens of stages 3 and 4 as one working page, for Moses to press | `04` step 10; OM-B6, OM-B8 | 2 | T16 | The prototype as its base |
| 11 | **T17** measures | One definition for each number, its rows, the nightly check that reports agree; the job runner, email and the audit trail | OM-B3, OM-B4 | 4 to 5 | T18 | T16 merged |
| 12 | **T18** selling alone | Tills keep selling with no internet; each device is enrolled; tickets still print; the outage drill | `09` P2 rows | 4 | T17 | T16 merged; a printer chosen |
| | **3. Rights, sign-in and days** | | | | | |
| 13 | **T19** rights | Hand a right down, with limits and a second person; nobody gives what he does not hold; the one list of what closes a day | `04` steps 2 to 4 | 3 | D2 | T17 merged |
| 14 | **D2** drawings: stock, needs you, staff cost, morning message | The rest of the first venue's owner screens | `02` | 1 to 2 | T19 | D1 approved |
| 15 | **T20** sign-in and devices | Face, fingerprint or authenticator for owners; a lost device shut out | `04` steps 6 to 8 | 3 | T21 | T19 merged |
| 16 | **T21** days | Open to locked; late and back-dated entries; the chain of handed-in reports with its first four: drawer count, shift report, manager's day report, incident | `04` step 9; OM-B5; `12` | 4 to 5 | T20 | T19 merged |
| 17 | **T22** people and rights screens | The seven screens the first venue needs | `04` step 10 | 1 to 2 | R1 | T20, T21 merged |
| 18 | **R1** second reader | A review of rights, sign-in and days | `04` step 11 | 1 | T22 | T20, T21 merged |
| | **4. Proof of money** | | | | | |
| 19 | **T23** money map | Every shilling has a place, an age and a proof; no reused mobile-money reference | OM-B6, OM-B7 | 3 | T24 | T21 merged |
| 20 | **T24** e-receipts | URA receipts, credit notes and their queue | OM-B10 | 2 | T23 | The tax adviser's answers |
| 21 | **T25** statement match | Mobile money matched to the wallet statement each morning | OM-B8 | 2 | T26 | One real MTN and one real Airtel statement |
| 22 | **R2** second reader | A review of the money work | P4 | 1 | T27 | T23 to T25 merged |
| | **5. The dashboards** | | | | | |
| 23 | **T26** kit and owner's home | The prototype built into the product, on phone and laptop, on real figures: the lead card with tonight's forecast, needs you, the floor, running out, each 1,000 shillings, clean nights | OM-B11, OM-B12 | 5 to 6 | T25 | T17 merged; Moses's yes given on 27 Dec 2026 |
| 24 | **T27** needs you and the morning message | What needs the owner, the message after close, staff cost and the five biggest bills | OM-B13, OM-B14, V3-35 | 3 | R2 | T26 merged; D2 approved |
| 25 | **T28** Sales and Stock pages | Both pages, with "Every number", every bill as a dot and "What to keep, and what to change" | OM-B15 | 3 | T29 | T26 merged |
| 25b | **T28R** reports | The reports section as drawn: 48 to read, the other forms to hand in, PDF, Excel, CSV and till slip, packs, sending | `12`; `design/reports/` | 4 to 5 | T29 | T21, T26 merged |
| | **6. The catalogue** | | | | | |
| 26 | **T29** drinks catalogue | The bartender adds, finance prices; nothing without a price can be sold | `06` steps 1 to 4 | 4 to 5 | T28 | A distributor's price list; a bartender's check |
| | **7. Go live** | | | | | |
| 27 | **T30** go-live kit | Demo venue, training mode, import, set-up checklist, full export, restore drill | `07`, P12 | 5 | T31 | T27 to T29 merged |
| 28 | **T31** staging | The whole product on its own server, with backups and a health page | D1 of the old roadmap | 1 to 2 | T30 | Hosting and domain chosen; secrets rotated |
| 29 | **T32** the real venue, and the rehearsal night | The venue's own menu, staff and floor; one full night with its people; the outage drill | P12 | 2 to 3 | alone | URA has accepted the till; both registrations done; a venue signed |
| | **Live** | The first night closed, tills counted, stock matching, and a named way back | | | | Moses's word |

## What Moses starts now, because runs wait for it

| Needed by | What |
|---|---|
| T18 (no. 12) | Which receipt printer the first venue will use |
| T24 (no. 20) | A tax adviser, for the 20 written questions; URA's steps for accepting a new till |
| T25 (no. 21) | One real MTN and one real Airtel wallet statement, as files |
| T29 (no. 26) | One drinks distributor's price list; an hour with a bartender |
| T31 (no. 28) | Where it is hosted, and the domain |
| T32 (no. 29) | A signed venue; Nimbus and the venue registered with the data protection office; five venue interviews |

URA and the two registrations have the longest and least known waits, so they come first.

## After the first venue

The order is firm; the names and sizes may change with what the first venue teaches us. Each group ends with its own go-live: data moved, a rehearsal, a way back.

| Group | Runs | Waits for |
|---|---|---|
| Finish stages 3 to 6 | **T33** timed rights, stand-ins, the other six screens · **T34** pay prompt from the till, MTN then Airtel · **T35** deposits and covered tabs · **T36** loss screen, people timeline, the rest of the alerts, "why was Friday down?" · **T37** Menu, Bar, Kitchen, People and Money pages · **T44** cocktails, happy hour, spreadsheet and SambaPOS import | The MTN contract for T34 |
| Spending and requisitions (P6) | **T38** expenses and recurring bills · **T39** staff: pay, clock, rota · **T40** requests and approvals, the market run · **T41** purchasing, receiving, supplier invoices · **T42** profit and loss, cash bridge, books · **T43** VAT pack and budgets | |
| Events and guests (P8) | **T45** the event and its report · **T46** the door and event stock · **T47** sponsor report, packages · **T48** house accounts, guests, feedback · **T49** loyalty, delivery orders | The lawyer, for T48 and T49 |
| Command centre (P9) | **T50** foundations and scope · **T51** all branches, one branch · **T52** compare, group alerts · **T53** shared menu, changes sent out and rolled back · **T54** transfers, order once and distribute · **T55** group money · **T56** franchise | A tax adviser for T55; the lawyer for T56 |
| Your console and the data (P10) | **T57** plans, invoices, who has paid · **T58** reminders, locks, device health · **T59** access the venue grants, releases, support · **T60** console home, catalogue care · **T61** consent and grouped data · **T62** named reports | The lawyer, for T61 and T62 |
| The venue box (P11) | **T63** the box · **T64** printing through it, the outage drill | Before the third venue |

A second reader follows every group that touches money, rights or stock.
