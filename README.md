# Nimbus POS

The operating system for a restaurant, bar or event venue in Kampala: touch screens for waiters, cashiers, supervisors and the kitchen; a back office for the manager and owner; and the money, stock and staff records under them.

## What is here

| Folder | What |
|---|---|
| `apps/api` | NestJS API, routes under `/api` |
| `apps/web` | Next.js 14 web app (Pages Router, React Query, Tailwind); screens built from the kit in `src/components/kit/` |
| `packages/db` | Prisma schema, migrations, seed and demo import |
| `design/` | The approved screen drawings and the dashboard prototype |
| `docs/direction/` | What to build and why: decisions, direction v3, the run order |
| `docs/prompts/` | The long-run prompts and the rules for running them |
| `tools/` | Repository checks (`check:event`, `check:ui`, `check:repo`) |

## Start

```bash
corepack pnpm@8.15.0 install --frozen-lockfile
corepack pnpm@8.15.0 db:generate
corepack pnpm@8.15.0 dev:api      # API on API_PORT (default 3001); GET /api/health
```

Every check, the database setup for tests and the rules that never bend are in `CLAUDE.md`. On the owner's Mac, checks run through `loadmaster` (`.loadmaster.toml`).

## Where to read next

- What is decided: `docs/direction/01-decisions.md`, then `docs/direction/v3/00_DIRECTION.md`.
- What runs next: `docs/direction/v3/11_RUN_ORDER.md`.
- The roadmap: `ROADMAP.md`, which points to `docs/direction/v3/10_MILESTONES_AND_PROMPTS.md`.

Older documents, agent memory and saved runs were removed on 26 Dec 2026 (K12) and stay readable at the tag `archive/pre-cleanup-2026-12`.

Private and unlicensed.
