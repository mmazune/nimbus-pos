/**
 * T8 Done-when 2: "No button shows for a role that lacks the right; shown by a test that signs in
 * as each touch role and compares visible actions with allowedActions."
 *
 * For each touch role (waiter, cashier, supervisor) and each order state (a waiter's own open bill,
 * another waiter's open bill, a paid bill) the person signs in with their PIN, opens the table on
 * their Floor, opens "More for this table" when it shows, and every visible button that stands for
 * a server action (`data-action`) is read. The same person's `GET /api/pos/orders/:id` gives
 * `allowedActions`. Two directions are checked:
 *   1. shown ⊆ allowed — nothing shows that the server would refuse this person;
 *   2. allowed ∩ drawn ⊆ shown — what the server allows and the screen draws is not hidden.
 * Send counts as allowed when ADD_ITEMS is (new lines are saved, then sent); Hand over is a waiter's
 * own ADD_ITEMS (T8 decision 4). MARK_SERVED, CLOSE, APPROVE_DISCOUNT and ADD_ITEMS have no button
 * of their own on these screens (the menu is ADD_ITEMS; Close is inside Take payment).
 */
import { expect, test, type Page } from "@playwright/test";

import { api, as, ensureLambChops, itemByName, openTable, pinSignIn, save8, shot8, tableByLabel, terminal, visibleActions } from "./support";

type Role = "waiter" | "cashier" | "supervisor";
const KEY: Record<Role, string> = { waiter: "waiter1", cashier: "cashier1", supervisor: "supervisor1" };
const NO_BUTTON = new Set(["MARK_SERVED", "CLOSE", "APPROVE_DISCOUNT", "ADD_ITEMS"]);

async function openOrder(page: Page, role: Role, tableId: string) {
  await openTable(page, role, tableId);
  const more = page.locator("[data-order-panel], [data-order-phone]").getByRole("button", { name: "More for this table" });
  // The ⋯ shows once the order has loaded; wait for it (a read-only table may never show one).
  await more.first().waitFor({ state: "visible", timeout: 8_000 }).catch(() => undefined);
  await page.waitForTimeout(300);
  if (await more.count()) {
    await more.first().click();
    await expect(page.locator("[data-order-actions]")).toBeVisible();
  }
}

async function freeLabel(avoid: string[]): Promise<string> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables
    .filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^T\d/.test(x.label) && !avoid.includes(x.label))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free terrace table on the venue");
  return t.label;
}

async function sentOrder(waiterKey: string, label: string) {
  const w = (await as(waiterKey)).token;
  await api(w, "POST", "/shifts/open", {}, [200, 201, 409]);
  const t = await tableByLabel(label);
  const item = await itemByName("Chips");
  const o = await api<{ id: string }>(w, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: t.id });
  await api(w, "POST", `/pos/orders/${o.id}/items`, { menuItemId: item.id, quantity: 1 });
  await api(w, "POST", `/pos/orders/${o.id}/send`, {});
  return { orderId: o.id, tableId: t.id, label };
}

test("Done-when 2: every touch role sees exactly the order buttons the server allows it", async ({ browser }) => {
  test.setTimeout(300_000);
  await ensureLambChops();
  const own = await sentOrder("waiter1", await freeLabel([]));
  const other = await sentOrder("waiter2", await freeLabel([own.label]));
  const paid = await sentOrder("waiter1", await freeLabel([own.label, other.label]));
  // The paid bill: a cashier takes the whole amount (her own till, opened inside her shift).
  const c = (await as("cashier1")).token;
  await api(c, "POST", "/shifts/open", {}, [200, 201, 409]);
  const till = await api<{ id?: string } | null>(c, "GET", "/tills/active", undefined, [200, 404]);
  if (!till?.id) await api(c, "POST", "/tills/open", { tillCode: `T8-R-${Date.now()}`, openingFloat: 100000 });
  const detail = await api<{ total: string }>(c, "GET", `/pos/orders/${paid.orderId}`);
  await api(c, "POST", `/pos/orders/${paid.orderId}/mark-served`, {}, [200, 201, 404, 409]);
  await api(c, "POST", `/pos/orders/${paid.orderId}/close`, { payments: [{ method: "CASH", amount: Number(detail.total) }] });

  const log: Record<string, unknown> = {};
  for (const role of ["waiter", "cashier", "supervisor"] as Role[]) {
    const { ctx, page } = await terminal(browser);
    await pinSignIn(page, KEY[role]);
    const me = (await as(KEY[role])).token;
    for (const [state, o] of [["own", own], ["other", other], ["paid", paid]] as const) {
      // A paid bill leaves the Floor; it is reached by Find bill / Find order or Receipts. The
      // order screen is the same, so it is opened by its id on the role's Floor URL.
      if (state === "paid") {
        if (await page.locator("[data-order-screen]").count()) {
          await page.getByRole("button", { name: "Floor", exact: true }).first().click();
        }
        await page.goto(`/${role}/floor?orderId=${o.orderId}`);
        if (!(await page.locator("[data-order-screen]").count())) {
          log[`${role}.${state}`] = { note: "this role's Floor does not open a paid bill by id", allowed: null };
          continue;
        }
      } else {
        await openOrder(page, role, o.tableId);
      }
      // Read the buttons once the order has loaded and settled.
      await page.locator(state === "paid" ? "[data-order-closed]" : state === "other" && role === "waiter" ? "[data-order-other]" : "[data-order-panel] [data-order-round]").first().waitFor({ state: "visible", timeout: 15_000 });
      await page.waitForTimeout(500);
      const server = await api<{ allowedActions?: string[] }>(me, "GET", `/pos/orders/${o.orderId}`, undefined, [200, 403, 404]);
      const allowed = server?.allowedActions ?? [];
      const shown = await visibleActions(page);
      const allowedPlus = new Set(allowed);
      if (allowedPlus.has("ADD_ITEMS")) allowedPlus.add("SEND");
      const wrong = shown.filter((a) => !allowedPlus.has(a));
      const drawn = allowed.filter((a) => !NO_BUTTON.has(a));
      log[`${role}.${state}`] = { allowed: [...allowed].sort(), shown, wrong };
      await shot8(page, `phase1-rights-${role}-${state}-1280x800.png`);
      expect(wrong, `${role} on ${state}: buttons the server does not allow`).toEqual([]);
      // What the server allows and this screen draws is shown (Discount is not offered once paid).
      for (const a of drawn) {
        if (a === "SEND") continue; // nothing unsent on these bills
        // T14: where both come back, the one Discount button asks a supervisor (REQUEST_DISCOUNT).
        if (a === "DISCOUNT" && allowed.includes("REQUEST_DISCOUNT")) {
          expect(shown, `${role} on ${state}: Discount (asks) is allowed but not shown`).toContain("REQUEST_DISCOUNT");
          continue;
        }
        expect(shown, `${role} on ${state}: ${a} is allowed but not shown`).toContain(a);
      }
      await page.keyboard.press("Escape");
    }
    await ctx.close();
  }
  save8("phase1-rights.json", log);
});
