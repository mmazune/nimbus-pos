# T11 progress — touch screens 2

Branch `t11/touch-2`, cut from `t8/touch-screens` (`68c59c9`); merged `t10/back-office` (`2392f55`, one conflict)
and `t9/engines-3` (`20044e5`, clean). Mac run (LOCAL-RUN v3): Postgres 127.0.0.1:55432, web :3100, API :4100.
`moses-build-standards` loaded at the start of phase 1 (after the merges, before any screen code).

## Where I am

- Phase 1 done (diagnostic run: T1+T3+T5 86/0; T8 14+1 red fixed: OWN_TILL). Phases 2–4 built; chains
  `e2e/t8/t11-mince-chain.spec.ts` and `t11-bends-chain.spec.ts` being run. Next: phase 5 look review.

## Merge conflicts

1. `design/screens/SCREENS-2.md` §7 Stock: every row kept; where a row was in both, the further status kept
   (T8's `built (T8), NN/24` for the twelve store rows; T10's `built · scored 22/24` and `21/24` for `Stores-Setup`
   and `Stores-Setup-Phone`). No other conflict; the lockfile did not change.

## Decisions taken

1. Database names `nimbus_event_t8_<random>` (T8 decision 1; the loader and the e2e guard refuse other names).
2. `.loadmaster.toml` gains web tasks (web-verify, web-eslint, web-rebuild, web-e2e, web-runs) under a T11 comment.
3. `web.sh` starts `next start` in its own session (setsid), so loadmaster's slot is not held by the server.
4. Prisma client regenerated (`db:generate`) after the T9 merge; the API dist is rebuilt by `api-build`.
5. New specs live in `apps/web/e2e/t8/` (owned through T8), named `t11-*.spec.ts`, not a new `e2e/t11` folder.
6. T8's till case: the demo venue's till for cashier1 was opened by supervisor1, and T9 (RT6 R6) refuses
   the opener's signature (OWN_TILL); supervisor2 signs (rule 23). OWN_TILL gets its own words.
7. T8's runs write T8's screens to `reports/proof/T11/t8` (`T8_PROOF_DIR`); T8's own proof is left as T8 left it.
   Regenerated T1/T3/T5 proof images are not committed (T8 decision 9).
8. Badges: one shared poll of `GET /api/alerts/mine` (5 s) in TouchShell; each alert counted on the bar section
   that acts on it (`badgeKeyFor`); a screen's own count and the alerts' count for one section: the larger.
9. A stock block's "since" is the ITEM_SOLD_OUT alert's raise time (T9 writes no availability row for it);
   without the alert no time is shown, never the terminal's clock.
10. The stock answers (`GET /api/menu/availability/stock`) are read every 5 s beside T2's changed-since
    poll; a hand change never lifts a stock state (the stock answer merges both).
11. "We have it" today reads as available (no "0 left", no "Check stock") until the day closes.
12. Open item, price change, on the house / staff meal, walk-out: no drawing; kit sheets inside the table
    actions sheet, one filled button each (the walk-out's is the danger button).
13. The chain blocks the burger with the item's own stock mode (PUT stock-mode): a venue-wide switch
    (PATCH /settings) re-evaluates no alert, so no ITEM_SOLD_OUT and no "since" (listed for T13).
14. A grey tile is no longer aria-disabled: a tap says why and since when (02 §5.3); T5's two specs choose
    a sellable tile by `data-item-state` (rule 23).
15. A manager at a touch terminal may work the supervisor's floor (SupervisorSessionGuard): T9's walk-out is
    the manager's alone and the Walk-Out drawing's route is under T12's `manager/**`.
16. Seat numbers are T2's line guest ("Guest 1"); split by seat is T5's split by guest. Words unchanged.
17. Happy hour: the tile shows the happy price, the usual one struck and "Happy hour" while a window is on
    (read every minute, Kampala time); the server prices the line. Measure rows show the word only.
18. Pending mobile money settles by its code or changes to cash (no PIN: T9 allows a pending change);
    a completed payment's wrong method is on Receipts (supervisor PIN before the count, manager after).

## Left out (and why)
