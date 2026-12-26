import { expect, test } from "@playwright/test";

import { api, as, ensureLambChops, openTable, pinSignIn, tableByLabel, terminal } from "../t5/support";

/**
 * RF, decision 35 (the T5 menu case fails 2 runs in 10: "Grill" never appears on terminal B).
 * Cause read in the code: e2e/t1/approvals.spec.ts:30-31 opens an order as waiter1 on a RANDOM
 * Terrace table and leaves it open. When that pick is T03, T5's terminal B (waiter2) opens T03 and
 * gets "This is <waiter1>'s table" — no menu, so no Grill. This spec shows the mechanism directly:
 *  1. the Terrace list T1 picks from, and T03's place in it (measured);
 *  2. control: waiter2 on T03 sees Grill while nobody else holds T03;
 *  3. waiter1 holds T03 (as T1 leaves it): waiter2 on T03 sees the other-waiter card and no Grill.
 */
test.describe.configure({ mode: "serial" });

test("decision 35: the Grill button is missing exactly when T03 belongs to another waiter", async ({ browser }) => {
  test.setTimeout(180_000);
  await ensureLambChops();
  const manager = await as("manager1");
  const tables = await api<Array<{ id: string; label: string; floorPlan?: { name?: string } | null }>>(manager.token, "GET", "/tables");
  const terrace = tables.filter((t) => t.floorPlan?.name === "Terrace");
  const t03 = await tableByLabel("T03");
  const at = terrace.findIndex((t) => t.id === t03.id);
  console.log(`rf-35: T1 picks from ${terrace.length} Terrace tables; T03 is index ${at}`);
  expect(at).toBeGreaterThanOrEqual(0);

  const B = await terminal(browser);
  await pinSignIn(B.page, "waiter2");

  // 2. control: T03 free, Grill is there
  await openTable(B.page, "waiter", t03.id);
  await B.page.getByRole("tab", { name: "Food" }).click().catch(() => undefined);
  await expect(B.page.getByRole("button", { name: "Grill", exact: true })).toBeVisible();
  // leave the table without an order on it
  await B.page.getByRole("button", { name: "Floor", exact: true }).first().click();
  const leave = B.page.getByRole("dialog").getByRole("button", { name: /^Leave/ });
  if (await leave.count()) await leave.first().click();

  // 3. waiter1 holds T03, as T1's approvals spec leaves it when its random pick is T03
  const w1 = await as("waiter1");
  const order = await api<{ id: string }>(w1.token, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: t03.id });
  const ws = await api<{ items: Array<{ id: string; itemType?: string }> }>(manager.token, "GET", "/menu/workspace");
  await api(w1.token, "POST", `/pos/orders/${order.id}/items`, { menuItemId: ws.items[0].id, quantity: 1 });
  await api(w1.token, "POST", `/pos/orders/${order.id}/send`, {});

  await B.page.goto("/waiter/floor");
  const { tapTable } = await import("../t5/floor");
  await tapTable(B.page, t03.id);
  await expect(B.page.locator("[data-order-screen]")).toBeVisible();
  await expect(B.page.locator("[data-order-other]")).toBeVisible();
  await expect(B.page.getByRole("button", { name: "Grill", exact: true })).toHaveCount(0);
  console.log("rf-35: with T03 held by waiter1, terminal B shows the other-waiter card and no Grill");
  await B.page.screenshot({ path: "../../reports/proof/RF/decision35-T03-held.png" });
  await B.ctx.close();
  // free T03 again so a repeat starts from the same state (the bill is voided, never deleted)
  await api(manager.token, "POST", `/pos/orders/${order.id}/void`, { reason: "RF probe: table freed for the next run" });
});
