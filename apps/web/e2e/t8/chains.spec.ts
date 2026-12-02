/**
 * T8 phase 7 — the chains, through the screens, on the demo venue (with "A new waiter sets her own
 * PIN" in shift.spec.ts). Each person signs in with their own PIN at their own terminal.
 *
 *  "Twelve buns short": the kitchen store falls below its minimum; the chef sees the banner, sends
 *   the suggested request (36, in packs of 12); the store keeper issues 36; the chef receives 24
 *   with his own PIN; the loss shows to the store keeper; a blind count of the kitchen store closes
 *   the trip.
 *  "A burger takes 150 g of mince": a waiter sends two burgers in two rounds; the supervisor voids
 *   the second as not made (stock back); the chef remakes the first (stock out again as remake) and
 *   takes 1.5 kg of mince out as spoiled with a supervisor's PIN; the store keeper's Stock shows
 *   each movement.
 *  "A refund the next day": a bill paid yesterday; the supervisor's refund asks for a manager; the
 *   manager types their PIN on the supervisor's device; the refund completes.
 *
 * Set-up a manager would do (stores, levels, the recipe, a cost) is done through the API as that
 * manager. Kitchen screens are also saved at 1920 × 1080, the chef's phone parts at 390 × 844.
 */
import { expect, test, type Page } from "@playwright/test";

import { api, as, BRANCH, itemByName, openTable, pinSignIn, rule10, save8, shot8, terminal, venuePerson } from "./support";

type Json = Record<string, any>;
const PIECE = 1000;
// The phone pass (runs.sh part C): the waiter's and the chef's parts again at 390 × 844.
const PHONE = process.env.T8_PHONE === "1";
const WIDE = PHONE ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const KITCHEN = PHONE ? { width: 390, height: 844 } : { width: 1920, height: 1080 };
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

async function plainBurger(): Promise<Json> {
  const mt = await m();
  const ws = await api<Json>(mt, "GET", "/menu/workspace");
  const found = (ws.items as Json[]).find((i) => i.name === "Plain beef burger");
  if (found) return found;
  const cats = await api<Json[]>(mt, "GET", "/menu/categories");
  const made = await api<Json>(mt, "POST", "/menu/items", { name: "Plain beef burger", price: 26000, itemType: "FOOD", station: "KITCHEN", categoryId: cats[0].id });
  const groups = await api<Json[]>(mt, "GET", "/menu/browse-groups");
  const grill = groups.find((g) => g.section === "FOOD" && /^grill/i.test(g.name));
  if (grill) await api(mt, "PATCH", `/menu/items/${made.id}/browse`, { browseGroupId: grill.id, browseSubgroupId: null });
  return made;
}

async function stores() {
  return api<{ stores: Array<{ id: string; name: string; kind: string; feedsFromStoreId: string | null }>; stations: Array<{ station: string; storeId: string }> }>(await m(), "GET", "/stores");
}

/** The kitchen point store (made once per venue, as a manager sets up the chain). */
async function kitchenStore(): Promise<{ mainId: string; kitchenId: string }> {
  const s = await stores();
  const main = s.stores.find((x) => x.kind === "MAIN")!;
  let k = s.stores.find((x) => x.name === "Kitchen store");
  if (!k) k = await api(await m(), "POST", "/stores", { name: "Kitchen store", kind: "POINT", feedsFromStoreId: main.id });
  for (const st of ["KITCHEN", "COLD_KITCHEN", "DESSERT"]) await api(await m(), "PUT", `/stores/stations/${st}`, { storeId: k!.id });
  return { mainId: main.id, kitchenId: k!.id };
}

async function setKind(id: string, stockKind: string, packSize?: number) {
  await api(await m(), "PATCH", `/stock/items/${id}`, { stockKind, ...(packSize ? { packSize } : {}) }, [200, 409]);
}

/** All the item's stock in the branch, every store together. */
async function total(itemId: string): Promise<number> {
  const lv = await api<{ levels: Array<{ inventoryItemId: string; onHand: number }> }>(await m(), "GET", "/stock/levels");
  return lv.levels.filter((l) => l.inventoryItemId === itemId).reduce((a, l) => a + l.onHand, 0);
}

async function onHand(storeId: string, itemId: string): Promise<number> {
  const lv = await api<{ levels: Array<{ storeId: string; inventoryItemId: string; onHand: number }> }>(await m(), "GET", "/stock/levels");
  return lv.levels.find((l) => l.storeId === storeId && l.inventoryItemId === itemId)?.onHand ?? 0;
}

async function freeTable(): Promise<{ id: string; label: string }> {
  const tables = await api<Array<{ id: string; label: string; status: string }>>(await m(), "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(await m(), "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^B\d/.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free bar table");
  return t;
}

async function typeKeys(page: Page, scope: string, digits: string) {
  for (const d of digits) await page.locator(scope).getByRole("button", { name: d, exact: true }).click();
}

test("Twelve buns short, through the screens", async ({ browser }) => {
  test.setTimeout(300_000);
  const log: Record<string, unknown> = {};
  const bun = await invByName("Brioche burger buns");
  await setKind(bun, "COUNT", 12 * PIECE);
  // The bun's cost (venue price UGX 1,200 a piece) so the short is valued on the trip.
  await api(await m(), "PUT", `/stock/items/${bun}/cost`, { unitCost: "1200" });
  const { mainId, kitchenId } = await kitchenStore();
  for (const [storeId, amount] of [[mainId, "100"], [kitchenId, "11"]] as const) {
    await api(await m(), "POST", "/stock/opening", { inventoryItemId: bun, amount, unit: "piece", storeId });
  }
  const keeper = (await as("store1")).token;
  await api(keeper, "PUT", `/stores/${kitchenId}/levels/${bun}`, { minimum: "12", fillTo: "36", unit: "piece" });
  await api(keeper, "PUT", `/stores/${mainId}/levels/${bun}`, { minimum: "80", fillTo: "150", unit: "piece" });

  // The chef's kitchen screen shows the low-stock banner (also at 1920 × 1080).
  const chef = await terminal(browser, KITCHEN);
  await pinSignIn(chef.page, "chef1");
  await chef.page.goto("/kitchen");
  const banner = chef.page.locator("[data-kitchen-low-stock]");
  await expect(banner).toContainText("Brioche burger buns");
  await shot8(chef.page, `phase7-buns-Kitchen-Low-Stock-${PHONE ? "390x844" : "1920x1080"}.png`);
  await rule10(chef.page, `Kitchen-Low-Stock ${PHONE ? "390" : "1920"}`, log);
  if (!PHONE) {
    await chef.page.setViewportSize({ width: 1280, height: 800 });
    await shot8(chef.page, "phase4-Kitchen-Low-Stock-1280x800.png");
  }
  await banner.getByRole("button", { name: "Look at the request" }).click();
  await chef.page.waitForURL(/\/kitchen\/store/);
  const sug = chef.page.locator("[data-kitchen-store-suggestion]");
  await expect(sug).toContainText("36 pieces"); // T11: the amount stands alone (it read as a button)
  await shot8(chef.page, PHONE ? "phase5-Chef-Request-Phone-390x844.png" : "phase5-Kitchen-Store-1280x800.png");
  await rule10(chef.page, `Kitchen-Store ${TAG}`, log);
  await sug.getByRole("button", { name: /^Ask the / }).click();
  await expect(chef.page.getByText(/Asked the .* for 1 item/)).toBeVisible();

  // The store keeper signs in with a PIN and lands on Requests; issues 36.
  const sk = await terminal(browser, WIDE);
  await pinSignIn(sk.page, "store1");
  await sk.page.waitForURL(/\/store\/requests/);
  await expect(sk.page.locator("[data-store-request]")).toContainText("Kitchen store asks");
  await expect(sk.page.locator("[data-store-request]")).toContainText("36");
  await shot8(sk.page, `phase7-buns-Store-Requests-${TAG}.png`);
  await rule10(sk.page, `Store-Requests ${TAG}`, log);
  await sk.page.locator("[data-store-request]").getByRole("button", { name: "Issue" }).click();
  await sk.page.getByRole("dialog").getByRole("button", { name: "Issue all" }).click();
  await expect(sk.page.getByText("Issued to the Kitchen store.")).toBeVisible();
  expect(await onHand(mainId, bun)).toBe(64 * PIECE);

  // The chef receives 24 of 36 with his own PIN: received short.
  await chef.page.reload();
  const trip = chef.page.locator("[data-kitchen-store-requests]");
  await trip.getByRole("button", { name: "Receive" }).click();
  const dlg = chef.page.getByRole("dialog");
  await dlg.getByLabel(/^Arrived/).fill("24");
  await shot8(chef.page, `phase5-Request-Received-Short-${TAG}.png`);
  await rule10(chef.page, `Request-Received-Short ${TAG}`, log);
  await dlg.getByRole("button", { name: "Received short" }).click();
  await shot8(chef.page, `phase5-Request-Received-Short-pin-${TAG}.png`);
  await typeKeys(chef.page, "[data-store-receive-pin]", venuePerson("chef1").pin);
  await dlg.getByRole("button", { name: "Receive" }).click();
  await expect(chef.page.getByText(/Received short\. The gap stays on the trip/)).toBeVisible();
  expect(await onHand(kitchenId, bun)).toBe(35 * PIECE);
  const req = (await api<{ data: Json[] }>(await m(), "GET", "/store-requests?losses=open")).data[0];
  expect(req.status).toBe("RECEIVED_SHORT");
  expect(req.lines[0].shortBy).toBe(12 * PIECE);
  expect(Number(req.transitLoss)).toBe(14400);
  log.loss = { shortBy: req.lines[0].shortBy, transitLoss: req.transitLoss };

  // The loss shows to the store keeper.
  await sk.page.reload();
  await expect(sk.page.locator("[data-store-losses]")).toContainText("12 pieces short");
  await expect(sk.page.locator("[data-store-losses]")).toContainText("UGX 14,400");
  await shot8(sk.page, `phase5-Store-Requests-loss-${TAG}.png`);

  // A blind count of the kitchen store closes the trip.
  await sk.page.goto("/store/count");
  await sk.page.getByRole("group", { name: "Stores" }).getByRole("button", { name: "Kitchen store" }).click();
  await sk.page.getByRole("button", { name: "Count the Kitchen store" }).click();
  const line = sk.page.locator('[data-count-item="Brioche burger buns"]');
  await expect(line).toBeVisible();
  await expect(sk.page.locator("[data-store-counting]")).not.toContainText("35");
  await shot8(sk.page, `phase5-Store-Count-${TAG}.png`);
  await rule10(sk.page, `Store-Count ${TAG}`, log);
  await line.getByLabel(/^On the shelf/).fill("35");
  await line.getByRole("button", { name: "Save" }).click();
  await expect(line.getByText("Saved")).toBeVisible();
  await sk.page.getByRole("button", { name: "Close the count" }).click();
  await expect(sk.page.getByText(/1 trip that came short is closed/)).toBeVisible();
  const after = (await api<{ data: Json[] }>(await m(), "GET", "/store-requests?losses=open")).data;
  expect(after.length).toBe(0);

  save8(`phase7-buns-${TAG}.json`, log);
  await chef.ctx.close();
  await sk.ctx.close();
});

test("A burger takes 150 g of mince, through the screens", async ({ browser }) => {
  test.setTimeout(300_000);
  const log: Record<string, unknown> = {};
  const mince = await invByName("Beef mince");
  const bun = await invByName("Brioche burger buns");
  await setKind(mince, "WEIGHT");
  await setKind(bun, "COUNT", 12 * PIECE);
  // Mince at UGX 36,000 a kg, so 1.5 kg (54,000) is over the UGX 50,000 take-out limit (T8 decision 25).
  await api(await m(), "PUT", `/stock/items/${mince}/cost`, { unitCost: "36000" });
  const { kitchenId } = await kitchenStore();
  await api(await m(), "POST", "/stock/opening", { inventoryItemId: mince, amount: "10", unit: "kg", storeId: kitchenId });
  await api(await m(), "POST", "/stock/opening", { inventoryItemId: bun, amount: "20", unit: "piece", storeId: kitchenId });
  // The venue's own burgers ask for a cooking choice; the case adds a plain one as a manager would
  // (fictional price, in Grill), so the chain is about stock, not choices (T8 decision 25).
  const burger = await plainBurger();
  await api(await m(), "POST", `/inventory/recipes/${burger.id}`, { ingredients: [{ inventoryItemId: mince, qtyPerUnit: "150", unit: "g" }, { inventoryItemId: bun, qtyPerUnit: "1", unit: "piece" }] });
  await api(await m(), "PATCH", `/menu/items/${burger.id}/sold-as`, { soldAs: "RECIPE" });
  const start = await total(mince);

  // The waiter sends a burger, then another.
  const w = await terminal(browser, WIDE);
  await pinSignIn(w.page, "waiter1");
  await api((await as("waiter1")).token, "POST", "/shifts/open", {}, [200, 201, 409]);
  const table = await freeTable();
  await openTable(w.page, "waiter", table.id);
  for (let round = 0; round < 2; round += 1) {
    // On a terminal the search opens from the header; on a phone it is a field on the screen.
    const box = w.page.getByRole("textbox", { name: "Search the whole menu" });
    const opener = w.page.getByRole("button", { name: "Search the whole menu" });
    if (PHONE) await expect(box).toBeVisible();
    else if (!(await box.isVisible())) await opener.click();
    await box.fill("Plain beef");
    await w.page.getByRole("button", { name: /^Plain beef burger, / }).first().click();
    const sheet = w.page.locator("[data-order-item-sheet]");
    if (await sheet.count()) await sheet.getByRole("button", { name: /^Add/ }).click();
    await w.page.getByRole("button", { name: /^Send/ }).first().click();
    await expect.poll(async () => start - (await total(mince)), { timeout: 15_000 }).toBe(150 * (round + 1));
    if (!PHONE) await expect(w.page.locator("[data-order-panel] [data-order-round]")).toHaveCount(round + 1, { timeout: 15_000 });
    await shot8(w.page, `phase7-burger-waiter-sent-${round + 1}-${TAG}.png`);
  }
  await expect.poll(async () => start - (await total(mince)), { timeout: 15_000 }).toBe(300);

  // The supervisor voids the second as not made: its mince goes back.
  const s = await terminal(browser);
  await pinSignIn(s.page, "supervisor1");
  await openTable(s.page, "supervisor", table.id);
  const rounds = s.page.locator("[data-order-panel] [data-order-round]");
  await rounds.first().getByRole("button", { name: /Plain beef burger/ }).first().click();
  const v = s.page.getByRole("dialog");
  await v.getByRole("tab", { name: /^Not made/ }).or(v.getByRole("button", { name: /^Not made/ })).first().click();
  await v.getByRole("button", { name: "Guest changed their mind" }).click();
  await v.getByRole("button", { name: /^Void 1 / }).click();
  await expect.poll(async () => start - (await total(mince)), { timeout: 15_000 }).toBe(150);

  // The chef remakes the other burger, then takes 1.5 kg of mince out, spoiled, with a supervisor's PIN.
  const c = await terminal(browser, KITCHEN);
  await pinSignIn(c.page, "chef1");
  await c.page.goto("/kitchen");
  const ticket = c.page.locator("[data-kitchen-ticket]").filter({ hasText: table.label }).filter({ hasText: "Plain beef burger" }).filter({ hasNot: c.page.locator('[data-kitchen-line="voided"]') }).first();
  await ticket.getByRole("button", { name: "Remake" }).click();
  const rm = c.page.getByRole("dialog");
  await rm.getByRole("button", { name: "Burnt" }).click();
  await shot8(c.page, `phase4-Kitchen-Remake-${PHONE ? "390x844" : "1920x1080"}.png`);
  await rule10(c.page, `Kitchen-Remake ${PHONE ? "390" : "1920"}`, log);
  await rm.getByRole("button", { name: /^Remake 1 Plain beef burger/ }).click();
  await expect(c.page.getByText(/made again/)).toBeVisible();
  await expect.poll(async () => start - (await total(mince)), { timeout: 15_000 }).toBe(300);

  await c.page.setViewportSize({ width: 390, height: 844 });
  await c.page.goto("/kitchen/store");
  await c.page.getByRole("button", { name: "Take out of stock" }).click();
  const to = c.page.getByRole("dialog");
  await to.getByLabel("Item").fill("Beef mince");
  await to.locator("[data-takeout-items]").getByRole("button", { name: /^Beef mince/ }).first().click();
  await to.getByLabel(/^How much/).fill("1.5");
  await to.getByRole("button", { name: "Spoiled or expired" }).click();
  await shot8(c.page, "phase5-Chef-Waste-Phone-390x844.png");
  await rule10(c.page, "Chef-Waste-Phone 390", log);
  await to.getByRole("button", { name: /^Take out 1.5 kg/ }).click();
  await expect(c.page.locator("[data-takeout-pin]")).toBeVisible();
  await typeKeys(c.page, "[data-takeout-pin]", venuePerson("supervisor1").pin);
  await c.page.getByRole("dialog").getByRole("button", { name: "Take it out" }).click();
  await expect(c.page.getByText(/1.5 kg of Beef mince taken out/)).toBeVisible();
  await expect.poll(async () => start - (await total(mince)), { timeout: 15_000 }).toBe(1800);

  // The store keeper's Stock shows each movement.
  const sk = await terminal(browser);
  await pinSignIn(sk.page, "store1");
  await sk.page.goto("/store/stock");
  // The remake and the sales left the Kitchen store; the take-out left the main store (T6: one take-out
  // store per branch for now). The item's movements list every store.
  await sk.page.getByRole("group", { name: "Stores" }).getByRole("button", { name: "Kitchen store" }).click();
  await sk.page.getByRole("button", { name: /^Beef mince/ }).first().click();
  const item = sk.page.locator('[data-store-item="Beef mince"]');
  for (const word of ["Sold", "Void, not made: back", "Remake, kitchen error", "Taken out, spoiled or broken"]) await expect(item).toContainText(word);
  await shot8(sk.page, `phase7-burger-Store-Stock-${TAG}.png`);
  await rule10(sk.page, `Store-Stock ${TAG}`, log);
  const moves = await api<{ data: Json[] }>(await m(), "GET", `/stock/movements?inventoryItemId=${mince}&take=20`);
  log.mince = moves.data.map((x) => ({ type: x.type, amount: x.amount }));
  save8(`phase7-burger-${TAG}.json`, log);
  for (const t of [w, s, c, sk]) await t.ctx.close();
});

test("A refund the next day: the supervisor's refund asks for a manager", async ({ browser }) => {
  test.setTimeout(240_000);
  const log: Record<string, unknown> = {};
  // A bill paid yesterday: a cashier's payment, its time moved back a day (no route back-dates a
  // payment; the database is the throwaway venue — T8 decision 26).
  const wt = (await as("waiter1")).token;
  await api(wt, "POST", "/shifts/open", {}, [200, 201, 409]);
  const table = await freeTable();
  const chips = await itemByName("Chips");
  const o = await api<Json>(wt, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  await api(wt, "POST", `/pos/orders/${o.id}/items`, { menuItemId: chips.id, quantity: 1 });
  await api(wt, "POST", `/pos/orders/${o.id}/send`, {});
  const ct = (await as("cashier1")).token;
  await api(ct, "POST", "/shifts/open", {}, [200, 201, 409]);
  await api(ct, "POST", "/payments/manual-reference", { orderId: o.id, method: "CARD", amount: String(Number((await api<Json>(ct, "GET", `/pos/orders/${o.id}`)).total)), externalTransactionId: `AP${Date.now()}` });
  const { execFileSync } = await import("node:child_process");
  const dbUrl = process.env.T8_DB_URL;
  if (!dbUrl) throw new Error("T8_DB_URL is not set: run through e2e/t8/stack.sh");
  execFileSync("psql", [dbUrl, "-X", "-q", "-c", `update payments set created_at = created_at - interval '1 day' where order_id = '${o.id}'`]);

  // The supervisor is not one of the phone parts: a terminal in both passes.
  const s = await terminal(browser);
  await pinSignIn(s.page, "supervisor1");
  await s.page.goto(`/supervisor/floor?orderId=${o.id}`);
  await expect(s.page.locator("[data-order-closed]")).toBeVisible();
  await s.page.locator("[data-order-closed]").getByRole("button", { name: "Refund" }).click();
  const dlg = s.page.getByRole("dialog");
  // T11 finding (open, in the report): in two runs at 04:18 the first tap opened nothing; a person taps
  // again, and so does the case, once.
  if (!(await dlg.getByLabel(/^Amount/).isVisible().catch(() => false))) {
    await s.page.waitForTimeout(3000);
    if (!(await dlg.count())) await s.page.locator("[data-order-closed]").getByRole("button", { name: "Refund" }).click();
  }
  await dlg.getByLabel(/^Amount/).fill("8000");
  await dlg.getByLabel("Why").fill("Cold chips");
  await dlg.getByRole("button", { name: "Ask for the refund" }).click();
  await expect(s.page.getByText("A manager’s PIN is needed")).toBeVisible();
  await shot8(s.page, `phase3-Refund-Supervisor${PHONE ? "-again" : ""}-1280x800.png`);
  await rule10(s.page, "Refund-Supervisor 1280", log);
  // The manager types their own PIN on the supervisor's device.
  await typeKeys(s.page, "[data-pin-pad]", venuePerson("manager1").pin);
  await expect(s.page.getByText("A manager approved it. Refund recorded.")).toBeVisible();
  const refunds = await api<Json[]>(await m(), "GET", `/pos/orders/${o.id}/refunds`);
  expect(refunds[0].status).toBe("COMPLETED");
  log.refund = { status: refunds[0].status, amount: refunds[0].amount };
  void BRANCH;
  save8(`phase7-refund-${TAG}.json`, log);
  await s.ctx.close();
});
