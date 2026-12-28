import { expect, test, type Browser, type Page } from "@playwright/test";

// @ts-expect-error — plain ESM helper shared with the driver
import * as venue from "./venue.mjs";
// @ts-expect-error — plain ESM helper shared with the driver
import { findBanned, REPORT_KEYS, ROUTES } from "./words.mjs";

/**
 * The back office driven as a manager, an owner and an accountant on the demo
 * venue, at 1440 × 900 and 390 × 844. Six journeys (T10 prompt), the three landings, and rule 10
 * measured on every screen a journey shows. Screenshots go to reports/proof/T10/<drawing>.png.
 */
const LAPTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
// T12 reruns name their own folder (T10_PROOF_DIR) so the record stays as it was proven.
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

test("Done-when 4: no developer words on any back-office page, three roles, both sizes", async ({ browser }) => {
  test.setTimeout(900_000);
  const hits: Record<string, string[]> = {};
  let pages = 0;
  for (const [key, role] of [["manager1", "manager"], ["owner1", "owner"], ["accountant1", "accountant"]] as const) {
    for (const size of [LAPTOP, PHONE]) {
      const page = await signIn(browser, key, size);
      for (const r of ROUTES[role] as string[]) {
        await page.goto(`/${r}`);
        await page.waitForTimeout(1200);
        pages += 1;
        const h = findBanned(await page.locator("body").innerText());
        if (h.length) hits[`${role}@${size.width} /${r}`] = h;
      }
      await page.evaluate(() => { const d = document.createElement("p"); d.textContent = "Needs pos:menu:availability:write"; document.body.appendChild(d); });
      expect(findBanned(await page.locator("body").innerText()).length, "planted control is caught").toBeGreaterThan(0);
      await page.context().close();
    }
  }
  require("node:fs").writeFileSync(`${PROOF}words-sweep.json`, JSON.stringify({ pages, hits, control: "a planted permission key was caught at every role and size" }, null, 1));
  expect(hits).toEqual({});
});

test("every kept page is reachable from a bar or More", async ({ browser }) => {
  const fromScreens: Record<string, string[]> = {
    manager: ["/manager/menu/items/new", "/manager/settings", "/manager/reports/runs", "/manager/reports/waste", "/manager/stock/count", "/manager/stock/receive", "/manager/stock/to-buy", "/manager/me", "/manager/settings/general", "/manager/overview/close", ...(REPORT_KEYS as string[]).map((k: string) => `/manager/reports/${k}`)],
    owner: (REPORT_KEYS as string[]).map((k: string) => `/owner/reports/${k}`),
    accountant: (REPORT_KEYS as string[]).map((k: string) => `/accounting/reports/${k}`),
  };
  for (const [key, role, more] of [["manager1", "manager", "/manager/more"], ["owner1", "owner", "/owner/more"], ["accountant1", "accountant", "/accounting/more"]] as const) {
    const page = await signIn(browser, key, LAPTOP);
    const reached = new Set<string>();
    await page.getByRole("navigation", { name: "Main" }).waitFor();
    for (const href of await page.locator("header a").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname))) reached.add(href);
    reached.add(new URL(page.url()).pathname);
    await page.goto(more);
    await page.waitForSelector("text=Sign out");
    const rows = page.locator("main button");
    const n = await rows.count();
    for (let i = 0; i < n; i++) {
      await page.goto(more);
      await page.waitForSelector("text=Sign out");
      const b = page.locator("main button").nth(i);
      if (/Sign out/.test((await b.innerText()) || "")) continue;
      await b.click();
      await page.waitForURL((u) => u.pathname !== more);
      reached.add(new URL(page.url()).pathname);
    }
    const want = (ROUTES[role] as string[]).map((r) => `/${r.split("?")[0]}`).filter((p) => !fromScreens[role].includes(p));
    const missing = want.filter((p) => !reached.has(p) && !reached.has(p.replace(/\/(dashboard)$/, "")));
    expect(missing, `${role}: pages with no way in (reached ${reached.size})`).toEqual([]);
    await page.context().close();
  }
});

test("writes from the screens reach the server", async ({ browser }) => {
  const items = await venue.ok("manager1", "GET", "inventory/items");
  const mince = items.find((i: { name: string }) => /mince/i.test(i.name));
  await venue.ok("manager1", "PATCH", `stock/items/${mince.id}`, { stockKind: "WEIGHT" });
  await venue.ok("accountant1", "PUT", `stock/items/${mince.id}/cost`, { unitCost: "18000" });
  const lap = await signIn(browser, "manager1", LAPTOP);

  // Settings: the till difference limit.
  await lap.goto("/manager/settings?page=limits");
  await lap.getByLabel("Till difference limit, UGX").fill("15000");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText(/^Saved\./)).toBeVisible();
  expect((await venue.ok("manager1", "GET", "settings")).tillVarianceLimit).toMatch(/^15000/);

  // Stores: a kitchen store, the kitchen takes from it, a minimum and fill-to in the main store.
  await lap.goto("/manager/stock/stores");
  await lap.getByRole("button", { name: "New store" }).click();
  await lap.getByLabel("Name").fill("Kitchen store");
  await lap.getByRole("button", { name: "Add the store" }).click();
  await expect(lap.getByText("Kitchen store added.")).toBeVisible();
  const stores = await venue.ok("manager1", "GET", "stores");
  const kitchen = stores.stores.find((x: { name: string }) => x.name === "Kitchen store");
  expect(kitchen?.kind).toBe("POINT");
  await lap.getByLabel("Hot kitchen").selectOption({ label: "Kitchen store" });
  await expect(lap.getByText("Hot kitchen now takes from Kitchen store.")).toBeVisible();
  expect((await venue.ok("manager1", "GET", "stores")).stations.find((l: { station: string }) => l.station === "KITCHEN")?.storeId).toBe(kitchen.id);
  // The journeys before this spec put mince in the main store on the same venue (an opening and a
  // delivery), so the minimum is set above what the server says is there: mince is then below it.
  const lv = await venue.ok("manager1", "GET", "stock/levels");
  const inMain = ((lv.levels ?? []) as Array<{ inventoryItemId: string; storeId?: string; onHand: number | string }>)
    .filter((l) => l.inventoryItemId === mince.id && (!l.storeId || l.storeId === stores.stores.find((x: { kind: string }) => x.kind === "MAIN")?.id))
    .reduce((a, l) => a + Number(l.onHand), 0);
  const minKg = Math.ceil(inMain / 1000) + 5;
  const fillKg = minKg + 15;
  await lap.getByRole("button", { name: /^Main store/ }).click();
  await lap.getByLabel("Item").selectOption({ label: `${mince.name} · kg` });
  await lap.getByLabel("Minimum, kg", { exact: true }).fill(String(minKg));
  await lap.getByLabel("Fill to, kg", { exact: true }).fill(String(fillKg));
  await lap.getByRole("button", { name: "Save minimum and fill-to" }).click();
  await expect(lap.getByText(new RegExp(`goes on the list, filled to ${fillKg} kg`))).toBeVisible();

  // To buy: mince is below its minimum, so it turns into an order.
  await lap.goto("/manager/stock/to-buy");
  await lap.getByLabel("Supplier").fill("Lakeview Butchery");
  await lap.getByRole("button", { name: /^Order 1 item/ }).click();
  await expect(lap.getByText(/Order to Lakeview Butchery saved with 1 lines?\./)).toBeVisible();

  // A report download.
  // The list no longer downloads; each report has its own Download (rule 23).
  await lap.goto("/manager/reports/voids");
  const download = lap.waitForEvent("download");
  await lap.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);

  // Sold out and back, from the item screen.
  const ws = await venue.ok("manager1", "GET", "menu/workspace");
  const dish = ws.items.find((i: { availability: { state: string } }) => i.availability.state === "AVAILABLE");
  await lap.goto(`/manager/menu/items/${dish.id}`);
  await lap.getByRole("button", { name: "Mark sold out for today" }).click();
  await expect(lap.getByText(/is sold out for today/)).toBeVisible();
  const after = await venue.ok("manager1", "GET", "menu/availability/unavailable");
  expect(after.items.some((i: { menuItemId: string }) => i.menuItemId === dish.id)).toBe(true);
  await lap.getByRole("button", { name: "Back on the menu" }).click();
  await expect(lap.getByText(/is back on the menu/)).toBeVisible();

  // Seats and put away, on the floor set-up.
  await lap.goto("/manager/settings/floor");
  await lap.getByRole("button", { name: /^Terrace/ }).click();
  const area = (await venue.ok("manager1", "GET", "areas")).areas.find((a: { name: string }) => a.name === "Terrace");
  const free = area.tables.find((t: { status: string; isTab: boolean }) => !t.isTab && (t.status === "AVAILABLE" || t.status === "FREE"));
  await lap.getByRole("button", { name: new RegExp(`^Table ${free.label},`) }).click();
  await lap.getByRole("button", { name: "More seats" }).click();
  await lap.getByRole("button", { name: /^Save · / }).click();
  await expect(lap.getByText(new RegExp(`Table ${free.label} now seats ${free.capacity + 1}\\.`))).toBeVisible();
  await lap.getByRole("button", { name: new RegExp(`^Table ${free.label},`) }).click();
  await lap.getByRole("button", { name: "Put away" }).click();
  await expect(lap.getByText(`Table ${free.label} put away.`)).toBeVisible();
  const area2 = (await venue.ok("manager1", "GET", "areas")).areas.find((a: { name: string }) => a.name === "Terrace");
  expect(area2.tables.some((t: { id: string }) => t.id === free.id)).toBe(false);

  // PIN reset, then suspend and make active again, on a waiter's page.
  const waiter = venue.people.waiter3;
  const pinLogin = async (pin: string) =>
    (await fetch(`${venue.api}/api/auth/quick-pin-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branchId: venue.branch, pin, platform: "POS_DESKTOP" }) })).status;
  expect([200, 201]).toContain(await pinLogin(waiter.pin));
  const staff = await venue.ok("manager1", "GET", "hr/employees?take=100");
  const emp = staff.data.find((e: { email: string | null }) => e.email === waiter.email);
  await lap.goto(`/manager/staff/directory/${emp.id}`);
  await lap.getByRole("button", { name: "Suspend" }).click();
  await expect(lap.getByText(/is suspended; their PIN no longer opens a terminal\./)).toBeVisible();
  expect(await pinLogin(waiter.pin)).toBeGreaterThanOrEqual(400);
  await lap.getByRole("button", { name: "Make active again" }).click();
  await expect(lap.getByText(/is active again\./)).toBeVisible();
  expect([200, 201]).toContain(await pinLogin(waiter.pin));
  await lap.getByRole("button", { name: /PIN reset$/ }).click();
  await expect(lap.locator("[data-pin-handover]")).toBeVisible();
  expect(await pinLogin(waiter.pin)).toBeGreaterThanOrEqual(400);
  await lap.context().close();
});

test("proof: an item sold by measure, the business day, the owner and accountant on a phone", async ({ browser }) => {
  const ws = await venue.ok("manager1", "GET", "menu/workspace");
  const measured = ws.items.find((i: { servings: unknown[] }) => i.servings.length >= 2) ?? ws.items.find((i: { servings: unknown[] }) => i.servings.length);
  const lap = await signIn(browser, "manager1", LAPTOP);
  if (measured) {
    await lap.goto(`/manager/menu/items/${measured.id}`);
    await lap.waitForSelector("text=How is it sold?");
    const items = await venue.ok("manager1", "GET", "inventory/items");
    // The kind is fixed once stock has moved, and an earlier journey counts the whole Main store,
    // so use a poured item already by volume, or make a new one that has not moved.
    const spirit =
      items.find((i: { unit: string; stockKind?: string }) => /^(l|litre|ml)$/i.test(i.unit) && i.stockKind === "VOLUME") ??
      (await venue.ok("manager1", "POST", "inventory/items", { name: `House gin, proof ${Date.now()}`, unit: "ml" }));
    if (spirit.stockKind !== "VOLUME") await venue.ok("manager1", "PATCH", `stock/items/${spirit.id}`, { stockKind: "VOLUME" });
    await lap.reload();
    await lap.waitForSelector("text=How is it sold?");
    await lap.getByRole("button", { name: /^A measure/ }).click();
    await lap.getByLabel("Poured from").selectOption({ value: spirit.id });
    await lap.waitForSelector("text=Servings");
    await lap.getByLabel("Takes, ml").first().fill("30");
    await lap.getByRole("button", { name: "Save item" }).click();
    await expect(lap.getByText(/ saved\.$/)).toBeVisible();
    const servings = await venue.ok("manager1", "GET", `menu/items/${measured.id}/servings`);
    expect(servings.some((sv: { stockAmount: number | null }) => sv.stockAmount === 30)).toBe(true);
    await expect(lap.getByLabel("Takes, ml").first()).toHaveValue("30");
    await prove(lap, "Manager-Item-Servings");
    const php = await signIn(browser, "manager1", PHONE);
    await php.goto(`/manager/menu/items/${measured.id}`);
    await php.waitForSelector("text=Servings");
    await prove(php, "Manager-Item-Servings-Phone");
    await php.context().close();
  }
  await lap.goto("/manager/settings?page=day");
  await lap.waitForSelector("text=The day ends at");
  await prove(lap, "Settings-Business-Day");
  await lap.goto("/manager/operations/floor");
  await lap.waitForTimeout(3000);
  await prove(lap, "Order-Laptop-Floor");
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/settings?page=day");
  await ph.waitForSelector("text=The day ends at");
  await prove(ph, "Settings-Business-Day-Phone");
  const ow = await signIn(browser, "owner1", PHONE);
  await ow.goto("/owner/alerts");
  await ow.waitForTimeout(2000);
  await prove(ow, "Owner-Alerts-Phone");
  const ac = await signIn(browser, "accountant1", PHONE);
  await ac.goto("/accounting/more");
  await ac.waitForTimeout(1500);
  await prove(ac, "Accountant-More-Phone");
  for (const p of [lap, ph, ow, ac]) await p.context().close();
});
