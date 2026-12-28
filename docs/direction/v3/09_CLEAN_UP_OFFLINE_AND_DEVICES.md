# 09 · Landing what exists, the deep clean, the UI scope, offline and devices

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Direction v3, written 26 Dec 2026. Nothing here was built or run. Read `00_DIRECTION.md` first. Rules are numbered 09-1 onward. Marks: [V] seen · [2H] second-hand · [PK] from memory · [P] our proposal · UNKNOWN.

## In short
1. Land what exists first (phase P0: 5 to 6 sessions, which `10` counts as 10 to 12 prompts of normal size because T14 and T15 are long runs): correct the three unrun prompts T14, T15 and RF, run them, merge t11 to t15 into `rebuild/main`, rotate the leaked signing secrets, close the reset-token leak.
2. The written clean-up plan must not run as written. Its twelve rows cover 14 modules. D1 shows that 10 of them must stay, and round 2 adds two more (rota and guest feedback); only two may go. The keep list, with the reason for each, is in A.2.
3. The deep clean is five chunks, K1 to K5 (phase P1). K1 and K2 run today on `rebuild/main` and take out about 770,000 of 1,105,972 lines. K3 to K5 wait for the merged tree. A session's cost at the door falls from about 52,000 tokens to about 3,000 [V and P, D1 §8].
4. Do not redo the whole UI (V3-22). Touch screens keep their structure; 29 screens under the mark are re-scored and fixed; of the 26,119 lines of old back-office pages, the 12,627 of accounting stay behind a flag, about 9,600 are rebuilt on the kit (seven manager pages and the email sign-in), three old floor routes are removed in K3 and the kit gallery stays (V3-32; C.2); the dashboard layer is new.
5. From the sister product copy 25 rules, each proven by a file. From the leaders take 30 features: 26 are placed in a phase in an easier form, 2 are later, 2 are never.
6. Offline (V3-20): an outbox on every device first (P2), against the replay guard the server already has; a venue hub before the third venue (P11). The outage drill is the gate for both.
7. Devices for a 60-table venue are priced at UGX 7.8 to 11.4 million without the hub and 8.8 to 12.4 million with it for the standard kit (one Epson, two plain printers); the pilot's own kit, with Epson at all three print points, is 8.5 to 12.3 million and 9.5 to 13.3 million with the hub, on list prices of 26 Dec 2026 [P sums of 2H and V prices, GB §6.3]; network gear and installation are not priced.

**Evidence.** D1 (code, junk register, K1 to K5, kit), D2 (sister product), W1 and W2 (leaders), GB (offline, hub, devices), GA §9 (modules to keep), GD §13.8 (feedback), GE §3 and threat T28 (secrets, reset tokens, enrolment), GC §2.5 (EFRIS offline), GG §2, §3, §4 and §7. The fifth-run folders come from the project note `claude/long-run-tracks-2026-11-26.md`.

## What Moses asked
| Id | His words, short | Answered in |
|---|---|---|
| B1 | "with a new skill set, we have to redesign the entire UI" | C: the UI scope ruling. The evidence says redo part, not all |
| B2 | "Scan the PMS, how we have built it… make sure there are certain standards" | D: five mechanisms, 25 rules, the method |
| B4 | "a deep clean and remove junk code… three or five prompts… we won't use a lot of tokens" | A (what must land first) and B (K1 to K5, size, token cost) |
| B5 | "the simplicity [of the] PMS… three [taps] away" | C.3 and D: a tap budget per task, tested by a walk |
| C1 | "the best POS systems, the features they have… open source… look at their codes" | E: the ranked 30 |
| C2 | "features that make them unique and we replicate them but make them so easy" | E: the column "easy form in Nimbus" |
| C3 | "I'll get access to [Simphony]… and the Samba POS… you scan them… Things documentation never reveals" | F: the visit checklist. The visits are not done (O13) |

## What exists today
| Thing | State | Where and evidence |
|---|---|---|
| Product code | Built, unmerged. t11 is 251 commits ahead of `rebuild/main`, t12 249, t13 118; t11 and t12 hold t8 to t10, t13 holds t9 only | [V D1 §0 item 3] |
| Fifth-run prompts T14, T15, RF | Half-built: written 2 Dec 2026, no branch; they name worktrees `~/Code/nimbus-t8`, `-t9`, `-t10`, which no longer exist | [V project note]; [2H `10_MILESTONES`] |
| Clean-up plan `docs/reviews/c1-cleanup-plan.md` (t13 only) | Half-built and wrong: measured against the old web folder; calls `tenancy` unreached while t12's owner screens call `GET /api/branches` | [V D1 §0 items 4, 5] |
| Repository size | 2,314 files, 1,105,972 lines, 55.3 MB on `rebuild/main`; product code and tests 228,659 lines. Ten newman dumps alone are 606,723 lines | [V D1 §1.1] |
| Web generations (t12) | 44,119 lines live, 26,119 reached only by old pages, 9,264 reached by nothing; 5,501 lines of loose scripts | [V D1 §2.4] |
| Kit and its guard | Built: `kit-tokens.css` (218 lines), 30 kit names, 9 laptop pieces, `pnpm check:ui`. No chart piece beyond a 17-line bar; no data colours | [V D1 §6] |
| Screen scores | Touch: 41 of 45 at 20 of 24 or more. Back office: 71 of 96; the other 25 were let through by decision D18 | [2H project note; D1 §7.2] |
| Server half of sync | Built: `keyed()` replay guard on 15 write routes, `IdempotencyKey`, `SyncJob`, `SyncConflict`, `POST /sync/replay`. No client ever calls it | [V GB §2] |
| Device register | Half-built: `Device`, `PrinterRoute`, routes under `/devices`, five `devices:*` keys. No screen; `lastSeenAt` is never written; no device key, version or revoke that reaches a device. Print queue (`PrintJob`, `BillPrint`, t13): the agent that prints does not exist | [V GB §0 item 1] |
| Device half of offline; hub; heartbeat; outage drill; screen inventory; `check:repo`; CI on `rebuild/main` | Missing: no service worker, no IndexedDB, no "Not connected" text on t11, t12 or t13 | [V GB §0 item 3; D1 §2.6]; [GG §1 row B1] |

## The design

### A. P0: land what exists, step by step
#### A.1 The order (09-1): one engines session, one screens session and one review at a time
| Step | What | Who | Done when |
|---|---|---|---|
| 1 | Tag `archive/pre-cleanup-2026-12` on `rebuild/main` | Planner, on Moses's word | The tag exists; nothing deleted is ever lost |
| 2 | K1 and K2 on `rebuild/main` (section B). No branch touches those paths | Two short sessions | Gates in B pass |
| 3 | Correct the three prompts (A.3) and write `docs/direction/keep-park-remove.md` from A.2 | Planner | Each prompt's preflight finds its folder, its branch heads and the register |
| 4 | RF: the second reader of T9, T13 and T11's money work. Reads only | Review session | Findings filed, each with a failing probe |
| 5 | T14: one screens branch from t11 + t12 + t13 (the trial merge showed two conflicts, in `.loadmaster.toml` and `design/screens/SCREENS-2.md`); requests, Team, printing and held orders on screen; every screen to 20 of 24; "A whole night at Tapas Downtown" | Screens session | The night passes; 0 screens under the mark; no waiver |
| 6 | T15 as amended: RF's findings fixed; T11's four API gaps, among them bookings in Kampala time; managers do not see payslip amounts; restore drill; the secrets and reset-token work of A.4. It removes no module | Engines session | Unit and e2e 0 failed in both orders |
| 7 | Merge t15 into t14; run the whole night again; then, on Moses's word, merge into `rebuild/main` and tag it | Planner and Moses | One tree; every suite green; gate for K3 to K5 is met |
| 8 | Moses rotates the secrets on every environment before any staging deploy (A.4) | Moses | A token signed with an old secret is refused |

#### A.2 What must NOT be removed (09-2). "Park" moves a module's code to the archive tag; its tables stay; nothing is ever dropped from the database
| Module (lines) | The C1 plan said | Now | Why it is needed |
|---|---|---|---|
| `tenancy` (856) | Remove, high risk | Keep | The owner's Branches screen calls it; about 32 e2e specs pass through `GET /api/me`; it is the Business → Branch spine (V3-2) [V D1 §3.2] |
| `franchise` (1,716), `franchise-analytics` (2,377) | Remove | Keep | Command centre: ranking, compare, transfers between branches, to be moved onto the stock ledger (V3-13). Phase P9 |
| `billing`, `billing-pesapal`, `ops-portal` (3,683) | Remove | Keep | Nimbus console: plans, who has paid, support sessions (V3-23). `checkPlanLimit` is called by onboarding and tenancy. Phase P10 |
| `alerts` (2,004) | Remove | Keep | The only email, digest and delivery tables in the product. Morning message (P5), notification matrix (P6) |
| `events` (2,172) | Remove | Keep | Event record, ticket classes, check-in (V3-19). Phase P8 |
| `documents`, `exports` (1,746) | Remove | Keep | Stored files: receipt photos for expenses, purchase-order attachments, data export. Phases P6, P10 |
| `workforce` (1,654) with `attendance` | Remove | Keep | Rota and attendance tables under labour-lite; leave and shift-swap pages are still linked from More [GA §9 item 2; D1 §2.4]. Phase P6 |
| `payroll` (1,542) | Deferred | Keep in place, no screen | Guarded pay rates; privacy probes call it to prove refusals. Nimbus does not run payroll [GA finding 3] |
| `feedback` (1,403) | Remove | Keep | Feedback by QR is in phase P8. D1 proposed parking it; GD reverses that [GD §13.8] |
| Ledger set: `accounting`, `ledger`, `accounts-payable`, `accounts-receivable`, `bank-rec`, `budget` (14,895) | Not listed; its 29 old screens were at risk in the web clean-up | Keep the API; park the 29 screens behind a flag | Hidden posting engine (V3-14); supplier ledger; statement matching for mobile money; house accounts. Phases P4, P6, P8 |
| `quick-sale` (1,444) and its three e2e files | Keep | Keep | The door and event-bar path (V3-19); `tills.service.ts:21` imports it; it is the replay pattern [V D1 §2.9] |
| `device-registry`, `reliability`, `controlplane`, `printing` | Keep | Keep | Device register, sync replay and conflicts, maintenance windows, print queue: all of V3-20. Rename `bg3-reliability` |
| `merchant-payments` (587), `public-commerce` and its payments (2,050) | Leave until confirmed | Keep, no screen | Pay prompt from the till (V3-15, P4); payment intents and booking holds for deposits and tickets (P8) |
| `hms-integration` (892); `staff-insights` (1,454) | Leave until confirmed; remove | Park. The hotel link only after Moses confirms no key is live | The hotel link joins the sister product and may have an outside caller. No screen calls staff insights; loss scoring is rebuilt on the measure registry (V3-24) |
| `unified-approvals` (1,141), old `reports` (4,459) | Remove; old reports not listed | Remove in K4 | Superseded by `approval-requests` and `report-book`. Five reports are ported first: event summary, event bookings, event check-ins, reservation deposits, no-shows [V D1 §3.2] |

#### A.3 Changes to the three prompts (09-3), from D1 and the project note; the prompt texts were not re-read
| Prompt | Change | Why |
|---|---|---|
| All three | Replace the folder line. Proposed: fresh worktrees `~/Code/nimbus-t14`, `-t15`, `-rf` made from the repository D1 audited (`nimbus-pos-event`); the preflight stops if the folder is missing or the branch heads are not `53d4bf6d` (t11), `96326de2` (t12), `a94ea307` (t13) [P]. Then the first act is to merge `rebuild/main` (with K1 and K2) into the new branch | The named folders were removed; the run then starts on a 200-line `CLAUDE.md`, not 2,694 lines |
| T15 phase 2 | Strike "remove what the C1 plan proves nothing reaches". New text: re-run the two reach scripts on the merged tree, fill the register, remove nothing; keep only the wording fixes (`README.md:5` "100% complete") | Reach can only be proved on the merged tree; removal is K4. D1 proposed that T15 itself remove two modules and park four |
| T15 phase 1 | Renumber the payslip ruling: "R27" already means "the menu keeps its tree" in `01-decisions.md` | Two rulings share one number [V D1 §7.1] |
| T15, new phase | The secrets and reset-token work of A.4; `lint` without `--fix`; CI triggers on `rebuild/main` and `t*/**` | [V D1 §2.6]; GE T28 |
| T14 | Add: build the screen inventory (C.3 step 1); no old page is put inside a new frame | D2 §4.7 |
| K2 (not a fifth-run prompt) | Never moves T14, T15, RF, `LOCAL-RUN.md`, `LONG-RUN-RULES.md`, `REBUILD.md` or `docs/direction/` | They are read at the start of each run |

**A.4 Secrets and the reset-token leak (09-4).** Ten committed dumps hold 57 to 214 `Authorization` headers each, and `_qa-logs` holds a login capture [V D1 §2.1]. Deleting files does not clean git history, so history is treated as burnt [GE T28].
1. Code (in T15): signing by key pair with a key id, so rotation is routine; production refuses to start with `NIMBUS_EXPOSE_RESET_TOKENS` on or with a sandbox payment key; no response returns an invitation or reset token; a secret scan runs over the change and over history.
2. Until the mailer exists (P2), a reset token is spent on a venue till in front of the person, who types the new PIN twice; it is never shown to the manager [GE §3.5].
3. Moses rotates: token and refresh signing secrets, PesaPal and any other provider keys, every password in `demo-data/DEMO_LOGIN_CREDENTIALS.md` and the Postman environment. Agents never open `.env*`.

### B. P1: the clean-up chunks K1 to K5
| Chunk | Scope: deleted or moved | Runs | Proof that nothing breaks | Lines removed |
|---|---|---|---|---|
| K1 Repository junk | 10 newman dumps, `_qa-logs`, `_to_delete`, `Front End`, the duplicate demo pack and zip, `seed_out2.txt`, `repo file tree.txt`, `apps/desktop`, `apps/mobile`, `packages/shared`, stray build files; the brand PDF moved out; `.gitignore` extended | Before the merge, today | `git grep` for each name finds 0 readers in code and config [V D1 §3.1]; install from a refreshed lockfile; typecheck, build, `verify:web`, default e2e 0 failed | About 639,000; 27 of 55 MB |
| K2 Documents and agent memory | A new `CLAUDE.md` of at most 200 lines; `.claude/CLAUDE.md`, `CODEX.md`, `AGENTS.md`, `PROGRESS.md` deleted; `README.md` and `ROADMAP.md` one page each; `ai/`, `postman/`, `docs/event`, five role UI packs, old guides and finished prompts to the archive tag; R22 and `06-roadmap.md` amended; 23 code comments that cite `ai/*.md` swept | Before the merge, after K1 | Only comments change in code: typecheck and build 0. A fresh session answers "how do I run the tests, and what may I never do?" from the new file alone | About 130,000; 10 MB |
| K3 Web | 78 unreachable files; `apps/web/scripts`; `/cashier/queue`, `/waiter/orders/*`, `/supervisor/orders` behind redirects; `components/ui` folded into the kit; e2e folders of screens that are gone; proof images out of git. Adds the screen inventory | After the merge | Import-graph script shows 0 unreachable; `tsc` and `next build` 0; `check:ui` green; every browser suite passes three runs; each old address redirects | 17,000 to 20,000 of source, 3,000 to 7,000 of old e2e; 100 to 190 MB of images |
| K4 API and rights | Remove and park per A.2; rename `bg3-reliability`; decide holders for the 35 unseeded keys so group, billing and console routes answer for the right role; bring the four quarantined specs back; drop `@types/multer` | After the merge | One commit per module; after each: typecheck, build, unit, default e2e 0 failed in both orders; a contract test shows no kept route lost a field; `t6-rights-matrix` passes | About 7,100 to 7,900 of source, 1,400 to 1,600 of e2e [P]. D1 proposed 11,000 to 14,600 before A.2 kept more |
| K5 Cheap to read | `schema.prisma` split by domain into about 12 files; one source for rights (fold `rights-rulings.ts` into the matrix); `demo-import.ts` and `demo-data/` retired for `demo-venue`; milestone tags stripped from about 1,040 comment lines; a 30-line `README.md` per main folder; `check:repo` added | After everything is merged | `prisma validate`, and `prisma migrate diff` shows an identical schema; e2e 0 failed; 0 unreachable | 12,000 now; up to 21,800 more as old pages are replaced (C) |

One session each, one commit per removal, gates after each (09-5). Deleted material goes to the archive tag first (09-6). No migration is edited and no table or column is dropped (the T15 rule, kept). **Target size (09-7).** Today 1,105,972 lines and 55 MB; without a clean-up the merged tree passes 4,000 files and 200 MB. After K1 to K4: about 240,000 lines of text and 25 MB of drawings [P; D1 §4.2 said 235,000 before A.2]. `check:repo` then fails any tracked file over 1 MB outside `design/`, any new root file and any unreachable web file. In the table, tokens are bytes divided by 4 and "after" is D1's estimate [V today, P after; D1 §8].

| What a session loads | Today (lines / tokens) | After (lines / tokens) |
|---|---|---|
| At the door: `CLAUDE.md` and `.claude/CLAUDE.md` | 2,694 / 52,000 | 200 / 3,000 |
| Finding the current rules | about 5,000 / 70,000 | 1,100 / 16,000 |
| Any database change | 8,080 / 84,000 | 900 to 1,500 / 9,000 to 15,000 |
| Rights | 12,450 / 105,000 | 700 / 8,000 |
| Reports and dashboards | 13,200 / 115,000 | 4,300 / 38,000 |
| A back-office screen | 18,700 / 187,000 | 5,400 / 54,000 |

### C. The UI scope ruling (decision V3-22)
**C.1 Evidence.** (1) The sister product redid its whole UI more than once (four UI passes are named: P5, P14, P16 and the 26 Nov teardown) at a cost of weeks; one screen was built three times because an old sheet was put in a new frame [V D2 §4.7]. (2) The POS touch screens were drawn first, measured and scored; R1 to R13 are settled [V D1 §7.1]. (3) What is weak is small and known: 4 touch and 25 back-office screens under the mark, and no chart piece. (4) The real debt is the old generation still in the tree. (5) Nothing is merged: a redesign now would be a fourth generation on an unmerged third [GG §7.2].

#### C.2 The ruling (09-8)
| Group | What | What happens | Phase |
|---|---|---|---|
| Kept | The structure of every touch screen (R1 to R13): lock, floor, the one order screen, payment, tills, kitchen and bar screens, bookings, store screens. The kit, its tokens and `check:ui` | Untouched. A change needs a new ruling in the CHANGES file | none |
| Re-scored and fixed | 4 touch screens (T11) and 25 back-office screens (T12, decision D18) under 20 of 24 | Scored again by a reader who built nothing; fixed, not redrawn; no waiver | P0 (T14) |
| Rebuilt on the kit | 26,119 lines of old pages: 7 manager leftovers (all orders, bookings list, report runs, general settings, leave, invitations, shift swaps; 9,132 lines), the email sign-in (460), and the 29 accounting pages (12,627). The accounting pages are not rebuilt one for one (V3-32): the books screens of P6 and the statement match of P4 replace what V3-14 keeps; the rest stays behind a flag | Drawn first, at both widths; never reframed; the old page is deleted in K5 when its replacement passes | P3 (people pages, sign-in), P4, P5, P6 |
| New | The dashboard layer (chart wrapper, tiles, drill panel, range control, data colours); the screens of documents 02 to 08; the offline and device screens of section H | Drawn, then built, then scored | P2 to P10 |
| Removed | 9,264 dead lines and three replaced routes | Deleted in K3; each old address redirects | P1 |

**C.3 How the sister product's method applies (09-9).** (1) Inventory first: every action on today's screens gets a row with its new home; "Lost: 0" is a check, as the PMS proved for 122 actions [V D2 §2.1]. (2) Need audit: who uses it and how often decides its depth. (3) Draw the phone and the main device in the same prompt; a script measures the drawing (nothing overflows, targets 44 px or more, text 12 px or more, one filled button). (4) Moses approves contact sheets before code. (5) The build is tied to the drawing by golden and wiring tests. (6) A fresh reader scores at half-time, not at the end: 20 of 24 with no zero for every screen, and 9 of 10 as well for dashboards (V3-21, O16). (7) A third follow-up on one area means stop and redraw. (8) "Three taps" becomes a tap budget per task, tested by a walk on the built screens [GG §2 row 49].

### D. What to copy from the sister product
**Its five mechanisms [V D2 "In short"].** Places chosen per role (five for the Manager, four for the Director); one record page whose state picks the one filled button; a footer that is always three dots · one tonal · one filled; one sheet of at most 8 tiles for everything else; a kit of twelve components that throws an error when a screen breaks a rule. Its teardown took a room page from about 70 things to tap to one filled button, one tonal and 8 tiles, and each role's menu from 31 items to 5 places, with nothing deleted [V D2 §2.1]. Take a payment is 3 taps; approve is 2; see who owes is 1 [V D2 §2.3]. It cost about 154 sessions in 16 weeks for 109 pages [V D2 §4.1].

| No. | Rule for the POS | PMS file that proves it [V D2 §7.1] | Enforced from [P] |
|---|---|---|---|
| 1 | Places per role, at most five, the same list on the phone bar and the laptop menu, derived from the person's rights | `src/lib/newLookPlaces.ts` | P3 |
| 2 | Each role lands on its own home; the home is a list or board with no filled button | `newLookPlaces.ts` `landingFor`; `docs/design/pms/SCREENS.md` | P5 |
| 3 | One record page for every role; state picks the filled button, role decides if it shows; write the state by role table before drawing | `docs/design/pms/01_STRUCTURE.md` §3 | Held for the order (R1, R5); every new record |
| 4 | A record's footer is always three dots · one tonal · one filled | `src/components/kit/index.tsx:305` | P6 (requests, orders to suppliers, counts) |
| 5 | Three dots opens one sheet of at most 8 tiles, the destructive one last; the kit throws on a ninth | `kit/index.tsx:209` | P5 kit additions |
| 6 | One filled button per screen, enforced in code and by a walk of every route | `kit/index.tsx:22`; `check:one-filled` | K3 |
| 7 | The button states the amount, the method and the object | `docs/design/pms/CHANGES.md` L2f 6, L2j 4 | P4 |
| 8 | A disabled button has its reason beside it; what will happen is said above the button | `CHANGES.md` L2f 9, L3d 3 | P2 (blocked-action sheet) |
| 9 | "Needs you" rows on the home: one row per kind, one action each, fixed order, six then "N more" | `src/lib/rooms/boardNeeds.ts` | P5 |
| 10 | The need audit: who, how often, where it lives | `01_STRUCTURE.md` §2 | K3 |
| 11 | An inventory of every old action and its new home; "Lost: 0" is a check | `docs/design/pms/INVENTORY.md`; `check:inventory`, `check:routes` | K3 |
| 12 | Everything lives once; other places link to it | `00_DIRECTION.md` PMS-6 | K3 |
| 13 | Unused modules are hidden by a switch, never deleted | `src/lib/features.ts` | K4, P10 |
| 14 | One server action writes every consequence in one transaction | `src/app/money/actions.ts:341` | P2 |
| 15 | One function per figure: tile, row and report read the same function | `CHANGES.md` L2j 8 | P2 (V3-6) |
| 16 | Links are two-way by registry; a test fails when a page has no way out | `src/lib/links.ts`; `routeOutboundLinks.test.ts` | K3 |
| 17 | One timeline per record, with discrepancies flagged | `src/lib/rooms/story.ts` | P5 |
| 18 | Idempotent taps: every money or state action carries a request key | `src/lib/rooms/actionRequest.ts` | P2 |
| 19 | Nothing is edited or deleted: void with a reason, post a new record | `src/app/money/actions.ts:107` | Held (R6, R17); P3 |
| 20 | Sensitive keys off by default, a test that every key guards something, nobody grants what they do not hold. The POS groups keys on screen and does not gate by parent in code | `src/lib/permissions/registry.ts`, `can.ts`, `guard.ts` | P3 (V3-8) |
| 21 | A control is shown by the same key its server action checks, tested against the live roles | `newLookPlaces.pilot.test.ts` | P3 |
| 22 | A past date needs a days-back limit per role, a reason, a flag and an alert. In the POS a sale is never back-dated (V3-10) | `src/lib/backdate.ts` | P3 |
| 23 | Ask one approver first, climb after a set time, claim the decision once, show the wait in three places | `src/lib/lifecycle/requests.ts` | P6 (V3-11) |
| 24 | Draw first, measure the drawing, tie the build to it, record each difference as a ruling in one CHANGES file | `SCREENS.md`, `CHANGES.md`; `test:golden`, `test:wiring` | Every screen prompt |
| 25 | A known-faults file that may only shrink; each check shown red on a planted fault; fresh readers; pass mark 20 of 24, no zero | `docs/design/pms/look-known.json`; `reports/L3D/reader-look.md` | Every screen prompt |

**Not copied (09-10) [V D2 §7.2].** The record page as the centre of work (the order screen keeps items, Send and pay on the surface); three-step forms for a sale; refusing to act with no connection; password sign-in on shared screens; charging by a person's tap; hiding shifts and cash counts; two currencies; a 4-hour wait for an approval at a table; its Overview as a dashboard. Also not copied from its method: the laptop as a second pass months later (11 prompts for one area).

### E. Thirty features from the leaders, ranked for a Kampala venue, each with its easy form
| Rank | Feature | Seen in | Easy form in Nimbus [P] | Phase |
|---|---|---|---|---|
| 1 | Keep selling when the line drops: every order, line and payment carries its own id, so a replay is harmless | Odoo [V W2 §8 no. 1]; Toast, Square [V GB §1.1] | One bar under the header with a count; nothing to learn | P2 |
| 2 | Full cash control: float, blind count by note, pay in and out with a reason, drops, safe, bank deposit, two variance limits | Simphony [V W1 §8 no. 7]; Toast [V]; Lightspeed [V W2 §8 no. 5] | Till home shows expected cash and four actions, each one tap | P4 |
| 3 | Paid-bill policy: "adjust" (method, tip, covers) apart from "reopen" (items); a days window; then locked | Simphony, Toast [V W1 §8 no. 2] | Two rights, one reason sheet, a "changed after close" mark | P3 |
| 4 | Three-level day: business day, till session, a person's shift | Lightspeed, Square, Odoo [V W2 §8 no. 4] | The server stamps the day; one close screen lists all three | P2, P4, P6 |
| 5 | Removed-before-send log and a count of bill reprints | Toast [V W1 §8 no. 5]; Odoo, Lightspeed [V W2 §8 no. 22] | Nothing for staff to do; it shows on the loss screen | P2, shown in P5 |
| 6 | Void, comp, waste and discount as four things, each with fixed reasons | Lightspeed, Square [V W2 §8 no. 10] | One short reason list on one sheet | P2 |
| 7 | Grant ceiling and rank: grant only what you hold; never see anyone stronger | Toast, Simphony [V W1 §8 no. 8] | "Where this right came from" on every right | P3 |
| 8 | Exceptions by statistics: a person against their own 12 weeks | Simphony [V W1 §8 no. 3] | One "above normal" mark that opens the bills | P5 |
| 9 | Authorisations by approver | Simphony, Toast [V W1 §8 no. 4] | The approver is scored beside the waiter (V3-24) | P5 |
| 10 | Every total opens its bills | Simphony [V W1 §6.2 no. 11] | Tap any number (V3-6) | P5 |
| 11 | Happy hour as a scheduled price list, with the price fixed at Send | Simphony [V W1 §8 no. 9]; SambaPOS [V]; Lightspeed, Square [2H W2 §8 no. 7] | Pick days and hours once; a chip "Happy hour until 19:00"; no discount is keyed | P7, one added prompt |
| 12 | A tab with a guarantee, and house accounts with a limit | Tabs by card hold: Square [V], Lightspeed [2H] (W2 §9 item 2); house accounts: Toast, Square [V] | Covered tab: deposit, limit or house account, chosen when the tab opens | P4, P8 |
| 13 | Waiter bank and waiter check-out before clock-out | Lightspeed, Square [V W2 §8 no. 6]; Toast [V W1 §8 no. 6] | One "Hand over cash" action; a Business setting, off by default | P4 |
| 14 | Day-close gates as settings, with a logged override | Square, URY [V W2 §8 no. 11] | The close screen is a checklist; force-close needs a second person | P3 |
| 15 | Late-sale session: a sale that arrives after close is parked and flagged | Odoo [V W2 §8 no. 12] | Filed by the system on its own day as a late entry; the manager sees it under Late arrivals (`04` part 7) | P2, P3 |
| 16 | Stale-edit refusal: an order carries a version | URY [V W2 §8 no. 2] | "Changed on another device", the fresh order, unsent lines kept | P2 |
| 17 | A venue hub: screens and printers stay in step with no internet | Lightspeed [V]; Simphony [V]; Toast [V GB §1.1] | A sealed box Nimbus images; the manager never sets it up | P11 |
| 18 | Owner's phone home with like-day comparison and acts | Toast Now, Simphony [V W1 §8 no. 11] | Document 02 | P5 |
| 19 | A daily summary pushed out | Toast, Simphony [V W1 §8 no. 12] | The morning message; silent when nothing changed | P5 |
| 20 | Menu engineering: star, puzzle, plough-horse, dog | Simphony [V W1 §8 no. 13] | Four groups on the menu page; item affinity later | P5 |
| 21 | Kitchen speed per item by hour; minutes a table sits in each state | Lightspeed, SambaPOS [V W2 §8 nos. 13, 14]; Simphony [V] | Read from taps staff already make | P2, shown in P5 |
| 22 | A time clock whose edits the person accepts or disputes | Simphony [V W1 §8 no. 18]; Toast [2H] | One PIN tap twice a shift | P6 |
| 23 | Inherit with a visible override; change sets that publish and roll back; settings audit with old and new value | Simphony, Toast [V W1 §6.1 no. 1, §6.2 nos. 1, 15] | "Overridden at 2 branches"; the rollback Toast lacks (V3-16) | P9 |
| 24 | Training mode with sales kept apart | Simphony [V W1 §8 no. 24]; Lightspeed [V] | A banner; nothing reaches kitchen, stock, EFRIS or reports [GF §12.3] | P12 |
| 25 | Notes on the day (weather, pay week, event) | Lightspeed [V W2 §7] | Day flags, by tap or from the calendar | P2 |
| 26 | Remote stop of one till | Simphony [V W1 §8 no. 25] | "Suspend" on the device's row | P3 |
| 27 | Named courses; fire by prep time | Toast [V W1 §6.1 nos. 8, 9]; Square [V] | Hold and fire reach the screen in T14 | Later: when a kitchen asks |
| 28 | Time-billed items (pool table, booth; never shisha, which the Tobacco Control Act bans, V3-54) | SambaPOS [V W2 §8 no. 19] | A timer on the line; the bill waits for it | Later: after the SambaPOS visit shows it in use |
| 29 | A free rule engine, custom screens and a report language | SambaPOS: about 60 events, 110 action types [V W2 §7] | A short fixed list of owner switches may come later | Never: it trades simplicity for an installer [W2 §5.9] |
| 30 | A best-deal discount engine, six nested price strategies, about 70 kitchen-screen functions | Simphony [V]; Toast's price strategies [2H] (W1 §6, §7) | Scheduled prices and four reasons cover the need | Never: depth nobody at a 60-table venue will set up |

None of the 30 is in the built list. Rank is by value to a venue with cash, mobile money and weak internet [P]; the "easy form" column answers C2. Also later: a tips and service-charge pool (after labour-lite and the lawyer, O12, O14), one loyalty engine beyond points (P8 builds points by phone number), a second-currency tender (the claim that venues take dollars is [PK]).

### F. First-hand visits: what to look at (C3, O13)
Two hours a venue, read-only, nothing changed, no guest or staff names in any note or picture; written up with [V] marks (09-11).

| No. | Look at | Venue | What it settles |
|---|---|---|---|
| 1 | Taps from sign-in to today's net sales (ours is net sales before VAT, labelled "net sales ex VAT"); the owner's first screen; every screen at phone width | Simphony | Document 02 home; A8 [W1 §1.5 items 8, 15] |
| 2 | The approval prompt: what the approver sees, and whether another device can approve | Both | V3-12 |
| 3 | The full privilege list and its limits on discounts and tenders | Simphony | The key map of document 04 [W1 §1.5 item 7] |
| 4 | Reopen against adjust on a closed check; earlier days; whether the 7-day window can be changed; how far back a time card or cash count may go | Simphony | V3-10 [W1 §1.5 item 10] |
| 5 | Pull the internet cable: what still works, how sign-in and payments behave, what the offline report leaves out | Both | Section G [GB §12 item 4] |
| 6 | Start and end of day: by hand or automatic; what the next morning shows when the day was not closed | Both | The days model |
| 7 | Report filters, time to open a report, how fresh "live" is | Both | Performance budgets [W1 §1.5 items 9, 13] |
| 8 | Kitchen screens: courses, item timing, what a bump does. Stock: the requisition and transfer flow, if used | Simphony | Feature 27; document 05 [W1 §1.5 items 11, 12] |
| 9 | Version 4 or 5; every rule, state and custom button the venue has made; work-period report; accounts; tabs and credit; time-billed items; happy hour | SambaPOS | Features 11, 12, 28, 29; the import of P7 [W2 §11] |
| 10 | The server PC, the message server, printers, who installs and repairs it, what breaks | SambaPOS | The hub design [GB §1.2] |
| 11 | Hardware list, power backup, internet line, device count, staff phones; what staff do on paper when the system is down; ask for a data export | Both | The kit, power rules, P12 import |

### G. Offline, the hub and devices (decision V3-20)
**G.1 The contract (09-12).** One envelope for every command a device sends: `commandId` (made on the device; it is also the idempotency key) · `type` · `contractVersion` · `branchId` · `deviceId` and signature · `actorUserId` · `approvedByUserId` and how · `deviceSeq` · `deviceTime`, `offsetMs`, `sinceAnchorMs` · `menuVersion` · `authorityEpoch` · `mode` (in step, through hub, alone) · `body` [P GB §11.2]. The authority is the cloud, or the hub where a venue has one. It recomputes totals, tax, business day and stock; a device never does. A reply carries the result and two ticks: "hub has it", "cloud has it". Idempotency records live 14 days. A write with no key to an offline-capable route is refused, which ends today's "optional" mode. A device sends commands ("void line 3 because it was not made"), never row edits. No sync engine or merge library is adopted: Zero has no offline writes [V GB §3.2], and an outbox of 300 to 500 lines against the built guard is smaller than PowerSync or RxDB [P GB §3.2].

#### G.2 Records, fields and states
| Record | Fields (names only) | States | Who moves it |
|---|---|---|---|
| Device (exists) | Adds deviceRole, publicKey, shortCode, enrolledById, appVersion, contractVersion, storagePersistent, localNetworkAllowed, outboxCount, oldestUnsentAt, lastSyncAt, clockOffsetMs, batteryPercent, printerStatus, authorityEpochSeen, revokedAt, revokedById, revokeReason; `lastSeenAt` is now written | Pending → Active ↔ Suspended; Active → Stale (14 days silent; enrol again after 90); any → Revoked; any → Retired. "Silent" is a health signal, not a state: GB proposed it as a state at 2 minutes, GE proposed Stale at 14 days | Manager or owner issues the code (8 characters, single use, stored hashed, valid 10 minutes: V3-27; GE's figure, GB said 15) and approves; the system marks Stale; the manager suspends, revokes (PIN and reason) or retires (outbox empty) |
| DeviceEvent (new) | deviceId, kind, at, byUserId, detail | Append-only | The system |
| Command in the outbox (new, on the device) | The envelope, result, hubAckAt, cloudAckAt | Saved → Printed → At hub → At cloud; or Parked (needs a person); or Rejected (with a reason) | The device, then the authority; a supervisor clears Parked |
| Branch authority (new) | branchId, holder, epoch, changedById, changedAt | Cloud · Hub (epoch n) · Handing over | Manager or owner; each change raises the epoch |
| SyncConflict (exists), shown as "Needs sorting" | kind, orderId, deviceId, amount, openedAt, resolvedById, resolution | Open → Resolved or Dismissed | Supervisor or manager |
| Hub (a Device of type HUB) | imageVersion, upwardQueueAge, lastCloudSeenAt | Healthy · Internet down · Behind · Silent · Retired | Nimbus staff image it; the manager enrols it |

**G.3 One bar, three states.** No bar: in step. Amber: "No internet. Working through the venue hub." (from P11). Red: "This device is working alone. 7 not sent." The bar shows within 15 seconds of a cut.
- **09-13** Anything that only adds a fact from one person (a line, a cash payment, a clock-in, a count) works alone. **09-14** Anything that takes money back, changes what is owed, or needs a second person needs the authority.
- **09-15** Prices, the menu, rights and devices are changed in the cloud only, never typed into a hub or a device. A line keeps the menu version it was rung under.
- **09-16** Sign-out, removing a device, closing a till and closing the day are refused while an outbox is not empty. Nothing queued is deleted from a device before the cloud has it.

#### G.4 The 20 actions that matter (the full table of 29 is GB §8)
| No. | Action | Through the hub (amber) | Device alone (red) | On return |
|---|---|---|---|---|
| 1 | Sign in with a PIN | Yes; the hub checks | Only people who signed in on this device this business day. OPEN (pass 3, GAPS G-83): so the spare tablet, and anyone arriving for the late shift, cannot sign in during an outage, and the first venue has no hub. Planner, before P2 | A person removed meanwhile is flagged with what they did |
| 2 | Open a table, add lines and notes | Yes; every device sees it | Yes; the tile says "Only on this tablet" | Lines append by id; two orders on one table stay side by side |
| 3 | Send to kitchen or bar; hold and fire | Yes; screens and printers | Prints straight to the station printer, marked "printed, not on screen". No answer in 10 seconds: "Not sent. Take it to the kitchen." | Replays once; the ticket arrives as already printed, so nothing is cooked twice |
| 4 | Remove a line not yet sent | Yes | Yes | Kept as an entry for the loss screen (V3-7) |
| 5 | Void a sent line, discount, comp | Yes; the hub checks the supervisor's PIN | Blocked by default (V3-26). Owner setting: a supervisor who signed in on this device today, at most 10 per device per outage, each marked "done, waiting for sign-off" (`04` RS53) | A manager confirms each one after sync (V3-26). Rights are checked again; a failed check keeps the sale as charged and raises a money exception |
| 6 | Print a bill | Yes; number from the hub | Yes; number from this device's block ("T3-0041") | A printed number never changes; gaps are listed per device |
| 7 | Take cash | Yes | Yes, on a device with an open till or waiter bank. With the waiter bank off by default and no hub, an order rung on a waiter's tablet cannot be paid during an outage at all: the tablet has no till and the till cannot see the order (row 2). That is the pilot's own kit (pass 3; GAPS G-9) | Replays once; a second payment from another device becomes "paid twice, return cash" |
| 8 | Take mobile money | Reference typed; state Claimed; the bill may close up to the owner's ceiling (default UGX 500,000 a bill, V3-25) | Same; above the owner's ceiling a supervisor is needed | Matched against the statement; a reference already used is refused and goes straight to Unmatched, to the supervisor (V3-15; document 02, scenario 16) |
| 9 | Take card | Approval code typed, if the bank's terminal has its own network | Same | As mobile money |
| 10 | Refund | Yes, with a PIN | Blocked | none |
| 11 | Move, join or split a table | Yes | Blocked: other devices cannot be told | none |
| 12 | Open a till; pay in, pay out, drop | Yes | Yes, on the till device | Till entries replay in device order |
| 13 | Count and close a till | Count saved; "provisional until in step" | Count saved; the close waits | Expected cash is worked out again when every device has arrived |
| 14 | Ask the store; issue; receive | Yes, with a PIN at the hub | Ask: yes. Issue and receive: blocked | Ledger entries append |
| 15 | Take out of stock; stock count | Yes | Yes below the limit; a count is saved as a draft with its own time | Applied at its own time; later movements stand; shown "counted while alone" |
| 16 | Mark sold out; set "3 left" | Yes; every device updates | This device only: "Other tablets do not know yet. Tell the floor." | The authority's latest write wins |
| 17 | Clock in, clock out | Yes | Yes, own PIN | Entries append; a double clock-in is flagged |
| 18 | Approve from a phone outside the venue | Waits for the internet | No | After 3 minutes unanswered the ask falls back to a PIN on the spot (V3-12) |
| 19 | Day close | Blocked until the hub has reached the cloud and every enrolled till is in step; force-close lists the devices and needs a second person and a reason | Blocked | The close seals a snapshot; later arrivals are late entries on their own business day, listed under Late arrivals and marked "changed after close" (`04` part 7) |
| 20 | EFRIS receipt | Queued at the hub | Queued on the device; footer "Fiscal receipt to follow" | Sent in order; amber at 12 hours, red at 20 hours for a manual receipt [P GC §11 row 5] |

#### G.5 Conflict rules
| Rule | Record | When two devices disagree | What staff see |
|---|---|---|---|
| 09-17 | Order line | Every added line is kept. Two edits to one line apply in the authority's order; a void beats a quantity change | "Updated from another device" for 5 seconds |
| 09-18 | The order itself (table, discount, split) | It carries a version; a stale change is refused and the device re-applies its unsent lines [GG §2 row 37] | "Changed on another device" |
| 09-19 | Two orders opened on one free table | Both kept as "Table 12" and "Table 12 (2)"; a supervisor merges in one tap. Money is never merged by the system | "Two orders on table 12" |
| 09-20 | Payment | Never merged, never edited. An overpayment is kept as change due or a refund task | "Paid twice: UGX 40,000 to return" |
| 09-21 | Bill number | Given by the authority; from the device's block when alone. A printed number never changes | The number as printed |
| 09-22 | Stock and sold out | All ledger entries kept; a store may go negative (R18). Sold out: the authority's latest write wins | "3 left ?" while not in step |
| 09-23 | Approval | The first decision wins; a second is refused | "Already approved by the manager" |
| 09-24 | Time | Order inside one device is by `deviceSeq`, never by the clock. The authority sets the business day from the corrected time and the branch's cut-off hour (V3-5); a doubtful clock is flagged `clockDoubt` | "Clock 3 hours fast" on the device's row |

#### G.6 Device health: a heartbeat every 30 seconds while the app is open, to the hub where there is one [P GB §7.4]
| Signal | Green | Amber | Red |
|---|---|---|---|
| Last seen, in service hours | Under 2 minutes | 2 to 10 minutes | Over 10 minutes: `DEVICE_DOWN` to the supervisor. W3 said 15; GB settles 10 |
| Outbox | 0 | 1 or more for over 2 minutes | A command older than 30 minutes, or over 200 commands |
| App version | Current | One behind | Two behind, or contract version not accepted |
| Clock | Under 2 minutes off | 2 to 15 minutes | Over 15 minutes |
| Storage; battery | Persistent; over 30 % or charging | Not persistent; 15 to 30 % | Under 50 MB free; under 15 % and not charging |
| Printer | Online | Paper low | Paper out, cover open, no reply in 10 seconds |

- **09-25 Enrolment.** Settings › Devices › Add device: role, station, name. The new device scans the code, makes a key the page cannot export, asks for lasting storage and the local-network permission, pulls the branch snapshot and waits; the manager taps Approve. It needs internet once. A device belongs to one branch.
- **09-26 Lost or stolen.** Devices › the device › Lost or stolen, a reason and a PIN. Its key is refused at once. What it sends later is parked "from a revoked device" for the manager to accept line by line. With no contact, a lost device opens only to the lock screen, lets in only today's people until the business day's end plus 6 hours (V3-27), holds no reports or costs, cannot print, and wipes its cache after 20 wrong PINs. An owner's phone keeps no outbox and asks for a fresh sign-in after 12 hours without contact. The licence lease is 14 days [P W8 §4.3].

**G.7 The hub, and when (P11).** A wired mini PC in a locked cabinet with the router; never a handheld [V GB §4.1, the Simphony and Toast rule]. A fixed, wired till is only the fallback for a venue that will not buy a box. It runs the same API image in hub mode, Postgres with this branch's data only, and an agent that prints to port-9100 printers and syncs upward.
- **09-27 One authority per branch at a time.** A venue with a hub is hub-first even when the internet is fine. The cloud keeps `holder` and `epoch`; a hub that wakes with an old epoch may only hand over. If the hub dies, tablets go red within 15 seconds and keep selling; "Work without the hub" moves authority to the cloud; a device keeps each command until the cloud tick, so a dead hub loses nothing.
- Tablets reach it at a reserved private address. Chrome 142 and later let an `https` page call such an address after one "local network" permission [V GB §0 item 6]; a spike on real Kampala devices comes before any printing or hub work.
- Updates are pulled and signed, go out in rings, never between 16:00 and 04:00 and never from Thursday to Sunday. A stolen hub is retired remotely and forces a PIN change for that branch.
- **09-28 When.** Before the first venue (changed on 28 Dec 2026, V3-46). It was: before the third venue. Sooner for a kitchen with screens and no printer, internet down more than about 30 minutes of service hours a week, more than about 8 ordering devices, or an event bar with no network [P GB §4.8]. Sooner also if the tax adviser says URA's offline enabler must sit in the venue: a receipt it signs has 5 days to upload, a receipt without it is "manual" and has 24 hours [V GC §2.5]. GB left those two limits open; GC settled that both are real.

**G.8 Power (09-29).** Sourced: about 4,487 hours of outages network-wide from May 2025 to March 2026; planned daytime cuts of up to 11 hours in July 2026 [V GB §5.1]; a national blackout on a Friday night, 5 June 2026 [2H]. Hours without power at a given venue: UNKNOWN; the heartbeat log measures it for nothing. Router, switch, access point and hub draw about 30 W; a 650 VA UPS bridges a generator's start (about 1 hour) and no more [P arithmetic on PK battery sizes]. Printers go on their own UPS. A venue with no generator needs an inverter and battery for the network core. Stations are tablets, not a wall screen on mains. The router has a 4G way out. Charge every device before service; keep one spare per six.

**G.9 Starter kit for a 60-table venue with a bar and a kitchen** [P GB §6.3; list prices of 26 Dec 2026]. GF's basket for the same venue is UGX 16.66 million because it assumes three fixed touch stations at 2.5 million each [GF §2.2]; GB's tablet kit is the standard and GF's the upper bound. The pilot prints to Epson at all three points, which needs no helper. Handhelds with a built-in printer (Sunmi, iMin) wait for a thin Android shell and a local dealer: none was found in Uganda.

| Qty | Item | Role | Unit price, UGX | Grade |
|---|---|---|---|---|
| 7 | 8.7 inch Android tablet, case and strap | 6 waiter handhelds, 1 supervisor | 500,000 to 690,000 | [2H] |
| 3 | 10 to 11 inch Android tablet on a stand | Cashier till, kitchen screen, bar screen | 699,900 to 1,060,000 | [2H] |
| 1 | Epson TM-T20III, Ethernet | Receipts and bills; opens the drawer | 640,000 to 950,000 | [V] 950,000; [2H] 640,000 |
| 2 | 80 mm LAN printer | Kitchen and bar tickets | 280,000 to 495,000; Epson at all three points makes the printer line 1.92 to 2.85 million | [V] |
| 1 | Cash drawer, RJ11 | Cashier | 170,000 to 350,000 | [V] and [2H] |
| 1 | Barcode scanner | Receiving; bottles later | 120,000 to 160,000 | [V] and [2H] |
| 2 | UPS, 650 to 800 VA | Network cabinet; cashier point | 365,000 to 450,000 | [2H] |
| 1 | Refurbished mini PC | The hub (P11) | 990,000 | [2H] |
| none | Totals | Standard kit (one Epson, two plain printers); with the hub | 7,819,700 to 11,360,000; 8,809,700 to 12,350,000 | [P] sums |
| none | Totals, pilot | The pilot's own kit (Epson at all three print points); with the hub | 8,539,700 to 12,270,000; 9,529,700 to 13,260,000 | [P] sums |
| none | Not priced | Router with 4G SIM, access point, switch, cabling, stands, spare tablet, power bank, paper, installation. OPEN (pass 3, GAPS G-88): a network for tills, tablets and printers apart from the guest Wi-Fi (GB §4.3; GE §12 item 10) is in neither this kit nor the 20-item checklist of `07` §15; a network printer prints for anyone on its network, so a false bill can be printed | UNKNOWN | UNKNOWN |

#### G.10 The outage drill and the proof suite (25 tests, GB §9; the drill is GB §4.9)
| Proof | What is done | Pass when |
|---|---|---|
| Outage drill: two people, 90 minutes; on a test floor, at each venue before go-live, then every quarter | 6 devices, 20 tables, 120 lines, 14 payments, 3 voids, 1 discount, 2 moves. Pull the internet at minute 10 for 30 minutes; kill a tablet mid-order; set one clock a day ahead; with a hub, pull its power at minute 25; restore; replay a second time by hand; try to close the day with one device in airplane mode | Bar within 15 seconds; no allowed tap refused; each ticket prints once; unsent lines survive the restart; books match the script with zero duplicates and zero missing; the close is refused and names the device; three runs in a row |
| Replay and two devices: tests 1, 2, 5, 6, 13, 14, 15 | Cable pulled mid-send; the whole outbox replayed twice; same key with a different body; Pay tapped 20 times; two waiters on table 12; one bill paid twice; 200 bills from five devices alone | One ticket, one payment, totals unchanged; a 409 a person can read; every line once; a "paid twice" task; no duplicate number |
| Time: tests 3, 4, 9, 10, 11 | Clock a day ahead; clock moved back 3 hours; 29 February; sales at 23:50 and 01:30 alone; year end | The right business day; order by `deviceSeq`; `clockDoubt` set |
| Device: tests 12, 20 to 24 | Power off after 6 taps; sign-out or close with 5 unsent; 1,000 commands; a new build over an old outbox; a revoked device holding 4 sales; storage wiped | Nothing lost; refusals name the count; 1,000 drain in under 2 minutes |
| Rules: tests 16 to 19 | Void alone with the setting off, then on; waiter removed mid-outage; price changed mid-outage; printer cover open | The sentences of G.4 |
| Hub: tests 7, 8, 25 | Hub dies with 30 commands not yet in the cloud; hub returns with an old epoch; the drill three times with a hub | Books match; no duplicate |

### H. Screens, right keys, measures, who is told
| Screen | Who | What is on it | Main action | Taps from home | Phone and laptop |
|---|---|---|---|---|---|
| Connection bar and "What still works" | Every role | The bar with its count; a tap opens what this role may still do and "Not sent yet" (time, table, what) | none: it is read | 1 | One line under the header at every width |
| Tile marks and the Send result | Waiter, bartender, chef | "Only on this tablet", "Paid here", "Two orders"; "Sent", "Printed for the kitchen", "Not sent. Take it to the kitchen." On kitchen and bar screens: "Not receiving: tickets are printing" | Send | 0 | As the order screen today |
| Blocked-action sheet | Whoever tapped | One sentence and the way out ("Ask the cashier's tablet", "Wait for the connection") | Close | 0 | Sheet on a phone, panel on a laptop |
| Devices: list, Add device, detail, Suspend, Lost or stolen, Retire | Manager, owner | One row a device: name, role, who is signed in, a dot and the worst signal in words ("12 not sent", "Paper out") | Add device | 3: More › Settings › Devices | List and panel on a laptop |
| Offline settings | Owner | Supervisor PIN alone, on or off (V3-26); mobile-money ceiling (V3-25); the "long outage" setting, off by default (V3-27); who may force-close | Save | 3 | Same |
| Needs sorting after the outage | Supervisor, manager | Two orders on a table, paid twice, parked moves, sales from a revoked device, clock doubts, references used twice | The row's own action | 1: a Needs-you row | Same |
| Day close: "Devices not in step" | Manager | Each device, its unsent count, last seen | Close the day | 2 | Same |
| "Changes waiting to reach venues" | Manager, owner | On price, menu and rights screens: "3 devices have not heard this yet" | none | 0 | Laptop first |
| Fleet health (P10) | Nimbus staff | Venues alone now, silent hubs, versions, outage minutes by venue and week; totals only (V3-23) | Open a venue | 1: console Health | Laptop first |

- **Right keys (into the V3-8 map).** Kept: `devices:read`, `devices:write`, `devices:routes:write`, `devices:terminals:write`, `devices:status:write` [V GB §2]. New or renamed [P; the first five names are W5's]: `device:enrol`, `device:revoke`, `device:place:edit`, `period:offline:accept-late`, `day:close:force`, `offline:settings:edit`, `offline:sorting:resolve`, `authority:handover`.
- **Measures (into the registry, V3-6).** Unsynced devices and the oldest unsent age (W3 N6); device clock drift (W3 N11); offline minutes by device, branch and week; sales rung alone, count and UGX; approvals made alone; bills and gaps per device block; open Needs-sorting items and their age; print failures by station.
- **Who is told.** Supervisor: `DEVICE_DOWN` and a slim banner on the floor when anything is red. Manager: a device asking to join, a Needs-sorting row, a blocked day close. Owner: one line in the morning message ("2 devices worked alone for 41 minutes; 3 items need sorting") and the completeness line on group totals (V3-17). Nimbus staff: a venue alone now, a silent hub, a version two behind. A printed one-page outage card goes on each venue's wall [P GB §5.3].

## Connection table
| Record | Born where | Stored where | Changes what else | Shows where | Counted where | Who is told | Who may see and do | How corrected | How it leaves |
|---|---|---|---|---|---|---|---|---|---|
| Device | Settings › Devices › Add device, then the manager's Approve | `Device`, `DeviceEvent` | The home screen it opens; its bill-number block; printer routes | Devices list; day close; console fleet view | Devices online of enrolled; offline minutes | Manager when it asks to join; supervisor when it is down | Manager and owner; Nimbus staff see totals | Rename, change role, suspend: each a DeviceEvent | Retired with an empty outbox, or Revoked; Stale after 14 days |
| Command in the outbox | Any allowed tap on a device | The device, then the hub, then the cloud as the real record (line, payment, stock entry) | All that its type changes, through the same service as an online tap | "Not sent yet"; the record's own screens after sync | Outbox count and age; sales rung alone | The person, by the bar; a supervisor when parked | The actor; a supervisor for parked ones | Never deleted on the device; undone by a void after sync | Leaves the device only after the cloud tick |
| Needs-sorting item | The authority, when a replay parks or conflicts | `SyncConflict` | Holds the day close open while a money kind is unresolved | Supervisor's list; day close; morning message | Open items and their age | Supervisor, then manager after the climb time | `offline:sorting:resolve` | A resolution is a new entry with who and why | Resolved or Dismissed; kept |
| Print job | Send, Print bill, reprint | `PrintJob`, `BillPrint` | The ticket's "printed, not on screen" mark | Sender's screen; device row; station screen | Print failures by station; reprints by bill | Sender in 10 seconds; supervisor if the re-route fails | Sender; a supervisor may re-route | A reprint is a new job marked REPRINT | Printed or Failed; kept |
| Branch authority | Enrolling a hub; "Work without the hub" | One record a branch in the cloud; the epoch on every command | Where each device sends; whether the cloud takes floor commands | Devices screen; console | Venues on a hub; hand-overs | Manager, owner, Nimbus staff | `authority:handover` | A new hand-over, which raises the epoch | Never deleted |
| Keep, park or remove row | The reach scripts and A.2 | `docs/direction/keep-park-remove.md` | What K3 and K4 may delete | The register; each K report | Lines removed by chunk | The planner; Moses for each park | The planner writes; Moses rules | A new dated row | Stays as the record |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | A tablet comes back at 09:00 with seven sales rung at 01:30; the day closed at 04:00 | The sales land on the day they were rung as late entries, listed under Late arrivals and marked "changed after close" (`04` part 7). Over the hours limit it needs `period:offline:accept-late`. A sale is never moved to another day (V3-10) |
| 2 | A waiter's phone dies holding six lines; the guests have their drinks | Each tap was saved on the device, so a restart shows them (test 12). If the phone is dead for good, a supervisor rings the round on another device from the printed ticket; if the phone returns later its lines arrive as "Table 12 (2)" for the supervisor to merge (09-19) |
| 3 | Two waiters open table 12 on two tablets, both alone | Both orders kept side by side; a supervisor merges in one tap (09-19) |
| 4 | The same bill is paid in cash on two devices alone | Both payments kept; the cashier gets "Paid twice: return UGX n"; the order closes once (09-20) |
| 5 | Two tills alone each accept the same mobile-money reference | The second is refused at sync and goes straight to Unmatched: it sits in Needs you and Loss at its value, against the cashier and the shift, and the supervisor is told (document 02, scenario 16 and Design 10) |
| 6 | A tablet's clock is a day ahead when it takes cash | The authority sets the business day; the entry is flagged `clockDoubt`; the device's clock dot is red (09-24) |
| 7 | A guest wants a void during an outage and the owner's setting is off | Refused with "Needs a supervisor. Not possible while this tablet is alone." The bill stays as charged; the void is made after the connection returns |
| 8 | The manager who must approve has gone home and the internet is down | Through the venue hub, after 3 minutes the ask falls back to a PIN on the spot from a supervisor present; with nobody present it waits and the asker is told (V3-12). On a device working alone it is blocked unless the owner's switch is on (V3-26) |
| 9 | A waiter is removed in the back office during an outage and keeps selling alone | The sales are kept and flagged "after removal". A device trusts its copy of rights until the business day's end plus 6 hours (V3-27) [GB §7.5]; W5 and GE said the day or 12 hours and W11 said 24 hours [GG §3 grid 9]. The person cannot sign in on the next business day (test 17) |
| 10 | The price of a beer changes in the cloud during an outage | Lines rung alone keep the old price and carry the old menu version; a report lists them (09-15) |
| 11 | The kitchen printer's cover is open at Send | Within 10 seconds the sender sees "Kitchen printer not answering"; the job re-routes to the station's second printer or stays queued; one ticket prints when the cover closes |
| 12 | The hub dies at 22:00 with 30 commands not yet in the cloud | Tablets go red and keep selling; a manager taps "Work without the hub"; every command lacking the cloud tick is sent again. If the old hub wakes later it accepts nothing new and hands over its queue (tests 7, 8) |
| 13 | The hub is stolen | Retired from the back office; its key and epoch are dead; every PIN of that branch must be changed; it held one branch and about two days of orders |
| 14 | A tablet walks out of the bar holding four unsent sales | Lost or stolen in two taps; if it ever connects, its sales are parked for the manager line by line and it wipes itself (09-26) |
| 15 | Day close with one tablet in a drawer in airplane mode | Refused, naming the device. Force-close needs a second person and a reason, and records every gate's state. Later arrivals are late entries marked "changed after close" |
| 16 | The timer runs out: a device has been alone past the day's end plus 6 hours | It stops taking new orders and shows "Connect this tablet to hand over". Its outbox is kept until handed over |
| 17 | The internet is shut for five days across the country | With a hub the venue trades through it for up to the 14-day licence lease. Without a hub each device stops as in the row above. V3-27 rules the rest: a "long outage" setting for shutdowns of several days exists, is off by default, and is the owner's decision to switch on in advance (O-09-6) |
| 18 | A two-day power cut; the generator runs four hours a day | Devices charge in generator hours; the network core runs on the inverter. Sales taken on the paper pad are rung afterwards as a prior-day adjustment dated today, never as a back-dated sale (V3-10) |
| 19 | Fire or theft takes every device | Everything with a cloud tick is safe; unsent commands are lost and the printed tickets and bill-number gaps show how many. New devices are enrolled to the same branch. The stock write-off is OPEN: document 05 has no rule for stock lost to fire or theft yet |
| 20 | A new venue has no internet in its first two weeks | A device cannot be enrolled offline. The installer brings a 4G router for set-up; the venue then runs under these offline rules |
| 21 | A tablet enrolled at Tapas Downtown is carried to Tapas Kololo | A device belongs to one branch. It will not show Kololo's floor; it is retired at one branch and enrolled at the other |
| 22 | A new web build arrives while a tablet holds an outbox in the old format | The outbox replays under its own contract version; a hub that does not know the version parks the command as "needs update" and never drops it (test 22) |
| 23 | Someone clears the browser's data with 12 commands unsent and no hub | It cannot be stopped. The device row had warned "not persistent". The printed tickets and the gap in the device's bill numbers show what is missing; a supervisor rings it again. With a hub the commands were already there |
| 24 | An event bar in a field with no venue network | Every till alone on the quick-sale path, or a hub on a 4G router in a case. OPEN: which one for the first event (document 08, Moses) |
| 25 | A fiscal receipt cannot be sent for a night | Queued, with "Fiscal receipt to follow" on the bill; the accountant sees the count and its tax. Which legal limit applies to a cloud till is with the tax adviser (O3) |
| 26 | T15 is started from the old, unamended prompt | Its preflight stops when `docs/direction/keep-park-remove.md` is missing [P] |
| 27 | A K4 removal breaks a route that was marked Keep | One commit per module: that commit is reverted; the contract test must be red first on a planted fault. Old addresses removed in K3 redirect |
| 28 | The merge shows a third conflict, or a suite fails on the merged tree | K3 to K5 do not start. A follow-up prompt fixes it; no check is loosened |
| 29 | Moses asks mid-way to redraw a touch screen that passes | It is written in the CHANGES file as a request and waits for a ruling; a screen is redrawn only when it is under the mark or a ruling changes (V3-22) |
| 30 | A secret must be rotated after venues are live | The key id lets two keys be valid for one access-token life; the rotation runs outside service hours; old tokens are refused after it |
| 31 | After go-live a later phase lands on a venue that is already trading: the rest of P3, deposits moved onto the ledger, the built store request turned into a Request, events, the legal-entity extension | OPEN (pass 3, GAPS G-86): no document gives any phase a migration or rehearsal step of its own. `10` now counts a "Later go-lives" row (6 to 8 prompts: data migration, a rehearsal, a way back, one per phase) with no content yet, and release rings are P10 work (`07` NC-25). Default until ruled: ring by ring, each step reversible from a written runbook (`07` scenario 31), rehearsed under `07` NC-26. Planner, before P6 |

## Build steps
| Step | Phase | Prompts | Done when | Test that proves it |
|---|---|---|---|---|
| Tag, corrected prompts, the register | P0 | 1 | Each preflight passes | Preflight stops with the register absent |
| RF | P0 | 1 | Findings filed | Each has a probe that is red before its fix |
| T14 | P0 | 1 long run (three or four prompts of normal size) | The whole night passes; 0 screens under 20 of 24 | Browser suites three runs; the reader's sheet |
| T15 as amended, with A.4 | P0 | 1 long run (three or four prompts of normal size) | e2e 0 failed in both orders | Old-secret token refused; app will not start with the switch on |
| Merge, the night again, Moses's word | P0 | 1, and 1 follow-up allowed | One tree, every suite green | The whole-night script on the merged tree |
| K1 and K2 now; K3, K4, K5 after the merge | P1 | 5 to 6 | The gates of B: 0 readers of the junk; 0 unreachable files; register obeyed; schema identical | `git grep`; the fresh-session question; import-graph script; contract test; `migrate diff` |
| Envelope; `keyed()` required and extended to till, clock, counts and approvals; epoch; device key, enrolment by code, heartbeat, health fields, `DEVICE_DOWN` (V3-29) | P2 | 1 | A write with no key is refused; `lastSeenAt` moves | Tests 5, 6 |
| App shell, read cache, outbox with a one-tab lock, the bar, the alone rules, bill blocks, late entries | P2 | 1 | G.4 holds on a device with no internet | Tests 1, 2, 12 to 16, 20 to 22 |
| Local-network spike; Epson printing from the tablet with status and re-route; Needs sorting; day-close device gate | P2 | 1 | A ticket prints with no internet; the close names the device | Tests 14, 19, 20 |
| Proof suite and the drill on a test floor | P2 | 1 | Books match three runs | Tests 1 to 6, 9 to 24 |
| Devices screens, the enrolment screen with approval, lease tied to rights, Lost or stolen, Offline settings; in the first venue's cut (V3-29) | P3 | 1, the same prompt as step 8 of document 04 | A revoked device's key is refused | Tests 17, 23 |
| Fleet health | P10 | Inside "device and sync health" | A venue alone shows within 2 minutes | A planted silent device |
| Hub image, sync up and down, hand-over, live updates; print agent, hub health, update rings, replace-a-hub sheet; the drill with a hub | P11 | 5 to 6 | A manager puts a new hub in service in under 20 minutes | Tests 7, 8, 25 |
| The drill at the venue; kit and network checked | P12 | Inside the rehearsal night | Result sheet signed | The drill |

## Checks and gates
Gates in time: K3 to K5 wait for the merged tree; P11 waits for the drill on the outbox alone; go-live waits for the drill at the venue.

| Gate | Planted fault | What must go red |
|---|---|---|
| `check:repo` | A 2 MB JSON file added at the root | The check |
| The register | A route removed from a module marked Keep | The contract test |
| Rights | A group key left unseeded | The four specs brought back from quarantine; `t6-rights-matrix` |
| Secrets | A fake key committed; the reset-token switch set on | The secret scan; start-up refuses; an old-secret token gets 401 |
| Schema | A column dropped in one domain file; a migration that drops a table | `migrate diff`; the migration scan |
| Screens and look | A route dropped from the inventory; a second filled button; a colour from outside the kit; a screen scored 19 of 24 or a dashboard 8 of 10 | "Lost: 0"; the one-filled walk; `check:ui`; the screen does not ship and gets no waiver |
| Replay | `keyed()` taken off one route; a write sent with no key | Tests 5 and 6 |
| Drill | One duplicate ticket in the script | Books do not match: P11 and go-live are blocked |

## For the owner
| No. | Decision | Default if silent |
|---|---|---|
| O1, O13 | Redo every screen, or keep the touch screens; arrange the Simphony and SambaPOS visits | Keep the touch screens (section C); the visits are open and section F is ready |
| O-09-1 | Run K1 and K2 on `rebuild/main` now; the folders for the three runs | Yes; `~/Code/nimbus-t14`, `-t15`, `-rf` |
| O-09-2 | Is any PesaPal callback, hotel-link key, public booking page or feedback QR code live? | Assume none; `hms-integration` is parked only on his word |
| O-09-3 | Rewrite git history to purge the dumps and proof images (`.git` is 702 MB), or rotate and leave it | Rotate; no rewrite; proof images stay out of git from now |
| O-09-4 | May a supervisor's PIN approve a void on a device working alone? (V3-26; the same decision as RS-O2 in document 04) | No. If switched on: at most 10 per device per outage, each confirmed by a manager after sync |
| O-09-5 | The ceiling up to which a bill may close on a Claimed mobile-money payment, alone or online (V3-25; the same decision as OM-O3 in document 02) | UGX 500,000 a bill; above it a supervisor is needed |
| O-09-6 | A "long outage" setting that lets devices work alone past the business day's end plus 6 hours (V3-27) | Off; a venue that fears it gets the hub first |
| O-09-7 | Pilot: venue tablets or waiters' own phones; Epson at all three print points; is there a generator? | Venue tablets; Epson; ask the venue |

## Still unverified
- Nothing was built, run or merged. Every pass or fail from the code is [2H] from a report in the repository; the merged tree does not exist; whether old e2e folders still pass on t12 is UNKNOWN [D1]. The T14, T15 and RF prompt texts were not re-read here, and no report describes T15's fourth phase. Prisma's multi-file schema at the installed version is [PK].
- The local-network call from an `https` page on low-cost Android tablets, Samsung Internet and Safari, and whether the permission survives updates [GB §12 item 1]. Whether `SyncJob` replay still works after the rebuild.
- Every Uganda price except four pages is from search extracts; no shop was phoned; router, switch and installation are not priced. Battery run times are arithmetic. Outage hours at any venue are unmeasured.
- Whether a bill number with a device prefix is acceptable on a tax invoice, and where URA's offline enabler may run. No Simphony or SambaPOS screen was seen. The sister product's simplicity is proven on drawings and the owner's view, not on its Manager in daily use [D2].
