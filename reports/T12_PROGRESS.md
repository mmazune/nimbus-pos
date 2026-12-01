# T12 progress — back office 2

Branch `t12/back-office-2`, cut from `t10/back-office` `bb9392d`.
Merges: `t8/touch-screens` → `a235254` (one conflict, `design/screens/SCREENS-2.md` §7: rows kept, the further-along status kept per row: T8's eleven store rows, T10's two Stores-Setup rows); `t9/engines-3` → `1d921c6` (clean). **Last merge commit: `1d921c6`** (base for Done-when 8). Lockfile unchanged by the merges.

## Now

- Phase 1 done: T10's journeys 9/9 three runs in a row on fresh demo venues against T9's API (`reports/proof/T12/phase1_t10_journeys_run{1,2,3}.txt`); T10's proof spec 4/4 (`phase1_t10_proof_spec.txt`). Nothing on screen broke under T9's changes.
- Phase 2 (reports) in progress: `lib/backoffice/reports.ts`, `screens/backoffice/report-book.ts`.

## Decisions taken

- D1 Merges: one conflict (SCREENS-2 §7), resolved row by row, further-along status kept. Prisma client regenerated after the T9 merge (the API build failed on the stale client; no file changed).
- D2 Web on :3290. :3200 (LOCAL-RUN's port for T12) and :3210 answer from another project's Docker container (`sb-local-web-1`), not this session's to stop. The production build is made with `NEXT_PUBLIC_API_BASE_URL=http://localhost:4200` (loadmaster task `web-build`).
- D3 Databases `nimbus_event_t12_<random>` (stack.sh `STACK_TRACK=t12`): the venue loader refuses names not starting `nimbus_event_` (T10 D1).
- D4 T12's specs live in a new `apps/web/e2e/t12/`; T10's `e2e/t10/stack.sh` and `venue.mjs` are reused (T10's folder, which T12 owns). T10 specs write to `T10_PROOF_DIR` when set, so reruns land in `reports/proof/T12/t10-rerun/` and T10's own proof stays as it was proven.
- D5 Loadmaster: tasks `web-verify`, `web-build`, `web-eslint`, `t10-journeys`, `t10-proof`, `t12-browser`, `t12-probe` added under a T12 comment; the stack tasks share resource `t12-api-4200` (one API on :4200 at a time).

## Left out, and why
