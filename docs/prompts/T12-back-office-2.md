# T12 — Back office 2: reports, day close, alerts on Today, settings, costs complete

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Folder: `~/Code/nimbus-t10`. Branch: `git switch -c t12/back-office-2` from `t10/back-office`, then `git merge --no-edit t8/touch-screens` and `git merge --no-edit t9/engines-3`. A trial showed one conflict, in `design/screens/SCREENS-2.md`: keep every row; where a row is in both, keep the status that is further along. Any other conflict: in `apps/web`, take T10's side for the back-office folders and T8's for the touch folders; in `apps/api` and `packages/db`, take T9's side. List what you did.
You own: what T10 owned (see `git show rebuild/main:docs/prompts/T10-back-office.md`), and `.loadmaster.toml` tasks you add.
You never touch: T11's folders (T8's list), `apps/api/**`, `packages/db/**` (track T13), `design/screens/html|png|kit.css`.

## Why

- "There's always a report that shows these… reports are another big part of it." (Moses, 26 Nov 2026)
- "I don't want dead ends." (Moses, 26 Nov 2026)
- "Design each screen for mobile… for different people in the administration, the owners." (Moses, 26 Nov 2026)

The real case: T9 built all 24 reports with a date range and CSV, the day close that refuses until every loose end is cleared, the alert engine with "Needs you" lists, cost per serving and margin, and the settings behind stock mode, limits, the business day, service charge, tip, happy hour and the open-item cap (endpoints in `reports/T9_REPORT.md`). T10 left these out because they did not exist: voids today and sales by hour on Today, the owner's voids per branch and this week, day close, alerts, the report screens, and margins for the accountant (its decision D21).

## Read first

`reports/T10_REPORT.md` ("Left out"), `reports/T9_REPORT.md`, `docs/direction/05-reports.md`, `02-life-cycles.md` section 11, `04-alerts.md`, `design/screens/SCREENS-2.md` and `OVERVIEW.md` groups 8 to 10, `Manager-Waste-Report`.

## Phases

**1. One branch that works.** Do the merges. T10's journeys pass against T9's API on the demo venue, three runs. Fix what T9's changes broke on screen.

**2. Reports.** The report list and every report T7 drew (group 9: day report on laptop and phone, till, voids, sales by item, ticket times, stock on hand, count differences, cost and margin, and `Manager-Waste-Report`); the other reports in the drawn report layout. Each opens on the answer, has the date range, the branch and a CSV download, and shows an estimate only with its label. Rights follow the report table in `05-reports.md`.

**3. Day close.** To the T7 drawing: the loose ends listed with the way out of each (take payment, carry to tomorrow, walk-out with a reason, send or remove, count the till, settle the pending payment, receive or mark not arrived), Close refused until none is left, then the day report, and the owner's Today shows it. The business day hour from settings.

**4. Alerts, Today and settings.** Manager, owner and accountant Today show "Needs you" from the alert lists and badges on their bars; fill in what T10 left out of Today and the owner's screens now that reports answer. Settings screens for what T9 made settable: stock mode (off, warn, block) per venue and per item, low mark, limits (waste, till, open item, count), late times, the business day hour, service charge and tip, happy hours. Owner decision pending (R27, payslip amounts for a manager): build nothing for it.

**5. Costs complete.** The accountant's item costs with margin, "No cost yet", "Cost changed", cost per serving, and the phone version, on T9's cost endpoints; whatever the accountant still may not read is listed.

**6. Look and proof.** Score every screen you built or changed with a fresh reviewer subagent, up to three rounds, 20 of 24 to pass; under 20 after three rounds is a numbered decision naming what would lift it. Drive in the browser on the demo venue, three runs, at 1440 × 900 and 390 × 844: **"A day that will not close"** through the screens (three loose ends, each cleared its own way, then the close, and the owner reads the day report on a phone); the manager downloads the voids CSV and its rows match the screen; the accountant changes a cost and sees the margin move; the manager switches stock mode to block and the setting holds.

## Done when

1. The merges are done, conflicts listed; T10's journeys pass against T9's API, three runs.
2. Every drawn report sits beside its drawing in `reports/proof/T12/`; every one of the 24 opens, filters by date and downloads CSV.
3. Day close works as drawn and refuses with a loose end left; the owner's phone shows the day report.
4. Today and the bars show alerts that clear by themselves; the settings in phase 4 save and are read back from the server.
5. Every screen you built or changed scores 20 or more, or is settled by a numbered decision.
6. The four journeys in phase 6 pass three runs in a row.
7. Rule 10 holds at 1440 × 900 and 390 × 844; `pnpm verify:web` and the web build are green (through loadmaster).
8. `git diff --stat` from the last merge commit stays inside what you own.
