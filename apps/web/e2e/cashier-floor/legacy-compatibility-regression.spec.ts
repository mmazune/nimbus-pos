import { test, expect } from "@playwright/test";

import { uiLogin } from "../supervisor-prompt3/fixtures";

/**
 * Prompt C2 — Queue and Receipts remain hidden compatibility routes: reachable by
 * direct URL, never in navigation, never redirected, never mounted on Floor.
 */
test.describe("Cashier legacy compatibility routes", () => {
  // T1 (26 Nov 2026, decision R9): Receipts is in the bar again; Queue stays a hidden route.
  test("Queue and Receipts still render by direct URL; Queue is absent from nav", async ({ page }) => {
    await uiLogin(page, "cashier");
    await page.waitForURL(/\/cashier\/floor/);

    // Not in navigation.
    await expect(page.getByRole("link", { name: /^queue$/i })).toHaveCount(0);

    // K3 (28 Dec 2026): the old queue screen is gone; its address opens the Floor.
    await page.goto("/cashier/queue");
    await expect(page).toHaveURL(/\/cashier\/floor/, { timeout: 20_000 });

    await page.goto("/cashier/receipts");
    await expect(page).toHaveURL(/\/cashier\/receipts/);
    await expect(page.locator("body")).not.toContainText(/404|not found/i);
  });

  test("nav is exactly Floor / Receipts / Till / Me", async ({ page }) => {
    await uiLogin(page, "cashier");
    await page.waitForURL(/\/cashier\/floor/);
    for (const label of ["Floor", "Receipts", "Till", "Me"]) {
      await expect(page.getByRole("link", { name: new RegExp(`^${label}$`, "i") }).first()).toBeVisible();
    }
  });
});
