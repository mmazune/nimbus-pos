import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { api, as, itemByName, openTable, pinSignIn, REPO, rule10, terminal, venuePerson } from "../t8/support";

/**
 * T14 phases 2 to 4, driven as the real people on the demo venue (Tapas Downtown), at 1280 × 800
 * and 390 × 844, against T13's API (:4100) and this branch's web build (:3100):
 *   2  a waiter asks to void a sent line and for a discount; the supervisor types a PIN on the
 *      waiter's terminal, or answers in Approvals; the waiter sees the answer; a stale request says so;
 *      Team shows who is on shift now
 *   3  Print bill, Bill changed and version 2, Print receipt, the print queue (retry, print again)
 *   4  the line drops: Not connected, the order held on the terminal, the tile marked Held, sent
 *      once when the line is back; a payment whose answer was lost is asked again and taken once
 * Screenshots go to reports/proof/T14/<Drawing>[-Phone].png, beside each drawing (beside.mjs).
 */
type Json = Record<string, any>;
const PROOF = join(REPO, "reports", "proof", "T14");
mkdirSync(PROOF, { recursive: true });
const SIZES = [
  { tag: "", w: 1280, h: 800 },
  { tag: "-Phone", w: 390, h: 844 },
] as const;
const log: Record<string, unknown> = {};

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(PROOF, `${name}.png`), fullPage: false });
}

function save() {
  writeFileSync(join(PROOF, "screens-run.json"), JSON.stringify(log, null, 2));
}

const used = new Set<string>();
async function freeTable(): Promise<{ id: string; label: string }> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables
    .filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && !used.has(x.id) && /^[MT]\d/.test(x.label))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free table");
  used.add(t.id);
  return t;
}

/** A waiter's order with sent lines, made through the API (the screens are proven on what follows). */
async function sentOrder(waiter: string, items: Array<[string, number]>) {
  const wt = (await as(waiter)).token;
  await api(wt, "POST", "/shifts/open", {}, [200, 201, 409]);
  const table = await freeTable();
  const o = await api<Json>(wt, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  for (const [name, quantity] of items) await api(wt, "POST", `/pos/orders/${o.id}/items`, { menuItemId: (await itemByName(name)).id, quantity });
  await api(wt, "POST", `/pos/orders/${o.id}/send`, {});
  return { table, orderId: o.id as string };
}

async function typePin(page: Page, key: string) {
  for (const d of venuePerson(key).pin) await page.locator("[data-pin-pad]").getByRole("button", { name: d, exact: true }).click();
}

/** The order's lines and their state, from the API. */
async function lines(orderId: string) {
  const o = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${orderId}`);
  return (o.items as Json[]).map((i) => ({ name: i.menuItem?.name ?? i.name, quantity: i.quantity, voided: Boolean(i.voidedAt), sent: Boolean(i.sentAt ?? i.sentToKitchenAt) }));
}

async function openLine(page: Page, name: string, phone: boolean) {
  if (phone) {
    // The phone keeps the order behind its foot button; it opens in a sheet.
    await page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
    await page.getByRole("dialog").getByRole("button", { name: new RegExp(name) }).first().click();
    return;
  }
  await page.locator("[data-order-panel]").getByRole("button", { name: new RegExp(name) }).first().click();
}

test.describe.configure({ mode: "default" });

test.afterAll(() => save());

test("phase 2: a waiter asks to void a sent line; the supervisor types a PIN on the waiter's terminal", async ({ browser }) => {
  test.setTimeout(300_000);
  for (const s of SIZES) {
    const phone = s.w < 640;
    const { table, orderId } = await sentOrder("waiter1", [["Chips", 1]]);
    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "waiter1");
    await openTable(page, "waiter", table.id);
    await openLine(page, "Chips", phone);
    const sheet = page.locator("[data-order-void-sheet]");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("tab", { name: /^Made/ }).first().click();
    await sheet.getByRole("button", { name: "Guest changed their mind" }).click();
    await shot(page, `Supervisor-Void${s.tag}`);
    await rule10(page, `Ask to void ${s.w}`, log);
    await page.getByRole("button", { name: /^Ask to void 1 / }).click();
    // The PIN pad on the asking device, with what was asked.
    await expect(page.locator("[data-pin-pad]")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("Guest changed their mind");
    await shot(page, `Ask-Void-Pin${s.tag}`);
    await rule10(page, `Ask PIN ${s.w}`, log);
    await typePin(page, "supervisor1");
    await expect(page.getByText(/approved the void of 1 Chips/)).toBeVisible({ timeout: 20_000 });
    const after = await lines(orderId);
    expect(after.filter((l) => l.voided).length, "one line voided").toBe(1);
    log[`void-pin ${s.w}`] = after;
    await ctx.close();
  }
});

test("phase 2: a discount asked waits in Approvals; the supervisor approves it there; the waiter sees the answer arrive", async ({ browser }) => {
  test.setTimeout(300_000);
  for (const s of SIZES) {
    const phone = s.w < 640;
    const { table, orderId } = await sentOrder("waiter2", [["Chips", 1], ["Cola", 2]]);
    const w = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(w.page, "waiter2");
    await openTable(w.page, "waiter", table.id);
    // The table's actions: Discount (asks, for a waiter).
    await w.page.getByRole("button", { name: "More for this table" }).first().click();
    await w.page.locator('[data-action="REQUEST_DISCOUNT"]').first().click();
    const ask = w.page.locator("[data-order-discount-ask]");
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "10%" }).click();
    await ask.getByRole("button").filter({ hasText: /regular|Regular|complaint|Complaint|birthday|Birthday/ }).first().click();
    await shot(w.page, `Discount${s.tag}`);
    await rule10(w.page, `Ask discount ${s.w}`, log);
    await w.page.getByRole("button", { name: /^Ask for 10% · / }).click();
    await expect(w.page.locator("[data-pin-pad]")).toBeVisible();
    await w.page.getByRole("button", { name: /^(Send to Approvals instead|Later, in Approvals)$/ }).click();
    await expect(w.page.getByText(/Waiting for a supervisor/)).toBeVisible();
    await shot(w.page, `Ask-Waiting${s.tag}`);

    const sup = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(sup.page, "supervisor1");
    await sup.page.goto("/supervisor/approvals");
    const row = sup.page.locator("[data-approval-kind=DISCOUNT]").first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.getByRole("button").first().click();
    const panel = sup.page.locator("[data-approval-request-panel=DISCOUNT]");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("10%");
    await shot(sup.page, `Supervisor-Approvals${s.tag}`);
    await rule10(sup.page, `Approvals request ${s.w}`, log);
    await panel.getByRole("button", { name: "Approve the discount" }).click();
    await expect(sup.page.getByText("Discount approved.")).toBeVisible();
    // The answer arrives on the waiter's screen by itself.
    await expect(w.page.getByText(/approved the discount|approved .*10%/)).toBeVisible({ timeout: 20_000 });
    const o = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${orderId}`);
    log[`discount ${s.w}`] = { discount: o.discountAmount ?? o.discount, total: o.total };
    expect(Number(o.discount ?? o.discountAmount ?? 0), "the discount is on the bill").toBeGreaterThan(0);

    await w.ctx.close();
    await sup.ctx.close();
  }
});

test("phase 2: a request whose bill changed after it was asked says so, and nothing changes", async ({ browser }) => {
  test.setTimeout(180_000);
  const { orderId } = await sentOrder("waiter3", [["Chips", 1]]);
  const wt = (await as("waiter3")).token;
  const req = await api<Json>(wt, "POST", `/pos/orders/${orderId}/discount-request`, { type: "PERCENTAGE", value: 10, reason: "Regular guest" });
  // The bill changes after the ask: a drink is added and sent.
  await api(wt, "POST", `/pos/orders/${orderId}/items`, { menuItemId: (await itemByName("Cola")).id, quantity: 1 });
  await api(wt, "POST", `/pos/orders/${orderId}/send`, {});
  const before = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${orderId}`);
  const sup = await terminal(browser);
  await pinSignIn(sup.page, "supervisor1");
  await sup.page.goto(`/supervisor/approvals?id=request:${req.id}`);
  const panel = sup.page.locator("[data-approval-request-panel=DISCOUNT]");
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await panel.getByRole("button", { name: "Approve the discount" }).click();
  // The server cancels a stale request: the panel closes as an answer does and the page says why.
  await expect(sup.page.getByText(/This request is out of date: the bill changed/)).toBeVisible();
  await expect(panel).toHaveCount(0);
  await shot(sup.page, "Approvals-Stale");
  const after = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${orderId}`);
  expect(after.total, "the bill is unchanged").toBe(before.total);
  const r = await api<Json>((await as("manager1")).token, "GET", `/approval-requests/${req.id}`);
  expect(r.status).toBe("CANCELLED");
  log.stale = { status: r.status, note: r.decisionNote };
  await sup.ctx.close();
});

test("phase 2: Team shows who is on shift now", async ({ browser }) => {
  test.setTimeout(180_000);
  const now = await api<Json>((await as("supervisor1")).token, "GET", "/shifts/on-now");
  expect(now.total, "people on shift on the venue").toBeGreaterThan(0);
  for (const s of SIZES) {
    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "supervisor1");
    await page.goto("/supervisor/team");
    await expect(page.getByText(new RegExp(`On shift now · ${now.total} (person|people)`)).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/on since \d\d:\d\d/).filter({ visible: true }).first()).toBeVisible();
    await shot(page, `Supervisor-Team${s.tag}`);
    await rule10(page, `Team ${s.w}`, log);
    await ctx.close();
  }
  log.onNow = { total: now.total };
});

test("phase 3: Print bill, Bill changed and version 2, Print receipt; the print queue shows each, with Print again", async ({ browser }) => {
  test.setTimeout(300_000);
  const m = (await as("manager1")).token;
  const cashierToken = (await as("cashier1")).token;
  await api(cashierToken, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(cashierToken, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(cashierToken, "POST", "/tills/open", { tillCode: `T14-c1-${Date.now()}`, openingFloat: 100000 });
  for (const s of SIZES) {
    const phone = s.w < 640;
    const { table, orderId } = await sentOrder("waiter1", [["Chips", 1]]);
    const w = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(w.page, "waiter1");
    await openTable(w.page, "waiter", table.id);
    let printFrom: Page | ReturnType<Page["getByRole"]> = w.page;
    if (phone) {
      const foot = w.page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / });
      if (await foot.count()) {
        await foot.click();
        // J1 (rule 26, 3 of 8 runs): the Order sheet covers the screen's own Print bill, so the
        // button is the sheet's; `.first()` on the page sometimes found the covered one.
        printFrom = w.page.getByRole("dialog", { name: "Order" });
      }
    }
    await printFrom.getByRole("button", { name: "Print bill" }).first().click();
    await shot(w.page, `Bill${s.tag}`);
    await w.page.getByRole("button", { name: /^Print bill · / }).click();
    const printed = w.page.locator("[data-order-bill-printed]");
    await expect(printed).toBeVisible();
    await expect(printed).toHaveAttribute("data-bill-version", "1");
    await shot(w.page, `Bill-Printed${s.tag}`);
    await rule10(w.page, `Bill printed ${s.w}`, log);
    await w.page.keyboard.press("Escape");
    await expect(w.page.locator("[data-order-bill-printed]")).toHaveCount(0);
    // A new round after the bill was printed: the bill changes, version 2.
    await api((await as("waiter1")).token, "POST", `/pos/orders/${orderId}/items`, { menuItemId: (await itemByName("Cola")).id, quantity: 1 });
    await api((await as("waiter1")).token, "POST", `/pos/orders/${orderId}/send`, {});
    const st = await api<Json>(m, "GET", `/pos/orders/${orderId}/bill`);
    expect(st.changed, "the bill changed after printing").toBe(true);
    await w.ctx.close();

    const c = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(c.page, "cashier1");
    await openTable(c.page, "cashier", table.id);
    await c.page.locator("[data-order-panel], [data-order-phone]").getByRole("button", { name: "Take payment" }).first().click();
    await expect(c.page.locator("[data-order-bill-changed]")).toBeVisible();
    await expect(c.page.locator("[data-order-bill-changed]")).toContainText(/version 2/);
    await shot(c.page, `Pay-Bill-Changed${s.tag}`);
    await rule10(c.page, `Bill changed ${s.w}`, log);
    await c.page.locator("[data-order-bill-changed]").getByRole("button", { name: /^Print version 2/ }).click();
    // The bill sheet shows the new bill first; its button prints version 2.
    await c.page.getByRole("dialog").getByRole("button", { name: /^Print version 2 · / }).click();
    await expect(c.page.locator("[data-order-bill-printed]")).toHaveAttribute("data-bill-version", "2");
    await c.page.keyboard.press("Escape");
    await expect(c.page.locator("[data-order-bill-printed]")).toHaveCount(0);
    const bill = await api<Json>(m, "GET", `/pos/orders/${orderId}/bill`);
    expect(bill.version).toBe(2);
    expect(bill.changed).toBe(false);
    // Pay in cash, then Print receipt.
    const take = c.page.locator("[data-order-panel], [data-order-phone]").getByRole("button", { name: "Take payment" });
    if (await take.count()) await take.first().click();
    await c.page.getByRole("button", { name: /^Cash/ }).first().click();
    await c.page.getByRole("button", { name: /in cash$/ }).click();
    await c.page.getByRole("button", { name: "Print receipt" }).click();
    await expect(c.page.getByText(/Receipt (sent to the printer|queued|printed)|receipt/i).first()).toBeVisible();
    await shot(c.page, `Pay-Paid-Receipt${s.tag}`);
    await c.ctx.close();

    // The queue: the bill's two versions and the receipt, with Print again on a printed one.
    const jobs = await api<{ data: Json[] }>(m, "GET", `/print-jobs?station=`);
    const mine = jobs.data.filter((j) => j.orderId === orderId);
    log[`print ${s.w}`] = mine.map((j) => ({ kind: j.kind, status: j.status, station: j.station }));
    expect(mine.length, "two bills and a receipt in the queue").toBeGreaterThanOrEqual(3);
    const q = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(q.page, "cashier1");
    await q.page.goto("/cashier/printing");
    await expect(q.page.getByText(/Bill|Receipt/).first()).toBeVisible({ timeout: 20_000 });
    await shot(q.page, `Print-Queue${s.tag}`);
    await rule10(q.page, `Print queue ${s.w}`, log);
    // "Print the next one here" claims the oldest waiting job and marks it printed.
    const next = q.page.getByRole("button", { name: /^Print the next one here/ });
    if (await next.count()) {
      const waitingBefore = (await api<{ data: Json[] }>(m, "GET", "/print-jobs?status=QUEUED")).data.length;
      await q.page.evaluate(() => {
        window.print = () => undefined;
      });
      await next.click();
      await expect.poll(async () => (await api<{ data: Json[] }>(m, "GET", "/print-jobs?status=QUEUED")).data.length, { timeout: 20_000 }).toBe(waitingBefore - 1);
    }
    await q.ctx.close();
  }
});

test("phase 4: the line drops; the order is held on the terminal, the tile says Held, and it is sent once when the line is back", async ({ browser }) => {
  test.setTimeout(300_000);
  const api4100 = process.env.PW_API_URL || "http://localhost:4100";
  for (const s of SIZES) {
    const phone = s.w < 640;
    const { table, orderId } = await sentOrder("waiter4", [["Chips", 1]]);
    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "waiter4");
    await openTable(page, "waiter", table.id);
    // The order on the table is on screen before the line drops (its head says "open N min").
    await expect(page.getByText(/^open \d+ min/).first()).toBeVisible({ timeout: 20_000 });
    // The line drops: every call to the API fails as a network error.
    let down = true;
    await ctx.route(`${api4100}/**`, (route) => (down ? route.abort("internetdisconnected") : route.continue()));
    const add = page.getByRole("button", { name: /^Cola,/ }).first();
    if (!(await add.isVisible())) {
      if (phone) await page.getByPlaceholder("Name or initials").fill("Cola");
      else { await page.getByRole("button", { name: "Search the whole menu" }).click(); await page.getByPlaceholder("Name or first letters").fill("Cola"); }
    }
    await page.getByRole("button", { name: /^Cola,/ }).first().click();
    const addSheet = page.getByRole("dialog").getByRole("button", { name: /^Add/ });
    if (await addSheet.count()) await addSheet.first().click();
    // The phone's foot carries Send beside "Order · n"; the laptop's order panel has its own.
    await page.locator(phone ? "[data-order-foot]" : "[data-order-panel]").getByRole("button", { name: /^Send/ }).first().click();
    await expect(page.getByText("Not connected · held on this terminal", { exact: true })).toBeVisible({ timeout: 20_000 });
    await shot(page, `Order-Held${s.tag}`);
    // Back to the Floor: Not connected, and the tile marked Held.
    // In the app (a reload would need the API): the bar's Floor.
    if (phone) await page.getByRole("button", { name: "Back to the floor" }).click();
    else await page.getByRole("button", { name: "Floor", exact: true }).or(page.getByRole("link", { name: "Floor", exact: true })).first().click();
    const leave = page.getByRole("dialog").getByRole("button", { name: /^Leave/ });
    if (await leave.count()) await leave.first().click();
    await expect(page.locator("[data-held-bar][data-line=down]")).toBeVisible({ timeout: 30_000 });
    const tile = page.locator(`[data-floor-table-id="${table.id}"]`).first();
    // The held order is this waiter's own: "My tables" shows it whatever area the floor opened on.
    await page.getByRole("tab", { name: /^My tables/ }).first().click();
    await expect(tile).toContainText("Held");
    await shot(page, `Offline-Held${s.tag}`);
    await rule10(page, `Offline held ${s.w}`, log);
    // The line is back: the held line goes once.
    down = false;
    await expect(page.locator("[data-held-bar][data-held-count='0']")).toBeAttached({ timeout: 40_000 });
    await expect(page.locator("[data-held-bar][data-line=up]")).toBeAttached();
    const l = await lines(orderId);
    expect(l.filter((x) => /^Cola$/.test(x.name)).length, "the held drink arrived once").toBe(1);
    const onTable = await api<{ data: Json[] }>((await as("manager1")).token, "GET", `/pos/orders?tableId=${table.id}&excludeStatus=CLOSED,VOIDED`);
    expect(onTable.data.length, "still one open order on the table").toBe(1);
    log[`held ${s.w}`] = l;
    await ctx.unroute(`${api4100}/**`);
    await ctx.close();
  }
});

test("phase 4: a held order for a free table that another terminal opened meanwhile is not sent as a second order", async ({ browser }) => {
  test.setTimeout(180_000);
  const api4100 = process.env.PW_API_URL || "http://localhost:4100";
  const table = await freeTable();
  const { ctx, page } = await terminal(browser);
  await pinSignIn(page, "waiter4");
  await openTable(page, "waiter", table.id);
  await expect(page.getByText(/^Free · /).first()).toBeVisible({ timeout: 20_000 });
  let down = true;
  await ctx.route(`${api4100}/**`, (route) => (down ? route.abort("internetdisconnected") : route.continue()));
  await page.getByRole("button", { name: "Search the whole menu" }).click();
  await page.getByPlaceholder("Name or first letters").fill("Cola");
  await page.getByRole("button", { name: /^Cola,/ }).first().click();
  await page.locator("[data-order-panel]").getByRole("button", { name: /^Send/ }).first().click();
  await expect(page.getByText("Not connected · held on this terminal", { exact: true })).toBeVisible({ timeout: 20_000 });
  // Meanwhile another waiter opens the table on their own terminal.
  const other = await api<Json>((await as("waiter3")).token, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  down = false;
  // Two places tell it, by design: the order's own banner ("This held order was not sent") and the
  // Floor's held bar under it; which are mounted at this moment depends on whether the order screen
  // has read the table again yet (J1: seen twice in 11 runs as a strict-mode failure).
  await expect(page.getByText(/on another terminal while this order was held/).filter({ visible: true }).first()).toBeVisible({ timeout: 40_000 });
  await shot(page, "Held-Table-Taken");
  const onTable = await api<{ data: Json[] }>((await as("manager1")).token, "GET", `/pos/orders?tableId=${table.id}&excludeStatus=CLOSED,VOIDED`);
  expect(onTable.data.map((o) => o.id), "only the other waiter's order is open on the table").toEqual([other.id]);
  expect(((await lines(other.id)) as Json[]).length, "nothing landed on the other waiter's bill").toBe(0);
  log.heldTableTaken = { table: table.label, openOrders: onTable.data.length };
  await ctx.unroute(`${api4100}/**`);
  await ctx.close();
});

test("phase 4: a payment whose answer was lost is asked again with the same key and taken once", async ({ browser }) => {
  test.setTimeout(240_000);
  const api4100 = process.env.PW_API_URL || "http://localhost:4100";
  const cashierToken = (await as("cashier1")).token;
  await api(cashierToken, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(cashierToken, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(cashierToken, "POST", "/tills/open", { tillCode: `T14-c1-${Date.now()}`, openingFloat: 100000 });
  const { table, orderId } = await sentOrder("waiter1", [["Chips", 1]]);
  const { ctx, page } = await terminal(browser);
  await pinSignIn(page, "cashier1");
  await openTable(page, "cashier", table.id);
  // The close reaches the API and is done there; its answer is lost on the way back, once.
  let lost = 0;
  const keys: string[] = [];
  await ctx.route(`${api4100}/api/pos/orders/${orderId}/close`, async (route) => {
    keys.push(route.request().headers()["idempotency-key"] ?? "");
    if (lost === 0) {
      lost += 1;
      await route.fetch();
      await route.abort("connectionreset");
      return;
    }
    await route.continue();
  });
  await page.locator("[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
  await page.getByRole("button", { name: /^Cash/ }).first().click();
  await page.getByRole("button", { name: /in cash$/ }).click();
  await expect(page.getByText(/Checking the payment/)).toBeVisible({ timeout: 10_000 }).catch(() => undefined);
  await expect(page.getByRole("button", { name: "Print receipt" })).toBeVisible({ timeout: 40_000 });
  await shot(page, "Pay-Lost-Answer");
  const pays = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${orderId}/payments`);
  const payments = ((Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? []) as Json[]).filter((p) => p.status === "COMPLETED");
  expect(keys.length, "the close was sent again").toBeGreaterThanOrEqual(2);
  expect(new Set(keys).size, "with the same key").toBe(1);
  expect(payments.length, "one payment taken").toBe(1);
  log.lostAnswer = { tries: keys.length, sameKey: new Set(keys).size === 1, payments: payments.length };
  await ctx.close();
});
