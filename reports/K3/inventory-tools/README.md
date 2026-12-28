# How design/screens/INVENTORY.md was made (K3 part 4)

Read only: none of these writes to the app or the API. Run from the repository root, in this order:

1. `node reports/K3/inventory-tools/reach-from.mjs > <tmp>/per-page.json`: the files each page reaches (the walk of `tools/check-web-reach.mjs`, page by page).
2. `node reports/K3/inventory-tools/api-rights.mjs > <tmp>/api-rights.json`: every API route and the right its `@Permissions` line names (reads `apps/api/src/**/*.controller.ts`).
3. `node reports/K3/inventory-tools/inv-code.mjs <tmp>/per-page.json <tmp>/api-rights.json > <tmp>/inv-code.json`: every control in those files, its words, what it does, its calls (followed through functions, hooks and props), the right that shows it and the right its call needs.
4. The page crawl on a fresh demo venue: `K3_OUT=<tmp>/live loadmaster run web-e2e -- e2e/k3/inventory.spec.ts --project=vp-1440x900` (with the stack's port variables, see `reports/K3_REPORT.md`).
5. `node reports/K3/inventory-tools/inv-merge.mjs <tmp>/inv-code.json <tmp>/live design/screens/INVENTORY.md`.

The scripts name the repository's folder as an absolute path (`/Users/…/nimbus-k3`); change it at the top of each to run them from another checkout.
