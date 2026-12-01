# T13 — Engines 4: an independent review of T9, then requests for approval, the last number clashes, a dropped connection, and printing

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (`git show rebuild/main:docs/prompts/<file>`). They bind you.
Folder: `~/Code/nimbus-t9`. Branch: `git switch -c t13/engines-4` from `t9/engines-3`. You built none of T9: you are its reviewer.
You own: `apps/api/**` including every test file, `packages/db/prisma/**`, `packages/db/demo-venue/**`, `tools/**`, `.loadmaster.toml`, `docs/reviews/t9-engines-3.md`, `docs/reviews/c1-cleanup-plan.md`, `reports/**`. Every change to an existing answer is additive: tracks T11 and T12 are building screens against T9's answers now.
You never touch: `apps/web/**`, `design/**`.

## Why

- "Building on a structure that is dependable." (Moses, 25 Nov 2026)
- "Supervisor… taps on the same table… void." "Even a waiter can print a bill actually." (Moses, 25 Nov 2026)
- "No dead ends." (Moses, 26 Nov 2026)

The real case: T9 reviewed T6 and fixed its own findings in the same session, and says so; its phases 1, 2, 4 and 5 and its `fix(rt6f)` commits touch money, rights and stock and have had no second reader. A waiter still cannot ask for a void or a discount: the screens could only show the manager doing it herself (T10 decision D7). Number clashes like the order-number blocker remain in the ledger, invoice, bill and shift numbering (T9 listed them). The new pending-payment and tip routes take no idempotency key. Nothing prints, and a dropped connection can still lose or double an order.

## Phases

**0. Review T9, before you change anything.** Read `reports/T9_REPORT.md` and the whole diff `git diff t6/engines-2...t9/engines-3`. Re-run its gates. Probe, as `rt9-*.e2e-spec.ts`: every `fix(rt6f)` commit against the finding it claims to close; the order-number allocator under 50 simultaneous opens and splits; block mode and "We have it" racing with sends; an alert raised twice at once and cleared while it climbs; the day close racing with a payment and with a send, and a loose end added during the close; every money exception's limits, PIN checks and rights, including a waiter settling a pending payment (T9 found and fixed it: prove it); reports against the events they claim to sum, to the shilling; the seven faults T9 found in its own work. Write `docs/reviews/t9-engines-3.md`, verdict first, findings with file, line, probe and fix. **Commit and push it before any fix.** Then fix every blocker and should-fix, each its own commit `fix(rt9f): …` with its probe passing. Your report says plainly that the same session reviewed and fixed.

**1. Asking for permission.** A waiter or cashier asks for a void of a sent line or a discount; the request carries the line, the reason and "was it made?"; a supervisor answers with a PIN on the asking device or from Approvals; it climbs after the wait; the answer applies the void or discount exactly once. `allowedActions` says "request" where a person may ask but not act. Also: a route for who is on shift now (for the supervisor's Team); stock minimum and fill-to in the levels answer; the changed-since answer sees stock-driven changes; idempotency keys on the pending-payment and tip routes and on remake. Owner decision R27 is pending: change nothing about payslips. Real case, **"Amina asks, Grace answers"**: a waiter asks to void the wings as made; the supervisor answers by PIN on Amina's terminal; a second request is answered from Approvals after it climbed; each applies once under a double tap.

**2. No number clashes anywhere.** Every numbered thing (ledger entries, invoices, bills, shifts, requests, purchase orders, deliveries, counts) takes its number from one allocator like the order numbers. Real case: 50 of each made at once on one branch, no duplicate, no 500, three runs.

**3. A dropped connection loses nothing and doubles nothing.** Every send, add, void, payment and close accepts a client key and answers the same way to a replay; held lines sent late keep their own times; a payment replayed after a timeout is never taken twice. Real case, **"The line drops at Send"**: a send whose answer is lost is sent again with the same key; one ticket, one set of stock movements, one alert; the same for a cash payment.

**4. Printing without a driver.** A bill (with its number and version, "Bill changed" when lines were added after printing) and a receipt as 80 mm HTML and as PDF; print jobs per station with a queue, status, retry and print again; the venue's header from settings. No device driver. Real case: a bill printed, a round added, the bill printed again as version 2, paid, the receipt printed.

If time remains: `docs/reviews/c1-cleanup-plan.md`, the API modules nothing reaches, with proof for each (no caller, no screen, no test that matters), and what removing each would take. Delete nothing.

## Done when

1. The review is pushed before any fix; every finding is fixed with its probe passing, or answered.
2. "Amina asks, Grace answers", the numbering case, "The line drops at Send" and the printing case pass three runs in a row; every earlier real case still passes.
3. The default e2e run is 0 failed in both orders (through loadmaster).
4. Each phase has one additive migration; no existing answer lost a field (contract test).
5. API typecheck 0, build 0, unit tests 0 failed, `eslint` clean on changed files, `pnpm check:event` green.
6. The report lists every new endpoint with path, body and answer for T11 and T12, and which phases need a second reader before merge.
