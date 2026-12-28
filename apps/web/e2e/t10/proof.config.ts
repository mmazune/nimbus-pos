import { defineConfig } from "@playwright/test";

/**
 * T10 — the back office's own browser run (its own config, so the root config, T8's, stays untouched).
 * Run inside stack.sh, which loads a fresh demo venue and starts the API on :4200:
 *   apps/web/e2e/t10/stack.sh corepack pnpm@8.15.0 exec playwright test -c e2e/t10/playwright.config.ts
 * The web app must be a production build on :3200 (next start). Sizes are set per test (1440 × 900, 390 × 844).
 */
export default defineConfig({
  testDir: ".",
  testMatch: /screens\.proof\.ts/,
  outputDir: "./.out",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.PW_BASE_URL || "http://localhost:3200",
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    screenshot: "only-on-failure",
    trace: "off",
    launchOptions: { args: ["--disable-gpu"] },
  },
  projects: [{ name: "t10" }],
});
