import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { api, as, BRANCH, itemByName, REPO, terminal, venuePerson } from "../t8/support";
import { castPerson } from "./cast";

/**
 * J1 phase 4: the screens J1 changed, captured at the sizes the section-6 cases do not cover, for the
 * fresh reader to score beside the drawings in reports/drawings/J1/. Each capture first checks the
 * screen shows what it is for. Nothing here prints a PIN, a password or a token.
 */
type Json = Record<string, any>;
const OUT = join(REPO, "reports", "proof", "J1", "screens");
mkdirSync(OUT, { recursive: true });
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1440, height: 900 };
const contexts: BrowserContext[] = [];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
}

async function office(browser: Browser, key: string, size: { width: number; height: number }) {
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

async function station(browser: Browser, key: string, size: { width: number; height: number }) {
  const t = await terminal(browser, size);
  contexts.push(t.ctx);
  await t.page.goto("/login");
  const quick = t.page.getByRole("button", { name: "Quick PIN" });
  if (await quick.count()) await quick.click();
  await t.page.locator('input[name="branchId"]').fill(BRANCH());
  for (const d of venuePerson(key).pin) await t.page.getByRole("button", { name: d, exact: true }).click();
  await t.page.getByRole("button", { name: /^enter$/i }).click();
  await t.page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 45_000 });
  return t.page;
}

/** A bill paid by mobile money with a refund waiting for its reference ([emulation] the network's success). */
async function waitingRefund() {
  const c = (await as("cashier1")).token;
  await api(c, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(c, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(c, "POST", "/tills/open", { tillCode: `J1S-${Date.now()}`, openingFloat: 100000 });
  const wt = (await as("waiter4")).token;
  await api(wt, "POST", "/shifts/open", {}, [200, 201, 409]);
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const table = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && /^T\d/.test(x.label))[0];
  const o = await api<Json>(wt, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
  await api(wt, "POST", `/pos/orders/${o.id}/items`, { menuItemId: (await itemByName("Chips")).id, quantity: 1 });
  await api(wt, "POST", `/pos/orders/${o.id}/send`, {});
  const full = await api<Json>(c, "GET", `/pos/orders/${o.id}`);
  const db = process.env.T8_DB_URL;
  if (!db) throw new Error("T8_DB_URL not set: run inside J1's stack");
  execFileSync("psql", [db, "-X", "-q", "-c", `insert into payment_intents (id, org_id, branch_id, order_id, provider, amount, requested_amount, confirmed_amount, status, created_at, updated_at) select gen_random_uuid(), o.org_id, o.branch_id, o.id, 'MTN', o.total, o.total, o.total, 'SUCCEEDED', now(), now() from orders o where o.id = '${o.id}'`]);
  await api(c, "POST", `/pos/orders/${o.id}/close`, { payments: [{ method: "MOMO", amount: String(full.total), transactionId: `J1S${Date.now().toString().slice(-8)}` }] });
  const pays = await api<Json>(c, "GET", `/pos/orders/${o.id}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  const pay = rows.find((x) => x.method === "MOMO");
  await api((await as("supervisor1")).token, "POST", `/pos/orders/${o.id}/refunds`, { paymentId: pay?.id, amount: String(full.total), reason: "Sent back cold" }, [200, 201]);
}

test.describe.configure({ mode: "default" });
test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

test("Owner's More with People, laptop and phone", async ({ browser }) => {
  for (const [size, tag] of [[LAPTOP, ""], [PHONE, "-Phone"]] as const) {
    const page = await office(browser, "owner1", size);
    await page.goto("/owner/more");
    await expect(page.getByText("Invite a manager or accountant").first()).toBeVisible({ timeout: 15_000 });
    await shot(page, `Owner-More-People${tag}`);
    // the row leads to a page the Owner may open
    await page.getByText("Staff", { exact: true }).first().click();
    await expect(page.getByText("This page belongs to another role")).toHaveCount(0, { timeout: 10_000 });
  }
});

test("Waste with Lost between stores, phone", async ({ browser }) => {
  const page = await office(browser, "manager1", PHONE);
  await page.goto("/manager/reports/waste");
  await expect(page.getByText("Lost between stores").first()).toBeVisible({ timeout: 20_000 });
  await shot(page, "Manager-Waste-Report-Lost-Phone");
});

test("Supervisor's Approvals with Money to send back, terminal and phone", async ({ browser }) => {
  test.setTimeout(180_000);
  await waitingRefund();
  for (const [size, tag] of [[{ width: 1280, height: 800 }, ""], [PHONE, "-Phone"]] as const) {
    const page = await station(browser, "supervisor1", size);
    await page.goto("/supervisor/approvals");
    await expect(page.locator("[data-money-to-send-back]")).toBeVisible({ timeout: 15_000 });
    await shot(page, `Supervisor-Approvals-Money-To-Send-Back${tag}`);
  }
});

test("Staff, a new person's PIN hand-over, phone", async ({ browser }) => {
  const m = (await as("manager1")).token;
  const who = castPerson();
  const made = await api<Json>(m, "POST", "/hr/frontline-staff/onboard", { firstName: who.first, lastName: who.last, phone: `+256700000${who.digits}`, roleName: "Waiter", issueQuickPin: true, employee: { hireDate: new Date().toISOString().slice(0, 10), employmentType: "CASUAL" } }, [200, 201]);
  const page = await office(browser, "manager1", PHONE);
  await page.goto(`/manager/staff/directory/${made.employee?.id ?? made.id}`);
  await page.getByRole("button", { name: /(a PIN reset|choose a PIN)$/ }).first().click();
  await expect(page.locator("[data-pin-handover]").first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "Staff-Pin-Handover-Phone");
});
