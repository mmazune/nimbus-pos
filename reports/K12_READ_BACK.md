# K12 read-back (26 Dec 2026)

Model: Opus 5.5 (`claude-opus-5-5`). Branch `k12/deep-clean-1` from `rebuild/main` at `c499b5c2`, tag `archive/pre-cleanup-2026-12` on that commit (local). Skills on this machine: `ui-sources` is listed; `anticipate-gaps`, `connected-systems`, `dashboard-craft` and `moses-build-standards` are not. Loaded first: `build-start`.

Order note: this read-back was written after Part 1 had run, because the baseline queue was slow. The API e2e baseline ran after Part 1; at that point `apps/api` differed from the tag only by two empty `.gitkeep` files.

## What each part removes (tracked files | lines | bytes, measured on the tag)

| Part | Path | Files | Lines | Bytes |
|---|---|---|---|---|
| 1.1 | `_newman_*.json` (10) | 10 | 606,723 | 12,293,023 |
| 1.1 | `seed_out2.txt`, `repo file tree.txt`, `_to_delete/`, `_qa-logs/` | 42 | 13,124 | 3,057,602 |
| 1.2 | `Front End/`, `nimbus_enterprise_demo_data_pack/` + zip | 116 | 19,795 | 1,805,469 |
| 1.3 | `apps/desktop`, `apps/mobile`, `packages/shared`, `_check_tables.ts`, `tsconfig.tsbuildinfo`, 2 `.gitkeep` | 11 | 72 | about 41,500 |
| 1.4 | `Nimbus_Pos_Brand_Identity (1).pdf` | 1 | 53,239 | 10,837,019 |
| 3.1–3.2 | `CLAUDE.md` 2,099, `.claude/CLAUDE.md` 595, `CODEX.md` 1,703, `AGENTS.md` 610, `PROGRESS.md` 1,187; `README.md` 1,129 and `ROADMAP.md` 3,072 cut to one page | 7 | 10,395 | 626,969 |
| 3.3 | `ai/` (233 files; 17 Odoo pictures move, `CHURCH-STAMPS.webp` goes) | 233 | 51,287 | 5,341,696 |
| 3.3 | `postman/` | 59 | 48,866 | 2,068,493 |
| 3.3 | `docs/event/` | 16 | 2,558 | 313,115 |
| 3.3 | five role packs: `docs/{cashier,waiter,supervisor,manager}-ui-docs`, `docs/manager-settings-docs` | 28 | 6,401 | 473,110 |
| 3.3 | old guides: `UI_SYSTEM`, `ROLE_JOURNEYS`, `ROLE_CAPABILITY_MATRIX`, `DOCUMENT_INDEX`, `REPOSITORY_MAP`, `POSTMAN_ENDPOINT_GUIDE`, `KNOWN_LIMITATIONS`, `TESTING_AND_QA` | 8 | 3,251 | 258,918 |
| 3.3 | finished prompts `H*` (5), `U0`, `E1`, `T1`–`T13`, `RT6` | 21 | 1,218 | 144,473 |

Kept on purpose: `demo-data/` (read by `demo-import.ts`), `docs/DECISIONS.md` (named by `01-decisions.md`), the API and domain guides, `docs/BRAND_IDENTITY.md`, `ARCHITECTURE.md`, `PRODUCT.md`, `docs/reviews/`, `reports/`, prompts `E2`, `RE1`, `U1`, `README`.

## What still reads a removed path

- Code or config that reads a file: none. `git grep` over `apps`, `packages`, `tools`, `package.json`, `turbo.json`, `*.toml`, `.github` found no `readFileSync`/import/script of any removed path. `@nimbus-pos/{shared,desktop,mobile}` are named only by their own `package.json`.
- Prose: `apps/web/README.md` named `Front End/` (now points to the tag).
- Comments: 35 lines cite `ai/*.md` and about 30 cite `docs/manager-settings-docs/` or `docs/supervisor-ui-docs/`, across 43 files. Nine of those lines are in `packages/db/prisma/seed.ts` (8) and a string in `apps/web/src/lib/accounting/route-registry.ts:829`, which this prompt forbids touching; they stay and are settled by a numbered decision in the report.
- Live documents that name a removed path (historical, read at the tag): `docs/direction/v3/09`, `docs/direction/09-architect-handover.md` (gets its pointer), `docs/prompts/REBUILD.md` (finished-prompt names; not edited), `LONG-RUN-RULES.md` (`PROGRESS.md` in the sense of a track's own progress file).

## Baseline (loadmaster, on this Mac)

| Check | Result |
|---|---|
| Install `--frozen-lockfile` | 0, 35 s |
| API typecheck (`tsc --noEmit`) | passed |
| API build (`nest build`) | passed |
| Web build (`next build`) | passed, 71 route lines |
| API unit (jest) | 70 suites, 1,288 passed, 0 failed |
| `pnpm check:event` | green (1 allowed hit) |
| `pnpm check:ui` | green |
| Default e2e: API `test/jest-e2e.json` on throwaway `k12_e2e` (migrate deploy + seed) | 54 suites: 13 failed; 1,059 tests: 92 failed, 967 passed. Failing suites: attendance, bg7-hms-integration, billing, control-plane, franchise, franchise-analytics, orders, quick-pin, quick-sale (3 files), staff-insights, tenancy. The 94 failing test names are saved and diffed after |

The repository at the tag: 2,352 tracked files, 1,112,990 lines, 56,740,423 bytes.
