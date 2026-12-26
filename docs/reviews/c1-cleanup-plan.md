# C1 cleanup plan: API modules nothing reaches (T13, 2 Dec 2026)

> **Superseded, not to be carried out (T15, 26 Dec 2026).** Direction v3 needs most of the modules this plan would remove. The keep, park or remove decision and the reach measured again on today's code are in `docs/direction/keep-park-remove.md` (script: `tools/reach-register.mjs`). This file is kept as the record of the first measurement.

**Delete nothing yet.** This is a plan with proof, for the owner and the next engines track.
Method [code]: a read-only pass over all 61 modules in `apps/api/src/modules` (routes from the
controllers; callers from imports between modules; screen callers from `/api/…` literals in
`apps/web/src`, comments dropped; tests from `apps/api/test/*.e2e-spec.ts`, noting the four specs
`jest-e2e.json` ignores; Postman from `postman/collections`). `apps/desktop` and `apps/mobile` hold
only `.gitkeep`. Two claims were checked by hand (no screen calls `/api/feedback`, `/api/workforce`
or `/api/staff/*`; no module imports `unified-approvals`). Table ownership was judged from Prisma
client access only (raw SQL and relations not checked), so every "only this module" table is a
candidate, never a certainty; dropping one needs its own migration, and shared Neon may hold rows.

## Verdict

**No module is completely unreached**: every one has an e2e spec or a Postman collection. **34 are
reached** (a screen calls them, or reached code injects them). **27 are reached only by tests or
Postman.** Of those 27, **eight are current engine work waiting for a screen** (T6–T13: seating,
printing, money-exceptions, day-close, tickets, quick-sale, recipes, inventory as the stock-item
fixture) and must stay. **Twelve are older modules with no screen and no other caller**; these are
the real candidates. The rest are public/provider endpoints whose outside callers cannot be seen
from the repo.

## Candidates (no screen, no module caller; older work)

| module | routes | what removing it takes | risk |
|---|---|---|---|
| unified-approvals | `/approvals` (3) | drop from `app.module.ts`; trim `bg2-approvals-and-audit.e2e-spec.ts` and its Postman collection (both also cover audit-timeline); keys `approvals:read/decide` stay named in 3 web files as "do not call" | low; it imports franchise, so it goes before franchise |
| alerts (rule/digest) | `/alerts/*` (not `/alerts/mine`…), `/owner…` (15) | tables AlertRule, AlertChannel, AlertDelivery, DigestSchedule, OwnerLiveEvent (seeded); 10 keys; `alerts.e2e-spec.ts`, Postman M40 | not to be confused with staff-alerts (reached) |
| feedback | `/feedback`, `/feedback/public` (12) | tables Feedback, FeedbackTag, FeedbackRequest; 7 keys; spec and Postman M21 | `/feedback/public` is a QR endpoint: outside callers possible |
| workforce | `/workforce` (11) | tables ShiftTemplate, Schedule, CoverageRule (ScheduleAssignment stays: attendance reads it); 7 keys | low |
| staff-insights | `/staff` (10) | tables StaffInsightSnapshot, StaffAward, PromotionSuggestion; 7 keys (`pos:staff:weights:update` named in 1 web file) | low |
| documents, exports | `/documents` (10), `/exports` (4) | exports first (it injects DocumentsService); tables DocumentLink, StorageProviderConfig; `bg6` spec also hits AP (trim) | low |
| events | `/events` (17) | tables EventTicketClass, EventTicket, EventAuditLog (Event, EventBooking stay: reports and budget read them); 11 keys | touched by T13's allocator; the events product may still be wanted |
| payroll | `/payroll` (15) | 4 tables; 9 keys; privacy probes (rt6-privacy, t6-private, t9-contract) call its routes to prove denials — trim | **deferred, not dead** (CLAUDE.md §18); R27 pending |
| ops-portal | `/ops` (14) | keys unseeded (403 for every role); trim `rt6-privacy` | low |
| billing | `/billing`, `/dev`, `/support` (14) | strip `checkPlanLimit` from client-onboarding `createBranch` and from tenancy; keys unseeded | medium: two modules call it |
| franchise, franchise-analytics | `/franchise/*` (21) | specs already ignored; 6 tables; keep `franchise:forecast:read` (budget's) | after unified-approvals |
| tenancy | `/me`, `/orgs`, `/branches` (10) | **first** move ~32 e2e specs and ~29 Postman requests from `GET /api/me` to `/api/auth/me` | high: a fixture everywhere |

## Outside callers possible (leave until confirmed)

billing-pesapal, merchant-payments, public-commerce, public-commerce-payments (Postman only; PesaPal
callbacks and IPNs, a public booking site) and hms-integration (API-key guard; an external hotel
system). Whether any production key or callback URL is live is the owner's to say.

## Keep: reached only through other code

approval-requests, staff-alerts, stock, kds, controlplane, reliability and bg3-reliability are
injected by reached modules (orders, refunds, payments, pos-handoff). Their own routes have no
screen yet; T11 and T12 are building those screens now.

## Order of work, when the owner says go

1. unified-approvals → franchise, franchise-analytics. 2. exports → documents. 3. alerts (rule),
feedback, workforce, staff-insights. 4. ops-portal, billing (with the two call sites). 5. tenancy
last (fixture move first). Each step: one commit, its tests and Postman trimmed, the default e2e
0 failed in both orders, and any table drop in its own forward-only migration after a backup.
