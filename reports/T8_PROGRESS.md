# T8 progress — touch screens

Branch `t8/touch-screens`, cut from `rebuild/main` `3239417`; merged `origin/t5/join-up` (567e882),
`origin/t6/engines-2` (b110542), `origin/t7/drawings` (33e3532), all clean. Runs on the owner's Mac
(`docs/prompts/LOCAL-RUN.md`): Postgres on 127.0.0.1:55432, web :3100, API :4100.

## Where I am

- Phase 1, part 1: merges done; Mac harness `apps/web/e2e/t8/stack.sh`; baseline run of T1/T3/T5 suites.

## Decisions taken

1. **Database names.** LOCAL-RUN says "named with your track first (`t8_…`)", but the demo-venue loader
   (T9's folder) refuses any name that does not start `nimbus_event_`. The loader is not broken under
   T6's schema, so it stays untouched; T8's databases are `nimbus_event_t8_<random>` — the track is in the
   name, no other track's prefix can match, and nothing outside T8's folders changes.
2. **`tools/test-env.sh` is container-only** (`service postgresql`); the Mac harness creates its database
   with `psql` on 55432 instead and never writes the URL to a file.

## Left out (and why)

(none yet)
