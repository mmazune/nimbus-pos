import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { api, as, itemByName, openTable, pinSignIn, REPO, rule10, terminal, venuePerson } from "../t8/support";

/**
 * T14 phase 6 — "A whole night at Tapas Downtown". One evening on the demo venue, in the browser,
 * as each person works it: terminals at 1280 × 800, the waiters' phones at 390 × 844, the manager's
 * laptop at 1440 × 900, the owner's phone. Each step is checked on the server. Run on a fresh venue
 * (T8's stack), three runs in a row; the day is closed last.
 */
type Json = Record<string, any>;
const PROOF = join(REPO, "reports", "proof", "T14", "night");
mkdirSync(PROOF, { recursive: true });
const TERMINAL = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1440, height: 900 };
const log: Record<string, unknown> = {};
const night: { table?: { id: string; label: string }; orderId?: string; heldTable?: { id: string; label: string }; heldOrder?: string } = {};
const contexts: BrowserContext[] = [];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(PROOF, `${name}.png`) });
}

async function station(browser: Browser, key: string, size = TERMINAL) {
  const t = await terminal(browser, size);
  contexts.push(t.ctx);
  await pinSignIn(t.page, key);
  return t.page;
}

/** The manager's and the owner's sign-in: email and password (T10's back office). */
async function office(browser: Browser, key: string, size = LAPTOP) {
  const ctx = await browser.newContext({ viewport: size, timezoneId: "Africa/Kampala" });
  contexts.push(ctx);
  const page = await ctx.newPage();
  const p = venuePerson(key);
  await page.goto("/owner/sign-in");
  await page.getByLabel("Email").fill(p.email);
  await page.getByLabel("Password").fill(p.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
  return page;
}

const used = new Set<string>();
async function freeTable(prefix = /^[MT]\d/): Promise<{ id: string; label: string }> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && !used.has(x.id) && prefix.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free table");
  used.add(t.id);
  return t;
}

async function order(id: string): Promise<Json> {
  return api<Json>((await as("manager1")).token, "GET", `/pos/orders/${id}`);
}

async function openOrderOn(tableId: string): Promise<Json | null> {
  const r = await api<{ data: Json[] }>((await as("manager1")).token, "GET", `/pos/orders?tableId=${tableId}&excludeStatus=CLOSED,VOIDED`);
  return r.data[0] ?? null;
}

/** A Food item at the kitchen station with no required choice, from a group whose name matches. */
async function kitchenDish(groupLike: RegExp, avoid: string[] = []): Promise<{ id: string; name: string; group: string }> {
  const ws = await api<Json>((await as("manager1")).token, "GET", "/menu/workspace");
  const groups = (ws.sections as Json[]).flatMap((s) => s.groups as Json[]);
  for (const g of groups.filter((x) => groupLike.test(x.name))) {
    for (const id of g.itemIds as string[]) {
      const it = (ws.items as Json[]).find((i) => i.id === id);
      if (!it || it.station !== "KITCHEN" || it.servings?.length > 1 || (it.choiceGroups ?? []).length || avoid.includes(it.name)) continue;
      if (it.availability?.state === "SOLD_OUT" || it.name === "Lamb chops") continue;
      return { id: it.id, name: it.name, group: g.name };
    }
  }
  throw new Error(`no plain kitchen dish in ${groupLike}`);
}

async function addItem(page: Page, group: string, name: string) {
  await page.getByRole("tab", { name: "Food" }).click().catch(() => undefined);
  const g = page.getByRole("button", { name: group, exact: true }).first();
  if (!(await g.isVisible().catch(() => false))) await page.getByRole("button", { name: /^More · \d+/ }).first().click();
  await page.getByRole("button", { name: group, exact: true }).last().click();
  await page.getByRole("button", { name: new RegExp(`^${name.replace(/[()]/g, ".")},`) }).first().click();
  if (await page.locator("[data-order-item-sheet]").count()) await page.getByRole("button", { name: /^Add/ }).click();
}

async function orderLines(page: Page) {
  if ((page.viewportSize()?.width ?? 1280) < 640) {
    const open = page.getByRole("button", { name: /^Order · \d+/ });
    await expect(open).toBeVisible({ timeout: 15_000 });
    await open.click();
  }
  return page.locator("[data-order-lines]").last();
}

async function closeSheet(page: Page) {
  const dialog = page.getByRole("dialog");
  if (await dialog.count()) await dialog.getByRole("button", { name: /^Close/ }).first().click().catch(() => undefined);
}

async function typeKeys(page: Page, scope: string, digits: string) {
  for (const d of digits) await page.locator(scope).getByRole("button", { name: d, exact: true }).click();
}

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  writeFileSync(join(PROOF, "night-run.json"), JSON.stringify(log, null, 2));
  for (const c of contexts) await c.close().catch(() => undefined);
});

test("A whole night at Tapas Downtown — 1. the doors open: PINs, shifts, a booking seated at another table", async ({ browser }) => {
  test.setTimeout(240_000);
  for (const key of ["waiter1", "waiter2", "cashier1", "supervisor1", "chef1"]) await api((await as(key)).token, "POST", "/shifts/open", {}, [200, 201, 409]);
  const now = await api<Json>((await as("supervisor1")).token, "GET", "/shifts/on-now");
  expect(now.total, "five people on shift").toBeGreaterThanOrEqual(5);
  log.onShift = now.total;
  const sup = await station(browser, "supervisor1");
  const stamp = Date.now().toString().slice(-5);
  const booked = await freeTable(/^M\d/);
  const r = await api<Json>((await as("supervisor1")).token, "POST", "/reservations", { customerName: `Demo Guest ${stamp}`, partySize: 4, reservationAt: new Date(Date.now() + 10 * 60_000).toISOString(), source: "PHONE", tableId: booked.id });
  await api((await as("supervisor1")).token, "PATCH", `/reservations/${r.id}/confirm`, {});
  await sup.goto("/supervisor/reservations");
  await sup.getByRole("button", { name: new RegExp(`Guest ${stamp}`) }).first().click();
  const panel = sup.locator("[data-res-panel]");
  await panel.getByRole("button", { name: "Change table" }).click();
  const move = sup.getByRole("dialog", { name: "Change table" });
  const target = move.locator("button[aria-pressed]").first();
  const targetLabel = (await target.locator("span").first().textContent())?.trim() ?? "";
  await target.click();
  await move.getByRole("button", { name: `Move to ${targetLabel}` }).click();
  await expect(panel).toContainText(`Moved to ${targetLabel}.`);
  await panel.getByRole("button", { name: /^Seat at / }).click();
  await expect(panel).toContainText(/Seated at /);
  await shot(sup, "01-booking-seated");
  const seated = await api<Json>((await as("supervisor1")).token, "GET", `/reservations/${r.id}`);
  expect(seated.status).toBe("SEATED");
  expect(seated.tableId, "seated at another table than booked").not.toBe(booked.id);
  log.booking = { status: seated.status, moved: seated.tableId !== booked.id };
});

test("2. orders in rounds: a starter now, a main held and fired; a dish runs out and goes grey", async ({ browser }) => {
  test.setTimeout(240_000);
  const w = await station(browser, "waiter1", PHONE);
  const starter = await kitchenDish(/^Tapas|Starters/);
  const main = await kitchenDish(/^Grill|^Mains/, [starter.name]);
  const table = await freeTable(/^M\d/);
  night.table = table;
  await openTable(w, "waiter", table.id);
  await addItem(w, starter.group, starter.name);
  await addItem(w, main.group, main.name);
  let lines = await orderLines(w);
  await lines.getByRole("button", { name: new RegExp(`^1 ${main.name}`) }).click();
  await w.locator("[data-order-item-sheet]").getByRole("button", { name: /^Hold for later/ }).click();
  await w.getByRole("button", { name: /^Save/ }).click();
  await closeSheet(w);
  await w.getByRole("button", { name: /^Send/ }).first().click();
  await expect.poll(async () => {
    const o = await openOrderOn(table.id);
    return o ? ((await order(o.id)).items as Json[]).map((i) => `${i.menuItem?.name}:${i.sentAt ? "sent" : i.heldAt ? "held" : "new"}`).sort().join("|") : null;
  }, { timeout: 15_000 }).toBe([`${main.name}:held`, `${starter.name}:sent`].sort().join("|"));
  const o = await openOrderOn(table.id);
  night.orderId = o!.id;
  lines = await orderLines(w);
  await lines.getByRole("button", { name: "Fire now" }).click();
  await closeSheet(w);
  await expect.poll(async () => ((await order(night.orderId!)).items as Json[]).find((i) => i.menuItem?.name === main.name)?.sentAt ?? null, { timeout: 20_000 }).not.toBeNull();
  await shot(w, "02-main-fired");
  // The chef marks a dish sold out; the waiter's menu shows it grey within 10 seconds.
  const out = await kitchenDish(/^Tapas|Starters|Grill|Mains|Sides/, [starter.name, main.name]);
  await api((await as("chef1")).token, "POST", `/menu/items/${out.id}/sold-out`, {});
  await closeSheet(w);
  await w.getByRole("tab", { name: "Food" }).click().catch(() => undefined);
  const g = w.getByRole("button", { name: out.group, exact: true }).first();
  if (!(await g.isVisible().catch(() => false))) await w.getByRole("button", { name: /^More · \d+/ }).first().click();
  await w.getByRole("button", { name: out.group, exact: true }).last().click();
  await expect(w.getByRole("button", { name: new RegExp(`^${out.name.replace(/[()]/g, ".")},`) }).first()).toHaveAttribute("data-item-state", "soldOut", { timeout: 10_000 });
  await shot(w, "02-sold-out-grey");
  log.rounds = { starter: starter.name, main: main.name, soldOut: out.name };
});

test("3. a waiter asks to void a sent line; the supervisor answers by PIN on the waiter's terminal", async ({ browser }) => {
  test.setTimeout(180_000);
  const w = await station(browser, "waiter1");
  await openTable(w, "waiter", night.table!.id);
  const before = ((await order(night.orderId!)).items as Json[]).filter((i) => !i.voidedAt && i.sentAt);
  const line = before[0];
  await w.locator("[data-order-panel]").getByRole("button", { name: new RegExp(line.menuItem?.name ?? line.name ?? "") }).first().click();
  const sheet = w.locator("[data-order-void-sheet]");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("tab", { name: /^Not made/ }).first().click();
  await sheet.getByRole("button", { name: "Wrong item entered" }).click();
  await w.getByRole("button", { name: /^Ask to void 1 / }).click();
  await expect(w.locator("[data-pin-pad]")).toBeVisible();
  await rule10(w, "night void PIN", log);
  await typeKeys(w, "[data-pin-pad]", venuePerson("supervisor1").pin);
  await expect(w.getByText(/approved the void of 1 /)).toBeVisible({ timeout: 20_000 });
  await shot(w, "03-void-approved");
  const after = (await order(night.orderId!)).items as Json[];
  expect(after.find((i) => i.id === line.id)?.voidedAt, "the line is voided").toBeTruthy();
});

test("4. the bill is printed, a round is added, the bill is printed again (version 2)", async ({ browser }) => {
  test.setTimeout(180_000);
  const w = await station(browser, "waiter1");
  await openTable(w, "waiter", night.table!.id);
  await w.getByRole("button", { name: "Print bill" }).first().click();
  await w.getByRole("button", { name: /^Print bill · / }).click();
  await expect(w.locator("[data-order-bill-printed]")).toHaveAttribute("data-bill-version", "1");
  await w.keyboard.press("Escape");
  await expect(w.locator("[data-order-bill-printed]")).toHaveCount(0);
  const wt = (await as("waiter1")).token;
  await api(wt, "POST", `/pos/orders/${night.orderId}/items`, { menuItemId: (await itemByName("Cola")).id, quantity: 2 });
  await api(wt, "POST", `/pos/orders/${night.orderId}/send`, {});
  await expect.poll(async () => (await api<Json>(wt, "GET", `/pos/orders/${night.orderId}/bill`)).changed, { timeout: 10_000 }).toBe(true);
  await w.reload();
  await w.locator("[data-order-screen]").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  if (!(await w.locator("[data-order-screen]").count())) await openTable(w, "waiter", night.table!.id);
  await w.getByRole("button", { name: "Print bill" }).first().click();
  await w.getByRole("button", { name: /^Print version 2 · / }).click();
  await expect(w.locator("[data-order-bill-printed]")).toHaveAttribute("data-bill-version", "2");
  await shot(w, "04-bill-version-2");
  await w.keyboard.press("Escape");
  await expect(w.locator("[data-order-bill-printed]")).toHaveCount(0);
  const bill = await api<Json>(wt, "GET", `/pos/orders/${night.orderId}/bill`);
  expect(bill.version).toBe(2);
  expect(bill.changed).toBe(false);
});

test("5. the bill split in two: one share by mobile money (not yet checked), the rest in cash", async ({ browser }) => {
  test.setTimeout(240_000);
  const c = (await as("cashier1")).token;
  const active = await api<Json | null>(c, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(c, "POST", "/tills/open", { tillCode: `T14-night-${Date.now()}`, openingFloat: 100000 });
  await api((await as("supervisor1")).token, "POST", `/pos/orders/${night.orderId}/split-bill`, { mode: "EQUAL", count: 2, reason: "Two guests pay" });
  const page = await station(browser, "cashier1");
  await openTable(page, "cashier", night.table!.id);
  await page.locator("[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
  await page.getByRole("button", { name: /^Mobile money/ }).click();
  await page.locator("[data-order-shares]").getByRole("button", { name: /^Share 1/ }).click();
  await page.getByLabel(/Code from the guest/).fill(`MM${Date.now().toString().slice(-7)}`);
  await page.getByLabel("Their phone").fill("+256700000418");
  await page.getByRole("button", { name: /by mobile money$/ }).click();
  await expect(page.locator("[data-order-paid-parts]")).toContainText("not yet checked", { timeout: 15_000 });
  await page.getByRole("button", { name: /^Cash/ }).first().click();
  await page.getByRole("button", { name: /in cash$/ }).click();
  await expect(page.locator("[data-order-paid]")).toBeVisible({ timeout: 20_000 });
  await shot(page, "05-paid-split");
  const pays = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${night.orderId}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  expect(rows.filter((p) => p.status === "COMPLETED").map((p) => p.method).sort()).toEqual(["CASH", "MOMO"]);
  expect((await order(night.orderId!)).status).toBe("CLOSED");
  log.split = rows.map((p) => ({ method: p.method, verification: p.verificationStatus }));
});

test("6. the line drops during a send; the order is held, and sent once when the line is back: one ticket", async ({ browser }) => {
  test.setTimeout(240_000);
  const apiUrl = process.env.PW_API_URL || "http://localhost:4100";
  const table = await freeTable(/^T\d/);
  night.heldTable = table;
  const { ctx, page } = await terminal(browser, PHONE);
  contexts.push(ctx);
  await pinSignIn(page, "waiter2");
  await openTable(page, "waiter", table.id);
  // The screen has read the table (free) before the line drops; the held plan opens it when the line is back.
  await expect(page.getByText(/^Free · /).first()).toBeVisible({ timeout: 20_000 });
  const dish = await kitchenDish(/^Tapas|Starters/);
  // The line drops as the round is taken: every call to the API fails as a network error.
  let down = true;
  await ctx.route(`${apiUrl}/**`, (route) => (down ? route.abort("internetdisconnected") : route.continue()));
  await addItem(page, dish.group, dish.name);
  // The phone's foot carries Send beside "Order · n".
  await page.locator("[data-order-foot]").getByRole("button", { name: /^Send/ }).first().click();
  await expect(page.getByText("Not connected · held on this terminal", { exact: true })).toBeVisible({ timeout: 20_000 });
  await shot(page, "06-held");
  down = false;
  // One order opened by the held plan, with its line sent once.
  await expect.poll(async () => { const o = await openOrderOn(table.id); return o ? ((await order(o.id)).items as Json[]).filter((i) => i.sentAt).length : 0; }, { timeout: 60_000 }).toBe(1);
  const o = (await openOrderOn(table.id)) as Json;
  night.heldOrder = o.id;
  await expect(page.getByText(/held on this terminal/i)).toHaveCount(0, { timeout: 20_000 });
  const chefT = (await as("chef1")).token;
  const mine: Json[] = [];
  for (const st of ["KITCHEN", "COLD_KITCHEN", "DESSERT"]) {
    const q = await api<{ data: Json[] }>(chefT, "GET", `/kds/queue?station=${st}&pageSize=100`);
    mine.push(...q.data.filter((t) => t.orderId === o.id || t.order?.id === o.id));
  }
  expect(mine.length, "one ticket for the held order").toBe(1);
  log.held = { lines: ((await order(o.id)).items as Json[]).length, tickets: mine.length };
  await ctx.unroute(`${apiUrl}/**`);
});

test("7. the kitchen store asks the main store and receives short; a staff meal and a spoiled kilo go out", async ({ browser }) => {
  test.setTimeout(300_000);
  const m = (await as("manager1")).token;
  const PIECE = 1000;
  const inv = await api<Json>(m, "GET", "/inventory/items");
  const rows: Json[] = Array.isArray(inv) ? inv : inv.data ?? inv.items ?? [];
  const bun = rows.find((i) => i.name === "Brioche burger buns")!.id as string;
  const mince = rows.find((i) => i.name === "Beef mince")!.id as string;
  await api(m, "PATCH", `/stock/items/${bun}`, { stockKind: "COUNT", packSize: 12 * PIECE }, [200, 409]);
  // The kitchen point store, fed by the main store (as a manager sets the chain up once).
  const s = await api<{ stores: Json[] }>(m, "GET", "/stores");
  const main = s.stores.find((x) => x.kind === "MAIN")!;
  let k = s.stores.find((x) => x.name === "Kitchen store");
  if (!k) k = await api<Json>(m, "POST", "/stores", { name: "Kitchen store", kind: "POINT", feedsFromStoreId: main.id });
  for (const st of ["KITCHEN", "COLD_KITCHEN", "DESSERT"]) await api(m, "PUT", `/stores/stations/${st}`, { storeId: k!.id });
  for (const [storeId, amount] of [[main.id, "100"], [k!.id, "11"]] as const) await api(m, "POST", "/stock/opening", { inventoryItemId: bun, amount, unit: "piece", storeId }, [200, 201, 409]);
  // The kitchen store holds the mince the chef works from (the take-out lists only this store's items).
  await api(m, "POST", "/stock/opening", { inventoryItemId: mince, amount: "5", unit: "kg", storeId: k!.id }, [200, 201, 409]);
  const keeper = (await as("store1")).token;
  await api(keeper, "PUT", `/stores/${k!.id}/levels/${bun}`, { minimum: "12", fillTo: "36", unit: "piece" });

  // The chef asks the main store for what the kitchen store is short of.
  const chef = await station(browser, "chef1");
  await chef.goto("/kitchen/store");
  const ask = chef.locator("[data-kitchen-store-suggestion]");
  await expect(ask).toContainText("Brioche burger buns", { timeout: 20_000 });
  await ask.getByRole("button", { name: /^Ask for \d+ items?/ }).click();
  await expect(chef.getByText(/Asked the .* for \d+ items?/)).toBeVisible();
  // The store keeper issues it all on the Requests screen.
  const sk = await station(browser, "store1");
  await sk.waitForURL(/\/store\/requests/);
  await sk.locator("[data-store-request]").first().getByRole("button", { name: "Issue" }).click();
  await sk.getByRole("dialog").getByRole("button", { name: "Issue all" }).click();
  await expect(sk.getByText("Issued to the Kitchen store.")).toBeVisible();
  // The chef receives 12 fewer than were sent, with his own PIN.
  await chef.reload();
  await chef.locator("[data-kitchen-store-requests]").getByRole("button", { name: "Receive" }).first().click();
  const dlg = chef.getByRole("dialog");
  const sent = Number((await dlg.getByLabel(/^Arrived/).first().inputValue()) || "36");
  await dlg.getByLabel(/^Arrived/).first().fill(String(Math.max(0, sent - 12)));
  await dlg.getByRole("button", { name: "Received short" }).click();
  await typeKeys(chef, "[data-store-receive-pin]", venuePerson("chef1").pin);
  await dlg.getByRole("button", { name: "Receive" }).click();
  await expect(chef.getByText(/Received short\. The gap stays on the trip/)).toBeVisible();
  await shot(chef, "07-received-short");
  const reqs = await api<Json>(keeper, "GET", "/store-requests");
  const list: Json[] = Array.isArray(reqs) ? reqs : reqs.data ?? reqs.requests ?? [];
  const short = list.find((r) => (r.lines ?? []).some((l: Json) => Number(l.shortBy) > 0));
  expect(short, "a trip that came short").toBeTruthy();
  log.short = { shortBy: short?.lines.find((l: Json) => Number(l.shortBy) > 0)?.shortBy };

  // A staff meal and a spoiled kilo, taken out on the kitchen screen; a supervisor's PIN where the value needs it.
  async function takeOut(item: string, amount: string, reason: string, forWhom?: string) {
    await chef.goto("/kitchen/store");
    await chef.getByRole("button", { name: "Take out of stock" }).click();
    const to = chef.getByRole("dialog");
    await to.getByLabel("Item").fill(item);
    await to.locator("[data-takeout-items]").getByRole("button", { name: new RegExp(`^${item}`) }).first().click();
    await to.getByLabel(/^How much/).fill(amount);
    await to.getByRole("button", { name: reason, exact: true }).click();
    if (forWhom) await to.getByLabel("For whom").fill(forWhom);
    await to.getByRole("button", { name: new RegExp(`^Take out ${amount.replace(".", "\\.")} `) }).click();
    if (await chef.locator("[data-takeout-pin]").isVisible().catch(() => false)) {
      await typeKeys(chef, "[data-takeout-pin]", venuePerson("supervisor1").pin);
      await chef.getByRole("dialog").getByRole("button", { name: "Take it out" }).click();
    }
    await expect(chef.getByText(new RegExp(`${amount.replace(".", "\\.")} .* of ${item} taken out`))).toBeVisible({ timeout: 15_000 });
  }
  const before = await api<{ levels: Json[] }>(m, "GET", "/stock/levels");
  const minceBefore = before.levels.filter((l) => l.inventoryItemId === mince).reduce((a, l) => a + Number(l.onHand), 0);
  await takeOut("Beef mince", "0.2", "Staff meal", "Kitchen team");
  await shot(chef, "07-staff-meal");
  await takeOut("Beef mince", "1", "Spoiled or expired");
  await shot(chef, "07-spoiled-kilo");
  await expect.poll(async () => {
    const lv = await api<{ levels: Json[] }>(m, "GET", "/stock/levels");
    return minceBefore - lv.levels.filter((l) => l.inventoryItemId === mince).reduce((a, l) => a + Number(l.onHand), 0);
  }, { timeout: 15_000 }).toBe(1200);
  const moves = await api<Json>(m, "GET", `/stock/movements?inventoryItemId=${mince}`);
  const mv: Json[] = Array.isArray(moves) ? moves : moves.data ?? moves.movements ?? [];
  log.takeOuts = mv.filter((x) => x.reason === "STAFF_MEAL" || x.reason === "SPOILED_OR_EXPIRED").map((x) => x.reason);
});


test("8. the till is counted, the day closes with its loose ends, the owner reads the day report on a phone", async ({ browser }) => {
  test.setTimeout(300_000);
  const m = (await as("manager1")).token;
  let st = await api<Json>(m, "GET", "/day-close");
  const day = st.day as string;
  const lap = await office(browser, "manager1");
  await lap.goto("/manager/overview/close");
  const closeBtn = lap.getByRole("button", { name: /^Close the day/ }).first();
  await expect(closeBtn).toHaveText(/loose ends? left/, { timeout: 20_000 });
  await shot(lap, "08-day-close-loose-ends");
  // Every open table carried to tomorrow at once (T14's "Carry all").
  const carryAll = lap.getByRole("button", { name: /^Carry all \d+ to tomorrow$/ });
  if (await carryAll.count()) {
    await carryAll.click();
    await expect(lap.getByText(/open tables? carried to tomorrow\./)).toBeVisible({ timeout: 60_000 });
  }
  // The rest, each by its own way out.
  st = await api<Json>(m, "GET", "/day-close");
  for (const e of st.looseEnds as Json[]) {
    if (e.kind === "OPEN_TABLE") await api(m, "POST", `/pos/orders/${e.subjectId}/carry-over`, {});
    if (e.kind === "PAYMENT_PENDING" && e.subjectType === "Payment") await api(m, "POST", `/payments/${e.subjectId}/confirm-pending`, { reference: `MP-T14-${Date.now().toString().slice(-6)}` });
    if (e.kind === "REQUEST_ON_ITS_WAY") await api((await as("store1")).token, "POST", `/store-requests/${e.subjectId}/not-arrived`, { pin: venuePerson("store1").pin }, [200, 201, 400, 403]);
  }
  // The tills: each counted at what its drawer holds (blind on screen; the figure here comes from its summary).
  st = await api<Json>(m, "GET", "/day-close");
  for (const e of (st.looseEnds as Json[]).filter((x) => x.kind === "TILL_NOT_COUNTED")) {
    const sum = await api<Json>(m, "GET", `/tills/${e.subjectId}/summary`);
    await lap.reload();
    await lap.locator('[data-loose-end="TILL_NOT_COUNTED"]').first().getByRole("button", { name: "Count and close" }).click();
    await lap.getByRole("dialog").getByLabel("Cash counted in the drawer, UGX").fill(String(Math.round(Number(sum.computedExpectedCash ?? sum.expectedCash ?? 0))));
    await lap.getByRole("dialog").getByRole("button", { name: "Count and close" }).click();
    await expect(lap.getByText(/Count and close — done\./i)).toBeVisible({ timeout: 20_000 });
  }
  st = await api<Json>(m, "GET", "/day-close");
  log.looseEndsLeft = (st.looseEnds as Json[]).map((e) => e.kind);
  expect(log.looseEndsLeft, "every loose end has been answered").toEqual([]);
  await lap.reload();
  await expect(closeBtn).toHaveText("Close the day", { timeout: 30_000 });
  await shot(lap, "08-day-close-ready");
  await closeBtn.click();
  await lap.waitForURL(/\/manager\/reports\/day\?/);
  const after = await api<Json>(m, "GET", "/day-close");
  expect(after.closed || after.day !== day, "the day is closed on the server").toBeTruthy();
  const own = await office(browser, "owner1", PHONE);
  await own.goto("/owner/today");
  const row = own.getByRole("button", { name: /closed \d{2}:\d{2}/ }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await own.waitForURL(/\/owner\/reports\/day\?/);
  await expect(own.getByRole("region", { name: /^(The answer|The day)$/ })).toBeVisible();
  await shot(own, "08-owner-day-report-phone");
  await rule10(own, "owner day report phone", log);
  const report = await api<Json>((await as("owner1")).token, "GET", `/day-close/report?day=${day}`);
  log.dayReport = { day, paid: report.report?.paidTotal ?? report.paidTotal ?? null };
});
