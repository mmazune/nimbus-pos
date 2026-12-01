# T10 progress — back office

Branch `t10/back-office`, cut from `rebuild/main` 3239417; merges `origin/t5/join-up`, `origin/t6/engines-2`, `origin/t7/drawings` (all clean). **Last merge commit: `6ab44ba`** (base for Done-when 6).

## Now

- Phase: 1 (laptop shell and phone bars), part a (stack + kit).
- Last commit: see `git log`.
- Next: kit/laptop pieces, BackOfficeShell, three phone bars, owner/accountant sign-in.

## Decisions taken

- D1 Databases are named `nimbus_event_t10_<random>` on the Mac's Postgres (127.0.0.1:55432). LOCAL-RUN asks for `t10_…`, but the demo-venue loader (`packages/db/demo-venue/lib.ts`, not mine) refuses any name that does not start `nimbus_event_`. The `t10` part keeps them apart from other tracks.
- D2 `moses-build-standards` loaded first. No `.loadmaster.toml` in this checkout, so checks run as the repo's docs say (loadmaster guide).

## Left out, and why

(filled as phases go)
