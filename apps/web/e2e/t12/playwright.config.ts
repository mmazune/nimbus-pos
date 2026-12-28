import { defineConfig } from "@playwright/test";

/**
 * T12 — the back office's second browser run: reports, day close, alerts, settings, costs.
 * Run on a fresh demo venue, ports in the shell (STACK_API_PORT, STACK_WEB_PORT, STACK_TRACK):
 *   loadmaster run browser -- -c e2e/t12/playwright.config.ts <spec or -g …>
 * after `loadmaster run web-rebuild` (a production build served on the web port).
 */
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  outputDir: "./.out",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.PW_BASE_URL || "http://localhost:3290",
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    screenshot: "only-on-failure",
    trace: "off",
    acceptDownloads: true,
    launchOptions: { args: ["--disable-gpu"] },
  },
  projects: [{ name: "t12" }],
});
