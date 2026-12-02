/**
 * T11 phase 6 — "Everything that bends", on the touch side, on the demo venue. Each money exception
 * T9 built is done from a touch screen by the person who would do it, then read back on the server
 * and on the Exceptions report (`GET /api/report-book/exceptions`, read as the manager).
 *
 *  The manager's venue settings (through the API, as the manager would on Settings): an open-item
 *  cap of UGX 20,000, a 10 % service charge, tips at payment; a happy hour on Dry apple cider.
 *  1. Waiter: three drinks (House lager, Light lager, the cider); the cider shows "Happy hour" with its
 *     usual price struck. Send. A second table has two seats: a lager for seat 1, a golden lager for 2.
 *  2. Waiter: an open item over the cap (a whole goat stew pot, UGX 45,000): a supervisor types their
 *     PIN on the waiter's screen. Then the lager's price changed to UGX 5,000, with a supervisor's PIN.
 *  3. Supervisor: the Light lager on the house, the goat pot as a staff meal; the second table split
 *     by seat (an open item carries no seat, so the first table cannot be split by seat).
 *  4. Manager, from her own floor (T10's, the same order screen): seat 2's bill closed as a walk-out.
 *  5. Cashier: a tip of UGX 2,000 in cash, then mobile money with no message yet (pending), then the
 *     guest pays cash instead; paid. On Receipts the bill's payment turns out to be mobile money
 *     after all (wrong method, a supervisor's PIN before the till is counted). On the Till the drawer
 *     is opened with no sale and a reason.
 *  6. The Exceptions report lists each, with who and why.
 */
import { expect, test, type Page } from "@playwright/test";

import { api, as, openTable, pinSignIn, rule10, save11, shot11, terminal, venuePerson } from "./support";

type Json = Record<string, any>;
const PHONE = process.env.T8_PHONE === "1";
const WIDE = PHONE ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const TAG = PHONE ? "390x844" : "1280x800";

async function m() {
  return (await as("manager1")).token;
}

async function itemId(name: string): Promise<string> {
  const ws = await api<Json>(await m(), "GET", "/menu/workspace");
  const hit = (ws.items as Json[]).find((i) => i.name === name);
  if (!hit) throw new Error(`no menu item ${name}`);
  return hit.id;
}

async function freeTable(not: string[] = []): Promise<{ id: string; label: string }> {
  const tables = await api<Array<{ id: string; label: string; status: string }>>(await m(), "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(await m(), "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set([...open.map((o) => o.tableId), ...not]);
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^B\d/.test(x.label)).sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free bar table");
  return t;
}

async function openOrders(tableId: string): Promise<Json[]> {
  return (await api<{ data: Json[] }>(await m(), "GET", `/pos/orders?tableId=${tableId}&excludeStatus=CLOSED,VOIDED`)).data;
}

async function full(id: string): Promise<Json> {
  return api<Json>(await m(), "GET", `/pos/orders/${id}`);
}

const nameOf = (i: Json) => i.menuItem?.name ?? i.name ?? "";

async function search(page: Page, words: string) {
  // As T8's chains do: on a phone the field is on the screen; on a terminal it opens from the header.
  const box = page.getByRole("textbox", { name: "Search the whole menu" });
  const opener = page.getByRole("button", { name: "Search the whole menu" });
  if (PHONE) await expect(box).toBeVisible();
  else if (!(await box.isVisible())) await opener.click();
  await box.fill(words);
}

/** Add an item from the search; with a seat, set it on the line before Send (as T5 does). */
async function addFor(page: Page, words: string, name: string, seat?: string) {
  await search(page, words);
  await page.getByRole("button", { name: new RegExp(`^${name}, `) }).first().click();
  const sheet = page.locator("[data-order-item-sheet]");
  if (await sheet.count()) {
    if (seat) await sheet.getByRole("button", { name: seat, exact: true }).click();
    await page.getByRole("button", { name: /^Add/ }).click();
    return;
  }
  if (!seat) return;
  // On a phone the lines sit in the order sheet ("Order · n").
  const lines = page.locator("[data-order-unsent]");
  if (!(await lines.isVisible())) await page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
  await lines.getByRole("button", { name: new RegExp(name) }).last().click();
  await page.locator("[data-order-item-sheet]").getByRole("button", { name: seat, exact: true }).click();
  await page.getByRole("button", { name: /^Save/ }).click();
  if (PHONE && (await page.getByRole("dialog").count())) await page.keyboard.press("Escape");
}

/** On a phone the order's lines sit in the order sheet ("Order · n"). */
async function showLines(page: Page) {
  // A terminal shows the lines beside the menu; only a phone keeps them in the order sheet.
  if (!PHONE || (await page.locator("[data-order-unsent]").isVisible())) return;
  await page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
}

async function actions(page: Page) {
  await page.getByRole("button", { name: "More for this table" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

async function pinOn(page: Page, scope: string, key: string) {
  for (const d of venuePerson(key).pin) await page.locator(scope).getByRole("button", { name: d, exact: true }).click();
}

test("Everything that bends, from the touch screens", async ({ browser }) => {
  test.setTimeout(600_000);
  const log: Record<string, unknown> = {};
  const mt = await m();
  await api(mt, "PATCH", "/settings", { openItemCap: "20000", serviceChargePct: "10", tipsAtPayment: true });
  const cider = await itemId("Dry apple cider");
  await api(mt, "POST", "/happy-hours", { menuItemId: cider, price: "6000", days: [0, 1, 2, 3, 4, 5, 6], from: "00:00", to: "23:59" });
  for (const k of ["waiter1", "cashier1"]) await api((await as(k)).token, "POST", "/shifts/open", {}, [200, 201, 409]);
  const table = await freeTable();
  const table2 = await freeTable([table.id]);
  log.tables = [table.label, table2.label];

  try {
    // 1. The waiter's four drinks on two seats; the cider at its happy-hour price.
    const w = await terminal(browser, WIDE);
    await pinSignIn(w.page, "waiter1");
    await openTable(w.page, "waiter", table.id);
    await search(w.page, "Dry apple");
    const ciderTile = w.page.getByRole("button", { name: /^Dry apple cider, / }).first();
    await expect(ciderTile).toContainText("Happy hour", { timeout: 70_000 });
    await expect(ciderTile).toContainText("6,000");
    if (!PHONE) await expect(ciderTile.locator("s")).toHaveText("9,000");
    await expect(ciderTile).toHaveAttribute("aria-label", /Happy hour, usually 9,000/);
    await shot11(w.page, `phase4-Happy-hour-${TAG}.png`);
    await rule10(w.page, `Happy hour ${TAG}`, log);
    await addFor(w.page, "House lager", "House lager");
    await addFor(w.page, "Light lager", "Light lager");
    await addFor(w.page, "Dry apple", "Dry apple cider");
    await w.page.getByRole("button", { name: /^Send/ }).first().click();
    await expect.poll(async () => (await openOrders(table.id)).length, { timeout: 15_000 }).toBe(1);
    const orderId = (await openOrders(table.id))[0].id as string;
    await expect.poll(async () => ((await full(orderId)).items as Json[]).filter((i) => i.sentAt).length, { timeout: 15_000 }).toBe(3);

    // 2. An open item over the cap: the supervisor types their PIN on the waiter's screen.
    await actions(w.page);
    await w.page.getByRole("dialog").getByRole("button", { name: /^Open item/ }).click();
    const oi = w.page.locator('[data-exception-step="openItem"]');
    await oi.getByLabel(/What it is/).fill("Whole goat stew pot");
    await oi.getByLabel(/Price, UGX/).fill("45000");
    await w.page.getByRole("dialog").getByRole("button", { name: /^Add · UGX 45,000/ }).click();
    await expect(w.page.locator("[data-exception-pin]")).toBeVisible({ timeout: 10_000 });
    await expect(w.page.getByRole("dialog")).toContainText("20,000 cap");
    await shot11(w.page, `phase4-Open-item-PIN-${TAG}.png`);
    await rule10(w.page, `Open item PIN ${TAG}`, log);
    await pinOn(w.page, "[data-exception-pin]", "supervisor1");
    await w.page.getByRole("dialog").getByRole("button", { name: /^Add · UGX 45,000/ }).click();
    await expect(w.page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    await expect.poll(async () => ((await full(orderId)).items as Json[]).some((i) => /goat stew pot/i.test(nameOf(i) + JSON.stringify(i.metadata ?? {}))), { timeout: 15_000 }).toBe(true);
    // The open item is a line like any other: the waiter sends it to the kitchen.
    await w.page.getByRole("button", { name: /^Send/ }).first().click();
    await expect.poll(async () => ((await full(orderId)).items as Json[]).filter((i) => i.sentAt).length, { timeout: 15_000 }).toBe(4);
    // The cider was charged its happy-hour price, as its tile said.
    expect(Number(((await full(orderId)).items as Json[]).find((i) => nameOf(i) === "Dry apple cider")?.price ?? 0), "the cider's price").toBe(6000);

    // The lager's price, with a supervisor's PIN.
    await actions(w.page);
    await w.page.getByRole("dialog").getByRole("button", { name: /^Change a price/ }).click();
    await w.page.locator('[data-exception-pick="price"]').getByRole("button", { name: /House lager/ }).first().click();
    const pr = w.page.locator('[data-exception-step="price"]');
    await pr.getByLabel(/New price each/).fill("5000");
    await pr.getByLabel("Why").fill("Served warm");
    await w.page.getByRole("dialog").getByRole("button", { name: /^Next: the supervisor/ }).click();
    await pinOn(w.page, "[data-exception-pin]", "supervisor1");
    await shot11(w.page, `phase4-Price-change-${TAG}.png`);
    await rule10(w.page, `Price change ${TAG}`, log);
    await w.page.getByRole("dialog").getByRole("button", { name: /^Set UGX 5,000/ }).click();
    await expect(w.page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    await expect.poll(async () => Number(((await full(orderId)).items as Json[]).find((i) => nameOf(i) === "House lager")?.price ?? 0), { timeout: 15_000 }).toBe(5000);
    expect(await w.page.content(), "no PIN on the waiter's page").not.toContain(venuePerson("supervisor1").pin);

    // A second table with two seats: a lager for seat 1, a golden lager for seat 2.
    await w.page.goto("/waiter/floor");
    await openTable(w.page, "waiter", table2.id);
    await addFor(w.page, "House lager", "House lager", "1");
    await addFor(w.page, "Golden lager", "Golden lager", "2");
    await showLines(w.page);
    await expect(w.page.locator("[data-order-unsent]")).toContainText("Guest 2");
    await shot11(w.page, `phase4-Seats-${TAG}.png`);
    await rule10(w.page, `Seats ${TAG}`, log);
    // With the phone's order sheet open, its own Send is the one on top.
    if (await w.page.getByRole("dialog").count()) await w.page.getByRole("dialog").getByRole("button", { name: /^Send/ }).click();
    else await w.page.getByRole("button", { name: /^Send/ }).first().click();
    await expect.poll(async () => (await openOrders(table2.id)).length, { timeout: 15_000 }).toBe(1);
    const order2Id = (await openOrders(table2.id))[0].id as string;
    await expect.poll(async () => ((await full(order2Id)).items as Json[]).filter((i) => i.sentAt).length, { timeout: 15_000 }).toBe(2);
    await w.ctx.close();

    // 3. The supervisor: on the house, a staff meal, then split by seat.
    const s = await terminal(browser, WIDE);
    await pinSignIn(s.page, "supervisor1");
    await openTable(s.page, "supervisor", table.id);
    await actions(s.page);
    await s.page.getByRole("dialog").getByRole("button", { name: /^On the house or staff meal/ }).click();
    await s.page.locator('[data-exception-pick="give"]').getByRole("button", { name: /Light lager/ }).first().click();
    await s.page.locator('[data-exception-step="give"]').getByLabel("Why").fill("Birthday table");
    await shot11(s.page, `phase4-On-the-house-${TAG}.png`);
    await rule10(s.page, `On the house ${TAG}`, log);
    await s.page.getByRole("dialog").getByRole("button", { name: "Give it on the house" }).click();
    await expect(s.page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    await actions(s.page);
    await s.page.getByRole("dialog").getByRole("button", { name: /^On the house or staff meal/ }).click();
    await s.page.locator('[data-exception-pick="give"]').getByRole("button", { name: /goat stew pot/i }).first().click();
    const g = s.page.locator('[data-exception-step="give"]');
    await g.getByRole("button", { name: "Staff meal" }).click();
    await g.getByLabel("Why").fill("Double shift");
    await g.getByLabel(/For whom/).fill("Cook on the late shift");
    await shot11(s.page, `phase4-Staff-meal-${TAG}.png`);
    await rule10(s.page, `Staff meal ${TAG}`, log);
    await s.page.getByRole("dialog").getByRole("button", { name: "Record the staff meal" }).click();
    await expect(s.page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    // Split by seat, on the second table (an open item has no seat, so its table cannot split by seat).
    await s.page.goto("/supervisor/floor");
    await openTable(s.page, "supervisor", table2.id);
    await actions(s.page);
    await s.page.getByRole("dialog").getByRole("button", { name: /^Split bill/ }).click();
    await expect(s.page.getByRole("dialog")).toContainText("Guest 2");
    await shot11(s.page, `phase4-Split-by-seat-${TAG}.png`);
    await rule10(s.page, `Split by seat ${TAG}`, log);
    await s.page.getByRole("dialog").getByRole("button", { name: "Make 2 bills" }).click();
    await expect.poll(async () => (await openOrders(table2.id)).length, { timeout: 15_000 }).toBe(2);
    await s.ctx.close();
    const bills = await openOrders(table2.id);
    const seat2 = bills.find((b) => b.id !== order2Id)!;
    const seat2Full = await full(seat2.id);
    expect((seat2Full.items as Json[]).map(nameOf), "seat 2's bill").toEqual(["Golden lager"]);

    // 4. The manager, from her own floor (T10's, which mounts the same order screen): seat 2 walked out.
    const mg = await terminal(browser, WIDE);
    const mp = venuePerson("manager1");
    await mg.page.goto("/owner/sign-in");
    await mg.page.getByLabel("Email").fill(mp.email);
    await mg.page.getByLabel("Password").fill(mp.password);
    await mg.page.getByRole("button", { name: "Sign in", exact: true }).click();
    await mg.page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
    await mg.page.goto(`/manager/operations/floor?tableId=${table2.id}`);
    const chooser = mg.page.getByRole("button", { name: "Choose" });
    await expect(mg.page.locator("[data-order-screen]").first()).toBeVisible({ timeout: 15_000 });
    if (await chooser.count()) {
      await chooser.first().click();
      const money = `UGX ${Number(seat2Full.total).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
      await mg.page.getByRole("dialog").getByRole("button", { name: new RegExp(money.replace(/[.,]/g, "\\$&")) }).first().click();
    }
    await actions(mg.page);
    await mg.page.getByRole("dialog").getByRole("button", { name: /^Walk-out/ }).click();
    const wo = mg.page.locator('[data-exception-step="walkOut"]');
    await wo.getByLabel("Last seen").fill("About 21:40, by the door");
    await wo.getByLabel("Note").fill("Left during the power cut");
    await shot11(mg.page, `phase4-Walk-out-${TAG}.png`);
    await rule10(mg.page, `Walk-out ${TAG}`, log);
    await mg.page.getByRole("dialog").getByRole("button", { name: /walk-out · UGX/i }).click();
    await expect.poll(async () => (await full(seat2.id)).status, { timeout: 15_000 }).toBe("VOIDED");
    await mg.ctx.close();

    // 5. The cashier: a tip, mobile money pending, then cash; then the method was wrong; the drawer.
    const c = await terminal(browser, WIDE);
    await pinSignIn(c.page, "cashier1");
    await openTable(c.page, "cashier", table.id);
    await c.page.locator("[data-order-panel], [data-order-phone]").getByRole("button", { name: "Take payment" }).first().click();
    await expect(c.page.locator("[data-order-service-charge]")).toContainText("Includes service charge", { timeout: 15_000 });
    await c.page.locator("[data-order-tip]").getByRole("button", { name: "Add a tip" }).click();
    await c.page.locator("[data-order-tip]").getByLabel(/Tip, UGX/).fill("2000");
    await c.page.locator("[data-order-tip]").getByRole("button", { name: "Add the tip" }).click();
    await expect(c.page.locator("[data-order-tip]")).toContainText("Tip UGX 2,000 recorded");
    await shot11(c.page, `phase4-Tip-${TAG}.png`);
    await rule10(c.page, `Tip ${TAG}`, log);
    await c.page.getByRole("button", { name: /^Mobile money/ }).click();
    await c.page.getByRole("button", { name: /^No message yet: mark UGX/ }).click();
    await expect(c.page.locator("[data-order-pending]")).toBeVisible({ timeout: 15_000 });
    await shot11(c.page, `phase4-Pending-${TAG}.png`);
    await rule10(c.page, `Pending ${TAG}`, log);
    const pend = await api<Json>(await m(), "GET", `/pos/orders/${orderId}/payments`);
    const pendList: Json[] = Array.isArray(pend) ? pend : pend.payments ?? [];
    log.pending = pendList.map((p) => ({ method: p.method, status: p.status, amount: p.amount }));
    expect(pendList.some((p) => p.status === "PENDING" && p.method === "MOMO")).toBeTruthy();
    await c.page.locator("[data-order-pending]").getByRole("button", { name: /in cash$/ }).click();
    await expect(c.page.locator("[data-order-paid]")).toBeVisible({ timeout: 15_000 });
    await shot11(c.page, `phase4-Pending-to-cash-paid-${TAG}.png`);
    await expect.poll(async () => (await full(orderId)).status, { timeout: 15_000 }).toBe("CLOSED");
    const paid = await api<Json>(await m(), "GET", `/pos/orders/${orderId}/payments`);
    const paidList: Json[] = Array.isArray(paid) ? paid : paid.payments ?? [];
    log.paid = paidList.map((p) => ({ method: p.method, status: p.status, amount: p.amount }));
    expect(paidList.some((p) => p.method === "CASH" && p.status === "COMPLETED")).toBeTruthy();

    await c.page.goto(`/cashier/receipts?receiptId=${orderId}`);
    // On a phone a bill opens by tapping its row.
    if (PHONE) await c.page.getByRole("button", { name: new RegExp(`^Bill .* · ${table.label} `) }).first().click();
    await c.page.getByRole("button", { name: "Wrong method?" }).click();
    const cm = c.page.locator("[data-change-method]");
    // When the bill holds two payments (the tip is one), the sheet asks which first: the bill's own.
    const billPay = cm.getByRole("button", { name: /UGX 12,100/ });
    if (await billPay.count()) await billPay.first().click();
    await cm.getByRole("button", { name: "Mobile money", exact: true }).last().click();
    await cm.getByLabel("Why").fill("The message came after all");
    await c.page.getByRole("dialog").getByRole("button", { name: /^Change it to mobile money/ }).click();
    await expect(c.page.locator("[data-change-method-pin]")).toBeVisible({ timeout: 10_000 });
    await pinOn(c.page, "[data-change-method-pin]", "supervisor1");
    await shot11(c.page, `phase4-Wrong-method-PIN-${TAG}.png`);
    await rule10(c.page, `Wrong method PIN ${TAG}`, log);
    await c.page.getByRole("dialog").getByRole("button", { name: /^Change it to mobile money/ }).click();
    await expect(c.page.getByText(/The payment is now mobile money/)).toBeVisible({ timeout: 15_000 });

    await c.page.goto("/cashier/till");
    await c.page.getByRole("button", { name: "Open the drawer" }).first().click();
    await c.page.locator("[data-till-no-sale-sheet]").getByLabel("Why").fill("Change for the bar float");
    await shot11(c.page, `phase4-No-sale-${TAG}.png`);
    await rule10(c.page, `No sale ${TAG}`, log);
    await c.page.getByRole("dialog").getByRole("button", { name: "Open the drawer" }).click();
    await expect(c.page.getByText("The drawer was opened. The reason is saved.")).toBeVisible({ timeout: 15_000 });
    expect(await c.page.content(), "no PIN on the cashier's page").not.toContain(venuePerson("supervisor1").pin);
    await c.ctx.close();

    // 6. The Exceptions report, read as the manager.
    const rep = await api<Json>(await m(), "GET", "/report-book/exceptions");
    const rows: Json[] = rep.rows ?? [];
    // Each run's venue is fresh and no other spec makes these exceptions, so every row is this chain's.
    const mine = rows;
    const what = mine.map((r) => r.what);
    log.exceptions = mine.map((r) => ({ what: r.what, who: r.who, why: r.why ?? null, value: r.value ?? null }));
    for (const k of ["OPEN_ITEM_ADDED", "LINE_PRICE_CHANGED", "ON_THE_HOUSE", "STAFF_MEAL_GIVEN", "HAPPY_HOUR_PRICE", "TIP_RECORDED", "PAYMENT_METHOD_CHANGED", "ORDER_WALKED_OUT", "DRAWER_OPENED_NO_SALE", "ORDER_SPLIT_BY_GUEST"]) {
      expect([k, what.includes(k)], `${k} on the Exceptions report`).toEqual([k, true]);
    }
    expect(what.filter((x) => x === "PAYMENT_METHOD_CHANGED").length, "pending to cash, then cash to mobile money").toBeGreaterThanOrEqual(2);
    const why = (k: string) => mine.find((r) => r.what === k)?.why;
    expect(why("LINE_PRICE_CHANGED")).toBe("Served warm");
    expect(why("ON_THE_HOUSE")).toBe("Birthday table");
    expect(why("ORDER_WALKED_OUT")).toBe("Left without paying; last seen About 21:40, by the door; Left during the power cut");
    expect(why("DRAWER_OPENED_NO_SALE")).toBe("Change for the bar float");
    for (const r of mine) expect([r.what, typeof r.who], "each row names who").toEqual([r.what, "string"]);
    save11(`phase6-bends-${TAG}.json`, log);
  } finally {
    await api(await m(), "PATCH", "/settings", { serviceChargePct: "0", tipsAtPayment: false });
  }
});
