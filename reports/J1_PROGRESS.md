Skills loaded first: build-start, data-money, app-shell, app-kit, interaction-details, slow-qa, pipeline (all from ~/.claude-x5/skills, loaded before any code was opened). `docs/skills/connected-systems/SKILL.md` read as a file. Not listed here: none missing. `draw-first` is not on the prompt's Skills line; it is loaded before the till-password drawing is made (phase 4).

# J1 progress

Branch `j1/join` from `t14/screens-final` (`854764f9`). Folder `~/Code/nimbus-j1`. Ports web 3400, API 4400.

## Where the work is

| Phase | State | Last commit |
|---|---|---|
| 0 preflight | done: 854764f9 / 317d42b7 / 411db22d all match | — |
| 1 the join | merges done (`81c8e98f`); gates running | 81c8e98f |
| 2 screens T15 changed | not started | |
| 3 what T14 asked of the API | not started | |
| 4 prove it | not started | |

## Section 6 of T15's report, read as 14 lines (D4)

| # | Line | Screen / file | Test |
|---|---|---|---|
| 1 | Invitations: no token box; "Open on this till"; 403 `TARGET_HOLDS_MORE_RIGHTS` | `components/manager/staff/ManagerInvitationsScreen.tsx`, `lib/manager/invitations-*` | `e2e/j1/section6.spec.ts` |
| 2 | Staff, password login: start reset, then the till step; 409 `NO_LIVE_RESET` | `ManagerCredentialResetAction.tsx`, `staff-api.ts`, `staff-context.ts` | same |
| 3 | Forgot password: the plain message and "Ask your manager at the till" | `screens/lock/LockScreen.tsx` | same |
| 4 | Refund sheet asks for the mobile-money reference; S16 strict | Receipts refund sheet; API refunds | same + API e2e |
| 5 | Sales by waiter: refunded and net | report book | same |
| 6 | Waste: transit loss | `WasteReportScreen.tsx` | same |
| 7 | Receipt print: refunds, "Kept after refunds" | Receipts | same |
| 8 | Rights by branch from `/api/auth/me` | `lib/auth/AuthProvider.tsx` | same |
| 9 | Payment intent: `INTENT_ABOVE_BALANCE`, `MOMO_REFERENCE_USED` | pay pane | same |
| 10 | Pending payment: "Stop waiting for this payment" (`cancel-pending`) with a reason | pay pane | same |
| 11 | Stock count: `ITEM_ON_OPEN_COUNT` | store count | same |
| 12 | Delivery: `PO_ALREADY_RECEIVED`, an `Idempotency-Key` | store receive | same |
| 13 | Old discount / inbox: `ANSWER_THE_REQUEST` | approvals | same |
| 14 | Print station: `JOB_TAKEN_BY_ANOTHER`; the lease | printing | same |

## Decisions taken

- D1 Every conflict is settled as a union: no task, script or file any side held is dropped. Listed in `reports/proof/J1/phase1_merge_conflicts.txt`.
- D2 Pushes go at phase ends, not per commit. The router allows one an hour and three a day on this branch (as T15 D2).
- D3 No Redis container is started. The API reads no Redis setting (a search of `apps/api/src` for `REDIS` finds nothing), so `redis-j1` on 6304 would serve nothing.
- D4 T15's section 6 has 13 rows; "Stock count, delivery" holds two refusals on two screens, so it is read as two lines: 14.
- D5 The RF merge had dropped K12's plain `web-build` task (RF kept T12's :4200 build under that name). T14 had already renamed T12's to `web-build-4200`, so both are kept and K12's `web-build` is back: "every task from every side".

## Left out, and why

(none yet)

## Next

Phase 1 gates on a fresh database; then phase 2.
