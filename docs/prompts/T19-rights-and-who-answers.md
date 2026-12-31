# T19: rights that are handed down, and who answers when somebody is away

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.
Skills: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8). Then read as files `docs/skills/connected-systems/SKILL.md` and `docs/skills/anticipate-gaps/SKILL.md` (small mode: the grid goes into `reports/T19_GAPS.md` before the first code).
Model: Opus. Size: 4 to 5 normal prompts, one long run. Commit after every part.
Folder: `~/Code/nimbus-t19`, branch `t19/rights`, cut from `rebuild/main` after T17 was merged.
Ports: API 5200, web 4100. Databases: `nimbus_event_t19_…`. Redis: none.
Ship policy: commit after every part, push only `t19/rights`, and only when `pnpm verify` is green on that commit. You never merge into `rebuild/main`, and you never deploy.
You own: `apps/api/**`, `packages/**`, `tools/check-register.mjs`, `docs/MODULES.md`, and your own files in `reports/**`. In `apps/web` only the calls and types that a changed answer needs.
You never touch: any existing migration (new ones only), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`, the look of any screen. No new package.

**Before anything else:** `test -f reports/T17_REPORT.md` and a green `loadmaster run api-e2e` on your own fresh database.

## Why

- "The owner can give the manager each permission… the same manager does the same for the supervisor." "He has super rights, he can perform anything anyone can perform." (Moses, 26 Dec 2026.)
- Today a right belongs to one of 17 fixed roles that every business shares. Nobody can be given one right, or a right for one night, or a limit, and nobody can stand in.

The real case, your first end-to-end test. Saturday 26 December 2026, 20:00, 40 tables open. The cashier goes home sick. The supervisor and a waiter count the drawer, each with a PIN, and the till goes on in the supervisor's name; the first till is closed with its own difference. From then on the supervisor answers nothing new: a discount of 30,000 goes to the manager. The manager is away, and her stand-in is asked. Nobody answers for 3 minutes, so the supervisor does it alone, and it says so on the owner's list. A second of 30,000 in the same evening is refused: 50,000 is the limit for the evening, not for one act. At midnight the stand-in ends by itself. On Sunday the owner takes the supervisor's extra right away while she is signed in, and her next press is refused within 5 seconds.

## Read

`docs/direction/v3/04_RIGHTS_AND_SIGN_IN.md` parts 1, 3, 4, 5, 9, 10 and the checks at its end (rules RS5 to RS30 and RS45 to RS50 bind you; passkeys, devices, days and screens are other runs). `design/venue/SCREENS.md` rules S-10 to S-20, S-36, S-44, S-45, S-47. V3-31, V3-62, V3-68, V3-80 and V3-100 to V3-102 in `13`. The rows of `books/actions.json` whose run is `T19`. `reports/T17_CONNECTIONS.md`.

## What the planner saw (31 Dec 2026, on `bc5a59ab`; check each)

- `Role.name` is unique for the whole system: one "Manager" for every business. `UserRole` has an organisation and a branch, both may be empty, and an empty one counts everywhere. An invitation writes it empty.
- Rights for a branch are read from the database at each request; without a branch the token's own list is used.
- "Suspended" on an employee changes the employee, not the account: check whether the person can still press.
- An ask climbs after a number of minutes; nothing knows a stand-in, a limit for an evening, or "alone".
- `payroll/pay-privacy.ts` hides amounts from the manager. Prove it holds on every pay route, file and export.

## Parts

**0. The second reading of T17, and five repairs.** You built none of it. The planner read the sources, the clock, the outbox and the account doors. The doors and the fence hold. Repair each of these with a test that was red first:
  a. **Tonight's sales are too low, every night.** While a day is open the register counts closed bills only, but the usual it is set beside counts everything those nights had sent by that minute, because their bills are closed by now. With 40 tables eating, the owner reads "behind", and the forecast sits on its floor of 0.7. `02` says: sent, unvoided lines, paid or not. So for an open day every measure of sales, guests, units and cost counts what was **sent**, on open bills too, and the answer says how much of it is not paid yet. A closed day does not change; day-tax does not change. Test: the same evening five Saturdays running, 40 % of the money on open tables at 20:12. The change reads 0 %, and the forecast is the usual whole evening.
  b. **A refund of an amount gives no VAT back.** 118,000 returned lowers net sales by 118,000, not by 100,000, and the venue owes tax on money it gave back. A refund with no lines, and a void after closing, are shared over the bill's lines by value, each with the tax that line kept (V3-49). Day-tax, the register, the receipt and the refund paper agree. Old refunds with no lines are filled in by a migration that says how many.
  c. A lease and a message's lock are counted from the start of the beat, not from the moment they are taken. After a long beat another server may take what is still running. Use the time of the taking.
  d. The clock writes three lines into `change_log` for each beat of each job: about 11,000 a day for one venue, in a log nobody can empty and that the Nimbus box will have to copy. Records that can be worked out again (`job_runs`, `day_totals`, `day_total_builds`) leave no line. They stand on one named list with the reason, and the check refuses any other table without the trigger.
  e. **The owner holds every right again** (RS5; V3-100). L1 kept the books' writing keys from him, on the planner's prompt, and then needed an exception so that he could open an accountant's account. Give him the keys, mark what he writes alone "owner acted alone", and take the exception out of `covers-target.ts`.
  Then attack T17's five places yourself, three tests each. Say what held.

**1. Rights that belong to a business.** A role is the business's own copy of ours: it can be renamed, changed, copied, put away. A person holds a role at one branch, with a first and a last day. Each `UserRole` with no organisation gets its own, from the membership; where it cannot be told, the report lists it and the right does not count. On top: extras and removals for one person, with who gave it, why, from when and until when. A removal beats everything.

**2. What stops a person from giving too much.** Nobody gives what they do not hold here today, nor more than their own limit, nor for longer than they have it, nor to themselves, nor to somebody at their own level or above. Waiter, cashier and supervisor can never be given buying, supplier, invoice or ledger rights. Nobody below the owner can be given pay, and `pos:hr:compensation:read` can never be given to a manager. The six acts of the owner (RS10) cannot be given at all. A right on money, pay, people or a locked month needs a second person. The last owner cannot be removed. Two duties that must be apart are named before the save (RS17, B-RGT-011).

**3. For one night, and in somebody's place.** A right with an end that ends by itself: 12 hours from a supervisor, 30 days from a manager, 90 from the owner. It cannot be passed on. A stand-in has dates, says yes, gets the rights of the other except pay, personal details and giving rights; each entry carries both names; the two never ask and answer each other.

**4. Limits that add up.** For one act, for one person's evening, and for a supervisor's own word together with her yes to others (S-15). Ten small ones are one large one. Two at the same moment cannot both pass. They are settings of the venue, with the values of S-12, S-14 and S-15 as the start.

**5. One way to ask.** The built `ApprovalRequest` for every kind, and leave and shift swaps come into the same list. Whoever answers holds the right here, is not the asker, and is on shift. Nobody answers in 3 minutes: the next person up, or the stand-in. After that a supervisor who holds a till may do it alone up to 50,000 in the evening, and it is said (V3-62). An answer is for one ask, one amount, one version, once; a change asks again. The asker sees the answer.

**6. The drawer.** Take over a till (V3-62): two people count, the old till closes with its own difference, a new one opens in the new name with what was counted, and somebody else checks it. Count a drawer without warning. The second name with a PIN on the safe, on a pay-out above 20,000, on pay-outs with one name above 60,000 in an evening, on a deposit, and on a till's change money. The answer to a count never says what should have been there.

**7. Out at once.** Stopped, let go, role changed, right taken back: the next press is refused within 5 seconds on every device, and the open sign-ins end. Their tables, their asks and their till go to the supervisor, who is told (S-36, S-47).

**8. "May I?", and from whom.** One endpoint answers go, ask (and who) or no (and why) for a person and a record. A person's rights come with where each came from. A log of every change of rights that nobody can alter. "Who can…?" is T33.

**9. What still stands open tonight.** One list that a day must answer before it closes: open bills, tills, asks, goods not signed for, orders not sent, people still on shift, lone acts that nobody has checked. It gives each with its person and its own page. T21 uses it to close the day.

## Not in it

Screens (S1, S3, T22). Passkeys, devices, lost machines (T20). The states of a day (T21). Mirror a person, "under review" (T33). Rights over several branches (T50). WhatsApp or push.

## Done when

1. The real case passes as one end-to-end test, three runs in a row.
2. The five repairs of part 0, each red first; for a, the 5 Saturdays in the report, with the figure, the change and the forecast before and after.
3. Every check of `04` that belongs here was seen red on its planted fault: the ceiling, never to oneself, the last owner, a right that has ended, a stand-in who passes on, the wall of RS7, pay to a manager, no answer to one's own ask on any channel.
4. Ten acts of 15,000 at once against a limit of 100,000: six pass.
5. A person stopped while signed in on three devices: the next press on each is refused within 5 seconds.
6. For each of the 17 roles: rights before and after, equal except for what part 0e and V3-101 say. The table is in the report.
7. Every route still has a key; every key is in `rights.ts`; the owner holds all but those with no row.
8. The manager sees no person's pay on any route, page, file, export, message or line of the trail: a test walks them all.
9. New migrations only, on an empty database and on a copy of the demo venue made before this run.
10. API e2e in both orders 0 failed; the browser run 137 of 137 or better; `pnpm verify` and `verify:web` green.
11. `reports/T19_CONNECTIONS.md`: a row for each new record and act: what it changes, who is told, where they see it, which report it lands in, or the run that brings it.

## Report

`reports/T19_REPORT.md`, then a block of ten lines at most that opens with the verdict and ends with `You need to: …`. Name the commit to go back to, and the five places a second reader should attack first. Then STOP.
