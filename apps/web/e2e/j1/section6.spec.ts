import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { REFUSAL_WORDS, refusalSentence } from "../../src/lib/api/refusals";
import { ApiError } from "../../src/lib/api/client";
import { api, apiRaw, as, BRANCH, itemByName, openTable, pinSignIn, REPO, terminal, venuePerson } from "../t8/support";

/**
 * J1 phase 2: the 14 lines of T15's report section 6, each driven on the demo venue (Tapas
 * Downtown) as the real person, against this branch's API (:4400) and web build (:3400).
 * Screenshots go to reports/proof/J1/section6/. Nothing here prints a token, a PIN or a password;
 * the passwords chosen on the till are made here, used once and never written down.
 */
type Json = Record<string, any>;
const PROOF = join(REPO, "reports", "proof", "J1", "section6");
mkdirSync(PROOF, { recursive: true });
const LAPTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const log: Record<string, unknown> = {};
const contexts: BrowserContext[] = [];
const fresh = () => `J1-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
/** A password chosen on the till: made now, never printed. */
const newPassword = () => `Till-${Math.random().toString(36).slice(2, 10)}#9`;

async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(PROOF, `${name}.png`) });
}

/** No token, setup code or delivery preview anywhere on the page or in its address. */
async function noToken(page: Page) {
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/pst_|inv_[A-Za-z0-9]{8,}|invitationToken|setupToken|_devOnlyDeliveryPreview|tempPassword/);
  expect(page.url()).not.toMatch(/pst_|token=/);
}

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

async function station(browser: Browser, key: string, size = LAPTOP) {
  const t = await terminal(browser, size);
  contexts.push(t.ctx);
  await pinSignIn(t.page, key);
  return t.page;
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

/** An order with sent lines on a free table, made through the API as the waiter. */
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
  if (!active?.id) await api(c, "POST", "/tills/open", { tillCode: `J1-${Date.now()}`, openingFloat: 100000 });
}

/** A bill paid in full by mobile money (an intent the network confirmed, then the close). */
async function paidByMomo(): Promise<{ orderId: string; paymentId: string; total: string; table: { id: string; label: string } }> {
  await ensureTill("cashier1");
  const { orderId, table } = await sentOrder("waiter1", [["Chips", 1]]);
  const c = (await as("cashier1")).token;
  const o = await api<Json>(c, "GET", `/pos/orders/${orderId}`);
  const total = String(o.total);
  // [emulation] the network's success, written as the provider leaves it (no MoMo sandbox here)
  const db = process.env.T8_DB_URL;
  if (!db) throw new Error("T8_DB_URL not set: run inside J1's stack");
  execFileSync("psql", [db, "-X", "-q", "-c", `insert into payment_intents (id, org_id, branch_id, order_id, provider, amount, requested_amount, confirmed_amount, status, created_at, updated_at) select gen_random_uuid(), o.org_id, o.branch_id, o.id, 'MTN', o.total, o.total, o.total, 'SUCCEEDED', now(), now() from orders o where o.id = '${orderId}'`]);
  await api(c, "POST", `/pos/orders/${orderId}/close`, { payments: [{ method: "MOMO", amount: total, transactionId: `J1MM${Date.now().toString().slice(-8)}` }] });
  const pays = await api<Json>(c, "GET", `/pos/orders/${orderId}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  const p = rows.find((x) => x.method === "MOMO" && x.status === "COMPLETED");
  if (!p) throw new Error("no completed MOMO payment");
  return { orderId, paymentId: p.id, total, table };
}

async function employeeByEmail(email: string): Promise<Json> {
  const m = (await as("manager1")).token;
  const r = await api<Json>(m, "GET", "/hr/employees?take=200");
  const rows: Json[] = Array.isArray(r) ? r : r.data ?? r.items ?? [];
  const e = rows.find((x) => (x.email ?? x.user?.email) === email);
  if (!e) throw new Error(`no employee ${email}`);
  return e;
}

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  writeFileSync(join(PROOF, "section6-run.json"), JSON.stringify(log, null, 2));
  for (const c of contexts) await c.close().catch(() => undefined);
});

test("line 1: an invitation is opened on this till (no token box); one for an accountant is the Owner's to open", async ({ browser }) => {
  test.setTimeout(240_000);
  for (const size of [LAPTOP, PHONE]) {
    const tag = size.width < 640 ? "-Phone" : "";
    const page = await office(browser, "manager1", size);
    await page.goto("/manager/staff/invitations");
    await noToken(page);
    const email = `${fresh().toLowerCase()}@demo.local`;
    await page.getByRole("button", { name: "Invite someone" }).first().click();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Manager", exact: true }).click();
    await page.getByLabel("First name").fill("Grace");
    await page.getByRole("button", { name: "Invite as manager" }).click();
    await expect(page.getByText(email).first()).toBeVisible({ timeout: 15_000 });
    await noToken(page);
    await shot(page, `Manager-Invitations${tag}`);
    await page.getByText(email).first().click();
    await page.getByRole("button", { name: "Open on this till" }).click();
    const step = page.locator("[data-till-password='invitation']");
    await expect(step).toBeVisible();
    await shot(page, `Till-Password${tag}`);
    const pw = newPassword();
    await step.getByLabel("Password", { exact: true }).fill(pw);
    await step.getByLabel("Type it again").fill(pw);
    await step.getByRole("button", { name: "Save my password" }).click();
    await expect(page.locator("[data-till-password-done]")).toBeVisible({ timeout: 15_000 });
    await noToken(page);
    // [live] the person signs in with the password they chose
    const login = await apiRaw(null, "POST", "/auth/login", { email, password: pw });
    expect(login.status, "the invited manager signs in").toBe(201);
    await page.getByRole("button", { name: "Give the screen back" }).click();
    // An accountant holds a right the manager does not (pay records): the Owner opens it.
    const acc = `${fresh().toLowerCase()}@demo.local`;
    await page.getByRole("button", { name: "Invite someone" }).first().click();
    await page.getByLabel("Email").fill(acc);
    await page.getByRole("button", { name: "Accountant", exact: true }).click();
    await page.getByRole("button", { name: "Invite as accountant" }).click();
    await expect(page.getByText(acc).first()).toBeVisible({ timeout: 15_000 });
    await page.getByText(acc).first().click();
    await page.getByRole("button", { name: "Open on this till" }).click();
    const step2 = page.locator("[data-till-password='invitation']");
    const pw2 = newPassword();
    await step2.getByLabel("Password", { exact: true }).fill(pw2);
    await step2.getByLabel("Type it again").fill(pw2);
    await step2.getByRole("button", { name: "Save my password" }).click();
    await expect(page.locator("[data-till-password-refused='TARGET_HOLDS_MORE_RIGHTS']")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("The Owner opens this one").first()).toBeVisible();
    await shot(page, `Till-Password-Refused${tag}`);
    expect((await apiRaw(null, "POST", "/auth/login", { email: acc, password: pw2 })).status, "nothing was saved").not.toBe(201);
    log[`line1${tag}`] = { managerSignedIn: login.status, accountantRefused: true };
  }
});

test("line 2: a password reset is started, then finished on this till; without a reset waiting the till says start one first", async ({ browser }) => {
  test.setTimeout(240_000);
  const target = venuePerson("manager2");
  const emp = await employeeByEmail(target.email);
  const page = await office(browser, "manager1");
  // NO_LIVE_RESET: the screen is made to believe a reset waits (the API holds none), and the till refuses.
  await page.route(`**/api/hr/employees/${emp.id}/credential-reset`, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ pending: true, expiresAt: new Date(Date.now() + 3600_000).toISOString() }) });
    return route.continue();
  });
  await page.goto(`/manager/staff/directory/${emp.id}`);
  await page.getByRole("button", { name: "Finish on this till" }).click();
  const step = page.locator("[data-till-password='reset']");
  const pw0 = newPassword();
  await step.getByLabel("Password", { exact: true }).fill(pw0);
  await step.getByLabel("Type it again").fill(pw0);
  await step.getByRole("button", { name: "Save my password" }).click();
  await expect(page.locator("[data-till-password-refused='NO_LIVE_RESET']")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Start a reset first").first()).toBeVisible();
  await shot(page, "Staff-Reset-Refused");
  await page.unroute(`**/api/hr/employees/${emp.id}/credential-reset`);
  await page.getByRole("button", { name: "Back to the person" }).click();
  // The real path: start the reset, then finish it on this till.
  await page.reload();
  await page.getByRole("button", { name: "Start a password reset" }).click();
  await expect(page.getByRole("button", { name: "Finish on this till" })).toBeVisible({ timeout: 15_000 });
  await noToken(page);
  await page.getByRole("button", { name: "Finish on this till" }).click();
  const pw = newPassword();
  await step.getByLabel("Password", { exact: true }).fill(pw);
  await step.getByLabel("Type it again").fill(pw);
  await step.getByRole("button", { name: "Save my password" }).click();
  await expect(page.locator("[data-till-password-done]")).toBeVisible({ timeout: 15_000 });
  await shot(page, "Staff-Reset-Done");
  expect((await apiRaw(null, "POST", "/auth/login", { email: target.email, password: pw })).status).toBe(201);
  // Put manager2's password back as the venue gave it, so other suites still sign in.
  const m1 = (await as("manager1")).token;
  await api(m1, "POST", `/hr/employees/${emp.id}/credential-reset`, {});
  await api(m1, "POST", `/hr/employees/${emp.id}/credential-reset/complete-on-till`, { newPassword: target.password });
  expect((await apiRaw(null, "POST", "/auth/login", { email: target.email, password: target.password })).status).toBe(201);
  log.line2 = { refused: "NO_LIVE_RESET", reset: "done", restored: true };
});

test("line 2 (frontline): a new waiter's PIN step opens on this till; no code on the screen", async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await office(browser, "manager1");
  const m = (await as("manager1")).token;
  const made = await api<Json>(m, "POST", "/hr/employees/onboard", { firstName: "Amani", lastName: `J${Date.now().toString().slice(-5)}`, roleName: "Waiter", jobRole: "WAITER" }, [200, 201]);
  const id = made.employee?.id ?? made.id;
  await page.goto(`/manager/staff/directory/${id}`);
  await page.getByRole("button", { name: /a PIN reset$/ }).first().click().catch(() => undefined);
  const card = page.locator("[data-pin-handover]").first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  await noToken(page);
  await shot(page, "Staff-Pin-Handover");
  await card.getByRole("button", { name: "Open on this till" }).click();
  await expect(page.locator("[data-pin-set='first']")).toBeVisible({ timeout: 15_000 });
  await noToken(page);
  log.line2frontline = { handedOver: true };
});

test("line 3: forgot password shows the plain message and 'Ask your manager at the till'", async ({ browser }) => {
  for (const size of [LAPTOP, PHONE]) {
    const tag = size.width < 640 ? "-Phone" : "";
    const ctx = await browser.newContext({ viewport: size, timezoneId: "Africa/Kampala" });
    contexts.push(ctx);
    const page = await ctx.newPage();
    await page.goto("/owner/sign-in");
    await page.getByRole("button", { name: "Forgot your password?" }).click();
    await expect(page.locator("[data-forgot-password]")).toBeVisible();
    await page.getByLabel("Email").fill(venuePerson("manager2").email);
    await page.getByRole("button", { name: /^Send|^Ask/ }).first().click();
    await expect(page.locator("[data-forgot-asked]")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Ask your manager at the till")).toBeVisible();
    await noToken(page);
    await shot(page, `Forgot-Password${tag}`);
  }
});

test("line 4: a mobile-money refund asks for the network's reference; without it, it waits in Money to send back until the reference is typed", async ({ browser }) => {
  test.setTimeout(240_000);
  const a = await paidByMomo();
  const page = await station(browser, "supervisor1");
  await page.goto("/cashier/receipts");
  const money = page.locator("[data-money-to-send-back]");
  // the refund, made on the bill without a reference
  await page.getByLabel("Find a bill").fill(a.table.label);
  await page.getByText(new RegExp(a.table.label)).first().click();
  await page.getByRole("button", { name: /^Refund/ }).first().click();
  await page.getByLabel("Amount, UGX").fill(String(Math.round(Number(a.total))));
  await page.getByLabel("Why").fill("Wrong number dialled");
  await expect(page.getByLabel("Network reference")).toBeVisible();
  await shot(page, "Refund-Momo-Reference");
  await page.getByRole("button", { name: "Ask for the refund" }).click();
  await expect(page.getByText(/Money to send back/).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^Done|^Close/ }).first().click().catch(() => undefined);
  await expect(money).toBeVisible({ timeout: 15_000 });
  const row = money.locator("[data-awaiting-refund]").first();
  await expect(row).toBeVisible();
  await shot(page, "Money-To-Send-Back");
  // [live] nothing went back yet
  const pending = await api<Json[]>((await as("supervisor1")).token, "GET", "/pos/refunds/awaiting-reference");
  expect(pending.length).toBeGreaterThan(0);
  await row.getByLabel("Network reference").fill(`MP${Date.now().toString().slice(-8)}`);
  await row.getByRole("button", { name: "Save the reference" }).click();
  await expect(money.locator("[data-awaiting-refund]")).toHaveCount(0, { timeout: 15_000 });
  const after = await api<Json[]>((await as("supervisor1")).token, "GET", `/pos/orders/${a.orderId}/refunds`);
  const rows: Json[] = Array.isArray(after) ? after : (after as Json).data ?? [];
  expect(rows.map((r) => r.status)).toContain("COMPLETED");
  log.line4 = { refunds: rows.map((r) => r.status) };
});

test("line 10: a pending payment gets 'Stop waiting for this payment', with a reason", async ({ browser }) => {
  test.setTimeout(240_000);
  await ensureTill("cashier1");
  const { orderId, table } = await sentOrder("waiter2", [["Chips", 1]]);
  const o = await api<Json>((await as("cashier1")).token, "GET", `/pos/orders/${orderId}`);
  await api((await as("cashier1")).token, "POST", `/pos/orders/${orderId}/payments/pending`, { amount: String(o.total) });
  const page = await station(browser, "supervisor1");
  await openTable(page, "supervisor", table.id);
  await page.locator("[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
  await expect(page.getByText(/Pending/).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Stop waiting for this payment" }).click();
  const box = page.locator("[data-order-stop-waiting]");
  await box.getByLabel("Why stop waiting").fill("The guest's phone never paid");
  await shot(page, "Pay-Stop-Waiting");
  await box.getByRole("button", { name: /^Stop waiting for UGX/ }).click();
  await expect(box).toHaveCount(0, { timeout: 15_000 });
  const pays = await api<Json>((await as("supervisor1")).token, "GET", `/pos/orders/${orderId}/payments`);
  const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
  expect(rows.some((p) => p.status === "PENDING")).toBe(false);
  log.line10 = rows.map((p) => ({ method: p.method, status: p.status }));
});

test("line 8: what a screen offers follows /api/auth/me for the branch in use (X-Branch-Id)", async ({ browser }) => {
  test.setTimeout(240_000);
  const bill = await paidByMomo();
  const refundOn = async (page: Page) => {
    await page.goto("/cashier/receipts");
    await page.getByLabel("Find a bill").fill(bill.table.label);
    await page.getByText(new RegExp(bill.table.label)).first().click();
    await page.waitForTimeout(800);
    return page.getByRole("button", { name: /^Refund/ }).count();
  };
  // control: the supervisor's rights in this branch hold the refund
  const a = await station(browser, "supervisor1");
  expect(await refundOn(a), "Refund offered with the right").toBeGreaterThan(0);
  // the branch's answer without the refund right: the screen no longer offers it
  const t = await terminal(browser, LAPTOP);
  contexts.push(t.ctx);
  const asked: string[] = [];
  await t.page.route("**/api/auth/me", async (route) => {
    const branch = route.request().headers()["x-branch-id"] ?? "";
    asked.push(branch);
    const res = await route.fetch();
    const body = await res.json();
    if (branch) body.permissions = (body.permissions ?? []).filter((p: string) => p !== "pos:refund:create");
    await route.fulfill({ response: res, json: body });
  });
  await pinSignIn(t.page, "supervisor1");
  expect(await refundOn(t.page), "no Refund once the branch's rights lack it").toBe(0);
  await expect(t.page.locator("[data-money-to-send-back]")).toHaveCount(0);
  expect(asked.filter(Boolean), "asked with the branch in use").toContain(BRANCH());
  await shot(t.page, "Rights-By-Branch");
  log.line8 = { asked: asked.length, withBranch: asked.filter(Boolean).length };
});

test("lines 5 and 6: Sales by waiter shows given back and kept; Waste shows what was lost between stores", async ({ browser }) => {
  const page = await office(browser, "manager1");
  await page.goto("/manager/reports/sales-by-waiter");
  await expect(page.getByText("Given back").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Kept/).first()).toBeVisible();
  await shot(page, "Report-Sales-By-Waiter");
  await page.goto("/manager/reports/waste");
  await expect(page.getByText("Lost between stores").first()).toBeVisible({ timeout: 20_000 });
  await shot(page, "Report-Waste");
});

test("line 7: a receipt prints its refunds and what was kept", async () => {
  const a = await paidByMomo();
  const sup = (await as("supervisor1")).token;
  await api(sup, "POST", `/pos/orders/${a.orderId}/refunds`, { paymentId: a.paymentId, amount: "1000", reason: "Short pour", reference: `MP${Date.now().toString().slice(-8)}` });
  const r = await fetch(`${process.env.PW_API_URL}/api/print/receipts/${a.orderId}?format=html`, { headers: { authorization: `Bearer ${sup}`, "x-branch-id": BRANCH() } });
  const html = await r.text();
  expect(html).toContain("Refunded");
  expect(html).toContain("Kept after refunds");
});

test("lines 9, 11 to 14: the seven codes are said in plain words on a screen, never as the code", async ({ browser }) => {
  test.setTimeout(240_000);
  const codes = ["INTENT_ABOVE_BALANCE", "MOMO_REFERENCE_USED", "ITEM_ON_OPEN_COUNT", "PO_ALREADY_RECEIVED", "ANSWER_THE_REQUEST", "JOB_TAKEN_BY_ANOTHER", "IDEMPOTENCY_OUTCOME_UNKNOWN", "PAYMENT_NOT_PENDING"];
  // [code] the one function every screen says a refusal with (errorWords, boError, the pay pane, the till step)
  for (const code of codes) {
    const said = refusalSentence(new ApiError({ status: 409, code: code as never, message: code, details: { code } }));
    expect(said, code).toBe(REFUSAL_WORDS[code]);
    expect(said, code).not.toMatch(/[A-Z]{2,}_[A-Z]/);
  }
  // [emulation] on a real screen: the server's answer to "Stop waiting" is each code in turn, and
  // the pay pane says its sentence, never the code. Nothing is written (the answer is made here).
  await ensureTill("cashier1");
  const { orderId, table } = await sentOrder("waiter3", [["Chips", 1]]);
  const o = await api<Json>((await as("cashier1")).token, "GET", `/pos/orders/${orderId}`);
  await api((await as("cashier1")).token, "POST", `/pos/orders/${orderId}/payments/pending`, { amount: String(o.total) });
  const page = await station(browser, "supervisor1");
  let answer = codes[0];
  await page.route("**/api/payments/*/cancel-pending", (route) =>
    route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ statusCode: 409, code: answer, message: answer }) }),
  );
  await openTable(page, "supervisor", table.id);
  await page.locator("[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
  const shown: Record<string, boolean> = {};
  for (const code of codes) {
    answer = code;
    if (!(await page.locator("[data-order-stop-waiting]").count())) await page.getByRole("button", { name: "Stop waiting for this payment" }).click();
    const box = page.locator("[data-order-stop-waiting]");
    await box.getByLabel("Why stop waiting").fill(`Words for ${code.toLowerCase().replace(/_/g, " ")}`);
    await box.getByRole("button", { name: /^Stop waiting for UGX/ }).click();
    await expect(page.getByText(REFUSAL_WORDS[code]).first()).toBeVisible({ timeout: 10_000 });
    expect(await page.locator("body").innerText(), code).not.toContain(code);
    shown[code] = true;
  }
  await shot(page, "Pay-Refusal-Words");
  log.words = shown;
});

test("the token search: apps/web/src names no invitation token, no delivery preview; setupToken only as the PIN path's own field", async () => {
  const out = execFileSync("grep", ["-rnE", "invitationToken|setupToken|_devOnlyDeliveryPreview", join(REPO, "apps", "web", "src")], { encoding: "utf8" }).trim();
  const hits = out.split("\n").filter(Boolean);
  expect(hits.filter((h) => /invitationToken|_devOnlyDeliveryPreview/.test(h))).toEqual([]);
  // D6: what remains is the PIN path's request field and its answer type (T15 D11), never shown.
  for (const h of hits) expect(h).toMatch(/SetPinScreen\.tsx|StaffScreen\.tsx|staff-api\.ts|staff-context\.ts|types\.ts/);
  writeFileSync(join(PROOF, "token-search.txt"), `${out}\n`);
});
