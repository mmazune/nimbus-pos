/**
 * T11 phase 6 — "Mince runs out", through the screens, on the demo venue, on two terminals at once.
 *
 *  A plain burger takes 150 g of mince; the kitchen store holds 1,050 g (7 burgers).
 *  1. Waiter A sends four burgers: both terminals show "3 left" (the low mark is 5).
 *  2. Waiter A sends three more: stock is at 0 and the venue only warns, so waiter B's tile reads an
 *     amber "Check stock" and still sells: waiter B adds a burger and a lager.
 *  3. The manager puts the burger on block (the item's own stock mode): within 10 seconds waiter A's
 *     tile is grey, "Sold out since HH:MM" (the time of the ITEM_SOLD_OUT alert).
 *  4. Waiter B sends: the burger is refused (not enough in stock) and shows red with Remove; the
 *     lager goes to the bar. Waiter B removes the burger.
 *  5. The chef's Sold out shows the burger "Out of stock" with a badge on Sold out; the chef taps
 *     "We have it": the badge clears and waiter A's burger sells again within 10 seconds.
 *  6. The main store's mince is below its minimum: the store keeper's Stock badge counts the TO_BUY
 *     alert; the store keeper receives a delivery of mince and the badge clears by itself.
 *
 * Set-up a manager would do (the kitchen store, its stock, the recipe, the minimum) goes through the
 * API as the manager. Every step is checked on the server too. Screens: reports/proof/T11/.
 */
import { expect, test, type Page } from "@playwright/test";

import { api, as, openTable, pinSignIn, rule10, save11, shot11, terminal } from "./support";

type Json = Record<string, any>;
const PHONE = process.env.T8_PHONE === "1";
const WIDE = PHONE ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const KITCHEN = PHONE ? { width: 390, height: 844 } : { width: 1920, height: 1080 };
const TAG = PHONE ? "390x844" : "1280x800";
const KTAG = PHONE ? "390x844" : "1920x1080";
const BURGER = "Plain beef burger";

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

async function plainBurger(): Promise<Json> {
  const mt = await m();
  const ws = await api<Json>(mt, "GET", "/menu/workspace");
  const found = (ws.items as Json[]).find((i) => i.name === BURGER);
  if (found) return found;
  const cats = await api<Json[]>(mt, "GET", "/menu/categories");
  const made = await api<Json>(mt, "POST", "/menu/items", { name: BURGER, price: 26000, itemType: "FOOD", station: "KITCHEN", categoryId: cats[0].id });
  const groups = await api<Json[]>(mt, "GET", "/menu/browse-groups");
  const grill = groups.find((g) => g.section === "FOOD" && /^grill/i.test(g.name));
  if (grill) await api(mt, "PATCH", `/menu/items/${made.id}/browse`, { browseGroupId: grill.id, browseSubgroupId: null });
  return made;
}

async function kitchenStore(): Promise<{ mainId: string; kitchenId: string }> {
  const s = await api<Json>(await m(), "GET", "/stores");
  const main = (s.stores as Json[]).find((x) => x.kind === "MAIN")!;
  let k = (s.stores as Json[]).find((x) => x.name === "Kitchen store");
  if (!k) k = await api(await m(), "POST", "/stores", { name: "Kitchen store", kind: "POINT", feedsFromStoreId: main.id });
  for (const st of ["KITCHEN", "COLD_KITCHEN", "DESSERT"]) await api(await m(), "PUT", `/stores/stations/${st}`, { storeId: k!.id });
  return { mainId: main.id, kitchenId: k!.id };
}

async function level(storeId: string, itemId: string): Promise<number> {
  const lv = await api<{ levels: Array<{ storeId: string; inventoryItemId: string; onHand: number }> }>(await m(), "GET", "/stock/levels");
  return lv.levels.find((l) => l.storeId === storeId && l.inventoryItemId === itemId)?.onHand ?? 0;
}

async function freeTable(not: string[] = []): Promise<{ id: string; label: string }> {
  const tables = await api<Array<{ id: string; label: string; status: string }>>(await m(), "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(await m(), "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set([...open.map((o) => o.tableId), ...not]);
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^B\d/.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free bar table");
  return t;
}

/** The item's tile on the order screen (the search finds it on any group). */
async function findItem(page: Page, words: string, name: RegExp) {
  // As T8's chains do: on a phone the field is on the screen; on a terminal it opens from the header.
  const box = page.getByRole("textbox", { name: "Search the whole menu" });
  const opener = page.getByRole("button", { name: "Search the whole menu" });
  if (PHONE) await expect(box).toBeVisible();
  else if (!(await box.isVisible())) await opener.click();
  await box.fill(words);
  return page.getByRole("button", { name }).first();
}

async function addItem(page: Page, words: string, name: RegExp) {
  await (await findItem(page, words, name)).click();
  const sheet = page.locator("[data-order-item-sheet]");
  if (await sheet.count()) await sheet.getByRole("button", { name: /^Add/ }).click();
}

/** On a phone the order's lines sit in the order sheet ("Order · n"). */
async function showLines(page: Page) {
  // A terminal shows the lines beside the menu; only a phone keeps them in the order sheet.
  if (!PHONE || (await page.locator("[data-order-unsent]").isVisible())) return;
  await page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
}

async function hideLines(page: Page) {
  if (PHONE && (await page.getByRole("dialog").count())) await page.keyboard.press("Escape");
}

async function send(page: Page) {
  await page.getByRole("button", { name: /^Send/ }).first().click();
}

const TILE = new RegExp(`^${BURGER}, `);

test("Mince runs out, through the screens, on two terminals at once", async ({ browser }) => {
  test.setTimeout(360_000);
  const log: Record<string, unknown> = {};
  const mince = await invByName("Beef mince");
  const bun = await invByName("Brioche burger buns");
  await api(await m(), "PATCH", `/stock/items/${mince}`, { stockKind: "WEIGHT" }, [200, 409]);
  await api(await m(), "PATCH", `/stock/items/${bun}`, { stockKind: "COUNT", packSize: 12000 }, [200, 409]);
  const { mainId, kitchenId } = await kitchenStore();
  // Exactly 1,050 g in the kitchen store: seven burgers.
  const have = await level(kitchenId, mince);
  // Levels are whole base units: grams for a weight.
  if (have < 1050) await api(await m(), "POST", "/stock/opening", { inventoryItemId: mince, amount: String(1050 - have), unit: "g", storeId: kitchenId });
  else if (have > 1050) {
    // Another case on this venue left more (T8's burger chain): a spot count by the manager sets it.
    const count = await api<Json>(await m(), "POST", "/stock-counts", { storeId: kitchenId, kind: "SPOT", blind: true, inventoryItemIds: [mince] });
    await api(await m(), "PUT", `/stock-counts/${count.id}/lines/${mince}`, { amount: "1050", unit: "g" });
    // The difference is above the venue's limit, so the manager writes a note before it closes.
    await api(await m(), "POST", `/stock-counts/${count.id}/manager-note`, { note: "Set to 1,050 g for the mince case" });
    await api(await m(), "POST", `/stock-counts/${count.id}/close`, {});
  }
  expect(await level(kitchenId, mince), "the kitchen store holds 1,050 g").toBe(1050);
  await api(await m(), "POST", "/stock/opening", { inventoryItemId: bun, amount: "40", unit: "piece", storeId: kitchenId });
  const burger = await plainBurger();
  await api(await m(), "POST", `/inventory/recipes/${burger.id}`, { ingredients: [{ inventoryItemId: mince, qtyPerUnit: "150", unit: "g" }, { inventoryItemId: bun, qtyPerUnit: "1", unit: "piece" }] });
  await api(await m(), "PATCH", `/menu/items/${burger.id}/sold-as`, { soldAs: "RECIPE" });
  // The venue warns (T9's default); the burger keeps the venue's mode and the low mark of 5.
  await api(await m(), "PATCH", "/settings", { stockAvailabilityMode: "WARN" });
  await api(await m(), "PUT", `/menu/items/${burger.id}/stock-mode`, { mode: null, lowServings: 5 });

  try {
    // Two waiters, each at a terminal, each with a table open.
    const a = await terminal(browser, WIDE);
    const b = await terminal(browser, WIDE);
    await pinSignIn(a.page, "waiter1");
    await pinSignIn(b.page, "waiter2");
    for (const k of ["waiter1", "waiter2"]) await api((await as(k)).token, "POST", "/shifts/open", {}, [200, 201, 409]);
    const ta = await freeTable();
    const tb = await freeTable([ta.id]);
    await openTable(a.page, "waiter", ta.id);
    await openTable(b.page, "waiter", tb.id);
    await expect(await findItem(b.page, "Plain beef", TILE)).toBeVisible();

    // 1. Four burgers from A: "3 left" on both terminals.
    for (let i = 0; i < 4; i += 1) await addItem(a.page, "Plain beef", TILE);
    await send(a.page);
    await expect.poll(async () => level(kitchenId, mince), { timeout: 15_000 }).toBe(450);
    await expect(await findItem(a.page, "Plain beef", TILE)).toContainText("3 left", { timeout: 10_000 });
    const tileB = await findItem(b.page, "Plain beef", TILE);
    await expect(tileB).toContainText("3 left", { timeout: 10_000 });
    await shot11(b.page, `phase2-3-left-${TAG}.png`);
    await rule10(b.page, `3 left ${TAG}`, log);

    // 2. Three more from A: none left; the venue warns, so B sees "Check stock" and can still sell.
    for (let i = 0; i < 3; i += 1) await addItem(a.page, "Plain beef", TILE);
    await send(a.page);
    await expect.poll(async () => level(kitchenId, mince), { timeout: 15_000 }).toBe(0);
    await expect(tileB).toHaveAttribute("data-item-state", "check", { timeout: 10_000 });
    await expect(tileB).toContainText("Check stock");
    await shot11(b.page, `phase2-Check-stock-${TAG}.png`);
    await rule10(b.page, `Check stock ${TAG}`, log);
    await addItem(b.page, "Plain beef", TILE);
    await addItem(b.page, "House lager", /^House lager, /);
    await showLines(b.page);
    await expect(b.page.locator("[data-order-unsent]")).toContainText(BURGER);
    await hideLines(b.page);

    // 3. The manager blocks the burger: A's tile greys, with since when, within 10 seconds.
    await api(await m(), "PUT", `/menu/items/${burger.id}/stock-mode`, { mode: "BLOCK" });
    const blockedAt = Date.now();
    const tileA = await findItem(a.page, "Plain beef", TILE);
    await expect(tileA).toHaveAttribute("data-item-state", "soldOut", { timeout: 10_000 });
    log.greyAfterMs = Date.now() - blockedAt;
    await expect(tileA).toContainText(/Sold out since \d\d:\d\d/);
    await shot11(a.page, `phase2-Block-grey-${TAG}.png`);
    await rule10(a.page, `Block grey ${TAG}`, log);
    // A waiter tapping the grey burger is told why and since when, and cannot put it back on.
    await tileA.click();
    const why = a.page.locator("[data-soldout-item-sheet]");
    await expect(why).toContainText("ask the kitchen or a supervisor", { ignoreCase: true });
    await expect(a.page.getByRole("button", { name: "We have it" })).toHaveCount(0);
    await shot11(a.page, `phase2-Grey-why-${TAG}.png`);
    await a.page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).first().click();

    // 4. B sends: the burger is refused and shows red with Remove; the lager goes.
    await send(b.page);
    await expect(b.page.getByText(/Not enough in stock to make it\. The rest went to the kitchen\./)).toBeVisible({ timeout: 15_000 });
    await showLines(b.page);
    const red = b.page.locator("[data-order-line-soldout]").filter({ hasText: BURGER });
    await expect(red).toBeVisible();
    await expect(red).toContainText("Not enough in stock");
    await shot11(b.page, `phase2-Refused-line-${TAG}.png`);
    await rule10(b.page, `Refused line ${TAG}`, log);
    const orderB = (await api<{ data: Json[] }>((await as("waiter2")).token, "GET", `/pos/orders?tableId=${tb.id}&excludeStatus=CLOSED,VOIDED`)).data[0];
    const full = await api<Json>((await as("waiter2")).token, "GET", `/pos/orders/${orderB.id}`);
    const items: Json[] = full.items ?? full.lines ?? [];
    log.orderB = items.map((i) => ({ name: i.menuItem?.name ?? i.name, sent: Boolean(i.sentAt), voided: Boolean(i.voidedAt) }));
    expect(items.some((i) => /House lager/.test(i.menuItem?.name ?? i.name ?? "") && i.sentAt), "the lager was sent").toBeTruthy();
    expect(items.some((i) => (i.menuItem?.name ?? i.name) === BURGER && i.sentAt), "the burger was not sent").toBeFalsy();
    await red.getByRole("button", { name: "Remove" }).click();
    await expect(red).toHaveCount(0, { timeout: 10_000 });

    // 5. The chef: the burger is out of stock, with a badge; "We have it" clears both.
    const c = await terminal(browser, KITCHEN);
    await pinSignIn(c.page, "chef1");
    await c.page.goto("/kitchen/sold-out");
    const row = c.page.locator(`[data-soldout-row="${BURGER}"]`);
    await expect(row).toContainText("Out of stock", { timeout: 15_000 });
    const soldOutTab = c.page.locator('[data-touch-bar]:visible [data-kit-section="sold-out"]');
    await expect(soldOutTab).toHaveAccessibleName(/^Sold out, \d+$/, { timeout: 10_000 });
    const badgeBefore = Number(((await soldOutTab.getAttribute("aria-label")) ?? "").replace(/\D/g, "") || 0);
    log.chefSoldOutBadge = badgeBefore;
    await shot11(c.page, `phase2-We-have-it-${KTAG}.png`);
    await rule10(c.page, `Sold out with stock ${KTAG}`, log);
    await row.getByRole("button", { name: "We have it" }).click();
    await expect(row).toHaveCount(0, { timeout: 15_000 });
    const soldOutAlerts = async () => ((await api<{ data: Json[] }>((await as("chef1")).token, "GET", "/alerts/mine")).data ?? []).filter((x) => x.kind === "ITEM_SOLD_OUT").length;
    await expect.poll(async () => Number(((await soldOutTab.getAttribute("aria-label")) ?? "").replace(/\D/g, "") || 0) === (await soldOutAlerts()), { timeout: 10_000 }).toBe(true);
    expect((await api<{ data: Json[] }>((await as("chef1")).token, "GET", "/alerts/mine")).data.some((x) => x.kind === "ITEM_SOLD_OUT" && x.subjectId === burger.id), "the burger's sold-out alert is gone").toBe(false);
    const tasks = await api<Json>(await m(), "GET", "/stock/count-tasks?status=OPEN");
    log.countTasks = (Array.isArray(tasks) ? tasks : tasks.data ?? []).length;
    const back = Date.now();
    await expect(tileA).toHaveAttribute("data-item-state", "available", { timeout: 10_000 });
    log.backOnAfterMs = Date.now() - back;
    await shot11(a.page, `phase2-Back-on-${TAG}.png`);

    // 6. The main store is below its minimum: the store keeper's Stock badge, cleared by a delivery.
    const mainHave = await level(mainId, mince);
    await api(await m(), "PUT", `/stores/${mainId}/levels/${mince}`, { minimum: String(mainHave + 5000), fillTo: String(mainHave + 20000), unit: "g" });
    // A movement makes the engine look at the store (T9 raises TO_BUY on a crossing).
    await api(await m(), "POST", "/stock/opening", { inventoryItemId: mince, amount: "1", unit: "g", storeId: mainId });
    const sk = await terminal(browser, WIDE);
    await pinSignIn(sk.page, "store1");
    const stockTab = sk.page.locator('[data-touch-bar]:visible [data-kit-section="stock"]');
    await expect(stockTab).toHaveAccessibleName(/^Stock, \d+$/, { timeout: 15_000 });
    const before = Number(((await stockTab.getAttribute("aria-label")) ?? "").replace(/\D/g, ""));
    const toBuy = async () =>
      ((await api<{ data: Json[] }>((await as("store1")).token, "GET", "/alerts/mine")).data ?? []).filter((x) => x.kind === "TO_BUY" && (x.payload?.inventoryItemId === mince || x.subjectId === mince)).length;
    expect(await toBuy(), "a TO_BUY alert for mince").toBeGreaterThan(0);
    await shot11(sk.page, `phase3-Store-keeper-badge-${TAG}.png`);
    await sk.page.goto("/store/receive");
    await sk.page.getByLabel("Supplier").fill("Green Valley Farms");
    await sk.page.getByLabel("Add an item").fill("Beef mince");
    await sk.page.locator("[data-store-receive-find]").getByRole("button", { name: /^Beef mince/ }).first().click();
    const lines = sk.page.locator("[data-store-receive-lines]");
    await lines.getByLabel(/^Amount/).fill("25");
    await lines.getByLabel(/^Price per/).fill("36000");
    await sk.page.getByRole("button", { name: /^Receive 1 line/ }).click();
    await expect(sk.page.locator("[data-store-receive-result]")).toBeVisible();
    await expect.poll(toBuy, { timeout: 15_000 }).toBe(0);
    const after = async () => Number(((await stockTab.getAttribute("aria-label")) ?? "").replace(/\D/g, "") || 0);
    // The badge counts every Store alert the store keeper is told (other cases add and clear theirs):
    // it matches the API's list, which no longer holds this TO_BUY.
    const stockAlerts = async () =>
      ((await api<{ data: Json[] }>((await as("store1")).token, "GET", "/alerts/mine")).data ?? []).filter((x) => x.section === "Store" && x.kind !== "REQUEST_WAITING" && x.kind !== "REQUEST_SHORT").length;
    await expect.poll(async () => (await after()) === (await stockAlerts()), { timeout: 15_000 }).toBe(true);
    log.storeKeeperBadge = { before, after: await after() };
    await shot11(sk.page, `phase3-Store-keeper-badge-cleared-${TAG}.png`);
    save11(`phase6-mince-${TAG}.json`, log);
    for (const t of [a, b, c, sk]) await t.ctx.close();
  } finally {
    await api(await m(), "PUT", `/menu/items/${burger.id}/stock-mode`, { mode: null });
  }
});
