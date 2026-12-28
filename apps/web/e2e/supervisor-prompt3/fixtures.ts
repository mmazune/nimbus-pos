import { expect, Page } from "@playwright/test";

// ── Who signs in. On the demo venue, e2e/k3/old-suites.config.ts sets PW_<ROLE>_EMAIL and
// PW_<ROLE>_PASSWORD from the venue's people (in the runner's process only); the defaults are the
// small seed's accounts. The API and the branch come from the stack (e2e/t8/stack.sh sets
// PW_API_URL and PW_BRANCH_ID for the venue it loads). ──
export const CFG = {
  api: process.env.PW_API_URL || "http://localhost:4100",
  branchId: process.env.PW_BRANCH_ID || "",
  supervisor: {
    email: process.env.PW_SUPERVISOR_EMAIL || "supervisor@nimbus.demo",
    password: process.env.PW_SUPERVISOR_PASSWORD || "Demo1234!",
  },
  waiter: {
    email: process.env.PW_WAITER_EMAIL || "waiter@nimbus.demo",
    password: process.env.PW_WAITER_PASSWORD || "Demo1234!",
  },
  cashier: {
    email: process.env.PW_CASHIER_EMAIL || "cashier@nimbus.demo",
    password: process.env.PW_CASHIER_PASSWORD || "Demo1234!",
  },
};

type Role = "supervisor" | "waiter" | "cashier";

// ── UI login: drives the real login form (password mode). ──
export async function uiLogin(page: Page, role: Role) {
  const creds = CFG[role];
  // A prior uiLogin() call on this same page (specs that switch roles mid-test, e.g.
  // cross-role visibility) can leave an authenticated session in localStorage. Navigating to
  // /login while still authenticated triggers an auto-redirect away from /login, which races
  // the form interaction below and detaches the "Email" toggle mid-click. Clear the session
  // first so /login renders the actual login form.
  await page.goto("/login").catch(() => {});
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      // ignore — storage access can be restricted in some contexts
    }
  }).catch(() => {});
  await page.goto("/login");
  // switch to email/password mode (the toggle is labelled "Email"; default is "Quick PIN")
  await page.getByRole("button", { name: /^email$/i }).click();
  await page.locator('input[name="email"]').fill(creds.email);
  await page.locator('input[name="password"]').fill(creds.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  // wait until we leave /login
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** Asserts the page body does not overflow horizontally at the current viewport. */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const de = document.documentElement;
    return { scrollW: de.scrollWidth, clientW: de.clientWidth };
  });
  // allow 2px tolerance for sub-pixel rounding
  expect(overflow.scrollW, `scrollWidth ${overflow.scrollW} > clientWidth ${overflow.clientW}`).toBeLessThanOrEqual(
    overflow.clientW + 2,
  );
}
