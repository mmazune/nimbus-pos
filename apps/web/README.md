# apps/web: the screens (Next.js 14, Pages Router)

## What is here

- `src/pages/`: one file per address. A page only picks the screen; the screen does the work.
- `src/screens/<area>/`: the screens of each role's areas (floor, order, till, kitchen, store, manager, owner …), each built to its drawing in `design/`.
- `src/components/kit/`: the only pieces a new screen is made from; tokens in `src/styles/kit-tokens.css`.
- `src/components/`, `src/lib/`: the older manager and back-office screens and their data code, until the redraw replaces them.
- `e2e/`: the browser suites (Playwright); `e2e/t8/stack.sh` starts a fresh demo venue and the API for them.
- `scripts/`: one check a report still names.

## Where a new thing goes

- A new screen: `src/screens/<area>/`, from the kit only, after its drawing is approved; its page in `src/pages/`.
- A call to the API: beside the screen that makes it (`src/screens/<area>/data/`), through `src/lib/api`.
- A browser test: `e2e/<area>/`, run on the demo venue.

## The three commands (from the repository root)

```bash
loadmaster run web-typecheck
loadmaster run web-verify      # lint, typecheck, check:ui, check:reach
loadmaster run web-build       # never beside a running dev server in this folder
```

Run it: `corepack pnpm@8.15.0 --filter @nimbus-pos/web exec next dev -p <port>`, with `NEXT_PUBLIC_API_BASE_URL` pointing at the API.
