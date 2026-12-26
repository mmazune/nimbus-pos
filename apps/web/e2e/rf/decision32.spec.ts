import { expect, test, type Page } from "@playwright/test";

import { api, as, itemByName, pinSignIn, terminal } from "../t5/support";

/**
 * RF, decision 32 (T8's "refund the next day" case: the first Refund tap opened nothing, under load).
 * Cause read in the code: SupervisorFloorScreen.tsx mounts OrderScreen with key "none:<orderId>" when
 * opened with ?orderId= only; when the order's detail answers it selects the order's table, then
 * unmounts the screen while the floor read is still loading (isResolvingSelectedTable) and mounts it
 * again under the key "<tableId>:". The Refund sheet is local state of the first mount and is lost.
 * Under load the closed card shows (and is tapped) before that happens.
 *
 * This spec taps Refund the moment the closed card shows and checks the sheet is still open 4 s
 * later, counting how many times an order screen was put into the page. Run with --repeat-each=10:
 *   "as is"     — no change to the network (the rate on this machine now);
 *   "slow floor" — the floor's own reads (/api/floor/state, /api/areas, the open-orders list) answer
 *                  3 s late, as under heavy load; the order's own reads are untouched.
 */
type Json = Record<string, any>;

async function freeBarTable(token: string): Promise<{ id: string; label: string }> {
  const tables = await api<Array<{ id: string; label: string; status: string }>>(token, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(token, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^B\d/.test(x.label))[0];
  if (!t) throw new Error("no free bar table");
  return t;
}

async function paidBill(): Promise<string> {
  const wt = (await as("waiter1")).token;
  await api(wt, "POST", "/shifts/open", {}, [200, 201, 409]);
  const m = (await as("manager1")).token;
  const table = await freeBarTable(m);
  const chips = await itemByName("Chips");
  const o = await api<Json>(wt, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  await api(wt, "POST", `/pos/orders/${o.id}/items`, { menuItemId: chips.id, quantity: 1 });
  await api(wt, "POST", `/pos/orders/${o.id}/send`, {});
  const ct = (await as("cashier1")).token;
  await api(ct, "POST", "/shifts/open", {}, [200, 201, 409]);
  const total = String(Number((await api<Json>(ct, "GET", `/pos/orders/${o.id}`)).total));
  await api(ct, "POST", "/payments/manual-reference", { orderId: o.id, method: "CARD", amount: total, externalTransactionId: `RF${Date.now()}` });
  return o.id;
}

async function countMounts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __rfMounts: number };
    w.__rfMounts = 0;
    new MutationObserver((records) => {
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLElement && (n.matches("[data-order-screen]") || n.querySelector("[data-order-screen]"))) w.__rfMounts += 1;
        });
    }).observe(document, { childList: true, subtree: true });
  });
}

for (const variant of ["as is", "slow floor"] as const) {
  test(`decision 32 (${variant}): the Refund sheet opened on the first tap stays open`, async ({ browser }) => {
    test.setTimeout(120_000);
    const orderId = await paidBill();
    const s = await terminal(browser);
    await countMounts(s.page);
    await pinSignIn(s.page, "supervisor1");
    if (variant === "slow floor") {
      await s.page.route(/\/api\/(floor\/state|areas)(\?|$)|\/api\/pos\/orders\?/, async (route) => {
        await new Promise((r) => setTimeout(r, 3000));
        await route.continue();
      });
    }
    await s.page.goto(`/supervisor/floor?orderId=${orderId}`);
    const card = s.page.locator("[data-order-closed]");
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Refund" }).click();
    const opened = await s.page.getByRole("dialog").isVisible();
    await s.page.waitForTimeout(4000);
    const stillOpen = await s.page.getByRole("dialog").isVisible();
    const mounts = await s.page.evaluate(() => (window as unknown as { __rfMounts: number }).__rfMounts);
    console.log(`rf-32 ${variant}: opened=${opened} stillOpenAfter4s=${stillOpen} orderScreenMounts=${mounts}`);
    await s.ctx.close();
    expect(opened).toBe(true);
    expect(stillOpen).toBe(true);
  });
}
