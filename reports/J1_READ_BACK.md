# J1 read-back: one tree, and the whole night again

Prompt: `docs/prompts/J1-join.md` (read with `git show rebuild/main:…`), under `LONG-RUN-RULES.md` and `LOCAL-RUN.md` version 7.
Folder `~/Code/nimbus-j1`, branch `j1/join` from `t14/screens-final` (`854764f9`). Ports: web 3400, API 4400. Databases `nimbus_event_j1_*`. Redis 6304 / `redis-j1` (not started: the API reads no Redis, D3).

Preflight (27 Dec 2026): `git rev-parse` gave `854764f9` for `t14/screens-final`, `317d42b7` for `t15/engines-final`, `411db22d` for `rf/final-review`. All three match, so the run goes on.

## What I am asked to do

1. **Join.** Merge `t15/engines-final`, then `rf/final-review`, then `rebuild/main`. Keep every loadmaster task and every root script. Then, on a fresh database: migrations, seed, API and web typecheck, both builds, all unit tests, `check:event`, `check:repo`, `check:secrets`, `check:ui`. Fix what the join broke.
2. **Screens T15's answers changed** (T15 report section 6, 13 rows, read as 14 lines: "Stock count, delivery" is two). Letting a person in on the till; a new password on the till; the forgot-password page; no token on any screen; a mobile-money refund asks for the reference, and S16 becomes strict in the API; a manager's way out of a pending payment; rights from `/api/auth/me` per branch; plain words for seven refusals; sales by waiter with refunded and net; waste showing transit loss. Each line gets a browser test.
3. **What T14 asked the API for**, each red first: an `Idempotency-Key` on split, seating moves and refunds; print jobs carry bill number, version and total; a second open order on an occupied table refused unless it is a second bill; a reservation's day is the branch's business day; `CreateRefundDto.amount` accepts a string; "used against sold" mince; S22 matrix rows; S23 the menu case cleans up and passes ten times; `docs/ARCHITECTURE.md` on token signing.
4. **Prove it** on the final tree, on fresh databases: the full API e2e in both orders, 0 failed; the reviewer's 20 probes three runs; every browser suite three runs; the longer night (three new acts) three runs; the two load cases (D23) ten times alone and once beside a web build; a fresh reader scores each changed screen 20 of 24 or more beside its drawing; the till password step is drawn first.

## Not in it

The 28 screens under 20, deleting old pages and modules, any new report or dashboard, any deploy, any secret.

## What I own and what I never touch

Own: `apps/**`, `packages/**`, `reports/**`, `docs/direction/rights-matrix.json`, `docs/ARCHITECTURE.md`, the Status cells of `design/screens/SCREENS.md` and `SCREENS-2.md`, `.loadmaster.toml`, the root `package.json` scripts.
Never: `design/screens/html|png|kit.css`, `design/dashboards/**`, `docs/direction/v3/**`, `docs/prompts/**`, `docs/reviews/**`. So the new till-password drawing goes in `reports/drawings/J1/`, and is listed for the owner.

## Push policy

Rule 3 asks for a push after each commit; the router allows one push an hour and three a day on this branch. Pushes go at phase ends, the last one with the report (D2).
