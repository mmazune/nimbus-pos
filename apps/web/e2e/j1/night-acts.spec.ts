import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { api, as, BRANCH, itemByName, REPO, terminal, venuePerson } from "../t8/support";
import { castPerson } from "./cast";

/**
 * J1 phase 4: the three acts added to "A whole night at Tapas Downtown" (T14's whole-night.spec runs
 * the night; these run beside it on the same venue, each driven as the real person):
 *   A. before the doors open, a new cashier is let in on the till and signs in with the PIN they chose;
 *   B. a mobile-money refund waits for the network's reference; a second one was never sent;
 *   C. a mobile-money payment that never arrives is stopped by the manager, and the bill is paid in cash.
 * Nothing here prints a PIN, a password or a token: the new cashier's PIN is made here, typed once
 * on the screen and never written down.
 */
type Json = Record<string, any>;
const PROOF = join(REPO, "reports", "proof", "J1", "night");
mkdirSync(PROOF, { recursive: true });
const LAPTOP = { width: 1440, height: 900 };
const TERMINAL = { width: 1280, height: 800 };
const log: Record<string, unknown> = {};
const contexts: BrowserContext[] = [];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(PROOF, `${name}.png`) });
}

async function office(browser: Browser, key: string) {
  const ctx = await browser.newContext({ viewport: LAPTOP, timezoneId: "Africa/Kampala" });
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

/** Sign in on a terminal with a PIN typed on its keys (the venue's own, or one chosen tonight). */
async function pinIn(page: Page, pin: string) {
  await page.goto("/login");
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* storage blocked */
    }
  });
  await page.goto("/login");
  const quick = page.getByRole("button", { name: "Quick PIN" });
  if (await quick.count()) await quick.click();
  await page.locator('input[name="branchId"]').fill(BRANCH());
  for (const d of pin) await page.getByRole("button", { name: d, exact: true }).click();
  await page.getByRole("button", { name: /^enter$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 45_000 });
}

async function station(browser: Browser, key: string) {
  const t = await terminal(browser, TERMINAL);
  contexts.push(t.ctx);
  await pinIn(t.page, venuePerson(key).pin);
  return t.page;
}

/** Six numbers with no run and no repeat of one digit, made now and never written down. */
function chosenPin(): string {
  for (;;) {
    const p = Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join("");
    const steps = new Set(p.split("").slice(1).map((d, i) => Number(d) - Number(p[i])));
    if (new Set(p).size >= 4 && !(steps.size === 1)) return p;
  }
}

const used = new Set<string>();
async function freeTable(): Promise<{ id: string; label: string }> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && !used.has(x.id) && /^[MT]\d/.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free table");
  used.add(t.id);
  return t;
}

async function sentOrder(waiter: string, items: Array<[string, number]>) {
  const wt = (await as(waiter)).token;
  await api(wt, "POST", "/shifts/open", {}, [200, 201, 409]);
  const table = await freeTable();
  const o = await api<Json>(wt, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  for (const [name, quantity] of items) await api(wt, "POST", `/pos/orders/${o.id}/items`, { menuItemId: (await itemByName(name)).id, quantity });
  await api(wt, "POST", `/pos/orders/${o.id}/send`, {});
  return { table, orderId: o.id as string };
}

async function ensureTill(key: string) {
  const c = (await as(key)).token;
  await api(c, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(c, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(c, "POST", "/tills/open", { tillCode: `J1N-${Date.now()}`, openingFloat: 100000 });
}

/** A bill paid in full by mobile money: [emulation] the network's success is written as the provider leaves it. */
async function paidByMomo(waiter: string) {
  await ensureTill("cashier1");
  const { orderId, table } = await sentOrder(waiter, [["Chips", 1]]);
  const c = (await as("cashier1")).token;
  const o = await api<Json>(c, "GET", `/pos/orders/${orderId}`);
  const total = String(o.total);
  const db = process.env.T8_DB_URL;
  if (!db) throw new Error("T8_DB_URL not set: run inside J1's stack");
  execFileSync("psql", [db, "-X", "-q", "-c", `insert into payment_intents (id, org_id, branch_id, order_id, provider, amount, requested_amount, confirmed_amount, status, created_at, updated_at) select gen_random_uuid(), o.org_id, o.branch_id, o.id, 'MTN', o.total, o.total, o.total, 'SUCCEEDED', now(), now() from orders o where o.id = '${orderId}'`]);
  await api(c, "POST", `/pos/orders/${orderId}/close`, { payments: [{ method: "MOMO", amount: total, transactionId: `J1N${Date.now().toString().slice(-8)}` }] });
  const pays = await api<Json>(c, "GET", `/pos/orders/${orderId}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  const p = rows.find((x) => x.method === "MOMO" && x.status === "COMPLETED");
  if (!p) throw new Error("no completed MOMO payment");
  return { orderId, paymentId: p.id as string, total, table };
}

/** From the paid bill on the floor, the supervisor asks for a mobile-money refund of it all, with no reference yet (T6, D23). */
async function askRefund(page: Page, bill: { orderId: string; total: string }, why: string) {
  await page.goto(`/supervisor/floor?orderId=${bill.orderId}`);
  await page.locator("[data-order-closed]").getByRole("button", { name: "Refund" }).click();
  const sheet = page.getByRole("dialog", { name: /^Refund · bill / });
  await sheet.getByLabel("Amount, UGX").fill(String(Math.round(Number(bill.total))));
  await sheet.getByLabel("Why").fill(why);
  await expect(sheet.getByLabel("Network reference")).toBeVisible();
  await sheet.getByRole("button", { name: "Ask for the refund" }).click();
  await expect(page.getByText(/Money to send back, in Approvals/).first()).toBeVisible({ timeout: 15_000 });
}

async function refundsOf(orderId: string): Promise<Json[]> {
  const r = await api<Json>((await as("cashier1")).token, "GET", `/pos/orders/${orderId}/refunds`);
  return Array.isArray(r) ? r : r.data ?? [];
}

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  writeFileSync(join(PROOF, "acts-run.json"), JSON.stringify(log, null, 2));
  for (const c of contexts) await c.close().catch(() => undefined);
});

test("act A — before the doors open: a new cashier is let in on the till and signs in with the PIN they chose", async ({ browser }) => {
  test.setTimeout(240_000);
  const m = (await as("manager1")).token;
  const who = castPerson();
  const made = await api<Json>(m, "POST", "/hr/frontline-staff/onboard", { firstName: who.first, lastName: who.last, phone: `+256700000${who.digits}`, roleName: "Cashier", issueQuickPin: true, employee: { hireDate: new Date().toISOString().slice(0, 10), employmentType: "CASUAL" } }, [200, 201]);
  const id = (made.employee?.id ?? made.id) as string;
  const page = await office(browser, "manager1");
  await page.goto(`/manager/staff/directory/${id}`);
  // The PIN step made when she was added is opened by the manager's tap (its code is never shown).
  await page.getByRole("button", { name: /(a PIN reset|choose a PIN)$/ }).first().click();
  const card = page.locator("[data-pin-handover]").first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  expect(await page.locator("body").innerText(), "no code on the manager's screen").not.toMatch(/pst_|setupToken/);
  await shot(page, "A1-Staff-Pin-Handover");
  await card.getByRole("button", { name: "Open on this till" }).click();
  // The screen is handed to the new cashier: she types her own six numbers twice; the manager never sees them.
  const pin = chosenPin();
  await expect(page.locator("[data-pin-set='first']")).toBeVisible({ timeout: 15_000 });
  for (const d of pin) await page.locator("[data-pin-set='first']").getByRole("button", { name: d, exact: true }).click();
  await expect(page.locator("[data-pin-set='again']")).toBeVisible({ timeout: 10_000 });
  for (const d of pin) await page.locator("[data-pin-set='again']").getByRole("button", { name: d, exact: true }).click();
  await expect(page.locator("[data-pin-done]")).toBeVisible({ timeout: 15_000 });
  await shot(page, "A2-Pin-Chosen");
  // [emulation] on the till: she signs in with it and lands on the cashier's screens.
  const t = await terminal(browser, TERMINAL);
  contexts.push(t.ctx);
  await pinIn(t.page, pin);
  expect(new URL(t.page.url()).pathname, "a cashier's screen").toMatch(/^\/cashier/);
  await shot(t.page, "A3-New-Cashier-Signed-In");
  log.actA = { onboarded: true, pinChosenOnTill: true, signedInAs: "cashier" };
});

test("act B — a mobile-money refund waits for the network's reference; another one was never sent", async ({ browser }) => {
  test.setTimeout(300_000);
  const sent = await paidByMomo("waiter1");
  const lost = await paidByMomo("waiter2");
  const page = await station(browser, "supervisor1");
  const money = page.locator("[data-money-to-send-back]");
  await askRefund(page, sent, "Charged twice by the network");
  await askRefund(page, lost, "The guest asked for it back");
  await page.goto("/supervisor/approvals");
  await expect(money).toBeVisible({ timeout: 15_000 });
  const first = money.locator("[data-awaiting-refund]").filter({ hasText: "Charged twice by the network" });
  const second = money.locator("[data-awaiting-refund]").filter({ hasText: "The guest asked for it back" });
  await expect(first).toHaveCount(1, { timeout: 15_000 });
  await expect(second).toHaveCount(1);
  await shot(page, "B1-Money-To-Send-Back");
  // [live] nothing went back yet: both wait, none is counted as given back
  expect((await refundsOf(sent.orderId)).map((r) => r.status)).toEqual(["PENDING"]);
  // the first is sent from the venue's phone: the reference is typed, and it is done
  await first.getByLabel("Network reference").fill(`MP${Date.now().toString().slice(-8)}`);
  await first.getByRole("button", { name: "Save the reference" }).click();
  await expect(first).toHaveCount(0, { timeout: 15_000 });
  expect((await refundsOf(sent.orderId)).map((r) => r.status)).toEqual(["COMPLETED"]);
  // the second was never sent (the guest left): it comes off the list with the reason
  await second.getByRole("button", { name: "It was not sent" }).click();
  await second.getByLabel("Why it was not sent").fill("The guest left before it was sent");
  await shot(page, "B2-Not-Sent");
  await second.getByRole("button", { name: "Take it off the list" }).click();
  await expect(second).toHaveCount(0, { timeout: 15_000 });
  expect((await refundsOf(lost.orderId)).map((r) => r.status)).toEqual(["DECLINED"]);
  const pays = await api<Json>((await as("cashier1")).token, "GET", `/pos/orders/${lost.orderId}/payments`);
  const prow: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  expect(prow.find((p) => p.id === lost.paymentId)?.status, "nothing went back: the payment stands").toBe("COMPLETED");
  await shot(page, "B3-List-Clear");
  log.actB = { sent: "COMPLETED", notSent: "DECLINED" };
});

test("act C — a mobile-money payment never arrives; the manager stops waiting, and the bill is paid in cash", async ({ browser }) => {
  test.setTimeout(240_000);
  await ensureTill("cashier1");
  const { orderId, table } = await sentOrder("waiter3", [["Chips", 1]]);
  const c = (await as("cashier1")).token;
  const o = await api<Json>(c, "GET", `/pos/orders/${orderId}`);
  await api(c, "POST", `/pos/orders/${orderId}/payments/pending`, { amount: String(o.total) });
  const page = await office(browser, "manager1");
  await page.goto(`/manager/operations/floor?tableId=${table.id}`);
  await expect(page.locator("[data-order-screen]").first()).toBeVisible({ timeout: 15_000 });
  await page.locator("[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
  await expect(page.getByText(/Pending/).first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "C1-Waiting");
  await page.getByRole("button", { name: "Stop waiting for this payment" }).click();
  const box = page.locator("[data-order-stop-waiting]");
  await box.getByLabel("Why stop waiting").fill("The guest's phone has no balance");
  await box.getByRole("button", { name: /^Stop waiting for UGX/ }).click();
  await expect(box).toHaveCount(0, { timeout: 15_000 });
  await shot(page, "C2-Stopped");
  const pays = await api<Json>(c, "GET", `/pos/orders/${orderId}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  expect(rows.some((p) => p.status === "PENDING"), "nothing waits any more").toBe(false);
  // [live] the bill stays open and is paid another way
  await api(c, "POST", `/pos/orders/${orderId}/close`, { payments: [{ method: "CASH", amount: String(o.total) }] });
  const closed = await api<Json>(c, "GET", `/pos/orders/${orderId}`);
  expect(closed.status).toBe("CLOSED");
  log.actC = { stoppedBy: "manager", payments: rows.map((p) => ({ method: p.method, status: p.status })), closed: closed.status };
});
