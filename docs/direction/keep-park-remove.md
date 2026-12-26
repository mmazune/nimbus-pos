# Keep, park or remove: the register (26 Dec 2026)

This replaces `docs/reviews/c1-cleanup-plan.md` on every branch. That plan measured what the old screens reached; ten of its fourteen modules are needed by direction v3. **No module is removed before K4, on the merged tree.** "Park" moves the code to the archive tag; tables stay; nothing is ever dropped from the database.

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
