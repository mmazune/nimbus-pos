import { defineConfig } from "@playwright/test";

/**
 * T12 — the back office's second browser run: reports, day close, alerts, settings, costs.
 * Run inside T10's stack.sh (a fresh demo venue, API on :4200), through loadmaster:
 *   loadmaster run t12-browser -- <spec or -g …>
 * The web app is a production build on :3290 (next start; :3200 belongs to another project here).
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
