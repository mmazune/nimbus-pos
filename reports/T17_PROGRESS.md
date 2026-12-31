Skills loaded first: build-start, data-money, slow-qa, pipeline (house standards, loaded with the Skill tool before any code was opened). Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/dashboard-craft/SKILL.md (its rules on content, numbers, honesty and performance; the file has no blocks lettered A, D, G, J, so the four rule blocks that bind a number were read: Content D1–D10, Numbers D23–D35, Honesty D42–D103, Performance and export D86–D90), docs/skills/anticipate-gaps/SKILL.md (small mode). Not listed here: none missing. Model: Opus 5.5 (claude-opus-5-5).

# T17 progress: measures, jobs and mail

Folder `~/Code/nimbus-t17`, branch `t17/measures`, base `b6d05834` (rebuild/main after L1). Ports API 5000, web 4000. Databases `nimbus_event_t17_*`.

## Where it is

| Part | State | Last commit |
|---|---|---|
| Preflight | API e2e on the base `b6d05834`, fresh `nimbus_event_t17_pre2`: 123 suites passed, 3 skipped; 1,665 tests passed, 9 skipped, 0 failed (#24507, `reports/proof/T17/pre_e2e.txt`). The first try (47 suites failed) was this session's own edit landing mid-run; repeated on a clean tree | – |
| Demo copy | `nimbus_event_t17_democopy` loaded by `demo-venue/run.sh` at `b6d05834` before any change; baseline answers of every figure page in `reports/proof/T17/baseline/base-b6d05834.json` (66 answers, on clone `nimbus_event_t17_base1`) | – |
| 0 Second reading of L1, four repairs | repairs a–d red first, then green, plus e (the owner's no, the /post route round the yes); break-tests of L1's five places: 15 tests, 3 red first (1c the swallowed COMMIT, 3a and 3c the invitation hole), all green after the repairs (`part0_breaks_first.txt`) | d5f90c64, then this commit |
| 1 Clock | runner, catch-up, lease and fence, one row per beat (D16), who is told (D15), run-now scoped (D17); 6 clock tests green (#24579), the slow-server test red without the lease (#24583, `part1_red_no_lease.txt`) | this commit |
| 2 What moves onto it | todo | |
| 3 Messages that leave | outbox, Resend sender, invitation and reset mails with links made at send time, the address change and its 24-hour hold; outbox 5 tests and doors 5 tests green (#24579); doors 3–5 red with the check taken out (#24581, `part3_doors_red.txt`); digest and alert mail next | this commit |
| 4 Register of measures | todo | |
| 5 Kept totals | todo | |
| 6 Everybody reads the register | todo | |
| 7 Nightly comparison | todo | |
| 8 One trail | todo | |
| 9 What runs, what went wrong | todo | |
| Report | todo | |

## Next

Read-back and gaps written; then part 0.

## Decisions taken

See `reports/T17_READ_BACK.md` (T17-D1 to D9). Taken since:

- **T17-D10** A merge that moves more than UGX 5,000,000 needs the owner's own hand (T17-G3). A merge has no draft (the account is put away in the same act), so above the limit it is refused to anyone without `accounting:journals:approve`, and the owner's merge is marked "owner acted alone".
- **T17-D11** The token a message's link carries is derived from the message's own outbox key with the server secret (HMAC, `LINK_SECRET`, else the token signing key `JWT_SIGNING_KEY`, the same on every server; outside production with neither, one made for the process, as the token keys do; the code has no `JWT_SECRET`); the record keeps only its hash, the outbox keeps `{{link}}`. Each try of a message sends the same words, so the provider's idempotency key replays instead of sending twice. A resend of an invitation is a new message with a new key (it includes the resend count), so a new link.
- **T17-D12** The job rights are `jobs:read` and `jobs:run` (Owner, Manager), not `ops:jobs:read` as actions.json names it: `ops:*` is Nimbus's own operator portal (K4 D5, no venue role may hold one).
- **T17-D13** The owner's "no" to an entry that waits for a yes (`POST /api/accounting/journals/:id/decline`, `accounting:journals:approve`, a reason). The draft stays (nothing is removed), records who, when and why, and never posts; a declined turning back lets go of the entry it pointed at. SQL: a declined entry stays a draft; never declined by its maker (G-10's twin).
- **T17-D14** (part 0, place 4) An entry that touches a pay account is read by someone without the pay right with no amount on any line and no totals, and a search by sum does not find it by the pay in it. The account ledger of the bank still shows the bank's movement (it is on the bank's own statement); a pay account itself stays one sum.

- **T17-D15** A job that gives up after its last try is said on the trail (`JOB_GAVE_UP`) and raised as the `JOB_GAVE_UP` alert (manager first, the owner after an hour): a venue's run to that venue, a company's run (the nightly check of the books) to every branch of the company, a run for the whole system to every venue.
- **T17-D16** A job that beats every few minutes (`ONCE` with `every_minutes`) keeps one row per venue in `job_runs`, put back to due for each beat once the last one is over; a daily job keeps one row per day (catch-up needs them). Without it the every-minute jobs would write over a million rows a year.
- **T17-D17** "Run it again" (`POST /api/jobs/:code/runs`) takes only the run it asked for. A job for the whole system asked from one venue carries that venue on its run, and its handler keeps to it: one venue's manager never runs another venue's mail or climb.
- **T17-F1** (found by L1 place 1, try c) Prisma 5.22's interactive transaction resolves when Postgres refuses the COMMIT: the work is gone and the caller is told it was kept (`reports/proof/T17/part0_commit_probe.txt`). G-1 is checked at COMMIT. The door and the runner now end every transaction with `SET CONSTRAINTS ALL IMMEDIATE`, so a refusal is thrown inside it. G-1 is the only deferred check in the schema (`git grep DEFERRABLE` over the migrations: the two triggers of `20261230130000`), and only the door writes journal lines, so the door's fix covers every writer.
- **T17-D18** No route changed a person's sign-in address before T17 (`PATCH /api/hr/employees/:id` changes the employee's contact address, not the account's). The address now changes at `POST /api/hr/employees/:id/email` only (`auth:credential-reset:write`, covers-target). The account keeps when, by whom and the address before (SQL: the three go together); the address before is told by mail; for 24 hours a reset is mailed to neither address unless the person changed it themselves (forgot-password: no token is made at all; a reset opened by the owner: the till can still spend it, nothing is mailed).
- **T17-D19** A reset opened by a manager or owner for a person (`POST /api/hr/employees/:id/credential-reset`) now mails its link to the person's own address, under the same 24-hour hold. Covers-target was checked only when the till spent the token; it is now checked when the reset is opened too (a mailed link never passes the till).
- **T17-D20** An invitation's mail and a reset's mail are written in the same transaction as the invitation or the token. Each send has its own key (`invitation:<id>:<send count>`, `reset:<token id>`); sending an invitation again makes a new token, so the mail before, if it still waits, is dropped when its turn comes ("its link is no longer live"), never sent with a dead link. Revoking an invitation drops its waiting mail at once.

Gaps found while building: **T17-G7** no web page opens an invitation or a reset link yet (`/accept-invite`, `/reset-password`); the API's routes take the token. Left to the screen run that builds sign-in (S-run).

## Left out, and why

(none yet)
