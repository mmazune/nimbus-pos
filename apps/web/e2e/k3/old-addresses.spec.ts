import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { api, as, pinSignIn, REPO, terminal, venuePerson } from "../t8/support";

/**
 * K3 part 3: every old address opens the screen that does its job now, as the person it belongs to,
 * on the same order when the address names one. Two open orders share one table, each with its own
 * dish, so "the same order" is checked by what the screen shows, not only by the URL.
 * Results (addresses, landing paths, the dish seen: no PIN, password or token) go to reports/K3/.
 */
type Json = Record<string, any>;
const OUT = join(REPO, "reports", "K3");
mkdirSync(OUT, { recursive: true });
const rows: Array<{ who: string; old: string; landed: string; shows: string }> = [];

type Made = { id: string; dish: string; tableId: string; table: string };
let first: Made = { id: "", dish: "", tableId: "", table: "" };
let second: Made = { id: "", dish: "", tableId: "", table: "" };
/** Two open orders on one table: the bill and the child a split made. */
let parent: Made = { id: "", dish: "", tableId: "", table: "" };
let split: Made = { id: "", dish: "", tableId: "", table: "" };

// The API keeps one open bill per table (409 TABLE_HAS_OPEN_ORDER), so the two orders sit on two
// tables, each with its own dish: a redirect that lands on the wrong order shows the wrong dish.
async function order(token: string, table: Json, dish: Json): Promise<Made> {
  const made = await api<Json>(token, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  await api(token, "POST", `/pos/orders/${made.id}/items`, { menuItemId: dish.id, quantity: 1 });
  await api(token, "POST", `/pos/orders/${made.id}/send`, {});
  return { id: made.id as string, dish: dish.name as string, tableId: table.id as string, table: table.label as string };
}

test.beforeAll(async () => {
  const w = (await as("waiter1")).token;
  await api(w, "POST", "/shifts/open", {}, [200, 201, 409]);
  const tables = await api<Json[]>(w, "GET", "/tables");
  const open = (await api<Json>(w, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=100")).data as Json[];
  const busy = new Set(open.map((o) => o.tableId));
  const free = tables.filter((t) => t.status === "AVAILABLE" && !busy.has(t.id)).sort((a, b) => String(a.label).localeCompare(String(b.label), undefined, { numeric: true }));
  const ws = await api<Json>((await as("manager1")).token, "GET", "/menu/workspace");
  const dishes = (ws.items as Json[]).filter((i) => i.isAvailable !== false && i.itemType === "FOOD" && /^[A-Za-z ]{4,24}$/.test(i.name));
  const a = dishes[0];
  const b = dishes.find((d) => !d.name.includes(a.name) && !a.name.includes(d.name))!;
  first = await order(w, free[0], a);
  second = await order(w, free[1], b);
  // The hard case: one table, two open orders. A bill of both dishes, then "split by item" moves the
  // second dish to a child order on the same table, so only the address says which one is meant.
  // Last, because after a split the API's next new order on the branch answers 500 (T5, listed for T6).
  const m = (await as("manager1")).token;
  const both = await api<Json>(w, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: free[2].id });
  await api(w, "POST", `/pos/orders/${both.id}/items`, { menuItemId: a.id, quantity: 1 });
  await api(w, "POST", `/pos/orders/${both.id}/items`, { menuItemId: b.id, quantity: 1 });
  await api(w, "POST", `/pos/orders/${both.id}/send`, {});
  const lines = ((await api<Json>(m, "GET", `/pos/orders/${both.id}`)).items as Json[]).filter((i) => i.menuItemId === b.id);
  await api(m, "POST", `/pos/orders/${both.id}/split-items`, { items: [{ orderItemId: lines[0].id, quantity: 1 }] });
  const onTable = ((await api<Json>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=100")).data as Json[]).filter((o) => o.tableId === free[2].id);
  expect(onTable).toHaveLength(2);
  const child = onTable.find((o) => o.id !== both.id)!;
  parent = { id: both.id, dish: a.name, tableId: free[2].id, table: free[2].label };
  split = { id: child.id, dish: b.name, tableId: free[2].id, table: free[2].label };
});

test.afterAll(() => {
  writeFileSync(
    join(OUT, "old-addresses.json"),
    JSON.stringify({ orders: { first: `${first.dish} on ${first.table}`, second: `${second.dish} on ${second.table}` }, rows }, null, 2),
  );
});

async function station(browser: Browser, key: string) {
  const t = await terminal(browser, { width: 1280, height: 800 });
  await pinSignIn(t.page, key);
  return t;
}

async function office(browser: Browser, key: string) {
  const t = await terminal(browser, { width: 1440, height: 900 });
  const p = venuePerson(key);
  await t.page.goto("/owner/sign-in");
  await t.page.getByLabel("Email").fill(p.email);
  await t.page.getByLabel("Password").fill(p.password);
  await t.page.getByRole("button", { name: "Sign in", exact: true }).click();
  await t.page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
  return t;
}

/** The address with ids replaced by what they stand for, so the report carries no id. */
const where = (page: Page) => {
  const u = new URL(page.url());
  let s = u.pathname + u.search;
  for (const [o, name] of [[first, "first"], [second, "second"], [parent, "bill on the split table"], [split, "split-off order"]] as const) {
    s = s.split(o.id).join(`<${name}>`);
  }
  for (const [o, name] of [[first, "first table"], [second, "second table"], [parent, "split table"]] as const) {
    s = s.split(o.tableId).join(`<${name}>`);
  }
  return s;
};
const nameOf = (o: Made) => (o === first ? "first order" : o === second ? "second order" : o === parent ? "bill on the split table" : "split-off order");
/** Each address names one order; the other is what a wrong landing would show. */
const PAIRS = () => [[second, first], [first, second], [parent, split], [split, parent]] as const;

/** The order screen is open on `want`'s table and shows its dish, not `other`'s. */
async function showsOrder(page: Page, want: Made, other: Made, byId = false) {
  const screen = page.locator("[data-order-screen]");
  await expect(screen).toBeVisible();
  // The cashier's Floor opens a named bill the way Find bill does: by the order, with no table frame.
  if (!byId) await expect(screen).toHaveAttribute("data-order-table", want.tableId);
  // The menu lists every dish; only the order's own lines say which order is open.
  const lines = screen.locator("[data-order-lines]").first();
  await expect(lines.getByText(want.dish, { exact: true }).first()).toBeVisible();
  await expect(lines.getByText(other.dish, { exact: true })).toHaveCount(0);
  return `order screen ${byId ? "opened by the order (as Find bill does)" : `on table ${want.table}`}, showing ${want.dish}, not ${other.dish}`;
}

test("waiter: /waiter/orders, /waiter/orders/new and /waiter/orders/<id>", async ({ browser }) => {
  const { ctx, page } = await station(browser, "waiter1");
  await page.goto("/waiter/orders");
  await page.waitForURL(/\/waiter\/floor$/);
  await expect(page.locator("[data-floor-grid]").first()).toBeVisible();
  rows.push({ who: "waiter1", old: "/waiter/orders", landed: where(page), shows: "Floor" });

  await page.goto(`/waiter/orders/new?tableId=${second.tableId}`);
  await page.waitForURL((u) => u.pathname === "/waiter/floor" && u.searchParams.get("tableId") === second.tableId);
  const shown = await showsOrder(page, second, first);
  rows.push({ who: "waiter1", old: "/waiter/orders/new?tableId=<second table>", landed: where(page), shows: shown });

  for (const [want, other] of PAIRS()) {
    await page.goto(`/waiter/orders/${want.id}`);
    await page.waitForURL((u) => u.pathname === "/waiter/floor" && u.searchParams.get("orderId") === want.id);
    const shows = await showsOrder(page, want, other);
    rows.push({ who: "waiter1", old: `/waiter/orders/<${nameOf(want)}>`, landed: where(page), shows });
  }
  await ctx.close();
});

test("waiter: another waiter's order is refused, not opened", async ({ browser }) => {
  const w2 = (await as("waiter2")).token;
  await api(w2, "POST", "/shifts/open", {}, [200, 201, 409]);
  const { ctx, page } = await station(browser, "waiter2");
  await page.goto(`/waiter/orders/${second.id}`);
  // The API refuses the read; the page says so and offers the Floor, and no order opens.
  await expect(page.getByText("Waiter cannot access another waiter’s order")).toBeVisible();
  await expect(page.getByRole("button", { name: "Go to Floor" })).toBeVisible();
  await expect(page.locator("[data-order-screen]")).toHaveCount(0);
  rows.push({ who: "waiter2", old: "/waiter/orders/<waiter1's order>", landed: where(page), shows: "refused: “Waiter cannot access another waiter’s order”, with Go to Floor" });
  await ctx.close();
});

test("supervisor: /supervisor/orders and /supervisor/orders?orderId=<id>", async ({ browser }) => {
  const { ctx, page } = await station(browser, "supervisor1");
  await page.goto("/supervisor/orders");
  await page.waitForURL(/\/supervisor\/floor$/);
  await expect(page.locator("[data-floor-grid]").first()).toBeVisible();
  rows.push({ who: "supervisor1", old: "/supervisor/orders", landed: where(page), shows: "Floor" });
  for (const [want, other] of PAIRS()) {
    await page.goto(`/supervisor/orders?orderId=${want.id}`);
    await page.waitForURL((u) => u.pathname === "/supervisor/floor" && u.searchParams.get("orderId") === want.id);
    const shows = await showsOrder(page, want, other);
    rows.push({ who: "supervisor1", old: `/supervisor/orders?orderId=<${nameOf(want)}>`, landed: where(page), shows });
  }
  await ctx.close();
});

test("cashier: /cashier/queue and /cashier/queue?orderId=<id>", async ({ browser }) => {
  const { ctx, page } = await station(browser, "cashier1");
  await page.goto("/cashier/queue");
  await page.waitForURL(/\/cashier\/floor$/);
  await expect(page.locator("[data-floor-grid]").first()).toBeVisible();
  rows.push({ who: "cashier1", old: "/cashier/queue", landed: where(page), shows: "Floor" });
  for (const [want, other] of PAIRS()) {
    await page.goto(`/cashier/queue?orderId=${want.id}`);
    await page.waitForURL((u) => u.pathname === "/cashier/floor" && u.searchParams.get("orderId") === want.id);
    const shows = await showsOrder(page, want, other, true);
    rows.push({ who: "cashier1", old: `/cashier/queue?orderId=<${nameOf(want)}>`, landed: where(page), shows });
  }
  await ctx.close();
});

test("manager: /manager/operations/orders and ?orderId=<id> stay on the orders list with that order open", async ({ browser }) => {
  const { ctx, page } = await office(browser, "manager1");
  await page.goto("/manager/operations/orders");
  await expect(page).toHaveURL(/\/manager\/operations\/orders$/);
  await expect(page.getByRole("heading").first()).toBeVisible();
  rows.push({ who: "manager1", old: "/manager/operations/orders", landed: where(page), shows: "the orders list (still the screen for every order today, linked from More)" });
  for (const want of [second, split]) {
    const detail = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${want.id}`);
    await page.goto(`/manager/operations/orders?orderId=${want.id}`);
    await expect(page).toHaveURL(new RegExp(`orderId=${want.id}`));
    await expect(page.getByText(String(detail.orderNumber), { exact: false }).first()).toBeVisible();
    rows.push({ who: "manager1", old: `/manager/operations/orders?orderId=<${nameOf(want)}>`, landed: where(page), shows: `that order's detail (${detail.orderNumber} on screen)` });
  }
  await ctx.close();
});
