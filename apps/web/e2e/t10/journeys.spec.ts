import { expect, test, type Browser, type Page } from "@playwright/test";

// @ts-expect-error — plain ESM helper shared with the driver
import * as venue from "./venue.mjs";
// @ts-expect-error — plain ESM helper shared with the driver
import { findBanned } from "./words.mjs";

/**
 * T10 phase 7: the back office driven as a manager, an owner and an accountant on the demo
 * venue, at 1440 × 900 and 390 × 844. Six journeys (T10 prompt), the three landings, and rule 10
 * measured on every screen a journey shows. Screenshots go to reports/proof/T10/<drawing>.png.
 */
const LAPTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
// T12 reruns name their own folder (T10_PROOF_DIR) so T10's record stays as it was proven.
const PROOF = process.env.T10_PROOF_DIR || `${__dirname}/../../../../reports/proof/T10/`;

async function signIn(browser: Browser, key: string, viewport = LAPTOP): Promise<Page> {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const p = venue.people[key];
  await page.goto("/owner/sign-in");
  await page.getByLabel("Email").fill(p.email);
  await page.getByLabel("Password").fill(p.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
  return page;
}

type Measure = { sideways: boolean; small: string[]; clipped: string[]; tiny: string[]; filled: number };

/** Rule 10: no sideways scroll, no clipped text, no target under 44 px, no text under 12 px, at most one filled button (inside an open sheet, the sheet's own). */
async function measure(page: Page): Promise<Measure> {
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const out = { sideways: document.documentElement.scrollWidth > window.innerWidth, small: [] as string[], clipped: [] as string[], tiny: [] as string[], filled: 0 };
    const sheet = document.querySelector("[role=dialog]");
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || el.closest("next-route-announcer,.sr-only")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim());
      if (own && parseFloat(cs.fontSize) < 12) out.small.push((el.textContent || "").trim().slice(0, 30));
      if (own && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible" && el.tagName !== "SELECT" && el.tagName !== "OPTION") out.clipped.push((el.textContent || "").trim().slice(0, 30));
      if (el.matches("a[href],button,input,select") && (r.height < 44 || r.width < 44) && (el as HTMLInputElement).type !== "hidden") out.tiny.push(`${el.tagName} ${Math.round(r.width)}x${Math.round(r.height)} ${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}`);
      const counts = sheet ? sheet.contains(el) : true;
      if (counts && el.tagName === "BUTTON" && cs.backgroundColor === "rgb(0, 0, 51)" && !el.closest("header,nav") && !el.matches("[aria-pressed=true],[aria-selected=true],[aria-current]")) out.filled++;
    }
    return out;
  });
}

/** Measure, assert rule 10 and Done-when 4's words, and keep the screenshot. */
async function prove(page: Page, name: string) {
  const m = await measure(page);
  expect.soft(m.sideways, `${name}: sideways scroll`).toBe(false);
  expect.soft(m.small, `${name}: text under 12 px`).toEqual([]);
  expect.soft(m.clipped, `${name}: clipped text`).toEqual([]);
  expect.soft(m.tiny, `${name}: targets under 44 px`).toEqual([]);
  expect.soft(m.filled, `${name}: filled buttons`).toBeLessThanOrEqual(1);
  expect.soft(findBanned(await page.locator("body").innerText()), `${name}: developer words`).toEqual([]);
  await page.screenshot({ path: `${PROOF}${name}.png`, fullPage: true });
}

test.describe.configure({ mode: "serial" });

test("each role lands on its own Today, with its drawn bar", async ({ browser }) => {
  const want: Array<[string, string, string[], string[]]> = [
    ["manager1", "/manager/overview", ["Floor", "Menu", "Stock", "Staff", "More"], ["Today", "Floor", "Approvals", "Reports", "More"]],
    ["owner1", "/owner/today", ["Today", "Branches", "Reports", "Alerts", "More"], ["Today", "Branches", "Reports", "Alerts", "More"]],
    ["accountant1", "/accounting/today", ["Costs", "Stock value", "Purchases", "Reports"], ["Today", "Costs", "Purchases", "Reports", "More"]],
  ];
  for (const [key, today, laptopWords, phoneWords] of want) {
    const lap = await signIn(browser, key, LAPTOP);
    await expect(lap).toHaveURL(new RegExp(`${today}$`));
    await expect(lap.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText(laptopWords);
    await lap.waitForSelector("text=Needs you");
    await prove(lap, key === "manager1" ? "Manager-Today" : key === "owner1" ? "Owner-Today-Laptop" : "Accountant-Today");
    await lap.context().close();
    const ph = await signIn(browser, key, PHONE);
    await expect(ph).toHaveURL(new RegExp(`${today}$`));
    const bar = ph.getByRole("navigation", { name: "Main" });
    for (const w of phoneWords) await expect(bar.getByRole("link", { name: new RegExp(`^${w}`) })).toBeVisible();
    await ph.waitForSelector("text=Needs you");
    await prove(ph, key === "manager1" ? "Manager-Today-Phone" : key === "owner1" ? "Owner-Phone-Today" : "Accountant-Today-Phone");
    await ph.context().close();
  }
});

test("journey 1: add a menu item with a recipe and see its cost", async ({ browser }) => {
  const items = await venue.ok("manager1", "GET", "inventory/items");
  const mince = items.find((i: { name: string }) => /mince/i.test(i.name));
  const bun = items.find((i: { name: string }) => /bun/i.test(i.name));
  await venue.ok("manager1", "PATCH", `stock/items/${mince.id}`, { stockKind: "WEIGHT" });
  await venue.ok("manager1", "PATCH", `stock/items/${bun.id}`, { stockKind: "COUNT" });
  await venue.ok("accountant1", "PUT", `stock/items/${mince.id}/cost`, { unitCost: "18000" });
  // The accountant sets the bun's cost on her phone (Accountant-Phone-Costs).
  const acc = await signIn(browser, "accountant1", PHONE);
  await acc.goto(`/accounting/costs?item=${bun.id}`);
  await acc.getByLabel(/^Set the cost yourself/).fill("800");
  await acc.getByRole("button", { name: "Save cost" }).click();
  await expect(acc.getByText(/now costs UGX 800 a piece/)).toBeVisible();
  await prove(acc, "Accountant-Phone-Costs");
  await acc.context().close();

  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/menu");
  await lap.waitForSelector("text=Sold as");
  await prove(lap, "Manager-Menu-List");
  await lap.getByRole("button", { name: "New item" }).first().click();
  const name = `Smash burger ${Date.now() % 100000}`;
  await lap.getByLabel("Name on the menu").fill(name);
  await lap.getByLabel("Price, UGX").fill("30000");
  await lap.getByRole("button", { name: /Add an ingredient/ }).click();
  await lap.getByLabel("Ingredient").first().selectOption({ label: mince.name });
  await lap.getByLabel("Amount").first().fill("150");
  await lap.getByRole("button", { name: /Add an ingredient/ }).click();
  await lap.locator("select").filter({ hasText: "Choose an ingredient" }).last().selectOption({ label: bun.name });
  await lap.getByLabel("Amount").last().fill("1");
  await lap.getByRole("button", { name: "Save item" }).click();
  await lap.waitForURL(/\/manager\/menu\/items\/(?!new)/);
  await expect(lap.locator("[data-line-cost]")).toHaveText(["2,700", "800"]);
  await expect(lap.getByText("UGX 3,500", { exact: true })).toBeVisible();
  await prove(lap, "Manager-Item");
  // The server holds the recipe as typed.
  const id = new URL(lap.url()).pathname.split("/").pop();
  const recipe = await venue.ok("manager1", "GET", `inventory/recipes/${id}`);
  expect(recipe.baseIngredients.map((l: { qtyPerUnit: string; unit: string }) => `${Number(l.qtyPerUnit)} ${l.unit}`).sort()).toEqual(["1 piece", "150 g"]);
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto(lap.url().replace(/^https?:\/\/[^/]+/, ""));
  await ph.waitForSelector("text=Cost to make one");
  await prove(ph, "Manager-Item-Phone");
  await ph.goto("/manager/menu");
  await ph.waitForSelector("text=New item");
  await prove(ph, "Manager-Menu-List-Phone");
  await lap.context().close();
  await ph.context().close();
});

test("journey 2: add eight tables to Main hall", async ({ browser }) => {
  const count = async () => (await venue.ok("manager1", "GET", "areas")).areas.find((a: { name: string }) => a.name === "Main hall").tables.length;
  const before = await count();
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/settings/floor");
  await lap.getByRole("button", { name: /^Main hall/ }).click();
  await lap.getByRole("button", { name: "Add tables" }).first().click();
  await expect(lap.getByText(/You get tables \d+ to \d+/)).toBeVisible();
  await prove(lap, "Manager-Floor");
  await lap.getByRole("button", { name: "Add 8 tables" }).click();
  await expect(lap.getByText("8 tables added to Main hall.")).toBeVisible();
  expect(await count()).toBe(before + 8);
  await prove(lap, "Settings-Areas");
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/settings/floor");
  await ph.waitForSelector("text=Floor setup");
  await prove(ph, "Settings-Areas-Phone");
  for (const [path, name] of [["/manager/settings?page=limits", "Settings-Limits"], ["/manager/settings?page=stations", "Settings-Stations"], ["/manager/stock/stores", "Stores-Setup"]] as const) {
    await lap.goto(path);
    await lap.waitForTimeout(1500);
    await prove(lap, name);
    await ph.goto(path);
    await ph.waitForTimeout(1500);
    await prove(ph, `${name}-Phone`);
  }
  await lap.context().close();
  await ph.context().close();
});

test("journey 3: onboard a waiter and hand her the setup code", async ({ browser }) => {
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/staff/directory");
  await lap.waitForSelector("text=Own PIN");
  await prove(lap, "Manager-Staff");
  await lap.getByRole("button", { name: "Add a person" }).first().click();
  const n = Date.now() % 1000;
  await lap.getByLabel("First name").fill("Joy");
  await lap.getByLabel("Last name").fill(`Mukasa${n}`);
  await lap.getByLabel("Phone").fill(`+256 700 000 ${String(600 + (n % 300)).padStart(3, "0")}`);
  await lap.getByRole("button", { name: "Add as waiter" }).click();
  // J1 (rule 23: T15 section 6 replaced the code card): no code on screen; the manager opens the PIN
  // step on this till and hands it over, and she chooses her own PIN twice.
  const card = lap.locator("[data-pin-handover]");
  await expect(card).toBeVisible();
  const text = await card.innerText();
  expect(text, "no setup code on screen").not.toMatch(/pst_/);
  expect(text.replace(/\d{2}:\d{2}/g, ""), "no PIN on screen").not.toMatch(/\b\d{4,8}\b/);
  await prove(lap, "Manager-Staff-Setup-Code");
  await card.getByRole("button", { name: "Open on this till" }).click();
  await expect(lap.locator("[data-pin-set='first']")).toBeVisible();
  expect(lap.url(), "no code in the address").not.toMatch(/pst_|token=/);
  // Made at run time (never a PIN in a file): six digits, at least four different, not a run.
  let pin = "";
  while (!(new Set(pin).size >= 4 && !"0123456789".includes(pin) && !"9876543210".includes(pin))) pin = String(Math.floor(Math.random() * 900000) + 100000);
  for (let i = 0; i < 2; i += 1) for (const d of pin) await lap.locator("[data-pin-keys]").getByRole("button", { name: d, exact: true }).click();
  await expect(lap.locator("[data-pin-done]")).toBeVisible();
  const login = await fetch(`${venue.api}/api/auth/quick-pin-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branchId: venue.branch, pin, platform: "POS_DESKTOP" }) });
  expect([200, 201]).toContain(login.status);
  await lap.goto("/manager/staff/directory");
  await lap.reload();
  await lap.getByRole("button", { name: new RegExp(`Joy Mukasa${n}`) }).click();
  await expect(lap.getByText(/^Set by Joy/)).toBeVisible();
  await prove(lap, "Manager-Person");
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto(lap.url().replace(/^https?:\/\/[^/]+/, ""));
  await ph.waitForSelector("text=Send Joy a PIN reset");
  await prove(ph, "Manager-Person-Phone");
  await ph.goto("/manager/staff/directory");
  await ph.waitForSelector("text=Add a person");
  await prove(ph, "Manager-Staff-Phone");
  await lap.context().close();
  await ph.context().close();
});

test("journey 4: a void, approved by the manager from the phone", async ({ browser }) => {
  // A sent line on an open table (the demo venue has seventeen); the manager voids it on her phone
  // through the same order screen every role has (T3), giving the reason and whether it was made.
  const floor = await venue.ok("manager1", "GET", "floor/state");
  let target: { tableId: string; orderId: string; itemId: string; name: string } | undefined;
  for (const t of floor.tables.filter((x: { orderIds: string[]; counts: { tickets: number } }) => x.orderIds.length === 1 && x.counts.tickets > 0)) {
    const order = await venue.ok("manager1", "GET", `pos/orders/${t.orderIds[0]}`);
    const line = (order.items ?? []).find((i: { sentAt?: string | null; status?: string; voidedAt?: string | null; quantity: number }) => i.sentAt && !i.voidedAt && i.status !== "VOIDED" && i.quantity === 1);
    if (line) { target = { tableId: t.tableId, orderId: order.id, itemId: line.id, name: line.name ?? line.menuItem?.name }; break; }
  }
  expect(target, "an open table with a sent line").toBeTruthy();
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto(`/manager/operations/floor?tableId=${target!.tableId}`);
  await ph.getByRole("button", { name: "More for this table" }).click();
  await ph.getByRole("button", { name: /Void an item/ }).click();
  await ph.getByRole("dialog").getByRole("button", { name: new RegExp(target!.name) }).first().click();
  await ph.getByRole("tab", { name: "Made, waste" }).click();
  await ph.getByRole("button", { name: "Guest changed their mind" }).click();
  await prove(ph, "Manager-Phone-Void");
  await ph.getByRole("button", { name: /^Void 1 / }).click();
  await expect(ph.getByRole("dialog")).toHaveCount(0);
  const after = await venue.ok("manager1", "GET", `pos/orders/${target!.orderId}`);
  const voided = after.items.find((i: { id: string }) => i.id === target!.itemId);
  expect(voided?.voidedAt || voided?.status === "VOIDED", "the line is voided on the server").toBeTruthy();
  await ph.context().close();
});

test("journey 4b: answer a request for approval from the phone (a till difference)", async ({ browser }) => {
  await venue.ok("manager1", "PATCH", "settings", { approvalClimbMinutes: 1 });
  const { till } = await venue.tillShort("cashier2", 20000);
  // Nobody answers in a minute, so it climbs to the managers (T6's climb).
  let id: string | undefined;
  for (let i = 0; i < 40 && !id; i++) {
    const w = await venue.ok("manager1", "GET", "approval-requests?scope=waiting");
    id = w.data.find((r: { subjectId: string }) => r.subjectId === till.id)?.id;
    if (!id) await new Promise((r) => setTimeout(r, 5000));
  }
  expect(id, "the request climbed to the manager").toBeTruthy();
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto(`/manager/approvals?id=${id}`);
  await expect(lap.getByRole("button", { name: "Approve the difference" })).toBeVisible();
  await prove(lap, "Manager-Approvals");
  await lap.context().close();
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/approvals");
  await prove(ph, "Manager-Approvals-Phone");
  await ph.getByRole("button", { name: /Till difference/ }).first().click();
  await expect(ph).toHaveURL(new RegExp(`/manager/approvals/${id}$`));
  await expect(ph.getByRole("button", { name: "Approve the difference" })).toBeVisible();
  await prove(ph, "Manager-Phone-Approve");
  await ph.getByRole("button", { name: "Approve the difference" }).click();
  await expect(ph.getByText(/^Approved\./)).toBeVisible();
  const after = await venue.ok("manager1", "GET", `approval-requests/${id}`);
  expect(after.status).toBe("APPROVED");
  await ph.context().close();
});

test("journey 5: receive a delivery and see the average cost change", async ({ browser }) => {
  const items = await venue.ok("manager1", "GET", "inventory/items");
  const mince = items.find((i: { name: string }) => /mince/i.test(i.name));
  await venue.ok("manager1", "POST", "stock/opening", { inventoryItemId: mince.id, amount: "10", unit: "kg" });
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/stock/receive");
  await lap.getByLabel("Supplier").fill("Lakeview Butchery");
  await lap.getByLabel("Item").first().selectOption({ label: `${mince.name} · kg` });
  await lap.getByLabel(/^Amount/).first().fill("10");
  await lap.getByLabel(/^Price a/).first().fill("20000");
  await lap.getByRole("button", { name: /^Receive/ }).click();
  const res = lap.locator("[data-delivery-result]");
  await expect(res).toContainText("Average cost a kg: 18,000 → 19,000");
  await prove(lap, "Manager-Receive");
  await lap.goto(`/manager/stock?item=${mince.id}`);
  await lap.waitForSelector("text=Movements");
  await prove(lap, "Report-Stock-On-Hand");
  const acc = await signIn(browser, "accountant1", LAPTOP);
  await acc.goto(`/accounting/costs?item=${mince.id}`);
  await expect(acc.getByText("UGX 19,000", { exact: true })).toBeVisible();
  await prove(acc, "Accountant-Costs");
  for (const [path, name] of [["/accounting/purchases", "Accountant-Purchases"], ["/accounting/stock-value", "Accountant-Stock-Value"]] as const) {
    await acc.goto(path);
    await acc.waitForTimeout(2000);
    await prove(acc, name);
  }
  const ph = await signIn(browser, "accountant1", PHONE);
  for (const [path, name] of [["/accounting/purchases", "Accountant-Purchases-Phone"], ["/accounting/stock-value", "Accountant-Stock-Value-Phone"]] as const) {
    await ph.goto(path);
    await ph.waitForTimeout(2000);
    await prove(ph, name);
  }
  await lap.context().close();
  await acc.context().close();
  await ph.context().close();
});

test("journey 6: close a count with a note", async ({ browser }) => {
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/stock/count");
  await lap.getByRole("button", { name: "Start the count" }).click();
  await lap.waitForURL(/count=/);
  const inputs = lap.locator("input[inputmode=decimal]");
  await expect(inputs.first()).toBeVisible();
  const n = await inputs.count();
  for (let i = 0; i < n; i++) await inputs.nth(i).fill("15");
  await prove(lap, "Manager-Count");
  await lap.getByRole("button", { name: "Close the count" }).click();
  await expect(lap.getByText("A difference is above the limit. Write a note on what happened, then close.")).toBeVisible();
  await lap.getByLabel("Manager's note").fill("Five kilos went to the second kitchen and were not written down");
  await lap.getByRole("button", { name: "Close the count" }).click();
  await expect(lap.getByText(/^Count closed\./)).toBeVisible();
  await prove(lap, "Report-Count-Differences");
  const id = new URL(lap.url()).searchParams.get("count");
  const c = await venue.ok("manager1", "GET", `stock-counts/${id}`);
  expect(c.status).not.toBe("OPEN");
  await lap.goto("/manager/reports/waste");
  await lap.waitForTimeout(2000);
  await prove(lap, "Manager-Waste-Report");
  await lap.goto("/manager/stock/to-buy");
  await lap.waitForTimeout(1500);
  await prove(lap, "To-Buy-Manager");
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/stock");
  await ph.waitForTimeout(2000);
  await prove(ph, "Report-Stock-On-Hand-Phone");
  await ph.goto("/manager/more");
  await ph.waitForTimeout(1000);
  await prove(ph, "Manager-More-Phone");
  await lap.context().close();
  await ph.context().close();
});

test("owner screens across branches", async ({ browser }) => {
  const lap = await signIn(browser, "owner1", LAPTOP);
  for (const [path, name] of [["/owner/branches", "Owner-Branches"], ["/owner/alerts", "Owner-Alerts"], ["/owner/reports", "Owner-Reports"]] as const) {
    await lap.goto(path);
    await lap.waitForTimeout(2000);
    await prove(lap, name);
  }
  await lap.getByRole("link", { name: "Branches" }).click();
  await lap.getByRole("button", { name: /Tapas Downtown/ }).click();
  await lap.waitForSelector("text=This week"); // T12: the branch tiles are sales, open, voids today and this week (rule 23)
  await prove(lap, "Owner-Branch");
  const ph = await signIn(browser, "owner1", PHONE);
  for (const [path, name] of [["/owner/branches", "Owner-Branches-Phone"]] as const) {
    await ph.goto(path);
    await ph.waitForTimeout(2000);
    await prove(ph, name);
  }
  await lap.context().close();
  await ph.context().close();
});
