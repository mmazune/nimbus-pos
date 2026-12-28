# CLAUDE.md: Nimbus POS

This is the only agent memory file in this repository. It holds no history; history is in git and at the tag `archive/pre-cleanup-2026-12`.

## What it is

Nimbus POS is the operating system for a restaurant, bar or event venue in Kampala: touch screens for waiters, cashiers, supervisors and the kitchen, a back office for the manager and owner, and the money, stock and staff records under them.
It is a pnpm and Turborepo monorepo: a NestJS API (`apps/api`), a Next.js 14 Pages Router web app with React Query and Tailwind (`apps/web`), and Prisma on Postgres (`packages/db`).
Money is exact (Decimal), every sensitive write is audited, and business data is scoped by organisation and branch.

## Folder map

| Folder | What is in it |
|---|---|
| `apps/api` | NestJS API. `src/modules/<module>` holds each module; unit tests sit beside the code as `*.spec.ts`; e2e tests are `test/*.e2e-spec.ts` |
| `apps/web` | Next.js web app. New screens go in `src/screens/`, built only from the kit in `src/components/kit/` (tokens in `src/styles/kit-tokens.css`); Playwright suites in `e2e/` |
| `packages/db` | the models by subject in `prisma/models/` (read and edit these); `prisma/schema.prisma`, built from them by `node tools/build-schema.mjs` (never edit it); `prisma/migrations/`; `prisma/rights.ts` (every right, one line each); `prisma/seed.ts`; `demo-venue/` (the demo venue, Tapas Downtown) |
| `design/screens/` | The approved drawings every screen is built to (`README.md` there has the rules) |
| `design/dashboards/` | The dashboard prototype the dashboard work starts from |
| `docs/direction/` | Decisions, roadmap and direction v3: what to build and why |
| `docs/prompts/` | The prompts for the long runs and the rules for running them |
| `docs/reviews/`, `reports/` | Review files and each run's read-back, progress and report |
| `docs/*.md` | API conventions, architecture, brand identity and the guides to the API modules |
| `tools/` | Repository checks: `check-event.mjs`, `check-ui.mjs`, `check-repo.mjs`; `tools/qa/` holds the isolated-QA helpers |

## Install

```bash
corepack pnpm@8.15.0 install --frozen-lockfile   # once per new folder, and after a merge that changed the lockfile
loadmaster run db-generate                        # prisma generate
```

Node 22 or newer, pnpm 8.15.0 through corepack. Nothing is installed globally.

## Checks: always through loadmaster

This Mac refuses `tsc`, `jest`, `eslint` and builds unless they run through `loadmaster`, which reads `.loadmaster.toml` at the root. Run `loadmaster guide` once per session. One `loadmaster run <task>` per call, nothing chained to it; waiting in its queue is normal; read its last `loadmaster:` line for the result.

| What | Command |
|---|---|
| API typecheck | `loadmaster run api-typecheck` |
| API unit tests (jest, Prisma mocked) | `loadmaster run api-unit` (test names after `--`) |
| API build | `loadmaster run api-build` |
| API e2e (needs a database, see below) | `loadmaster run api-e2e` (spec name fragments after `--`) |
| API lint, your files only, never `--fix` | `loadmaster run api-eslint -- <paths under apps/api>` |
| Web typecheck | `loadmaster run web-typecheck` |
| Web build (never beside a running dev server in the same folder) | `loadmaster run web-build` |
| No card data in source | `loadmaster run check-event` (`pnpm check:event`) |
| New UI made from the kit only | `loadmaster run check-ui` (`pnpm check:ui`) |
| Repository stays light, one memory file | `loadmaster run check-repo` (`pnpm check:repo`) |

The package `lint` scripts carry `--fix` and rewrite hundreds of untouched files: never run them. Lint only the files you changed.

## A database for e2e and seeds

A throwaway Postgres answers on `127.0.0.1:55432`, user `postgres`, no password (`docker start nimbus-pg` if it does not answer). Create your own database named with your track first, and set the variables in the shell only:

```bash
psql -h 127.0.0.1 -p 55432 -U postgres -c "CREATE DATABASE <track>_e2e"
export DATABASE_URL=postgresql://postgres@127.0.0.1:55432/<track>_e2e
export DIRECT_DATABASE_URL=$DATABASE_URL
loadmaster run db-migrate-deploy    # prisma migrate deploy, never migrate dev
loadmaster run db-seed              # idempotent seed
loadmaster run api-e2e
```

Drop your databases when you are done: `psql -h 127.0.0.1 -p 55432 -U postgres -c "DROP DATABASE <track>_e2e"`. If the container `nimbus-pg` does not exist at all, create it once: `docker run -d --name nimbus-pg -p 127.0.0.1:55432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine`. Never Neon, never a `.env*` file. `<track>` is the ID of the prompt you are running (`k12`, `t14`, …).

The browser suites in `apps/web/e2e/` (Playwright, `apps/web/playwright.config.ts`) need a whole stack: API and web on your ports, a fresh demo venue (`e2e/t8/stack.sh` loads it), base URLs in `PW_BASE_URL` and `PW_API_URL`. Set `STACK_API_PORT`, `STACK_WEB_PORT` and `STACK_TRACK` in the shell, then: `loadmaster run web-rebuild` (build and start the web on your port), `browser -- <specs>`, `browser-suites -- 1 <label>` (every suite, parts A to E), `browser-probe -- <script>`, `web-stop`. They are not the default e2e run; a prompt that needs them says so.

## Running the apps

```bash
corepack pnpm@8.15.0 --filter @nimbus-pos/api dev             # API on API_PORT (default 3001), routes under /api
corepack pnpm@8.15.0 --filter @nimbus-pos/web exec next dev -p <your web port>
```

Health: `GET http://localhost:<api port>/api/health`. Not `pnpm dev:api`: it goes through turbo, which drops `API_PORT` and `DATABASE_URL` from the shell. Use the ports your prompt gives you; another session may be using the defaults.

## Rules that never bend

1. Database: a throwaway local one only, its URL set in the shell, never in a file; never Neon; never read, print or write `.env*`; seed and loaders only on that throwaway database.
2. Never a credential in a file, a log or a report; test PINs are made at load time and shown once in the terminal.
3. No real names, phones or venue data: the fictional cast only, phones from `+256 700 000 xxx`, never a guest's name on a floor tile.
4. Money is exact (Decimal), never a float; nothing is hard-deleted; no edit to an existing migration; no new dependency unless your prompt names it.
5. Manager has every right except `pos:hr:compensation:read`; waiter, cashier and supervisor never get accounting or procurement rights; a PIN is set or seen only by its owner.
6. Record the PID of everything you start and stop only those; never `pkill -f`; never `next build` beside a running dev server in the same folder.
7. Stay in the folders your prompt gives you; another session is working beside you in the others.

Also: never commit on `rebuild/main`, never force-push, push only the branch your prompt names. Never claim a status you did not check with a command in the same turn. What the data or the API cannot do yet is left out and listed, never faked.

## Where the decisions are

1. `docs/direction/01-decisions.md`: the numbered rulings (R1 onward). Read it before choosing anything that is open.
2. `docs/direction/v3/00_DIRECTION.md`: direction v3, the findings and decisions V3-1 onward, which widen or replace the older rulings where they say so.
3. What runs next: `docs/direction/v3/11_RUN_ORDER.md`. The phases behind it: `docs/direction/v3/10_MILESTONES_AND_PROMPTS.md`.

When a document and the code disagree, the code wins: fix the document, never the code to match it.

## How a prompt is run

1. Moses starts one Claude Code session per prompt in a terminal, in the folder and on the branch the prompt names: `Implement docs/prompts/<file>`.
2. The session reads the prompt, `docs/prompts/LONG-RUN-RULES.md` and `docs/prompts/LOCAL-RUN.md` first. Where the prompt is not on the branch, it reads them with `git show rebuild/main:docs/prompts/<file>`.
3. It loads the skills on the prompt's `Skills:` line before it opens any code, and says which in the first line of `reports/<ID>_PROGRESS.md`.
4. It writes `reports/<ID>_READ_BACK.md`, then works alone to the end without asking: decisions go under "Decisions taken", conflicts are settled by a numbered decision.
5. It commits per part, pushes only its own branch, writes `reports/<ID>_REPORT.md` with the proof for every Done-when line, and ends with a block of at most ten lines that ends `You need to: …`.
6. Moses merges, on his own word.
