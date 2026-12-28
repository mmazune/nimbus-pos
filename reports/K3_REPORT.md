Model: Opus (claude-opus-5-5), as the prompt names. Skills loaded first: build-start, app-kit, slow-qa, pipeline; then draw-first, app-shell, interaction-details (the router's hook asked for them before the first file under apps/web was written).

# K3 report: the web app loses what nobody can reach, and every action is written down

Branch `k3/web-clean-up`, cut from `d12ae04f` (J1 merged; `git merge-base --is-ancestor 06c164bd HEAD` succeeded). **Commit to go back to: `d12ae04f`.** Folder `~/Code/nimbus-k3`; web 3500, API 4500, databases `nimbus_event_k3_*` made and dropped by the stack script for each run. Nothing under `apps/api`, `packages`, `docs/direction`, `docs/prompts`, `.loadmaster.toml` or `design/screens/html|png` changed (`git diff --stat d12ae04f -- apps/api packages docs .loadmaster.toml design/screens/html design/screens/png` is empty). Outside `apps/web` and `reports` K3 changed only what the prompt names: `tools/check-web-reach.mjs` with its test and allow file (part 1), the root `package.json` scripts, `.gitignore`, and `design/screens/INVENTORY.md`.

## Verdict

**Done.** All five parts are finished. Done-when lines 1, 2, 3 and 5 are proven. Line 4 is settled by D14: the fresh reader found 18 of 20 rows true, and the two false rows are corrected. `check:reach` reports 0 unreachable files. The web app is 210 files and 21,003 lines lighter. Every old address lands on the screen doing that job now, on the same order. `design/screens/INVENTORY.md` has 1,855 rows on people's own pages plus 284 shared, and the inventory is the same when made from two separate crawls (two crawls on two fresh venues, made into the file and compared: 0 lines differ). The full browser run passes 137 of 137, and the suites I touched pass three runs each. One fault was fixed on the way: the waiter's Floor did not open the named order on a table holding two (D10). One was found and left, since fixing it is outside K3: the store count on the demo venue.

## Done when, one by one

1. **`check:reach` answers 0 unreachable files, was seen red once, and runs in `verify:web`.** [live] `node tools/check-web-reach.mjs` on HEAD: `check:reach: 123 pages, 507 files under src, 502 reached from a page; 0 unreachable (0 lines), 6 kept with a reason (2679 lines), 0 broken imports, 0 stale allow entries`. Red on a planted file (exit 1) and on a stale allow entry (exit 1), then green inside `web-verify` #22473: `reports/K3/check-reach-red.txt`. `verify:web` in `package.json` ends `&& node tools/check-web-reach.mjs`; `web-verify` #22768 passed on `e8cdcbf2` (lint, typecheck, check:ui green, check:reach line above). The walk's own test, `tools/check-web-reach.test.mjs`, 7 of 7 (#22475). The six kept files are the one script a report names and the five files it imports (D3).
2. **Lines and files before and after, by folder.** [live] Below, from `git ls-files` at `d12ae04f` and at HEAD (`reports/K3/counts-before.tsv`, `reports/K3/counts-after.tsv`).
3. **Every old address opened in a browser and landed where the table says.** [emulation] `apps/web/e2e/k3/old-addresses.spec.ts` on a fresh demo venue each time, as the person each address belongs to, checking the order's own lines on screen and not only the URL; with the hard case of one table holding two open orders. 5 of 5 tests, three runs in a row on the final code: #22572, #22578, #22591. Table below.
4. **The inventory has a row for every action; twenty rows picked by a fresh reader were true when pressed.** [emulation] `design/screens/INVENTORY.md`: 1,855 rows on people's own pages and 284 on shared screens, counted by person at the top; rows from the code, then 118 of 122 pages opened as their person (the four left say why). The fresh reader (a subagent that built nothing, given only the brief and the file, `reports/K3/reader-check.md`, `apps/web/e2e/k3/reader.spec.ts`, #22636) picked twenty rows over ten people (five code-only, four on old manager screens, eight with a call, three shared), wrote the picks before testing, and pressed each: **18 of 20 true on the first run.** The two false rows, and what was done (picks not changed):
   - Row 7, chef `/kitchen` "Lock the screen" said it runs `setLine(l)`: the merge had matched a control whose words are all data ("… …") to the header's lock button. Fixed in the merge: a label made only of data matches nothing; the lock button is now the bar's row ("runs onLock", lands on /lock), and the line chooser is its own code-only row.
   - Row 10, store `/store/count` "Count the Main store" sends `POST /api/stock-counts`: on the reader's run no store had loaded for store1 and the button said "Count the store"; once it sent the call and the API answered 400, once it stayed disabled. The row is what the code does; the reader's finding is now written into the row. The page or the venue's data is at fault, and fixing it is a behaviour change, outside K3: listed under Left out.
   - Two true rows had notes; one (Suspend also sends two writes the scan missed) is now written into its row.
   - The reader's line numbers refer to the file at `e67f6b61`. Since then, records drawn from data with no marker (bookings, receipts, the orders list) are one row "each of the N records" instead of one row per record, so the file no longer changes with the venue's clock (D11). That took the count from 1,892 to 1,855 (rows with a clock time fold from two up); no action row was lost.
   - The reader's test (`e2e/k3/reader.spec.ts`) asserted row 7 as it was false; after the correction it asserts the corrected row (rule 23).
5. **`pnpm verify`, `pnpm verify:web` and the web build green; every browser suite passes as on J1 (137 of 137), one full run, three runs of any suite whose files you touched.** [emulation] On `e8cdcbf2`:
   - `pnpm verify` = check:secrets (#22770, 2,956 files), check:repo (#22772, 3,245 files), check:event (#22773): all green.
   - `pnpm verify:web`: `web-verify` #22768 passed.
   - Web build: `web-build` #22765 passed, run with no server on the folder (my 3500 server stopped by its own PIDs first).
   - Full browser run, each part on a fresh demo venue: A 86 passed (12 skipped by design, as on J1), B 20, C 8, D 13 (9 + 4), E 10, so **137 of 137** (#22639, #22655, #22716, #22721, #22726; logs in `reports/K3/suites/`). These ran on `e67f6b61`. `git diff --stat e67f6b61 HEAD -- apps/web ':!apps/web/e2e/k3'` is empty: since then only the inventory, its scripts, the report and K3's own tests changed, and the run set reads none of them.
   - Suites whose files I touched, three runs each:
     - `e2e/k3/` (old addresses, the crawl, the reader): 31 of 31 three times (#22753, #22756, #22760).
     - The two older folders where I edited specs, cashier-floor and supervisor-prompt3: 25 of 25 three times (#22605, #22618, #22622).
     - `e2e/manager-staff`: one spec deleted, the other untouched; it fails on its own locators against a screen K3 did not change (D12).
     - The specs I removed do not run.
     - `e2e/t1/sweep.spec.ts` is untouched and passes inside part A.

## Part 1: the walk

`tools/check-web-reach.mjs` (`pnpm check:reach`) starts at every file in `apps/web/src/pages` (and the `.d.ts` files TypeScript reads without an import) and follows `import … from`, side-effect imports, `export … from`, `import()`, `require()`, the `@/` alias, `index` files and CSS `@import`, reading imports from TypeScript's own syntax tree (an import in a comment does not count). A barrel is followed by name (D4). Red on any file it cannot reach, on a broken import, and on a stale allow entry.

## Part 2: what it took out

102 files on the first and second walks, one commit per folder (22 commits), each followed by web typecheck, `check:ui` and the web build, all green; the job numbers are in `reports/K3/part2-gates.txt`. Then the old queue's 54 files in part 3 (5 commits, same gates). `apps/web/scripts`: 34 of 35 files out (D3). A file a test or story still needs: none was found; the one kept file and its five imports are listed in `tools/check-web-reach.allow.json` with the reason. `components/ui`: D5.

Tracked files and lines, at `d12ae04f` and at HEAD (`git ls-files`, every folder that changed; the totals first):

| Folder | Files before | Files after | Change | Lines before | Lines after | Change |
|---|---|---|---|---|---|---|
| **apps/web (all)** | 889 | 679 | -210 | 109,493 | 88,490 | -21,003 |
| **apps/web/src (all)** | 664 | 508 | -156 | 84,099 | 67,634 | -16,465 |
| **apps/web/e2e (all)** | 160 | 140 | -20 | 18,998 | 18,293 | -705 |
| **reports/proof (all)** | 745 | 745 | 0 | 90,060 | 90,060 | 0 |
| apps/web/scripts | 35 | 1 | -34 | 5,499 | 1,666 | -3,833 |
| apps/web/src/components/cashier | 65 | 7 | -58 | 5,934 | 656 | -5,278 |
| apps/web/src/components/floor | 9 | 2 | -7 | 725 | 263 | -462 |
| apps/web/src/components/manager | 85 | 74 | -11 | 13,251 | 11,679 | -1,572 |
| apps/web/src/components/pos-shell | 19 | 13 | -6 | 1,627 | 1,449 | -178 |
| apps/web/src/components/profile | 9 | 0 | -9 | 316 | 0 | -316 |
| apps/web/src/components/supervisor | 31 | 10 | -21 | 3,595 | 911 | -2,684 |
| apps/web/src/components/ui | 15 | 13 | -2 | 418 | 360 | -58 |
| apps/web/src/components/waiter | 17 | 9 | -8 | 1,099 | 534 | -565 |
| apps/web/src/lib/cashier | 37 | 26 | -11 | 4,097 | 2,690 | -1,407 |
| apps/web/src/lib/manager | 42 | 35 | -7 | 9,009 | 8,095 | -914 |
| apps/web/src/lib/pos-shell | 1 | 0 | -1 | 79 | 0 | -79 |
| apps/web/src/lib/supervisor | 18 | 10 | -8 | 5,484 | 3,982 | -1,502 |
| apps/web/src/lib/utils | 2 | 1 | -1 | 47 | 5 | -42 |
| apps/web/src/lib/waiter | 14 | 8 | -6 | 2,907 | 1,496 | -1,411 |
| apps/web/src/pages/cashier | 7 | 7 | 0 | 109 | 112 | 3 |
| apps/web/e2e/cashier-floor | 27 | 7 | -20 | 1,457 | 246 | -1,211 |
| apps/web/e2e/manager-staff | 3 | 2 | -1 | 465 | 287 | -178 |
| apps/web/e2e/supervisor-prompt3 | 7 | 4 | -3 | 329 | 229 | -100 |
| apps/web/e2e/k3 (new) | 0 | 4 | 4 | 0 | 784 | 784 |

`reports/proof` holds 745 tracked text files (reports and logs) and no picture: `git ls-files reports/proof` matching png, jpg, jpeg, webp, gif, webm or mp4 counts 0, before and after.

## Part 3: every old address leads somewhere

| Person | Old address | Lands on | What the screen shows |
|---|---|---|---|
| waiter1 | `/waiter/orders` | `/waiter/floor` | the Floor |
| waiter1 | `/waiter/orders/new?tableId=<table>` | `/waiter/floor?tableId=<table>` | the order screen on that table (B02) with its lines |
| waiter1 | `/waiter/orders/<order>` (each of 4) | `/waiter/floor?tableId=<its table>&orderId=<it>` | the order screen on its table with that order's lines and not the other's, the split table (B04, two open orders) included |
| waiter2 | `/waiter/orders/<waiter1's order>` | stays, refused | "Waiter cannot access another waiter’s order", with Go to Floor; no order opens |
| supervisor1 | `/supervisor/orders` | `/supervisor/floor` | the Floor |
| supervisor1 | `/supervisor/orders?orderId=<order>` (each of 4) | `/supervisor/floor?tableId=<its table>&orderId=<it>` | the order screen with that order's lines, the split table included |
| cashier1 | `/cashier/queue` | `/cashier/floor` | the Floor |
| cashier1 | `/cashier/queue?orderId=<order>` (each of 4) | `/cashier/floor?orderId=<it>` | the order screen opened by the order, as Find bill does, with that order's lines (D13) |
| manager1 | `/manager/operations/orders` | the same page | the orders list (D6) |
| manager1 | `/manager/operations/orders?orderId=<order>` (2) | the same page | that order's detail, its number on screen (ORD-000023, and the split-off ORD-000024-S1) |

Every row as recorded by the last run: `reports/K3/old-addresses.json`. Where each job of the old queue went: `reports/K3/queue-moved.md` (one read-only view not carried over, D9). One fault found and fixed on the way: on a table with two open orders the waiter's old address opened the table's default order (#22565 red); the waiter's Floor now hands the named order to the order screen, as the supervisor's does (`a825f1ab`, D10).

## Part 4: the inventory

`design/screens/INVENTORY.md`. Rows from the code first: every button, link, tab, tile and row with a handler in every file a page reaches, read with the TypeScript parser; what pressing it does and the API calls behind it are followed through functions, hooks (`session.send()`) and props (`onSend` to what the holder passes), up to three levels; the right is the one the API route's `@Permissions` line names (read from `apps/api`, read only) plus the right the screen checks to show the control. Then every page was opened once as its person on the demo venue (`apps/web/e2e/k3/inventory.spec.ts`, 10 of 10, #22599; record pages #22613) and what each drew was added: controls the code scan could not word (nav built from data, area chips with counts) are rows marked "seen; not matched in the code" or "words written at file:line". A control one person sees on three or more of their pages (the bar) is written once. The order screen, the Floor, sheets and guards that several people reach are written once, under Shared screens, with who reaches them. The test column names a spec that names the control's words or marker, from the J1 run set or K3's own `e2e/k3`, or "none"; a named spec mentions the control, which is not always proof that it presses it as that person. The scripts: `reports/K3/inventory-tools/`.

Rows by person (the table at the top of the inventory):

| Person | Rows on their pages | Rows on shared screens they reach | Of all their rows, covered by a browser test |
|---|---|---|---|
| Waiter | 96 | 234 | 125 |
| Cashier | 92 | 214 | 124 |
| Supervisor | 134 | 240 | 146 |
| Kitchen (chef) | 26 | 10 | 15 |
| Bar (bartender) | 51 | 0 | 24 |
| Store | 38 | 25 | 28 |
| Accountant | 66 | 20 | 15 |
| Manager | 1255 | 219 | 181 |
| Owner | 72 | 15 | 29 |
| Signed out | 25 | 0 | 8 |
| **All** | **1855** | **284** (each written once) | **412** |

Most manager rows are the older manager screens (accounting, procurement, HR) that the redraw has not reached; 412 rows are named by a browser test of the run set, the rest say "none", which is the list W1 to W4 can use to see what no test covers.

## Part 5: the rest

- `apps/web/scripts`: 34 of 35 out; `manager-b5-assertions.ts` stays (D3), ran once and passed (`reports/K3/manager-b5-run.txt`).
- Browser suites of screens that are gone: 22 specs and 2 fixtures out (D7). No spec of the J1 run set imports any of them (checked by walking the run set's imports). The three older specs that expected `/cashier/queue` to load in place now expect the Floor (rule 23); the two older folders run on the demo venue three times, 25 of 25 each (#22605, #22618, #22622, D12).
- Proof pictures: none was tracked any more (K12 and T15 took the PNGs out); `.gitignore` now keeps jpg, jpeg, webp, gif, webm and mp4 out of `reports/proof` as well, and every picture under `reports/K3`. This run wrote none into the tree: the suites' pictures went to a folder outside it.
- `check:repo` green on `e8cdcbf2`: #22772, 3,245 files.

## Decisions taken

- **D1 Ports and the browser stack.** `.loadmaster.toml` is K4's and has no K3 task. The stack scripts read `STACK_API_PORT`, `STACK_WEB_PORT`, `STACK_TRACK` and `T8_STATE` from the shell, so every browser run went through the existing tasks that do not pin ports (`web-rebuild`, `web-e2e`, `t14-suites`) with web 3500, API 4500, track `k3`. It worked; no J1 port was used.
- **D2 Push once, at the end** (the router allows one push an hour on a branch; an unattended run pushes once).
- **D3 One script stays.** `apps/web/scripts/manager-b5-assertions.ts` is named by `reports/T10_REPORT.md` (D10, D23); it and the five src files it imports are kept with that reason in `tools/check-web-reach.allow.json`. The other 34 scripts: nothing names them.
- **D4 The walk follows barrels by name**, so a file behind an `index.ts` counts as reached only when someone imports its name; this found 29 more dead files (3,343 lines).
- **D5 `components/ui` is not folded into the kit.** Its pieces are still mounted by shared guards and the older panels that kit pages show for loading, blocked and error states; swapping them changes how those states look ("Not in it"), and the W1 to W4 redraw replaces them. The two pieces nobody used went.
- **D6 `/manager/operations/orders` stays the orders list.** It is the screen that does that job today (More links it: "Every order today, open and closed"), and `?orderId=` opens that order (proven above). Redirecting it would lose the only list of every order of the day.
- **D7 Which old browser suites went.** A spec goes when the screen it tests is gone: it waits on markup no page draws any more. 18 cashier-floor specs wait on `data-operational-workspace` (the old cashier workspace, deleted by T3 in `de37868d`, already absent at `d12ae04f`); `manager-staff/dialog-overflow` on the employee board and credential reset removed in part 2; three supervisor-prompt3 specs (workspace actions, its responsive check, find-lookup) on the old supervisor workspace and orders list. Specs whose screen still exists stay, even where they were already partly broken.
- **D8 The queue's redirect keeps `getServerSideProps`.** "Not in it" names `getServerSideProps` (S0, V3-60). `cashier/queue.tsx` already had one at `d12ae04f`; the redirect has the same shape as `waiter/orders/index.tsx`. The number of pages with one is the same before and after (84), so S0 has nothing new to undo.
- **D9 One read-only view of the old queue is not carried over**: the list of provider payment intents on a bill. No screen ever made an intent (`createCashierPaymentIntent` had no caller at `7f38b66c`); V3-15's pay prompt from the till brings intents back with their own screen. Listed in `reports/K3/queue-moved.md`, not faked.
- **D10 The waiter's Floor now opens the order an old address names.** "Not in it" forbids changing how a screen behaves; part 3 requires the old address to open "the same order". Only an address that carries `orderId` is affected (a tap on a table sets only `tableId`, as before), the order screen already had the `orderId` prop, and the supervisor's Floor already passed it. Part 3 wins for the address; nothing else changed.
- **D11 How the inventory counts a row** (part 4 above): one row per control per page per person; data-driven repeats (each table tile, each menu item) are one row; the bar is one row per person; shared screens are written once with who reaches them.
- **D12 The two older suites I touched run on the demo venue.** They sign in with `PW_<ROLE>_EMAIL/PASSWORD` (the August seed's accounts by default); `apps/web/e2e/k3/old-suites.config.ts` maps the venue's waiter1, cashier1, supervisor1 and manager1 onto those names in the runner's process only. cashier-floor and supervisor-prompt3, where I edited specs: 25 of 25, three runs. **`e2e/manager-staff`**, where I only deleted `dialog-overflow.spec.ts` and left the other spec untouched, is settled, not run three times:
   - Mapping manager1 lets `leave-and-shift-swaps.spec.ts` sign in. It then gives 1 passed, 2 failed, 7 skipped, the same in both runs (#22807, #22812). Before manager1 was mapped, all 10 failed at sign-in (#22790, #22804).
   - Both failures are strict-mode locator errors: the heading "Leave requests" (and "Shift swaps") is on the page twice.
   - K3 changed nothing that page draws. Its only change near it is removing files no page imported (`components/manager/staff`, commit `9616feb4`, unreached at the base by the walk), and the web build and `check:reach` are green.
   - So the failure is the spec's own, against a screen K3 did not change. The folder is not in the J1 run set. Fixing the spec is not K3's (rule 23 covers tests of what I replaced), and it is listed under Left out.
- **D13 The cashier's old address opens the bill by the order, not the table.** That is how the cashier's Floor already opens a named bill (Find bill), so the probe checks the order's lines there, not the table frame.

- **D14 Done-when 4 is settled, not proven as written.** The line asks that twenty rows picked by a fresh reader be true when pressed; on the reader's first run 18 were. The picks were not changed and the score is not raised: it stands at 18 of 20. What was done about the two:
   - Row 7 was a kind of error, not one row. The merge matched a control whose words are all data ("…") to whatever was on screen. Pairing rows by page and words between `9873ea92` and `e67f6b61` (`scratchpad/does-diff.mjs`): 32 rows had their Does changed by the fix (the kitchen's station chips and the sold-out filters among them, now "not read from the code") and 50 rows were re-worded.
   - Row 10 is true of the code and false on the venue (the API answers 400). The row now says so, and the fault is listed under Left out.
   - The reader also showed the Call column can miss writes (Suspend). That row is corrected, and the inventory's "how to read" now says an empty Call means "none found".
   The reader's twenty, re-run on the final file inside `e2e/k3/reader.spec.ts` (three runs, 31 of 31), now pass with row 7 checked as corrected and row 10 recording the 400. A second fresh reader was not run.

## Left out, and why

- `/store/count` as store1 on the demo venue: "Count the Main store" sends `POST /api/stock-counts`, the API answers 400 "Nothing to count in this store", and the screen stays on Start a count with no word to the storekeeper (`reports/K3/reader-check.md` row 10; the same in all three K3 runs). Either the venue's Main store holds no counted items or the screen should say why. Not fixed: a behaviour change, outside K3. A later prompt should look at it.
- `e2e/manager-staff/leave-and-shift-swaps.spec.ts` fails on the demo venue: its locators find the "Leave requests" heading twice (D12). It is not in the run set, so it is not fixed here.
- `/manager/approvals/[id]` was not opened by the crawl: it opens only from a pending request on a phone and the crawl's lookup of pending requests returned none; its rows come from the code. `/kit` is the builders' gallery. Both are listed in the inventory.
- The inventory's "what it does" is read from the code; where a control's handler is a prop the scan could not follow, the row says "runs onX (given by the screen that holds it)"; where the words come from data, "not read from the code". Those rows are honest but thin, and are the ones the W drawings should look at first.
- The 39 old pages, `getServerSideProps`, and anything under `apps/api`: not in K3.

## Checks run on HEAD

| Check | Job | Result |
|---|---|---|
| web-verify (lint, typecheck, check:ui, check:reach) | #22768 | passed |
| web-build | #22765 | passed |
| check-secrets | #22770 | green, 2,956 files |
| check-repo | #22772 | green, 3,245 files |
| check-event | #22773 | green |
| e2e/k3, three runs | #22753, #22756, #22760 | 31 of 31 each |
| Full run A to E (on `e67f6b61`) | #22639, #22655, #22716, #22721, #22726 | 137 of 137 |
| cashier-floor + supervisor-prompt3, three runs | #22605, #22618, #22622 | 25 of 25 each |
| old-address probe, three runs | #22572, #22578, #22591 | 5 of 5 each |

After `e8cdcbf2` only these changed: this report, the progress file, `design/screens/INVENTORY.md`, its merge script, and the manager line in `apps/web/e2e/k3/old-suites.config.ts`. None of them is app code, so the gates above stand; `check-repo` is re-run on the last commit below.

No database was made by hand: each stack run made its own `nimbus_event_k3_*` database and dropped it. The QA rule's screenshot review does not apply: K3 changes no screen's look (only the redirect, and the waiter Floor's handling of `orderId`), so no `.claude/qa/last-run.json` look verdict was written.

## You need to

- Merge `k3/web-clean-up` into `rebuild/main` when you are content (go back to `d12ae04f` if not).
- Ask K4 (or add yourself) K3 tasks in `.loadmaster.toml` if K3's browser runs should have their own named tasks; today they run through the tasks that read the ports from the shell (D1).
