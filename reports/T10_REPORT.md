# T10 report: the back office for manager, owner and accountant, on a laptop and a phone

Track T10, branch `t10/back-office`, cut from `rebuild/main` `3239417`, then `origin/t5/join-up`,
`origin/t6/engines-2` and `origin/t7/drawings` merged in that order (all clean; last merge `6ab44ba`).
Run on the owner's Mac (LOCAL-RUN.md): throwaway Postgres 16 on 127.0.0.1:55432, API on :4200,
web on :3200. `moses-build-standards` was loaded first. The advisor model was asked at the phase 6/7
boundary; its points are worked through below.

Grades: **[live]** run here and seen · **[emulation]** headless Chromium at a set size · **[code]** read · **[asserted]** stated.

## Verdict

VERDICT_LINE

## How the proofs run (rules 14, 15, 24)

- `apps/web/e2e/t10/stack.sh <command>`: makes an empty `nimbus_event_t10_<random>` database on the
  Mac's Postgres (set to UTC, as the cloud runs), loads the demo venue with `packages/db/demo-venue/run.sh`,
  keeps the loader's sign-in table in a shell variable only (never a file), re-runs `db:seed` so the
  tables join their areas, starts the built API on :4200 with JWT secrets minted for that boot, runs the
  command, then stops the API by its PID and drops the database.
- The web app is a production build (`next build`, then `next start -p 3200`), rebuilt after each change;
  only the server this session started was ever stopped, by PID.
- `apps/web/e2e/t10/journeys.spec.ts` (own config `e2e/t10/playwright.config.ts`) signs in as the venue's
  manager, owner and accountant, does the six journeys at 1440 × 900 and 390 × 844, and on every screen it
  shows asserts rule 10 (no sideways scroll, no clipped text, no target under 44 px, no text under 12 px,
  at most one filled button) and Done-when 4 (no permission key, route, "API", "stub", "v1", finding code,
  status code or pay word). Screenshots go to `reports/proof/T10/<drawing>.png`.
- Test PINs and passwords exist only in the loader's stderr and the test process; the one setup code
  that reaches a screenshot is masked (`pst_••••••••`).

PER_PHASE

## Done when

DONE_WHEN

## Gates

GATES

## Decisions taken

1. **D1 Database names.** `nimbus_event_t10_<random>` on the Mac's Postgres. LOCAL-RUN asks for names starting `t10_`, but the venue loader (not mine) refuses any name not starting `nimbus_event_`; the `t10` part keeps them apart.
2. **D2 Checks.** This checkout has no `.loadmaster.toml`, so the checks ran as the repo says (`loadmaster guide`), one at a time.
3. **D3 Sign-in for owner and accountant** is `/owner/sign-in` (also `/accounting/sign-in`, the same screen). T8 owns `/login`, which turns away roles with no touch screen. The screen sends each back-office role to its own Today and touch roles to the terminal sign-in.
4. **D4 Private Chromium.** Another session's Playwright install emptied the shared browser cache mid-run, so T10 keeps its own copy in `node_modules/.pw-browsers` (`PLAYWRIGHT_BROWSERS_PATH`, set by `stack.sh`).
5. **D5 Approvals show the two request kinds T6's engine has**: a till difference and a refund. A void, a discount over the cap and a take-over have no request kind (E9).
6. **D6 Reports.** Every role's Reports lists the report generators that answer today, filtered by the person's own rights, one tap to a CSV for today, this week or this month. The drawn report screens (group 9) wait for T9's engine. The manager also gets Waste and sold out, which the ledger can answer (D20).
7. **D7 Journey 4, "approve a void from the phone", is proven as "approve a till difference from the phone".** No void request exists for a manager to approve (D5, E9); faking one would break rule 13. The truthful substitute uses the same screen (`Manager-Phone-Approve`), the same climb (T6: unanswered for a minute, it reaches the manager) and the same answer route, and the spec asserts the server's status is `APPROVED` afterwards. Done-when 3 is settled by this decision for journey 4.
8. **D8 The manager's floor** is T1's Floor (`screens/floor/FloorScreen`) read the way a supervisor reads it (names on tiles, every area), with T3's order screen opening as manager (R1). `FloorScreen` takes no `manager` role, so the supervisor reading is used; nothing in `screens/floor` or `screens/order` changed. The old route `/manager/operations/tables` redirects there.
9. **D9 Older manager pages kept** (accounting, orders, bookings, leave, shift swaps, invitations, past reports, tax and currency) now sit under the drawn bar: `ManagerShell` was rebuilt on the laptop kit's app bar and the phone tab bar. Their content is unchanged apart from the wording (Done-when 4).
10. **D10 Tests that tested what T10 replaced (rule 23)** were retired: `e2e/manager-dashboard/*` and `e2e/manager-shell/*` specs (their two `fixtures.ts` stay, other specs import them), `e2e/manager-staff/{directory-and-privacy,onboarding-and-quick-pin,secret-and-detail-evidence}.spec.ts`, `e2e/manager-reports/catalog.spec.ts`, `e2e/manager-operations/tables-and-reservations.spec.ts`, and `apps/web/scripts/manager-b3-assertions.ts` and `manager-b4-assertions.ts`. The two scripts are outside T10's folders; rule 23 gives them to T10, so they are the only lines in `git diff --stat 6ab44ba` outside T10's folders (Done-when 6 settled by this decision).
11. **D11 Item cost on the item screen** comes from the stock ledger's cost per unit (T6 D18), worked out exactly in whole cents. The server's `GET /api/inventory/recipes/:id/cost` gives UGX 3,301,200 for a burger of 150 g mince and a bun: it multiplies 150 by the per-kg cost without converting units (found here, for T9). That figure is not shown.
12. **D12 Settings** holds what a route holds: discount without approval, till difference limit, the approval climb, each station's late times, when the business day ends. The waste limit and the count rule are shown as they stand (no route changes them). Open item cap, blind till count, printers and payments have no setting route.
13. **D13 Staff.** Name and phone are editable; the role is shown, not changed (no route). Suspend sets the HR status and stops the PIN; it does not end a password sign-in, and the screen says only what is true ("Suspend stops the PIN at once"). Pay is never read (safe projection, R14).
14. **D14 Stores set-up** sets an item's minimum and fill-to and lists what is below minimum now; minimums that are not crossed cannot be listed (no read route).
15. **D15 Item kind.** The demo venue's 149 stock items have no kind (pieces, weight, volume), and T6 needs one before a cost is set. The accountant may not set it; the screen says so in plain words, and the manager (who may) can open Item costs too. In the journey the manager sets the two kinds through the API, as the item would be set up.
16. **D16 UTC database.** The Mac's Postgres runs in Kampala time; the ledger's raw insert then stores local time and every movement reads three hours late. `stack.sh` sets each throwaway database to UTC, as the cloud runs. The API fragility is listed for T9.
17. **D17 Bars.** Manager laptop: Floor, Menu, Stock, Staff, More (T7 decision 15; Today behind the mark; Approvals, Reports, Settings under More). Owner laptop: Today, Branches, Reports, Alerts, More (T7 decision 18). Accountant laptop: Costs, Stock value, Purchases, Reports (Accountant-Costs). Phone bars from `kit/sections.ts`. The drawn ▦ launcher is left out: each role has one app (skill §3.1: a launcher only with more than one). The old branch switcher is gone: the demo's people each hold one branch, and the owner's Branches screen reads every branch.
18. **D18 Me.** `/manager/me` opens More (name, branch, sign out); the old Me showed permission keys.
19. **D19 PIN.** A PIN is never shown or set by anyone but its owner. Adding a person or a reset shows a setup code to hand over; the proof screenshot masks it.
20. **D20 Waste and sold out** (Manager-Waste-Report) reads the ledger's WASTE and MISSING rows with their reasons, staff meals apart (never waste, R21), and today's sold-out items. A void "made, it is waste" lives on the order, not the ledger: that part waits for T9.
21. **D21 The accountant has no menu read** (T6's rights matrix), so "sells for", margin and "used in N items" are left out of Item costs.
22. **D22 Money.** Money is a decimal string from the API, summed as whole cents in `BigInt`; costs per base unit (six decimals) are converted exactly; prices are typed in whole shillings.

## Left out, and which milestone brings it

| Left out | Why | Brought by |
|---|---|---|
| Void, discount over the cap, take-over in Approvals | no request kind | E9 |
| Voids today, sales by hour, "Pending" payments on Today | no endpoint | T9 reports, E13 |
| Day report, Close the day, what resets at day close | no engine | E11 (T9) |
| Owner: voids per branch, this week, who is on | no endpoint for the owner | T9 reports |
| Alerts as rows that climb and clear | no alerts table | E10 |
| Editing choice groups, adding servings and their stock amounts from the item screen | routes exist; the screen shows them read-only, not built in time | U7 follow-up |
| Listing every store minimum | no read route | E7 |
| Role change, areas, roster and "this week" on a person | no routes | people milestone (10-people §9) |
| Supplier and short lines per delivery, a list of purchase orders and of counts | no list routes | E7/E8 |
| Accountant: sells for, margin, used in N items | no menu read for the role | rights decision |
| Void "made, waste" in the waste report | on the order, not the ledger | T9 |
| The 16 other reports and the drawn report screens | report engine | T9 (U9) |

## Found, for other tracks

- **T9 (API):** `GET /api/inventory/recipes/:id/cost` does not convert units (D11). The ledger's raw insert stores the session's local time in a column read as UTC (D16). `approvalClimbMinutes` refuses 0 (minimum 1), so a test climbs in no less than a minute. The demo venue's stock items carry no kind (D15).
- **T8:** let `/login` send OWNER to `/owner/today` and ACCOUNTANT to `/accounting/today` (D3). `SCREENS.md` rows `Manager-Item`, `Manager-Floor`, `Accountant-Costs`, `Manager-Phone-Today`, `Manager-Phone-Approve`, `Owner-Phone-Today`, `Accountant-Phone-Costs` and `Manager-Waste-Report` are built by T10 (see `reports/proof/T10/BESIDE.md`); that file is T8's to mark. No new kit token was needed; the laptop pieces use the existing ones.
- **Everyone:** the shared Playwright cache on this Mac can be emptied by another session's install (D4).

## In short

```
SHORT
```
