# Not a baseline: kept only as a record

This first try at the browser baseline (started 2027-01-01 12:27 Kampala) is contaminated and is
never cited. The web server on :4300 was the base build (next-server started 11:41), but a
`web-build` of this session rewrote `apps/web/.next` under it at 12:45. From then on its page
chunks answered 400 (checked with curl on `/_next/static/chunks/pages/_app-*.js`), so the PIN pad
never woke and every sign-in after test 54 timed out. Rule 6 of CLAUDE.md (never build beside a
running server in the same folder) was broken by this session; see S0-D18 in the report.

The real baseline is `reports/proof/S0/baseline/`, run on the base build with nothing built beside it.
