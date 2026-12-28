import { expect, test, type Browser, type Page } from "@playwright/test";

import { api, as, pinSignIn, recordApi, terminal, venuePerson } from "../t8/support";

/**
 * K3 part 4, the fresh reader: twenty rows of design/screens/INVENTORY.md, each pressed as its person on
 * the demo venue. Each test logs one "READER <n>" line of what it saw (paths with ids as ":", no PIN,
 * password or token) and asserts what the row says. The picks are in reports/K3/reader-check.md.
 */
type Json = Record<string, any>;
type Call = { method: string; path: string; status: number };

const ID = /[a-z0-9]{20,}/gi;
const bare = (p: string) => p.split("?")[0].replace(ID, ":");
const saw = (calls: Call[], method: string, path: string) => {
  const rx = new RegExp(`^${path.replace(/:/g, "[^/]+")}$`);
  return calls.some((c) => c.method === method && rx.test(c.path.split("?")[0]));
};
const summary = (calls: Call[]) => [...new Set(calls.filter((c) => c.method !== "GET" || /quick-pin|logout/.test(c.path)).map((c) => `${c.method} ${bare(c.path)} ${c.status}`))].join(", ");
const note = (n: number, text: string) => console.log(`READER ${n}: ${text}`);
const here = (page: Page) => bare(new URL(page.url()).pathname);

async function station(browser: Browser, key: string, openShift = true) {
  if (openShift) await api((await as(key)).token, "POST", "/shifts/open", {}, [200, 201, 400, 403, 409]);
  const t = await terminal(browser, { width: 1440, height: 900 });
  await pinSignIn(t.page, key);
  return t;
}

async function office(browser: Browser, key: string) {
  const t = await terminal(browser, { width: 1440, height: 900 });
  const p = venuePerson(key);
  await t.page.goto(key.startsWith("accountant") ? "/accounting/sign-in" : "/owner/sign-in");
  await t.page.getByLabel("Email").fill(p.email);
  await t.page.getByLabel("Password").fill(p.password);
  await t.page.getByRole("button", { name: "Sign in", exact: true }).click();
  await t.page.waitForURL((u) => !u.pathname.endsWith("/sign-in"), { timeout: 30_000 });
  return t;
}

test("1 waiter: Start my shift", async ({ browser }) => {
  test.setTimeout(180_000);
  const t = await station(browser, "waiter1", false);
  const calls = recordApi(t.page);
  // 1. /shift/start · Start my shift · POST /api/shifts/open
  await t.page.goto("/shift/start");
  await t.page.waitForLoadState("networkidle").catch(() => {});
  note(1, `opened /shift/start, landed ${here(t.page)}`);
  await t.page.getByRole("button", { name: "Start my shift" }).click();
  await expect.poll(() => saw(calls, "POST", "/api/shifts/open"), { timeout: 15_000 }).toBe(true);
  await t.page.waitForTimeout(1500);
  note(1, `after press: ${here(t.page)}; calls ${summary(calls)}`);
  await t.ctx.close();
});

test("3 waiter: Collected", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await station(browser, "waiter1");
  const calls = recordApi(t.page);
  // 3. /waiter/ready · Collected · POST /api/kds/tickets/:/collected
  await t.page.goto("/waiter/ready");
  const ticket = t.page.locator("[data-ready-ticket]").first();
  await expect(ticket).toBeVisible({ timeout: 20_000 });
  const before = await t.page.locator("[data-ready-ticket]").count();
  await ticket.getByRole("button", { name: "Collected" }).click();
  await expect.poll(() => saw(calls, "POST", "/api/kds/tickets/:/collected"), { timeout: 15_000 }).toBe(true);
  await t.page.waitForTimeout(1000);
  note(3, `tickets ${before} -> ${await t.page.locator("[data-ready-ticket]").count()}; calls ${summary(calls)}`);
  await t.ctx.close();
});

test("2 waiter: Forgot your PIN?", async ({ browser }) => {
  const t = await station(browser, "waiter1");
  // 2. /lock · Forgot your PIN? · setForgot(true)
  await t.page.goto("/lock");
  await t.page.getByRole("button", { name: "Forgot your PIN?" }).click();
  await expect(t.page.getByText("A manager sends you a new setup code", { exact: false })).toBeVisible();
  note(2, `on ${here(t.page)}: the forgot text shows, Forgot button left: ${await t.page.getByRole("button", { name: "Forgot your PIN?" }).count()}`);
  await t.ctx.close();
});

test("4, 5 cashier: Open the drawer, then the sheet's Open the drawer", async ({ browser }) => {
  test.setTimeout(120_000);
  const c = (await as("cashier1")).token;
  await api(c, "POST", "/shifts/open", {}, [200, 201, 400, 403, 409]);
  const active = await api<Json | null>(c, "GET", "/tills/active", undefined, [200, 404]);
  if (!active?.id) await api(c, "POST", "/tills/open", { tillCode: `K3R-${Date.now()}`, openingFloat: 100000 });
  const t = await station(browser, "cashier1", false);
  const calls = recordApi(t.page);
  await t.page.goto("/cashier/till");
  await t.page.getByRole("button", { name: "Open the drawer" }).first().click();
  const sheet = t.page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  note(4, `a sheet opened: "${((await sheet.getByRole("heading").first().textContent()) ?? "").trim()}"; calls so far ${summary(calls) || "none"}`);
  await sheet.getByLabel("Why").fill("Change for the bar float");
  await sheet.getByRole("button", { name: "Open the drawer" }).click();
  await expect.poll(() => saw(calls, "POST", "/api/tills/:/no-sale"), { timeout: 15_000 }).toBe(true);
  await expect(t.page.getByText("The drawer was opened. The reason is saved.")).toBeVisible({ timeout: 15_000 });
  note(5, `calls ${summary(calls)}`);
  await t.ctx.close();
});

test("6 supervisor: Confirm booking", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await station(browser, "supervisor1");
  const calls = recordApi(t.page);
  await t.page.goto("/supervisor/reservations");
  const row = t.page.getByRole("button", { name: /Not confirmed/ }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  const panel = t.page.locator("[data-res-panel]");
  await panel.getByRole("button", { name: "Confirm booking" }).click();
  await expect.poll(() => saw(calls, "PATCH", "/api/reservations/:/confirm"), { timeout: 15_000 }).toBe(true);
  note(6, `calls ${summary(calls)}`);
  await t.ctx.close();
});

test("7, 8 chef: Lock the screen on /kitchen, Take out of stock on /kitchen/store", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await station(browser, "chef1");
  await t.page.goto("/kitchen");
  await expect(t.page.getByRole("button", { name: "Lock the screen" }).first()).toBeVisible({ timeout: 20_000 });
  const n = await t.page.getByRole("button", { name: "Lock the screen" }).count();
  await t.page.getByRole("button", { name: "Lock the screen" }).first().click();
  await t.page.waitForTimeout(1500);
  const locked = await t.page.locator("[data-lock-screen]").count();
  note(7, `"Lock the screen" buttons: ${n}; after press on ${here(t.page)}, lock screen shown: ${locked > 0}, a sheet open: ${(await t.page.getByRole("dialog").count()) > 0}`);
  await t.ctx.close();

  const k = await station(browser, "chef1", false);
  await k.page.goto("/kitchen/store");
  await k.page.getByRole("button", { name: "Take out of stock" }).first().click();
  const sheet = k.page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  note(8, `a sheet opened: "${((await sheet.getByRole("heading").first().textContent()) ?? "").trim()}"`);
  await k.ctx.close();
  // Row 7 was false on the reader's first run (it said setLine(l)); the inventory was corrected to the bar's
  // "Lock the screen · runs onLock", so this now checks the corrected row: pressing it locks the screen.
  expect(locked, "row 7 (corrected): Lock the screen locks the terminal").toBeGreaterThan(0);
});

test("9 bartender: Mark sold out", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await station(browser, "bartender1");
  const calls = recordApi(t.page);
  await t.page.goto("/kitchen/sold-out");
  await t.page.getByRole("tab", { name: /^All \d+ items/ }).click();
  const row = t.page.locator("[data-soldout-row]").filter({ has: t.page.getByRole("button", { name: "Mark sold out" }) }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  const name = await row.getAttribute("data-soldout-row");
  await row.getByRole("button", { name: "Mark sold out" }).click();
  await expect.poll(() => saw(calls, "POST", "/api/menu/items/:/sold-out"), { timeout: 15_000 }).toBe(true);
  await expect(t.page.locator(`[data-soldout-row="${name}"]`)).toContainText("Sold out", { timeout: 10_000 });
  note(9, `${name} marked; calls ${summary(calls)}`);
  await t.ctx.close();
});

test("10, 11 store: Count the Main store, To buy", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await station(browser, "store1");
  const calls = recordApi(t.page);
  await t.page.goto("/store/count");
  // Second run (reader's own timing): the first run read the words before the stores had loaded.
  // Wait for the store's name, and log the API's answer (its code and message only) if it refuses.
  const answers: string[] = [];
  t.page.on("response", async (res) => {
    if (res.request().method() !== "POST" || !/\/api\/stock-counts$/.test(new URL(res.url()).pathname)) return;
    const body = (await res.json().catch(() => ({}))) as Json;
    answers.push(`${res.status()} ${body.code ?? body.error?.code ?? ""} ${String(body.message ?? body.error?.message ?? "").slice(0, 160)}`);
  });
  const btn = t.page.getByRole("button", { name: /^Count the / });
  await expect(btn).toBeVisible({ timeout: 20_000 });
  await t.page.waitForLoadState("networkidle").catch(() => {});
  note(10, `button says "${((await btn.textContent()) ?? "").trim()}", enabled: ${await btn.isEnabled()}`);
  const openCounts = await api<Json>((await as("store1")).token, "GET", "/stock-counts?status=OPEN", undefined, [200, 400, 404]).catch(() => null);
  note(10, `open counts on the venue before the press: ${Array.isArray(openCounts) ? openCounts.length : ((openCounts?.data as Json[] | undefined)?.length ?? "unknown")}`);
  await btn.click();
  await expect.poll(() => saw(calls, "POST", "/api/stock-counts"), { timeout: 15_000 }).toBe(true);
  await t.page.waitForTimeout(1500);
  note(10, `counting view shown: ${(await t.page.locator("[data-store-counting]").count()) > 0}; calls ${summary(calls)}; answers ${answers.join(" | ")}`);
  note(10, `heading now "${((await t.page.locator("h2").first().textContent()) ?? "").trim()}"`);

  await t.page.goto("/store/stock");
  await t.page.getByRole("button", { name: "To buy" }).or(t.page.getByRole("link", { name: "To buy" })).first().click();
  await t.page.waitForURL(/\/store\/to-buy/, { timeout: 10_000 });
  note(11, `landed ${here(t.page)}`);
  await t.ctx.close();
});

test("12, 13 accountant: Show 15 more, my account", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "accountant1");
  await t.page.goto("/accounting/costs");
  const more = t.page.getByRole("button", { name: /^Show \d+ more$/ });
  await expect(more).toBeVisible({ timeout: 20_000 });
  const said = ((await more.textContent()) ?? "").trim();
  const before = await t.page.getByRole("button").count();
  await more.click();
  await t.page.waitForTimeout(800);
  const after = await t.page.getByRole("button").count();
  note(12, `"${said}": buttons on the page ${before} -> ${after}`);
  expect(after).toBeGreaterThan(before);

  const acct = t.page.getByRole("link", { name: /, my account$/ }).or(t.page.getByRole("button", { name: /, my account$/ })).first();
  note(13, `control says "${await acct.getAttribute("aria-label")}"`);
  await acct.click();
  await t.page.waitForURL(/\/accounting\/more/, { timeout: 10_000 });
  note(13, `landed ${here(t.page)}`);
  await t.ctx.close();
});

test("14 manager: Add a person", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "manager1");
  // 14
  await t.page.goto("/manager/staff/directory");
  await t.page.getByRole("button", { name: "Add a person" }).first().click();
  const add = t.page.getByRole("dialog");
  await expect(add).toBeVisible();
  note(14, `a sheet opened: "${((await add.getByRole("heading").first().textContent()) ?? "").trim()}"`);
  await add.getByRole("button", { name: "Cancel" }).click();
  await expect(add).toHaveCount(0);
  await t.ctx.close();
});

test("15 manager: Suspend", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "manager1");
  const calls = recordApi(t.page);
  await t.page.goto("/manager/staff/directory");
  // 15: waiter3, a person no other check here uses; made active again after.
  const who = (await as("waiter3")).name;
  await t.page.getByRole("button", { name: who, exact: true }).first().click();
  await t.page.waitForURL(/\/manager\/staff\/directory\/[^/]+/, { timeout: 15_000 });
  await expect(t.page.getByRole("button", { name: "Suspend" })).toBeVisible({ timeout: 15_000 });
  calls.length = 0;
  await t.page.getByRole("button", { name: "Suspend" }).click();
  await expect(t.page.getByText("is suspended", { exact: false })).toBeVisible({ timeout: 15_000 });
  const suspendCalls = summary(calls);
  note(15, `on ${here(t.page)}; calls ${suspendCalls}`);
  const sawGet = saw(calls, "GET", "/api/hr/frontline-staff/:/quick-pin-status");
  await t.page.getByRole("button", { name: "Make active again" }).click();
  await expect(t.page.getByText("is active again", { exact: false })).toBeVisible({ timeout: 15_000 });
  await t.ctx.close();
  expect(sawGet, "row 15 names GET /api/hr/frontline-staff/:/quick-pin-status").toBe(true);
});

test("16, 17 manager: Invite someone, the 0 to journals", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "manager1");
  // 16
  await t.page.goto("/manager/staff/invitations");
  await t.page.getByRole("button", { name: "Invite someone" }).first().click();
  const inv = t.page.getByRole("dialog");
  await expect(inv).toBeVisible();
  note(16, `a sheet opened: "${((await inv.getByRole("heading").first().textContent()) ?? "").trim()}"`);

  // 17
  await t.page.goto("/manager/accounting/dashboard");
  const zero = t.page.locator('a[href$="/manager/accounting/journals"]').filter({ hasText: /^\s*0\s*$/ }).first();
  const any = t.page.locator('a[href$="/manager/accounting/journals"]');
  await expect(any.first()).toBeVisible({ timeout: 20_000 });
  note(17, `links to journals: ${await any.count()}, of them saying "0": ${await t.page.locator('a[href$="/manager/accounting/journals"]').filter({ hasText: /^\s*0\s*$/ }).count()}; first says "${((await any.first().innerText()) ?? "").replace(/\s+/g, " ").trim()}"`);
  await ((await zero.count()) ? zero : any.first()).click();
  await t.page.waitForURL(/\/manager\/accounting\/journals/, { timeout: 10_000 });
  note(17, `landed ${here(t.page)}`);
  await t.ctx.close();
});

test("18 owner: Day report so far", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "owner1");
  await t.page.goto("/owner/today");
  await t.page.getByRole("button", { name: "Day report so far" }).first().click();
  await t.page.waitForURL(/\/owner\/reports\/day/, { timeout: 10_000 });
  note(18, `landed ${here(t.page)}`);
  await t.ctx.close();
});

test("20 owner: Sign out", async ({ browser }) => {
  test.setTimeout(120_000);
  const t = await office(browser, "owner1");
  const calls = recordApi(t.page);
  await t.page.goto("/owner/more");
  const out = t.page.getByRole("button", { name: /Sign out/ }).or(t.page.getByRole("link", { name: /Sign out/ })).first();
  await expect(out).toBeVisible({ timeout: 20_000 });
  calls.length = 0;
  await out.click();
  await expect.poll(() => saw(calls, "POST", "/api/auth/logout"), { timeout: 15_000 }).toBe(true);
  await t.page.waitForURL(/\/owner\/sign-in/, { timeout: 15_000 });
  note(20, `landed ${here(t.page)}; calls ${summary(calls)}`);
  await t.ctx.close();
});

test("19 signed out: Sign in on a terminal instead", async ({ browser }) => {
  const t = await terminal(browser, { width: 1440, height: 900 });
  await t.page.goto("/owner/sign-in");
  await t.page.getByRole("button", { name: "Sign in on a terminal instead" }).or(t.page.getByRole("link", { name: "Sign in on a terminal instead" })).first().click();
  await t.page.waitForURL(/\/login/, { timeout: 10_000 });
  note(19, `landed ${here(t.page)}`);
  await t.ctx.close();
});
