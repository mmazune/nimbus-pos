# T10 progress — back office

Branch `t10/back-office`, cut from `rebuild/main` 3239417; merges `origin/t5/join-up`, `origin/t6/engines-2`, `origin/t7/drawings` (all clean). **Last merge commit: `6ab44ba`** (base for Done-when 6).

## Now

- Phases 1-3 written: kit/laptop (AppBar, ControlPanel, DataTable, StatRow, SidePanel, ShareRow, TextInput, SelectInput), BackOfficeShell (laptop bar / phone bar under 640 px), sign-in for owner and accountant (/owner/sign-in, /accounting/sign-in), More per role, manager Today, Approvals (+ phone record), owner Today/Branches/Branch/Alerts, accountant Today, Reports (all three), Menu list and item.
- Proof driver: `apps/web/e2e/t10/stack.sh node e2e/t10/driver.mjs` (fresh demo venue, API :4200, web :3200).
- Phases 4-6 written and driven (journeys 1, 2, 3, 5, 6 seen working on dev). Phase 7 started: old pages under the drawn bar, replaced pages redirected.
- Next: fixes from the advisor review (recipe waste kept on save, settings defaults, More has Menu/Staff, wording scan, gates on a built app, own e2e config, three runs, proof beside drawings, reviewer scores, report).

## Decisions taken

- D1 Databases are named `nimbus_event_t10_<random>` on the Mac's Postgres (127.0.0.1:55432). LOCAL-RUN asks for `t10_…`, but the demo-venue loader (`packages/db/demo-venue/lib.ts`, not mine) refuses any name that does not start `nimbus_event_`. The `t10` part keeps them apart from other tracks.
- D2 `moses-build-standards` loaded first. No `.loadmaster.toml` in this checkout, so checks run as the repo's docs say (loadmaster guide).

- D3 Owner and accountant sign in at `/owner/sign-in` (and `/accounting/sign-in`, the same screen): T8 owns `/login`, which turns roles with no touch screen away. The screen routes each back-office role to its own Today. For T8: let `/login` send OWNER to `/owner/today` and ACCOUNTANT to `/accounting/today`.
- D4 Playwright's Chromium for T10 lives in `node_modules/.pw-browsers` (PLAYWRIGHT_BROWSERS_PATH, set by stack.sh): the shared cache was emptied by another session's install mid-run.
- D5 Approvals show the two request kinds T6's engine has (till difference, refund). A void, a discount over the cap and a take-over have no request kind yet (E9): left out.
- D6 Reports: the report generators that answer today, one tap to a CSV, filtered by the person's rights. The 24 drawn report screens wait for T9's engine.

## Left out, and why

(filled as phases go)
