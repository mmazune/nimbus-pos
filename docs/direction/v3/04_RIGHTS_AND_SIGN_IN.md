# 04 Rights and sign-in: who may see, who may do, who may hand on, who may write into the past

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Written 26 Dec 2026 from the reports in `research/`. Nothing here is built. Marks: [V] seen · [2H] second-hand · [PK] from memory · [P] proposal · UNKNOWN. Words follow V3-2. Rules carry the prefix RS; unless a source is named beside it, a rule or a scenario ruling is [P]. Keys proposed by W5 are written without the `pos:` prefix; the map (design part 2) fixes the final spelling.

## In short
1. Rights become something the Owner hands down. The 328 built keys stay; one map file grows them towards a 394-row catalogue. A role is a template the Business owns; a person can carry extras and removals on top; keys take limits, a second-person rule and a scope; nobody gives what they do not hold (V3-8).
2. Five rules never bend: the Owner can do everything; the manager has everything except pay and personal HR details; waiter, cashier and supervisor never hold purchasing, supplier, invoice or ledger rights; nobody ever sees another person's PIN; a reset is a token the person spends themselves. Six identity acts belong to the Owner alone (O5).
3. Hand-down runs Owner → manager → supervisor → floor under 16 rules, with a one-time "mirror" of a person, timed rights that end by themselves, and stand-ins. Two lookups make it readable: "Who can…?" and "where this right came from".
4. A sale is never moved to another day. A day goes Open → Closing → Closed → Signed → Locked. A late entry, a back-dated entry and an adjustment are three different things, each with its own right, a reason and a "changed after close" mark on every report (V3-10).
5. A PIN on a device the Branch enrolled opens the floor and never the office. Owners, money roles away from the floor and the command centre sign in with a passkey or an authenticator app. Money rights are read live; a removed person is out in under 5 seconds (V3-9).
6. An approval is answered on the approver's own phone. A PIN typed on the asker's screen stays for small on-the-spot acts. Nobody approves their own ask; silence never approves; a device working alone approves nothing unless the Owner allows a narrow exception (V3-12, V3-26).
7. LoanDisk has been seen signed in (part 13): 571 yes/no rights in 22 modules, roles that can be copied, a role-by-right grid, back-dating switched per person and kind of record, a lock date with a named bypass right. This work is phase P3: 12 prompts here and 1 in document 02 for the Day report, inside the plan's 13 to 15; the first venue's cut is 11 of those 13 (`10`); the device key, heartbeat and enrolment are built in P2 (V3-29). The full key map is a P3 build task, not done here.

**Evidence.** W5 (main: 394-row catalogue §3, 20 delegation rules §4, day states §5, 11 screens §6, 30 scenarios §7, scan checklist §8); D3 §1.7; D2 §6; D1 §2.6, §5.2, §5.4, §5.10, §5.11, §7; W1 §1.3, §1.4, §5; GE §2, §3, §6, §8 to §10; GB §7, §8; GA §3.6; GG §2 (rows 10 to 16, 22 to 28, 38, 40, 41, 47, 57), §3 grids 8 and 9, §4.

## What Moses asked
| Id | His words (short) | Where answered |
|---|---|---|
| D1 | "the owner can give the manager each permission… the same manager does the same for the supervisor… back logging, back dating" | Design parts 1, 5 and 7 |
| D2 | "do an entire full scan of [LoanDisk]… see all the different permissions… Add them in the POS" | Design part 13. The scan was done on 26 Dec 2026 |
| D3 | "you can mirror the permissions, create a user, give them full access… highly detailed" | RS22 (mirror); role copy in RS23; the map in part 2 |
| D4 | "people who [you] do not want to have access to some things, [or to] see some things" | See versus do in part 1; RS11, RS18; "Who can…?" in part 6 |
| A6 | "He has super rights, he can perform anything anyone can perform" | RS5; RS39 and the sign-in ladder in part 8 |
| E2 | "create an account in a command centre, give them permissions and rights" | Scope in part 1; RS24, RS30; build step 12 |

## What exists today
| Piece | State | Detail and path | Source |
|---|---|---|---|
| Roles | Built, fixed | 11 global roles; `Role.name` is unique with no Business id; one role per Branch through `Membership`; `RoleLevel` L1 to L5 | [V] D1 §5.2 |
| Keys and the check | Built | 328 keys; 315 sit in `@Permissions(...)` guards (607 uses); form `pos:order:item:void`, lower case, colons, 2 to 5 parts; two styles coexist (`pos:accounting:journals:create`, `accounting:ap:bill:write`). Checked by `common/guards/permission.guard.ts` and `BranchContextGuard`; rights ride in the sign-in token and can be 15 minutes old | [V] D1 §5.2; 15 minutes [V project note] GE §0.1 item 3 |
| Keys | Half-built | 13 seeded keys guard nothing; 35 keys in `docs/direction/rights-matrix.json` have no row, so franchise, billing, ops and support routes answer 403; the matrix lists 314 keys and the seed 293 (`packages/db/prisma/seed.ts`) | [V] D1 §0 item 6, §2.10, §5.2 |
| Approvals | Built on t13 | `ApprovalRequest`: 4 kinds (refund, till variance, void line, discount), 2 levels, climbs after `OrgSettings.approvalClimbMinutes`; routes `/decide` and `/pin`; a PIN typed on another person's device allows 5 wrong tries in 15 minutes (`common/pin/pin-on-device.ts`). No purchasing kind, no Owner level, no chain | [V] D1 §5.4; GB §2 |
| Devices | Half-built | `modules/device-registry`, a `Device` table, keys `devices:read`, `devices:write`, `devices:status:write`; the activation code is kept for good; `lastSeenAt` is never written; no device key, no lease | [V] GB §0 item 1, §7.1 |
| Day close | Built | `modules/day-close` (617 lines): closes only with no loose ends (R24). No Signed or Locked state, no report versions, no back-dating field or right on any record | [V] D1 §1.4, §5.2, §7.1 |
| Audit | Half-built | `AuditLog`, 527 call sites; no Business or Branch column, no before and after values. Whether an audit row can be lost after a sale on the main order path: UNKNOWN | [V] D1 §5.10; GE §0.1 item 10 |
| Resets, invitations, secrets | Half-built, unsafe | A reset token is handed back to the caller's screen and nothing is sent to the person; the switch `NIMBUS_EXPOSE_RESET_TOKENS` exists; ten committed test dumps hold 57 to 214 authorisation headers each | [V] D1 §2.1, §2.6, §5.11; GE T28 |
| Handing down | Missing | Roles a Business owns or copies; extras and removals per person; who may give what to whom; end dates; limits on a key; passkey or app sign-in; session version; step-up; rights screens on the kit | [V] D1 §5.2; GE §3 |
| Not known | UNKNOWN | How PINs are hashed; whether a PIN alone finds the person; where the browser keeps tokens; any rate limit on sign-in | GE §11 |

## The design
### 1. The model in one page (V3-8)
| Part | What it is | The rule |
|---|---|---|
| Keys | One named right per act or view, in 22 areas. Target 394 [P] W5 §3; 328 exist [V] D1 §5.2. For scale: Toast lists 148 numbered rights on one of its pages and 125 on another [V] W1 §5.1; LoanDisk 571 [V] L1; the PMS 261 [V] D2 §6.1 | No key in code that is missing from the file; none in the file that guards nothing (RS3) |
| See versus do | Every key is "see" or "do": 92 see and 302 do in the catalogue [P] W5 §3 | A "do" right never brings a "see" right outside the record in hand. A hidden number is hidden everywhere (RS11) |
| Limits | A measure on the key: UGX per act, order, shift or day; percent; count; days back; hours. 94 keys take one [P] W5 §3 | Stored on the role's key row and on a person's grant, edited on one Limits view (GG §2 row 26). Limits add up (RS28) |
| Second person | Per key: never · over the limit · always. 35 are "over", 106 "always" [P] W5 §3 | Never the asker (RS49). The Owner may act alone on "always"; the entry is marked "owner acted alone" (V3-31) |
| Scope | Where a role holds: one Branch in P3; one event for the Event organiser from P8 (document 08, A6); Business, legal entity, tag or Section from P9 (GG §2 row 25; W4 §10). The legal-entity record itself exists from P2 (V3-28) | Rights at one Branch never work at another; the device's Branch decides (RS24) |
| Templates | A role is a template the Business owns, copied from the shipped ones | A change reaches every holder at once; the editor says "Changes reach 14 people" (RS23) |
| Per-person grants | An extra or a removal on one person, with giver, reason, limit, start and end | Counted on the People list. A removal beats every role and extra (RS18). More than 10 on one person prompts "make this a role?" |
| Levels | Owner 0, manager 1, accountant 2, supervisor and store keeper 3, cashier 4, waiter, bartender and chef 5 [P] W5 §4, after Simphony's levels 0 to 9 [V] W5 §2 | A person manages, resets and views only people with a larger number (RS12) |
| Grant ceiling | Nobody gives a right, limit, end date or scope they do not hold. Toast: "You can only include or assign permissions you hold yourself" [V] W1 §5.1. The PMS has it as `assertGrantWithinActor` [V] D2 §6.2 | RS13 to RS15 |

**RS1 How one check runs** ([P] W5 §4). The server decides; screens draw from the same answer. (1) The person is active and the device is enrolled at this Branch. (2) Login rules allow this day, hour and place. (3) The shift role, plus extras, minus removals, gives the key here. (4) The record is in scope. (5) The amount is inside the limit, counting this order and this shift. (6) The business day is open and the date is outside every lock. (7) A second person is needed, or not. (8) The audit entry is written in the same transaction. The answer is **go**, **ask** (and who can approve) or **no** (with a plain reason). One endpoint gives that answer for any person and record.

### 2. The map from today's 328 keys
**The file [P].** One file beside the seed; it replaces `docs/direction/rights-matrix.json` as the source, and its path is fixed in the P3 prompt. One row per key, built or new. Columns: `today_key` · `mark` (same, renamed, new, retired) · `key` · `area` · `kind` (see, do) · `limit_type` · `second_person` · `sensitive` (read live, needs step-up) · `strong_session` (office sign-in needed) · `offline` (alone, through hub, never) · `templates` (holders and starting limits) · `parked` (kept, held by no role, its route answers 403 on purpose) · `since` (version) · `note`. The seed, the guard test, the role editor and "Who can…?" all read this one file.

- **RS2 The built key wins.** Where a built key means what a catalogue row means, it keeps its spelling ("same"). W5 wrote its 394 without the repository (W5 §11), so its spellings are used only for new rows, in the built style: colons between parts, a hyphen inside a part, `read` for see.
- **RS3 Two-way test.** Every key in a guard is in the file; every key in the file guards at least one route or is marked parked. The PMS has this test, and a "sensitive" flag that keeps 86 of its 261 keys off every seeded role except Owner ([V] D2 §6.1, §6.2).
- **RS4 A split never widens.** When one built key becomes several, the built key keeps the narrower meaning and the rest are new rows, off until someone switches them on (RS26).

**Said plainly: the full map is not in this document.** The research quotes about 30 of the 328 built keys; the rest must be read from the merged code. Writing all the rows is the first build task of P3 (build step 2). The 30 rows below show the method. Column 2 is [V] D1 §5.1, §5.2, §5.4, §5.10 and GB §2; every other column is [P] until checked against the code.

| No. | Today's key | Mark | Key after | Kind | Limit | Second person | Note |
|---|---|---|---|---|---|---|---|
| 1 | `pos:order:item:void` | same | `pos:order:item:void` | do | UGX per line | over | Void of a sent line (R6); supervisor starts at UGX 100,000 |
| 2 | none | new | `pos:order:item:void:after-bill` | do | UGX per line | always | Void after the bill is printed |
| 3 | `pos:store:request` | same | `pos:store:request` | do | none | never | Becomes Request types 1 and 2 (document 05) |
| 4 | `pos:stock:take-out` | same | `pos:stock:take-out` | do | UGX per entry | over | Starts at UGX 50,000 (open item 6, D1 §7.2) |
| 5 | `pos:stock:read` | same | `pos:stock:read` | see | none | never | Narrowed to quantities; today it also reads 7 stock reports |
| 6 | none | new | `pos:stock:value:read` | see | none | never | Shillings hidden from people who count |
| 7 | `pos:delivery:receive` | same | `pos:delivery:receive` | do | none | never | Receiving with no order is a new key, "always" |
| 8 | `pos:cost:read` | same | `pos:cost:read` | see | none | never | Today it reads the Cost and margin report; margin becomes a new key |
| 9 | `pos:hr:compensation:read` | same | `pos:hr:compensation:read` | see | none | never | Narrowed to pay rates; never on the Manager template (RS6); every read logged |
| 10 | none | new | `pos:hr:personal:read` | see | none | never | Date of birth, address, ID number, next of kin |
| 11 | none | new | `pos:labour:cost-total:read` | see | none | never | The manager's one staff-cost total, with three guards (GA §3.6) |
| 12 | `pos:dash:manager:read` | same | `pos:dash:manager:read` | see | none | never | Today it reads 8 of the 24 reports (sales, voids, discounts, approvals log, ticket times, bookings); each report family gets its own key |
| 13 | `pos:approvals:answer-manager` | renamed | `pos:approval:give` | do | own limits | never | The level leaves the key name and lives in limits; today it also gates the Day report and Exceptions, which get their own keys |
| 14 | `pos:reports:refunds:generate` | same | `pos:reports:refunds:generate` | see | none | never | A report is a saved view of the measure registry |
| 15 | `pos:reports:cash-variance:generate` | same | `pos:reports:cash-variance:generate` | see | none | never | A cashier sees own sessions only (scope "own") |
| 16 | `pos:reports:stock-variance:generate` | same | `pos:reports:stock-variance:generate` | see | none | never | No change |
| 17 | `pos:purchasing:write` | renamed | `pos:purchasing:order:create` | do | none | never | Today it guards the single purchase-order route |
| 18 | none | new | `pos:purchasing:order:approve` | do | UGX per order | always | Never the creator; bands come from document 05 |
| 19 | `pos:accounting:journals:create` | retired | none | do | none | none | V3-14: no manual journals; route parked |
| 20 | `accounting:ap:bill:approve` | same | `accounting:ap:bill:approve` | do | UGX per bill | always | Never the recorder. No mass rename of the second style |
| 21 | `franchise:transfer:approve` | same | `franchise:transfer:approve` | do | UGX per transfer | over | Unseeded today (403); parked until P9, when V3-13 may rename it |
| 22 | `billing:subscription:write` | same | `billing:subscription:write` | do | none | none | Owner-only identity act (RS10); in no template |
| 23 | `ops:plans:write` | same | `ops:plans:write` | do | none | none | Nimbus staff only, never a Business role (D1 proposal 4) |
| 24 | `identity:access-matrix:read` | same | `identity:access-matrix:read` | see | none | never | Feeds Compare and the role-by-right grid; its write twin guards nothing and is retired |
| 25 | `audit:read` | same | `audit:read` | see | none | never | Narrowed to activity; sign-ins and rights changes get new keys |
| 26 | `devices:write` | same | `devices:write` | do | none | always | Enrol by one-time code; needs the strong session |
| 27 | none | new | `pos:perm:person:grant` | do | own rights and limits | always for money, period, people | RS13, RS17 |
| 28 | none | new | `pos:perm:mirror` | do | own rights | always | RS22 |
| 29 | none | new | `pos:period:closed-day:post` | do | days back | always | Manager 3 days, accountant 7 |
| 30 | none | new | `pos:period:month:unlock` | do | months back | always | Written reason; LoanDisk's "Bypass Accounting Lock Date" |

Rows the decisions change in W5's list: `period:backdate:sale` is not created (V3-10; W5 proposed it for a manager, 1 day back). Manual-journal and balance-sheet keys are parked (V3-14). `event:till:run` is renamed for the door and the event bar (GG §2 row 32). `group:account:create` becomes `group:user:create` (GG §2 row 10).

### 3. Role templates, and who gets what
| Role (as shown) | Level | Keys held today [V] D1 §5.2 | In the catalogue [P] W5 §3 | Note |
|---|---|---|---|---|
| Owner | 0 | 277 | 394 | "Director" is a label on this role (V3-2). Several people may hold it |
| Manager | 1 | 261 | 380 | The 14 it lacks are the pay rows (RS6). New, P9: Area manager, a manager whose scope is several Branches |
| Accountant | 2 | 113 | 152, and 31 on asking | Sees pay and personal HR details unless the Owner limits it to totals (GA §3.6) |
| Supervisor | 3 | 134 | 108, and 21 on asking | No payment taking (open item 2, D1 §7.2) |
| Store keeper (built as Stock Manager) | 3 | 7 | 54, and 9 on asking | One name on screen (GG §2 row 4) |
| Procurement (the buyer); Event Manager | 3 [P] | 4; 17 | open | W5 has no column for either; their rows are set in the map, with documents 05 and 08 |
| Cashier | 4 | 63 | 49, and 23 on asking | Holds the till; the only floor role that takes payment by default |
| Waiter | 5 | 51 | 25, and 11 on asking | Holds no cash unless the Business switches that on (GG §2 row 53) |
| Bartender | 5 | 17 | 46, and 16 on asking | Sells, marks sold out, counts open bottles |
| Chef | 5 | 19 | 38, and 3 on asking | W5 calls this column "kitchen" |
| Head chef; Bar manager | 3 [P] | new | Chef plus item cost, recipe approval, every station; bartender plus bar counts and requests | W5 §3.23; GG §2 row 23 |
| Host; Door staff; Event cashier | 5 | new | Bookings only; door scan and ticket sale; the event's till | The last two end with the event |
| Event organiser; Auditor | outside | new | One event's report; every "see" right and no "do" | Always dated, strong sign-in; the Auditor also serves a bank or a silent partner |

Nimbus staff are not a Business role; they belong to no Business (document 07). The built `RoleLevel` L1 to L5 is mapped to these levels in build step 3; how it is assigned today is not stated in D1 (UNKNOWN). The matrix below is counted from W5's 22 tables [P]; each cell is "rights held", then in brackets "more on asking" (a holder approves each time). The rows themselves, with every limit and starting value, are in W5 §3.1 to §3.22.

| Area (keys) | Waiter | Bartender | Cashier | Chef | Supervisor | Store keeper | Accountant | Manager | Owner |
|---|---|---|---|---|---|---|---|---|---|
| Floor, orders, kitchen and bar (36) | 10 (+5) | 17 (+7) | 13 (+4) | 9 | 28 (+3) | 1 | 2 | 36 | 36 |
| Menu, recipes and costs (26) | 1 | 4 (+4) | 1 | 6 (+2) | 3 | 3 | 11 (+1) | 26 | 26 |
| Discounts, voids, refunds, reopening (23) | 1 (+5) | 2 (+5) | 2 (+11) | 1 | 12 (+7) | 1 | 4 (+2) | 23 | 23 |
| Payments, tills, cash and float (36) | 0 | 0 | 14 (+5) | 0 | 15 (+3) | 0 | 10 (+2) | 36 | 36 |
| Stock, stores, counts, waste, transfers (33) | 0 | 8 | 0 | 9 | 1 | 20 (+5) | 8 (+1) | 33 | 33 |
| Purchasing, suppliers and accounting (48) | 0 | 2 | 0 | 2 (+1) | 0 | 9 (+3) | 37 (+7) | 48 | 48 |
| Reports, dashboards, audit and export (54) | 2 | 4 | 3 | 6 | 18 | 10 | 45 (+1) | 52 | 54 |
| Shifts, day close and past days (22) | 1 | 1 | 2 | 1 | 4 (+3) | 3 | 7 (+7) | 22 | 22 |
| People, roles and rights (29) | 0 | 0 | 0 | 0 | 7 (+1) | 0 | 4 | 29 | 29 |
| Pay and personal HR (16) | 2 | 2 | 2 | 2 | 3 | 2 | 10 (+4) | 4 | 16 |
| Settings, taxes, printers, devices (21) | 0 | 1 | 1 | 1 | 1 (+2) | 0 | 0 (+4) | 21 | 21 |
| Events, bookings and guests (28) | 8 (+1) | 5 | 11 (+3) | 1 | 16 (+2) | 1 | 4 (+2) | 28 | 28 |
| Command-centre scope (22) | 0 | 0 | 0 | 0 | 0 | 4 (+1) | 10 | 22 | 22 |

### 4. Standing rules and the six owner-only acts
- **RS5 The Owner can do everything.** Owner is "yes" on every row and has no limit (A6). "Nobody approves their own act" binds everyone below the Owner; the Owner's own money acts go through, marked "owner acted alone" on the audit trail and the loss screen (V3-31).
- **RS6 The manager has everything except pay and personal HR details** (R14): the pay-rate, pay-number, personal-detail, document and pay-run rows, the by-person labour cost report and the pay export. The manager sees one staff-cost total, made safe by three guards: a Section total only with three or more paid people in it; a draft rota's cost only once saved, rounded to the nearest UGX 50,000; no per-person cost in any report or download ([P] GA §3.6).
- **RS7 Waiter, cashier and supervisor never hold purchase-order, supplier, invoice or ledger rights.** The engine refuses the tick whoever asks, for those templates and for people whose only roles are those. Asking the store, a cash market run that a manager approves, a breakage and a small pay-out are stock and cash rights and stay open to a supervisor (R14 as reworded by O15).
- **RS8 Nobody ever sees another person's PIN or password,** and three more things have no key at all, for the Owner too: editing or deleting an audit entry or its recorded time; approving one's own ask (the Owner's own acts raise no ask, RS5); giving a right to oneself.
- **RS9 Reset by token only.** Someone above the person triggers it; the token goes to the person, or is spent on an enrolled till in front of them; they set their own secret.
- **RS10 Six acts belong to the Owner's identity (O5):** (1) add or close a Branch; (2) change the plan or who pays; (3) add or remove an Owner; (4) close the Business or delete its data; (5) agree to data sharing; (6) edit the Owner role or an Owner's sign-in. They need the strong session, sit in no template and cannot be granted, so RS6 still holds. One Owner cannot remove another alone ([P] GE §8 row 13).
- **RS11 Hidden means hidden everywhere.** A number a person may not see is absent from screens, digests, exports, shared pictures, links and the morning message. Each measure in the registry names the key that shows it (GG §1 row D4).

### 5. Handing rights down: Owner → manager → supervisor → floor
All [P] from W5 §4, whose own rule numbers are in the last column.

| Rule | What it says | W5 |
|---|---|---|
| RS12 Levels | A person manages only people whose best level is a larger number than their own; people above the viewer are not listed | D1 |
| RS13 Grant ceiling; RS14 limit ceiling | To give a right the giver must hold it at that Branch today and hold `perm:person:grant` (or `perm:temporary:grant` for a timed one). A limit handed on is never above the giver's; an end date never later than the giver's | D2, D3 |
| RS15 Never to oneself | Nobody changes their own roles, extras, limits, login rules or Branch list. The attempt is logged and the Owner is told | D4 |
| RS16 Pass-on and depth | Holding a right and being allowed to pass it on are two things; the Owner marks which rights a manager may pass on. A supervisor gives only timed rights, 12 hours at most, to floor staff. A right got by timed grant, mirror or stand-in is never passed on | D5, D6 |
| RS17 Second person on sensitive grants | Giving or widening a right in money, period, people, pay, export or group waits for a person who is neither giver nor receiver. With one Owner and nobody else, the Owner confirms again with the strong step and it is marked "owner acted alone". Raising a days-back limit counts as sensitive | D8 |
| RS18 Removal wins | A removal on a person beats every role and every extra: "everyone in this role except this person" | D9 |
| RS19 When a giver loses a right | What they had passed on moves to **Under review**: usable for 7 days (to the end of the business day for money rights), then it ends unless someone who holds the right confirms it. The remover may instead end all of it now | D10 |
| RS20 Timed rights | Start, end, reason, Branch. Longest: supervisor 12 hours, manager 30 days, Owner 90 days. They end by themselves; the holder sees a countdown; an extension is a new grant. The Give sheet opens on an end date, and "no end" must be chosen on purpose | D11 |
| RS21 Stand-in | Set by someone above both people, with dates; the stand-in accepts. The stand-in gets the other person's rights except pay, personal HR, rights administration and period unlocks unless the Owner ticks them. Every entry carries both names ("A for B"). The two are never asker and approver of the same thing. A person may set their own "away, hand to…" for document approvals only (GG §2 row 57) | D12 |
| RS22 Mirror | "Make this person like that person": a one-time copy of roles, extras, removals, limits and Branches as they are now. It never copies secrets, timed rights, stand-in duties or anything the copier does not hold; what was dropped is listed before saving. Needs a second person | D13 |
| RS23 Templates | The 11 shipped roles become copies the Business owns and may edit, rename, copy (`role:copy`) or retire, though not while anyone holds one. Group templates with a local copy per Branch arrive in P9 | D14, D15 |
| RS24 Scope and shift role | A role is held at a Branch, with dates. A person with two roles at one Branch picks one when the shift starts and works with that role only (Toast offers this as a switch [V] W5 §2; here it is on by default). A PIN approval is valid only at a Branch where the approver holds the right (W4 §12 row 6) | D16, D17 |
| RS25 Where a right came from | Every right on a person shows its source: "Role: Supervisor", "Extra from [name], until 3 Jan", "Removed by [name]", "For [name], on leave", "Group template", "Changed in this Branch" | D18 |
| RS26 New rights in an update | Off for every role except Owner and manager. The Owner sees a "New rights" list. Nothing is granted silently | D19 |
| RS27 Never locked out | At least one active Owner and one other person able to administer people must exist; the last cannot be removed, suspended or stripped. Set-up asks for two Owners or a named recovery contact | D20 |

**RS28 Limits add up.** A limit is checked per act, per order and per shift, so ten small voids cannot stand in for one large one ([P] W5 §4). **RS29 Live where it matters.** Keys marked sensitive (money, period, people, export, group) are read from the live tables at commit; the copy in the token only draws screens ([P] W5 §9 rule 2; GE T26). **RS30 A command-centre user (E2)** is an ordinary person whose assignment has a scope wider than one Branch. Creating one (`group:user:create`) needs a creator whose own scope and rights cover it, and a second person. The 22 group keys are in W5 §3.22; the views they open are in document 03 ([P] W5 §3.22; W4 §14).

### 6. "Who can…?" and "where this right came from"
**Who can…?** Type or pick an act ("refund a past day"). The answer lists the people who can, at which Branch, with which limit, by which route (role, extra, stand-in) and until when. Its second view, **Review**, lists every extra, timed right and stand-in older than 90 days for a keep-or-remove decision, once a quarter. **Where it came from** is the chip of RS25 on every right, on the person's own Me screen as well. No product read for this set shows either ([P] W5 §2, §12).

### 7. Past days and the three kinds of late entry (V3-10)
Neither Toast nor Simphony lets a manager move a sale to another day. Simphony separates Reopen (items) from Adjust (tip, payment, covers) on a closed bill, allows both for 7 days and has separate privileges for earlier business days; Toast sets a restricted period after which a bill can only be refunded ([V] W1 §1.3, §1.4). The PMS dates payments back "soft, with a trail": a new flagged record, a reason, a second audit line, a nightly alert ([V] D2 §6.3). V3-10 names five states; W5's six are the same list with Locked in two strengths. The two tables are [P] from W5 §5.2 and GG §2 rows 12 to 15. **V3-37:** this document owns the one list of what must be true to close a day. The list is not written yet: it is the first step of P3, drawn from document 02 (OM-26), scenario 7 and RS53 here, document 05 (RB17 and scenario 16), document 08 (EG-7, EG-29 and scenario 27) and document 09 (G.4 row 19 and "Needs sorting"). The accountant's tax lock of document 05 is a flag on a Locked month, not another state.

| State | How a day gets there | Who moves it | Who may write into it | What a write takes |
|---|---|---|---|---|
| Open | By itself at the Branch's cut-off hour (default 04:00, V3-5) if the day before is Closed and the Business is not suspended; else `day:open` | System; supervisor, manager, Owner | Anyone with the normal right | Nothing extra |
| Closing | `day:close:run` is started; loose ends are listed | Manager, Owner; a supervisor asks | The people clearing loose ends | Force-close (`day:close:force`) needs a second person and records the state of every gate (GG §2 row 14) |
| Closed | Loose ends cleared; report version 1 is made and sealed | System | Holders of `period:closed-day:post` or `:correct`, inside their days-back limit; accepted late entries | Second person, reason; a new report version; version 1 never changes |
| Signed | A person who did not close the day signs it (`day:report:sign`) | Accountant, manager, Owner | Nobody directly; a correction is posted today and points at the old day | `period:day:reopen`: second person, reason; manager 1 day back, accountant 3 |
| Locked, month | `period:month:lock`, after the late-entries list is signed | Accountant, manager, Owner | Nobody | `period:month:unlock` or a timed `period:exception:grant`: second person, written reason, 24 hours at most |
| Locked, year | `period:hard-lock:set`, Owner and accountant together | Owner with accountant | Nobody, ever | Nothing. Corrections go into the current year |

| Kind | What it is | Allowed for | Its right | What every report shows |
|---|---|---|---|---|
| Late entry | Recorded after its business day closed; nobody chose the date (an offline device coming back) | Anything a device rang in that day | `period:offline:accept-late`: one person inside the hours limit, a second beyond it | Filed under the day it was rung in. The day's header reads "As closed UGX x · Now UGX y · 3 late entries"; any range report carries a "Late entries" line |
| Back-dated entry | A person chose an earlier date | Deliveries, counts, waste, transfers, invoices, expenses, clock times. Never a sale or a payment | `period:backdate:stock`, `period:backdate:purchase`, `shift:time:edit`, each with a days-back limit; second person above it | A "dated back" mark with both dates on the row; stock is recalculated forward and counts in between are re-compared; counted per person per month |
| Adjustment | A correction to something already in a closed day: a reversal and a new entry, both pointing at the original | Sales, payments, stock, cash | `period:closed-day:post`, `period:closed-day:correct`, `refund:past-day`; always a second person | Closed day: a new version and a "changed after close" chip. Signed or Locked day: posted today on a separate "Prior-day adjustments" line, outside today's net sales before VAT (on screens the label is "net sales ex VAT") [P] |

- **RS31 A sale is never moved to another day.** A missed sale is rung today. The server, not the device, names the open business day. **RS32** Nothing is edited in place after close: a correction is a reversal and a new entry (R17).
- **RS33 Three clocks on every entry:** business date, recorded time (the server's, never editable), device time. A device clock more than 2 minutes off is flagged (GE T47; W5 said 5 minutes). **RS34** Every past-day entry stores its kind, the reason (from a list, plus free text), both people, the three clocks, the device and the Branch.
- **RS35 Days-back limits to start with** ([P] W5 §5.2; GG §2 row 41): supervisor 0; store keeper 2 days, stock only; manager 3 days for closed-day entries and 7 for stock; accountant 7 days for closed days and 31 for invoices and expenses; refunds 30 days; Owner none. A bill's items change within 7 days only, then refund only. A delivery is reversed the same business day; later it is a return. A Business may tighten any of them.
- **RS36 A day never closes by itself.** Left open one hour past its cut-off, it raises an alert; new sales still carry the new business day (GG §2 row 15).
- **RS37 The late-entries report** (`report:late-entries`) lists each entry: what, claimed date, recorded time, how late, who entered, who approved, reason, effect on the day. Signing it (`period:late-entries:sign`) is the check before a month is locked. An auditor's export shows both dates. OPEN (pass 3, GAPS G-94): nobody is told when days sit Closed and never Signed; where the manager closes and the accountant visits monthly only the Owner can sign, 30 days wait and the month cannot lock. Planner, before P3.
- **RS38 A fiscal receipt is issued when it is issued.** No EFRIS receipt is back-dated ([PK] W5 §5.2 rule 6; the tax adviser confirms, O3). The year lock follows the legal entity's financial year [P].

### 8. Sign-in, devices and revocation (V3-9)
**RS39 The PIN opens the floor, never the office** ([P] GE §3.1, §3.2). A PIN session carries floor rights only: orders, payments, kitchen, counts, approvals inside the person's limit. Pay, supplier pay details, exports, rights, period unlocks, group views and the command centre need the strong session. An Owner who signs in at a till with a PIN is a floor user for that session; the office acts wait for the strong sign-in. SMS codes are never the only second step for money roles: SIM swaps with insider help are documented in Uganda ([V] GE §0.1 item 9). Nimbus staff sign-in is in document 07.

| Who | Device | Sign-in | Step-up for sensitive acts | Session ends |
|---|---|---|---|---|
| Waiter, bartender, chef, cashier | Enrolled shared till or tablet | Pick your name, then a 4-digit PIN (6 allowed) | PIN typed in the last 60 seconds | Locks after 45 idle seconds and after Pay; ends at clock-out or 12 hours |
| Supervisor, store keeper (people who approve) | Shared till; own phone | 6-digit PIN at a till; passkey on own phone | Fresh PIN at the till; passkey on the phone | Same on tills; the phone locks after 5 idle minutes |
| Manager, accountant, anyone with money rights away from the floor | Own phone or laptop; a till for floor work | Passkey; authenticator app as second choice | Passkey in the last 5 minutes | 30 idle minutes; 12 hours at most |
| Owner; anyone in the command centre | Own phone or laptop | Passkey, with two registered (two devices, or one plus printed recovery codes) | Passkey in the last 5 minutes | 15 idle minutes; 12 hours at most |
| Auditor, Event organiser, other outside readers [P] | Own device | Passkey or authenticator app; a dated assignment | None: read only | 30 idle minutes; the assignment's end date |
| Outside systems | Server | Scoped key, stored hashed, with an expiry and a named owner | None | On expiry or revoke |

- **RS40 PIN rules** ([P] GE §2.2): pick the person first, then the PIN; no sign-in from a device the Branch did not enrol; 5 wrong tries lock that person on that device for 5 minutes and 10 in a day lock until a token reset; about 200 easy patterns are refused when a PIN is set; no forced change on a calendar; the pad shows dots only; the stored form needs a key held outside the database. A 4-digit PIN alone is not a credential: 10,000 values fall in at most 83 minutes if the database leaks ([V] and computed, GE §0.1 items 1 and 2).
- **RS41 Enrolling a device** ([P] GB §7.3, GE §3.4). (1) A manager or Owner in a strong session opens Devices, taps **Add device**, picks kind and station and names it; the screen shows a QR code and an 8-character code, single use, valid 10 minutes (V3-27). (2) The new device opens the Nimbus link and scans the code; it makes a key the browser cannot export and shows "Waiting for approval". (3) The manager sees "Bar tablet 2 wants to join" and taps **Approve**; only then does the device get a token. Enrolment needs internet once. Kinds: shared till, handheld, kitchen or bar screen, back office, personal phone, Owner's phone. An enrolment outside opening hours alerts the Owner. **RS42 The lease:** an enrolled device holds a signed copy of today's rights and, working alone, trusts it until the business day's end plus 6 hours (V3-27; GE §3.4 proposed the day's end or 12 hours after the last contact; GG §2 row 38). A "long outage" setting for shutdowns of several days is off by default and is the Owner's decision. A device silent for 14 days is stale; after 90 days it is enrolled again.
- **RS43 A lost device** ([P] GB §7.5). Devices → the device → **Lost or stolen** → reason → confirm with a PIN, by a manager or Owner, or a supervisor on asking. Its key is refused at once. What it sends later lands in a "from a revoked device" list, accepted line by line. Alone and unreachable it still limits itself: sign-in only for people who used it today; no voids, discounts, refunds, drawer opens or approvals; 20 wrong PINs wipe its cache; nothing after the lease ends. **Retire** wipes its keys.
- **RS44 Revocation in seconds** ([P] GE §3.6; the PMS bumps `User.permissionsVersion` the same way, [V] D2 §6.2). A session version per person and per device is checked on every request. Suspend, offboard, "sign out everywhere", device revoke and credential reset bump it and close live streams; the target is under 5 seconds. Refresh tokens rotate and a reused one ends the whole family. Everyone has **My devices** with one-tap sign-out.

| Lost credential | The way back [P] GE §3.5 |
|---|---|
| Floor staff forgot a PIN, with or without a phone of their own | Someone above taps Reset. A single-use token (10 minutes) goes to the person's phone, or opens "Set your new PIN" for that person on one enrolled till. The old PIN and all sessions die; the person and the manager on duty are told. Whoever triggered it cannot approve for, or be approved by, that person for 24 hours |
| Manager or accountant lost a phone | The second passkey or a recovery code. With neither: the Owner sends a token; floor rights return at once, money rights after 24 hours |
| Owner lost a phone | The second passkey, a recovery code, or the second Owner |
| The only Owner lost everything | Nimbus staff: a call back to a number on file for more than 30 days, the named recovery contact and documents; two Nimbus people approve; 24-hour wait; notices to every contact. The console only ever sends a reset link |
| A phone number changes | Needs the strong session; the old number is told; no recovery link to the new number for 24 hours |

### 9. Approvals (V3-12)
One engine and one record for every approval: the built `ApprovalRequest`, called an **ask** on screen (GG §2 row 11). Document 05 owns the chains and bands for Requests; this part owns the rules every channel obeys.

| Rule | What it says | Source |
|---|---|---|
| RS45 The approver's own phone first | An ask goes to the people who can approve it, on their phone (`approval:give:remote`): who asks, what, how much, why, how long it has waited, the order behind it. Approve or Decline; a decline needs a reason | [P] W5 §6 screen 8 |
| RS46 PIN on the asker's screen, small acts only; RS47 "Was this you?" | Allowed for till acts whose second-person rule is "over" and whose amount is inside the approver's own limit. Every "always" act and every back-office kind goes to the phone. The approver must be on shift and active at that Branch in the last 10 minutes. Every approval appears in the approver's Me feed within 5 seconds; one tap on No freezes their approvals and tells the manager | [P]; GE T15, §8 row 2 |
| RS48 One ask, one answer | An approval is bound to one ask, its version and its amount, and is used once. The first decision wins. Any edit after approval cancels it and asks again | [P] GE T34, T40; GB §3.4 |
| RS49 Nobody approves their own ask | Asker and approver are compared by person on the server on every channel (till PIN, app, link), in any role and through any stand-in. An alert fires when the same pair repeat within seconds; the Owner may mark two people as related, and they cannot approve each other above the small band (Band A in document 05) | [P] GE T33, §8 row 7; LoanDisk says the same [V] W5 §1.2 no. 11 |
| RS50 Silence never approves | A till ask climbs to the next level after 3 minutes (`approvalClimbMinutes`); document asks follow document 05. After 7 days an ask expires | D1 §5.4; GG §2 row 40; GE T41 |
| RS51 A link only finds the ask; RS52 step-up | Opening a link changes nothing and shows nothing before sign-in; the named approver signs in on their own device; a link lives 48 hours (V3-11). Sensitive approvals need a fresh PIN (60 seconds) at a till or a fresh passkey (5 minutes) elsewhere; an approval from a device never seen before sends a notice to the person's other contacts | [P] GE T22, T35, T36, T38 |
| RS53 Offline | Through the venue hub (P11) the hub checks the PIN, and an ask sent to a phone outside falls back to a PIN on the spot after 3 minutes. On a device working alone, anything that needs a second person is blocked. One Owner setting, off by default, lets a supervisor who signed in on that device today approve small acts alone: at most 10 per device per outage, each marked "done, waiting for sign-off" and confirmed by a manager after sync, or it becomes an exception. A shift cannot close with one open | V3-26; GB §8; GE T42, T45; GG §2 row 11 |

### 10. Records and states
| Record | Fields (names only) |
|---|---|
| Right (catalogue row) | key, today_key, mark, area, kind, limit_type, second_person, sensitive, strong_session, offline, parked, since |
| Role; role right | business, name, level, copied_from, group_template, status; role, key, limit_values |
| Assignment (built `Membership`, extended); login rule | person, role, scope_kind, scope_id, valid_from, valid_to; person_or_role, days, hours, devices, areas |
| Person grant | person, branch, key, add_or_remove, limit, from, until, giver, reason, came_from_grant, may_pass_on, status |
| Stand-in | covered_person, stand_in, from, until, areas_left_out, accepted_at, ended_by |
| Ask (built `ApprovalRequest`, extended) | asker, key, record, record_version, amount, reason, state, approver, channel, climbs_at, done_alone |
| Rights change log (append-only) | who, for_whom, what, before, after, why, second_person, device, branch |
| Business day; period lock; past-day mark | branch, date, state, report_versions, signed_by; locked_through, hard_locked_through, exceptions; kind (late, back-dated, adjustment), business_date, recorded_at, device_time, reason, entered_by, approved_by, points_at |
| Device (built, extended); session; authenticator; reset token | As GB §7.1 and GE §10: kind, public_key, enrolled_by, lease_end, state; strength, version, last_step_up; type, added, last_used; hash, person, expires, used_on_device |

States, with who moves each ([P] W5 §9; devices GB §7.2). **Person grant:** proposed (giver) → active (second person, or at once) → ending soon, 24 hours (timer) → ended (timer), removed (anyone above who holds it) or under review (RS19). **Ask:** waiting → approved or declined (approver), withdrawn (asker), climbed (timer), expired (timer, 7 days). **Stand-in:** offered → accepted (the stand-in) → running → ended (date, or the covered person signs in and confirms). **Device:** pending → active ↔ suspended (manager); stale after 14 days silent (system); revoked or retired. "Silent" (2 minutes without a heartbeat in service hours) is a health signal, not a state (document 09, G.2). **Business day:** the table in part 7.

### 11. Screens
House rules apply. On a phone each is one column; on a laptop the list and the detail sit side by side. Tap paths are [P] and count from the Owner's or manager's home (bar under V3-30: Today · Sections · Reports · Alerts · More; Branches replaces Sections from the second branch). Screens 1 to 11 are W5 §6; 12 and 13 are GE §10 and GB §11.4.

| No. | Screen | Who | What is on it | The one filled button | Tap path |
|---|---|---|---|---|---|
| 1 | People | Owner, manager; a supervisor sees own team | Search; chips for Branch, role, status, "has extras", "has timed rights"; each row has name, role, on-shift dot, count of extras, a clock when something ends within 24 hours | Add a person | More → People (2) |
| 2 | One person | Owner, manager | Role chips per Branch; views Access ("12 of 24" per area, a source chip on every right), Limits, Activity. A More menu: send reset token, end all sessions, suspend, set a stand-in, mirror, view as | Give a right | More → People → the person (3) |
| 3 | Give a right (sheet) | Anyone holding `perm:person:grant` | Pick the right (only what the giver holds and may pass on); the limit (capped at the giver's); until; the reason. One line says "Waits for a second person" or "Starts now" | Give | From screen 2 (4); from an ask on Approvals (2) |
| 4 | Role editor | Owner, manager | Search by plain words or code; areas with a three-state tick; one row per right with meaning, small code, switch, limit field, "2 people" mark. Rights the editor lacks are disabled: "You do not hold this" | Save changes (opens a summary) | More → People → Roles → a role (4, a rare task). Laptop first |
| 5 | Compare, and the role-by-right grid | Owner, manager, accountant | Two people or two roles: only the first has, only the second has, both with different limits. The full grid of roles by rights, with a count per role and a spreadsheet download (LoanDisk's "Permissions Comparison") | Make them match (opens Mirror) | More → People → Compare (3). On a phone the grid shows one role at a time |
| 6 | View as | Owner, manager, for people below them | A banner: "Viewing as [name], Supervisor, Tapas Kololo. Read only." The person's own home, each button saying what would happen. Start and end are logged | Stop viewing | From screen 2, More menu (5, a rare task) |
| 7 | Who can…? | Owner, manager | Part 6, with the Review view | Start a review | More → People → Who can…? (3) |
| 8 | Rights changes | Owner, manager, accountant | Newest first: who changed what for whom, old and new value, reason, second person, device, Branch. Filters include "owner acted alone" and "under review". Nothing can be edited | None; Export is an outline button | More → People → Changes (3) |
| 9 | Cover and timed rights | Owner, manager | A calendar strip of leave and stand-ins; every timed right with countdown, giver and reason; "Under review" items on top | Set a stand-in | More → People → Cover (3) |
| 10 | Approvals | Everyone who can approve; askers see My asks | Waiting for me (cards) and My asks. An ask the viewer made never shows under Waiting for me | Approve (on the open card) | Supervisor: Approvals on the bar (1). Others: the notification (1) or Today → Needs you (2) |
| 11 | Days and locks | Accountant, manager, Owner | The last 35 business days as a strip: open, closed, signed, locked. A day opens its report versions and late entries. Month and year locks with who set them; live exceptions with countdowns; Late arrivals waiting | Lock the month | More → Days (2) |
| 12 | Devices and security | Owner, manager | One row per device: name, kind, who is signed in, the worst signal in words ("12 not sent"); Lost or stolen; Retire. For the Owner: who has which sign-in strength, login rules, lock-outs today, the second Owner or recovery contact | Add device | More → Settings → Devices (3) |
| 13 | Me | Everyone | My rights (with sources and countdowns), My devices, My approvals ("was this you?") | Sign out everywhere (on My devices) | Me (1) → the item (2) |

Every screen needs five states: empty ("No extras. Everyone has exactly their role."), loading, offline (read only; rights cannot be changed offline), no-right (a plain reason and who to ask), waiting for a second person. Words: "right", not "permission key"; "ask"; "stand-in"; the code is shown small, for support calls. **Keys this document adds:** the people-and-rights area (29), back-dating and closed periods (12 after V3-10), shifts and day close (9) and the device keys, all in W5 §3.12, §3.13, §3.16 and §3.20, plus `pos:labour:cost-total:read` (GA §11.5). No key yet says who may switch training mode on (OPEN: document 02, scenario 35; GAPS G-77). **Measures it asks the registry (document 02) to hold, ids set there [P]:** asks made, approved, declined and median wait; entries marked "owner acted alone"; late entries, back-dated entries and adjustments (count and UGX, per day and per person per month); extras and timed rights live; lock-outs today.

### 12. Who is told
On screen and by email now; push arrives with P5 (GG §2 row 52). Nothing in a message approves, or shows amounts before sign-in. This binds the message matrix of document 05 (Design 5) and the morning message of document 02 (OM-17): a push or an email names the event and a count, never an amount, because anyone holding the phone can read a locked screen (pass 3, GAPS G-92).

| When | Who is told | Where |
|---|---|---|
| An ask is waiting or has climbed; an approval was made in your name | The people who can approve it; the asker ("now with the manager"); the approver | Approvals; Needs you; Me → My approvals, within 5 seconds |
| A right was given, removed, is ending in 24 hours, or is under review | The person ("Your rights changed"); the giver; the manager for under-review items | Me; Cover and timed rights |
| A grant between people of the same level; an entry marked "owner acted alone"; a limit change followed by a large act within 24 hours; an update added rights | The Owner | Weekly digest; Rights changes; the "New rights" list on People |
| Someone tried to change their own rights; 5 wrong PINs; a reset was triggered | The Owner; the manager on duty; the person, for a reset | Alerts |
| A device was enrolled, enrolled out of hours, revoked or went stale | The Owner; the manager | Alerts; Devices |
| Late entries are waiting; a closed or signed day changed; back-dated entries per person are rising month on month | The accountant who signs; the Owner, as a count in the morning message | Days and locks; Needs you; Alerts |

### 13. LoanDisk, seen signed in (O13, done 26 Dec 2026)
The scan was made in the lender's live account, read only; the full account is `research/L1_loandisk_first_hand.md`. It replaces the second-hand notes in W5 §1 and D3 §1.7 wherever they differ.

| What LoanDisk does | Mark | What Nimbus does |
|---|---|---|
| **571** yes/no rights in 22 modules, named as plain acts, with View, Add, Edit, Delete and Approve apart and one right for each report. A third of them (191) are set-up lists | [V] L1 | Keys in 22 areas, plain meaning first; one key for each set-up area, not three |
| A role is made, edited, copied and deleted. Under the list: rights granted and denied per role, then one grid of every right against every role | [V] L1 | Templates the Business owns; `role:copy`; screen 5. Mirror of a person is ours: LoanDisk has none |
| One role per person, with branches ticked per person | [V] L1 | One role per shift per Branch; assignments with scope and dates |
| Back-dating and post-dating: two yes/no switches **on each person for each of 15 kinds of record**. "Restrict backdating" stops adding a back-dated record and editing a past one | [V] L1 | The days model (part 7) decides; `period:backdate:*` keys go by kind of record, with a days limit per person. **Post-dating joins them**: off for everyone below manager, except bookings and bills with a due date [P] |
| "Restrict add/edit for approval" on the person, for each of 10 kinds of entry; the entry waits as a draft for a holder of that kind's Approve right | [V] L1 | **RS54** [P]: "Hold this person's entries for approval", by kind (expenses, waste, counts, transfers, purchases, till pay-outs), with an end date. For a new storekeeper or a person under review. A sale is never held |
| Limits on signing in, on the person: days, hours, address, country, forced two-factor, sign out when idle; one button gives the same limits to others | [V] L1 | Login rules; the sign-in ladder; tied to the rota when it exists; "same limits for…" copied |
| A person may be allowed to see only records in chosen states | [V] L1 | Scope by Section and by own records; by state only for the audit list [P] |
| "Not an employee" for an owner, outside accountant or contractor | [V] L1 | The same tick; keeps them out of the staff-cost number |
| A lock date with its own password; the right "Bypass Accounting Lock Date" | [V] L1 | Month lock, `period:month:unlock`, timed exception. No shared password: a second person and the strong step replace it [P] |
| One audit list: time, branch, person, category, message; search and export | [V] L1 | Rights changes, and the audit timeline of a person, a table or a bottle |

Not found in LoanDisk, and ours by design: the grant ceiling, levels, timed rights, stand-ins, "Who can…?". Anyone there who may edit roles can give anything. The account seen has 20 roles, three of them kinds of administrator and one named after a person: roles drift when differences between people have nowhere else to live, which is why ours sit on the person as a difference from the template.

Still unseen: the Set Permissions page itself, what an approver sees, and what a person without a right sees. None of them blocks P3.

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Right (catalogue row) | The map file, in a release | Catalogue table, seeded from the file | Guards, role editor, "Who can…?", "New rights" list | Role editor; One person; Me | Keys per role; unused keys in the two-way test | Owner, on a new right | All see their own; `role:view` to see all | A new release of the file | Marked retired; never deleted |
| Role and assignment | Role editor or a copy; Add a person; a change of role or Branch | Role and role-right tables per Business; `Membership`, extended | Every holder's rights at once; session version; shift role choice | People; One person; the grid | Holders per role; people per Branch | Holders ("Your rights changed"); the receiving manager on a move | `role:edit` within own rights, second person for sensitive rows; `people:role:assign` below own level | A further edit or an end-dated assignment; both in the rights change log | Role retired when nobody holds it; assignment ends by date, suspend or offboard |
| Person grant and stand-in | Give a right; Mirror; Cover | Grant and stand-in tables | Live rights; Limits view; source chips; both names on entries | One person; Cover; Me | Extras and timed rights per person; days covered | Person; giver; both stand-in parties; Owner for same-level grants | Giver within RS13 to RS17; someone above both for a stand-in | Removed or given again; never edited | Ends by timer or date; removed; under review |
| Ask | Any act that answers "ask" | `ApprovalRequest` | The waiting act; pair alerts; approver scores (V3-24) | Approvals; Needs you; the record's timeline | `report:approvals` | Approvers; asker | Holders of the right, never the asker | Decline and ask again; an edit cancels | Approved, declined, withdrawn, expired |
| Business day and locks | `day:open` or the cut-off hour | Day table, per Branch | Which entries may post; "final" on dashboards; Provisional on group totals (V3-17) | Days and locks; every report header | Days closed, signed, locked | Accountant; Owner | Part 7 | Reopen, unlock or exception; all logged | Year lock; never deleted |
| Past-day entry | Late sync; a chosen date; a correction | On the fact itself, as a mark and a link | Day report version; stock recalculated; "changed after close" | The day; late-entries report; range reports | Per day and per person per month | Signer; Owner | The rights in part 7 | A further reversal | Never; it is the trail |
| Device and session | Enrolment; sign-in | Device and session tables | What may be done offline; whether a PIN is accepted | Devices; My devices | Devices per Branch; lock-outs | Owner; manager | `devices:write`; own sessions | Enrol again; a new session | Revoked, retired, stale, timed out |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | A manager gives himself a wider right, or gives a friend one he lacks, such as seeing pay | Both blocked (RS15, RS13); the tick is disabled with the reason; the attempt is logged and the Owner is told |
| 2 | Two managers widen each other's limits in turn | Neither passes their own limit (RS14); a third person confirms (RS17); it appears in the Owner's weekly digest |
| 3 | A supervisor waits tables on Tuesdays | Picks the role at shift start (RS24); holds waiter rights only; approves none of her own asks in any role |
| 4 | The person who must approve has left the building, or has left the company | The ask climbs after 3 minutes and never approves itself (RS50). Offboarding cannot finish until waiting asks are re-routed and open tills, tables, rights they gave (RS19), stand-in duties, scheduled reports and outside keys are handed on; what they approved in the last 24 hours is listed for the Owner (W5 §7 row 5; GE §8 row 1) |
| 5 | Rights change, or a timed right runs out, in the middle of an act, or while the device is offline | Checked at commit; the person sees "Your rights changed"; the act becomes an ask. Offline, the device's copy carries the end time and refuses after it; the server checks again at sync [P] |
| 6 | An offline device comes back after a right was withdrawn or its user suspended | It worked from the lease (RS42), everyday acts only. At sync each act is checked against the rights at its recorded time; what came after the withdrawal is flagged for the manager; the sale stands as charged (GB §8) |
| 7 | The day is closed while an offline till still holds sales | Close is blocked while an enrolled till is not in step, unless "Close with devices missing" is used with a reason. Sales that arrive wait in Late arrivals, are filed under their own day and make a new report version (RS31) |
| 8 | Late sales arrive for a Signed day | Accepted only with a second person; the signer is told and signs the new version [P]. For a Locked month it needs a timed exception. For a hard-locked year: OPEN, tax adviser and Owner; default is to hold them in Late arrivals |
| 9 | Someone wants to enter a sale on yesterday, or sets a till's clock back to do it | Not possible (RS31): ring it today; if it must show against the old day it is an adjustment. The server names the day and the drift is flagged (RS33) |
| 10 | Nobody closes the day | RS36 is the one rule: the day never closes by itself, and new sales carry the new business day by stamp (V3-5). The new day's record does not open by itself while the day before is not Closed (the Open row of part 7): the first supervisor, manager or Owner to sign in opens it with `day:open` and sees "Yesterday is not closed". OPEN (pass 3, GAPS G-82): force-close needs a second person, and at 05:00 a venue with one manager has nobody who can be that person; the Owner is asleep and pushes are quiet, so the day stays open. Owner decides, before P3 |
| 11 | The manager goes on leave for two weeks | A stand-in with dates (RS21). A stand-in from another Branch needs a setter whose scope covers both [P] |
| 12 | One person holds different roles at two Branches | The device's Branch decides (RS24). Asks from another Branch need `group:approvals:answer`; a test for a manager of two Branches is in the gates (W4 §14) |
| 13 | The cashier goes home sick at 8 pm and the manager is off | The supervisor asks to cover the till; the manager or Owner gives a timed right from their phone, to the end of the business day. The supervisor then cannot sign off that till's difference. If nobody above can be reached: OPEN, Owner decides (RS-O4); default is that payment waits |
| 14 | The whole floor walks out mid-shift | The Owner or manager signs in on their own phone: open tables move to "Unassigned", tills are counted by someone else, asks wait and never approve themselves |
| 15 | Half the staff have no email and share a phone | The reset or invitation token is spent on an enrolled till in front of the person (RS9) |
| 16 | A waiter learns the supervisor's PIN; or locks her out on purpose before a rush | RS46 and RS47. The lock is per person per device: she still signs in on her own phone, and the manager is told (GE T16) |
| 17 | The only Owner loses phone and codes; or the Owner's SIM is swapped | The recovery table in part 8. SMS is never a factor for money roles, so a swapped SIM opens nothing |
| 18 | A tablet walks out of the bar at 23:00, or is sent for repair still enrolled | RS43. If nobody acts, the lease dies 6 hours after the business day ends (V3-27) and the device goes stale in 14 days |
| 19 | A manager enrols a private phone as a "till" to approve by PIN from home | Devices have a kind; PIN approval counts only on shared tills in the Branch or the approver's own phone; the Owner sees every enrolment (GE T23) |
| 20 | A new manager arrives with his own team: fifteen leave and fifteen join in a week | Offboard each with the hand-on list; new people start from templates or a mirror (RS22); a Review is due after 7 days [P] |
| 21 | The same person is rehired after a year | The old person record is brought back with its history; old PIN, extras and limits stay dead; rights start from the template; a new token is sent [P] |
| 22 | One person works for two unrelated Businesses; an outside accountant serves five | One user per Business, with separate credentials and no switch without a fresh sign-in; nothing links them (GE §8 row 21) |
| 23 | A bank wants 12 months of certified sales; a silent partner may see profit only | The Auditor template with a dated assignment; for the partner a Business-owned role with the profit view, at a level staff cannot list (RS12) [P]. OPEN (pass 3, GAPS G-93): the Owner's passkey step-up is the phone's own unlock, so whoever knows it (a spouse, a driver, an assistant) holds the six owner-only acts and "owner acted alone" cannot tell them apart; and a standing view-only role for family does not exist (the Auditor is always dated; the view-only Partner is P9). Owner decides, before P3 |
| 24 | A supervisor is found to have approved every void for one waiter for six months | The pair report shows it. The Owner removes `approval:give` from her (RS18). Closed months are not reopened; findings are notes on the entries; any money correction is an adjustment today. Charging staff stays off (O14) |
| 25 | A limit is raised before a large void and lowered after; or a large discount is split into many small ones | Limit changes are sensitive (RS17) and a report lists acts within 24 hours of one. Crossing the shift or order total needs a second person (RS28) |
| 26 | A supplier's or a staff member's pay number is changed and a payment follows | The change needs a second person; the first payment to new details waits 24 hours; the Owner is told (W5 §7 row 27) |
| 27 | A manager downloads the guest list before resigning; later he still has emailed links | `export:customers` always needs a second person, has a row limit and stamps the file with name and time; pay and guest screens carry "Viewed by [name], 21:42" (GE §8 row 10). His sessions died at offboarding (RS44) and a link opens nothing without sign-in (RS51) |
| 28 | The giver of a right loses it; or a role people still hold is retired | RS19; retiring is blocked until each holder has another role |
| 29 | Two Owners fall out and each tries to remove the other | Neither can alone (RS10). Both keep read access, money acts need both, every export is logged to both (GE §8 row 13) |
| 30 | The 11 fixed roles become Business-owned while Businesses are live | The map drives it: each Business gets copies with the same holders; roll-back points `Membership` at the shipped roles again; rehearsed first on staging with demo data, then on a copy of the pilot's data kept inside the production boundary under the same access rules and deleted after, because no copy of production data leaves production (document 07, NC-26) [P] |
| 31 | The group changes a role template that a Branch adjusted locally | P9: local removals stay; local additions stay only if the group still allows them; the Branch manager sees the difference first (W5 §7 row 15) |
| 32 | Friday 18:00 at the first venue: four rules lean on a person's shift, and no shift record exists before P6 | OPEN (pass 3, GAPS G-84): the per-shift limit (RS28), the role chosen at shift start (RS24), "on shift" for a PIN approval (RS46) and "a shift cannot close" (RS53) all need a shift; the clock arrives with labour-lite in P6 (document 05, Design 11) and the first venue starts at labour level 0. What stands in for a shift in P3 is not ruled. Planner, before P3 |

## Build steps
Order follows `10_MILESTONES_AND_PROMPTS.md`. Steps 2 to 11 are P3: 12 prompts, and document 02 adds 1 for the Day report, which makes 13, inside the plan's 13 to 15. FV marks the first venue's cut, which the plan now gives as 11: steps 2, 3, 4, 6, 7, 8 and 9 (8 prompts), the Day report of document 02 (1), the screens needed to run it (1 of step 10's 2) and the review (step 11). The first act of P3 is to write the one day-close gate list (V3-37, part 7), inside step 9's count. OPEN (pass 3, GAPS G-81): the plan gives the stronger sign-in to the Owner and to any manager with money rights; the accountant, who imports the wallet statement on a laptop (an office act under RS39), is not named in the cut. V3-29 ruled the two this document asked for: live rights checks (step 6) and device enrolment (step 8) are in the first venue's cut, so no live floor runs on rights 15 minutes old or a PIN from any device; the device key, heartbeat and enrolment code are built in P2 with the outbox (document 09).

| No. | Step | Phase | Prompts | Done when | The test that proves it |
|---|---|---|---|---|---|
| 1 | Rotate signing secrets; make the reset token travel to the person; decide holders for the 35 unseeded keys and remove the 13 that guard nothing | P0, P1 (K4) | In their counts | No route returns a reset token; seed and guards agree | Gate 21 red with the exposure switch on |
| 2 | The map file with all 328 rows plus the new ones; seed from it; the go, ask, no endpoint. FV | P3 | 1 | Every built key has a mark; every guard reads the catalogue | RS3 test red on a key added in code only |
| 3 | Roles owned by the Business; assignment with scope and dates; extras and removals; levels; ceilings; never to oneself; last Owner. FV | P3 | 1 | A manager can give a supervisor a right he holds and nothing else | Scenarios 1 and 28 as tests |
| 4 | Limits that add up; the second-person rule on the one approvals engine; asks on the approver's phone; no self-approval on any channel. FV | P3 | 1 | Ten small voids hit the shift limit | Scenario 25; gate 14 |
| 5 | Timed rights, stand-ins, mirror, under review, pass-on flag | P3 | 1 | A timed right ends by itself and cannot be passed on | Scenarios 5, 11 and 28 |
| 6 | Session version, live checks, step-up, refresh rotation. FV | P3 | 1 | A suspended person is refused within 5 seconds | Gates 12 and 13 |
| 7 | Passkey and authenticator sign-in; recovery; "the PIN opens the floor". FV for the Owner and for any manager with money rights (`10`) | P3 | 1 | An Owner signs in with a passkey; a PIN session cannot open pay | A PIN session on an office route: refused |
| 8 | Devices screen and the enrolment screen with approval, on the device key, heartbeat and enrolment built in P2 (V3-29; the same prompt as the P3 row of document 09); the rights lease; Lost or stolen; PIN rules (RS40). FV | P3 | 1 | A PIN from a device that was not enrolled is refused | Gates 10 and 11; a device alone past the business day's end plus 6 hours will not open |
| 9 | Days model: states, three clocks, the three kinds, report versions, late-entries report, locks. FV | P3 | 2 | A late sale makes version 2 and leaves version 1 unchanged | Scenarios 7 to 10 |
| 10 | The 13 screens, drawn first, then built on the kit. FV for the seven the cut needs (People, One person, Give a right, Approvals, Days and locks, Devices and security, Me): 1 of the 2 prompts | P3 | 2 | Each scores 20 of 24 with no zero (O16); tap paths walked | A tap-count walk on the built screens |
| 11 | Independent review of rights and sign-in by a reviewer who built nothing. FV | P3 | 1 | Every gate below seen red once | The review report |
| 12 | Wider scope kinds; group templates with local copies; command-centre users (RS30); one month lock for all Branches in scope | P9 | 1 to 2 of P9's count | A user with 2 of 3 Branches sees and approves only in those 2 | Gate 4 with a group grant |
| 13 | The hub checks PINs and asks when the internet is down | P11 | In P11's count | A void is approved through the hub with no internet | The outage drill |

## Checks and gates
Each must be seen red on its planted fault before it counts. Numbered gates are GE §6; the rest of its 25 belong to other phases: 2, 3, 5 and 6 to P2, 19 to P4, 20 to P6, 22 to P1, 24 and 25 to P10.

| Check | The planted fault that must turn it red |
|---|---|
| Gate 1 and RS3: every route carries a key or a reasoned "public" mark; file and code agree both ways | A new route with no key; a key added in code only |
| Standing rules, by script over the seed: Owner holds all; Manager holds none of the pay rows; the RS7 wall; no key shows a secret | `pos:hr:compensation:read` ticked on Manager; a supplier key on Supervisor |
| Ceilings, never to oneself, last Owner; a timed right ends by itself; a stand-in cannot pass on; a mirror drops what the copier lacks | A grant of a key the giver lacks; a raise of one's own limit; an expired grant still honoured |
| Limits add up | Ten voids of UGX 15,000 against a shift limit of UGX 100,000 all pass |
| Gates 14 and 15: no self-approval on any kind or channel; no GET or HEAD changes state, approval links included | A new approval kind without the check; an "approve by GET" link |
| Gates 12 and 13: a suspended person's token is refused within 5 seconds; a withdrawn money right fails at the next commit; sensitive routes refuse a session with no fresh step-up | The session-version check removed; the mark removed from the refund route |
| Gates 10 and 11, and devices: the sixth wrong PIN is refused unchecked; no PIN without a person or from a device that is not enrolled; a forged approval in an offline queue is refused at sync | The limit removed from one route; a bypass flag left on; an unsigned approval injected |
| Gates 7, 8, 21 and 23: no secret in any response, export or log; fields returned per role match an approved file; a Section with two paid people shows no total to a manager | A route that returns the raw user record; `salary` added to the staff list |
| Days: no route back-dates a sale; a write into a Signed day is refused; a late entry leaves version 1 unchanged; a clock set back 3 hours lands at server time | Each of the four planted in turn |
| Gates 17 and 18: audit and the rights change log are append-only and written with the act | One row altered; an audit call removed |
| Gate 4: two Branches, and a group grant of 2 of 3 | Scope removed from one service method |

## For the owner
| No. | Decision | Default if silent |
|---|---|---|
| O5, O6 | Six owner-only identity acts, and managers see one staff-cost total; Owners and money roles sign in with a passkey or an authenticator app | Yes to both (RS6, RS10, part 8) |
| O13 | LoanDisk scan | Done 26 Dec 2026; no longer a gate for P3 |
| O15 | Reword R14 so a supervisor may raise a cash market run a manager approves | Reword (RS7) |
| RS-O1 | Which acts a PIN on the asker's screen may approve | "Over" acts inside the approver's own limit; every "always" act goes to the phone (RS46) |
| RS-O2 | May a supervisor approve small acts on a device working alone in an outage | No (V3-26). If switched on: at most 10 per device per outage, each confirmed by a manager after sync (RS53). The same decision as O-09-4 in document 09 |
| RS-O3 | Six starting calls from W5 §3.23 | Supervisor pays small cash out to UGX 50,000: yes. Cashier charges a house account: ask each time. Accountant sees personal HR: yes. Store keeper sees stock value: yes. Chef sees item cost: no, head chef only. Supervisor takes payment: no |
| RS-O4 | Cover when the cashier leaves and nobody above can be reached | Payment waits; no right starts itself |
| RS-O5 | Two Owners, or one Owner and a named recovery contact, before go-live | Required |
| RS-O6 | Starting days-back limits (RS35) and the lengths for timed rights, stand-ins and reviews (RS20, part 6) | As written |

## Still unverified
- In LoanDisk: the Set Permissions page, an approver's view, and what a narrow user sees. The rest was seen first-hand (L1).
- The 394-row catalogue was written without the repository and has never been laid against the 328 built keys; only about 30 built keys are quoted in the research.
- The code under sign-in: PIN hashing, PIN alone or name plus PIN, token storage, rate limits, whether the built approvals engine blocks self-approval on every route, whether an audit row can be lost after a sale (GE §11).
- Passkeys on the low-cost Android phones Kampala managers carry ([PK] GE §3.3): test on real handsets before making them compulsory. EFRIS treatment of an adjusted or late sale ([PK] W5 §5.2 rule 6).
- Toast and Simphony facts come from their public help pages, read through a fetch tool; counts can be off by a few (W1 §0). Simphony's full privilege list was not seen.
- The tap paths, the small band of RS46 and the starting limits are proposals; no member of staff has tried them.
