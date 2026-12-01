# T11 progress — touch screens 2

Branch `t11/touch-2`, cut from `t8/touch-screens` (`68c59c9`); merged `t10/back-office` (`2392f55`, one conflict)
and `t9/engines-3` (`20044e5`, clean). Mac run (LOCAL-RUN v3): Postgres 127.0.0.1:55432, web :3100, API :4100.
`moses-build-standards` loaded at the start of phase 1 (after the merges, before any screen code).

## Where I am

- Phase 1: merges done; harness on loadmaster; diagnostic run of every suite on the merged branch going.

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

## Left out (and why)
