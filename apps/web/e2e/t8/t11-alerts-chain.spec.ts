/**
 * T11 phase 3 — alerts where people look (04-alerts.md), on the demo venue. For each row with a
 * touch-screen reader, the cause is made through the API as the person who would make it, the
 * alert shows on that person's screen (a badge on the bar, a banner, a row), and when the cause is
 * gone the alert goes by itself: nobody dismisses it.
 *
 *  STORE_LOW + REQUEST_WAITING: the kitchen store falls below its minimum (the chef's banner and
 *   Store badge); the chef asks (the store keeper's Requests badge, the chef's "request waiting");
 *   after 15 minutes ([emulation]: the wait moved back by SQL) it climbs to the supervisor
 *   ("Also needs you" in Approvals); the store keeper issues and the chef receives (all go).
 *  PAYMENT_PENDING: a cashier records mobile money as pending (the Till badge and the Till's line);
 *   the code comes and is entered (both go).
 *  TILL_DIFFERENCE / APPROVAL_WAITING: a till counted short over the limit (the supervisor's
 *   Approvals badge); the supervisor declines it (the badge goes back).
 */
import { expect, test, type Page } from "@playwright/test";

import { api, as, pinSignIn, rule10, save11, shot11, terminal, venuePerson } from "./support";

type Json = Record<string, any>;
// The phone pass (runs.sh part C) runs every terminal here at 390 × 844 too.
const PHONE = process.env.T8_PHONE === "1";
const WIDE = PHONE ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const TAG = PHONE ? "390x844" : "1280x800";

async function m() {
  return (await as("manager1")).token;
}

async function invByName(name: string): Promise<string> {
  const r = await api<Json>(await m(), "GET", "/inventory/items");
  const rows: Json[] = Array.isArray(r) ? r : r.data ?? r.items ?? [];
  const hit = rows.find((i) => i.name === name);
  if (!hit) throw new Error(`no inventory item ${name}`);
  return hit.id;
}

async function kitchenStore(): Promise<{ mainId: string; kitchenId: string }> {
  const s = await api<Json>(await m(), "GET", "/stores");
  const main = (s.stores as Json[]).find((x) => x.kind === "MAIN")!;
  let k = (s.stores as Json[]).find((x) => x.name === "Kitchen store");
  if (!k) k = await api(await m(), "POST", "/stores", { name: "Kitchen store", kind: "POINT", feedsFromStoreId: main.id });
  for (const st of ["KITCHEN", "COLD_KITCHEN", "DESSERT"]) await api(await m(), "PUT", `/stores/stations/${st}`, { storeId: k!.id });
  return { mainId: main.id, kitchenId: k!.id };
}

/** The number on a bar section's badge ("Requests, 2" → 2; no badge → 0). */
async function badge(page: Page, key: string): Promise<number> {
  const label = (await page.locator(`[data-touch-bar]:visible [data-kit-section="${key}"]`).getAttribute("aria-label")) ?? "";
  const n = /, (\d+)$/.exec(label);
  return n ? Number(n[1]) : 0;
}

/** What the store keeper's Requests badge should say: their request alerts, or the requests waiting (the larger). */
async function requestsBadge(): Promise<number> {
  const t = (await as("store1")).token;
  const alerts = ((await api<{ data: Json[] }>(t, "GET", "/alerts/mine")).data ?? []).filter((a) => a.kind === "REQUEST_WAITING" || a.kind === "REQUEST_SHORT").length;
  const r = await api<Json>(t, "GET", "/store-requests?status=REQUESTED");
  const waiting = (Array.isArray(r) ? r : r.data ?? []).length;
  return Math.max(alerts, waiting);
}

async function mine(key: string, kind: string): Promise<Json[]> {
  return ((await api<{ data: Json[] }>((await as(key)).token, "GET", "/alerts/mine")).data ?? []).filter((a) => a.kind === kind);
}

test("store low and a request waiting: shown to the chef and the store keeper, gone when answered", async ({ browser }) => {
  test.setTimeout(240_000);
  const log: Record<string, unknown> = {};
  const item = await invByName("Smoked paprika");
  await api(await m(), "PATCH", `/stock/items/${item}`, { stockKind: "WEIGHT" }, [200, 409]);
  const { mainId, kitchenId } = await kitchenStore();
  await api(await m(), "POST", "/stock/opening", { inventoryItemId: item, amount: "5000", unit: "g", storeId: mainId });
  // The minimum sits 400 g above what the kitchen store holds now (other cases on this venue may
  // have put some there), so the next movement of 100 g leaves it below.
  const lv = await api<{ levels: Array<{ storeId: string; inventoryItemId: string; onHand: number }> }>(await m(), "GET", "/stock/levels");
  const have = lv.levels.find((l) => l.storeId === kitchenId && l.inventoryItemId === item)?.onHand ?? 0;
  await api(await m(), "PUT", `/stores/${kitchenId}/levels/${item}`, { minimum: String(have + 400), fillTo: String(have + 900), unit: "g" });
  // A movement: T9 raises STORE_LOW on a crossing (100 g against a minimum of 500 g).
  await api(await m(), "POST", "/stock/opening", { inventoryItemId: item, amount: "100", unit: "g", storeId: kitchenId });
  await expect.poll(async () => (await mine("chef1", "STORE_LOW")).filter((a) => a.payload?.inventoryItemId === item).length, { timeout: 15_000 }).toBe(1);

  const chef = await terminal(browser, WIDE);
  await pinSignIn(chef.page, "chef1");
  await chef.page.goto("/kitchen");
  const banner = chef.page.locator("[data-kitchen-low-stock]");
  await expect(banner).toContainText("Smoked paprika", { timeout: 15_000 });
  await expect.poll(() => badge(chef.page, "store"), { timeout: 10_000 }).toBeGreaterThan(0);
  const storeBefore = await badge(chef.page, "store");
  await shot11(chef.page, `phase3-Kitchen-store-low-${TAG}.png`);
  await rule10(chef.page, `Kitchen store low ${TAG}`, log);

  // The chef asks the store (the suggestion): the store keeper's Requests badge, the chef's waiting line.
  const sk = await terminal(browser, WIDE);
  await pinSignIn(sk.page, "store1");
  const reqBefore = await badge(sk.page, "requests");
  const asked = await api<Json>((await as("chef1")).token, "POST", "/store-requests", { toStoreId: kitchenId, fromSuggestion: true });
  await expect.poll(() => badge(sk.page, "requests"), { timeout: 15_000 }).toBeGreaterThan(reqBefore);
  await expect(banner).toContainText("waiting", { timeout: 15_000 });
  await shot11(sk.page, `phase3-Store-keeper-request-badge-${TAG}.png`);
  await shot11(chef.page, `phase3-Kitchen-request-waiting-${TAG}.png`);
  log.requests = { before: reqBefore, during: await badge(sk.page, "requests") };

  // Nobody answers for 15 minutes: the request climbs to the supervisor. The wait is moved back by SQL
  // on the throwaway venue ([emulation] of time, as T8 decision 26); T9 climbs it on the next read.
  const { execFileSync } = await import("node:child_process");
  const dbUrl = process.env.T8_DB_URL;
  if (!dbUrl) throw new Error("T8_DB_URL is not set: run through e2e/t8/stack.sh");
  const moved = execFileSync("psql", [dbUrl, "-X", "-q", "-tA", "-c", `update staff_alerts set climbs_at = raised_at - interval '1 day' where kind = 'REQUEST_WAITING' and subject_id = '${asked.id}' and state = 'OPEN' returning id`]).toString().trim();
  log.climbMoved = moved.split("\n").filter(Boolean).length;
  expect(log.climbMoved, "the request's alert row whose wait was moved back").toBe(1);
  await expect.poll(async () => (await mine("supervisor1", "REQUEST_WAITING")).filter((a) => a.subjectId === asked.id).length, { timeout: 15_000 }).toBe(1);
  const sup = await terminal(browser, WIDE);
  await pinSignIn(sup.page, "supervisor1");
  await sup.page.goto("/supervisor/approvals");
  const climbed = sup.page.locator('[data-supervisor-alert="REQUEST_WAITING"]');
  await expect(climbed).toBeVisible({ timeout: 15_000 });
  await expect(climbed).toContainText("Passed to you");
  await expect.poll(() => badge(sup.page, "approvals"), { timeout: 10_000 }).toBeGreaterThan(0);
  await shot11(sup.page, `phase3-Supervisor-also-needs-you-${TAG}.png`);
  await rule10(sup.page, `Supervisor also needs you ${TAG}`, log);

  // Issued and received in full: the request alert and the store-low alert go by themselves.
  await api((await as("store1")).token, "POST", `/store-requests/${asked.id}/issue`, {});
  const chefPin = venuePerson("chef1").pin;
  await api((await as("chef1")).token, "POST", `/store-requests/${asked.id}/receive`, { pin: chefPin });
  await expect.poll(async () => (await mine("store1", "REQUEST_WAITING")).filter((a) => a.subjectId === asked.id).length, { timeout: 15_000 }).toBe(0);
  await expect.poll(async () => (await mine("chef1", "STORE_LOW")).filter((a) => a.payload?.inventoryItemId === item).length, { timeout: 15_000 }).toBe(0);
  // Other cases on this venue raise and clear their own alerts, so the badge is checked against what
  // the API tells the store keeper now, with this request's alert gone (above).
  await expect.poll(async () => (await badge(sk.page, "requests")) === (await requestsBadge()), { timeout: 15_000 }).toBe(true);
  await expect(climbed).toHaveCount(0, { timeout: 15_000 });
  await sup.ctx.close();
  await expect(chef.page.locator("[data-kitchen-low-stock]").filter({ hasText: "Smoked paprika" })).toHaveCount(0, { timeout: 40_000 });
  // The Store badge also counts other items' ITEM_LOW alerts, so the proof of this one is the alert
  // gone (above) and its banner line gone; the badge numbers are kept in the log.
  log.chefStore = { before: storeBefore, after: await badge(chef.page, "store") };
  await shot11(chef.page, `phase3-Kitchen-cleared-${TAG}.png`);
  save11(`phase3-alerts-store-${TAG}.json`, log);
  await chef.ctx.close();
  await sk.ctx.close();
});

test("mobile money pending: on the cashier's Till until the code is entered", async ({ browser }) => {
  test.setTimeout(180_000);
  const log: Record<string, unknown> = {};
  const w = (await as("waiter1")).token;
  await api(w, "POST", "/shifts/open", {}, [200, 201, 409]);
  const tables = await api<Array<{ id: string; label: string; status: string }>>(await m(), "GET", "/tables");
  const open = new Set((await api<{ data: Array<{ tableId: string }> }>(await m(), "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data.map((o) => o.tableId));
  const table = tables.filter((t) => t.status === "AVAILABLE" && !open.has(t.id) && /^T\d/.test(t.label)).sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }))[0];
  const ws = await api<Json>(await m(), "GET", "/menu/workspace");
  const lager = (ws.items as Json[]).find((i) => i.name === "House lager")!;
  const o = await api<Json>(w, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  await api(w, "POST", `/pos/orders/${o.id}/items`, { menuItemId: lager.id, quantity: 2 });
  await api(w, "POST", `/pos/orders/${o.id}/send`, {});

  const c = await terminal(browser, WIDE);
  await pinSignIn(c.page, "cashier1");
  await c.page.goto("/cashier/till");
  // T14: read the count once the bar has loaded it and it holds (earlier specs on this venue may leave
  // pending payments; read too soon, "before" was 0 while the bar then showed them).
  await c.page.waitForLoadState("networkidle");
  let before = await badge(c.page, "till");
  for (let i = 0; i < 10; i++) {
    await c.page.waitForTimeout(1_000);
    const again = await badge(c.page, "till");
    if (again === before) break;
    before = again;
  }
  const cashier = (await as("cashier1")).token;
  const p = await api<Json>(cashier, "POST", `/pos/orders/${o.id}/payments/pending`, { amount: "5000" });
  await expect.poll(() => badge(c.page, "till"), { timeout: 15_000 }).toBe(before + 1);
  await expect(c.page.locator("[data-till-pending]")).toBeVisible();
  await shot11(c.page, `phase3-Till-pending-${TAG}.png`);
  await rule10(c.page, `Till pending ${TAG}`, log);
  await api(cashier, "POST", `/payments/${p.id}/confirm-pending`, { reference: `MP${Date.now().toString().slice(-8)}` });
  await expect.poll(() => badge(c.page, "till"), { timeout: 15_000 }).toBe(before);
  await expect(c.page.locator("[data-till-pending]")).toHaveCount(0);
  log.till = { before, after: await badge(c.page, "till") };
  save11(`phase3-alerts-pending-${TAG}.json`, log);
  await c.ctx.close();
});

test("a till over the limit: the supervisor's Approvals badge, gone once answered", async ({ browser }) => {
  test.setTimeout(180_000);
  const log: Record<string, unknown> = {};
  const s = await terminal(browser, WIDE);
  await pinSignIn(s.page, "supervisor1");
  await s.page.goto("/supervisor/approvals");
  const before = await badge(s.page, "approvals");
  // cashier2's own till, counted UGX 30,000 short (the limit is UGX 10,000).
  const c2 = (await as("cashier2")).token;
  await api(c2, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(c2, "GET", "/tills/active", undefined, [200, 404]);
  const till = active?.id ? active : await api<Json>(c2, "POST", "/tills/open", { tillCode: `T11-${Date.now()}`, openingFloat: 100000 });
  const sum = await api<Json>(c2, "GET", `/tills/${till.id}/summary`);
  const res = await api<Json>(c2, "POST", `/tills/${till.id}/reconcile`, { countedCash: Number(sum.computedExpectedCash ?? sum.expectedCash ?? 100000) - 30000, varianceReason: "Counted twice" });
  const requestId = res.signOff?.approvalRequestId as string;
  expect(requestId, "the count waits for a sign-off").toBeTruthy();
  await expect.poll(() => badge(s.page, "approvals"), { timeout: 15_000 }).toBeGreaterThan(before);
  const during = await badge(s.page, "approvals");
  await shot11(s.page, `phase3-Supervisor-approvals-badge-${TAG}.png`);
  await rule10(s.page, `Supervisor approvals badge ${TAG}`, log);
  await api((await as("supervisor1")).token, "POST", `/approval-requests/${requestId}/decide`, { decision: "DECLINE", note: "Count it again" });
  await expect.poll(() => badge(s.page, "approvals"), { timeout: 15_000 }).toBeLessThan(during);
  log.approvals = { before, during, after: await badge(s.page, "approvals") };
  save11(`phase3-alerts-till-${TAG}.json`, log);
  await s.ctx.close();
});
