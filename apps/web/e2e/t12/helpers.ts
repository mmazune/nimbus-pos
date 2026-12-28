import { expect, type Browser, type Page } from "@playwright/test";

// @ts-expect-error — plain ESM helper shared with T10's driver
import * as venue from "../t10/venue.mjs";
// @ts-expect-error — plain ESM helper shared with T10's driver
import { findBanned } from "../t10/words.mjs";

export { venue };
export const LAPTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };
export const PROOF = process.env.T12_PROOF_DIR || `${__dirname}/../../../../reports/proof/T12/`;

export async function signIn(browser: Browser, key: string, viewport = LAPTOP): Promise<Page> {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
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

/** Rule 10: no sideways scroll, no clipped text, no target under 44 px, no text under 12 px, at most one filled button. */
export async function measure(page: Page): Promise<Measure> {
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

/** Measure, assert rule 10 and the banned words, and keep the screenshot as reports/proof/T12/<name>.png. */
export async function prove(page: Page, name: string) {
  const m = await measure(page);
  expect.soft(m.sideways, `${name}: sideways scroll`).toBe(false);
  expect.soft(m.small, `${name}: text under 12 px`).toEqual([]);
  expect.soft(m.clipped, `${name}: clipped text`).toEqual([]);
  expect.soft(m.tiny, `${name}: targets under 44 px`).toEqual([]);
  expect.soft(m.filled, `${name}: filled buttons`).toBeLessThanOrEqual(1);
  expect.soft(findBanned(await page.locator("body").innerText()), `${name}: developer words`).toEqual([]);
  await page.screenshot({ path: `${PROOF}${name}.png`, fullPage: true });
}

/** The business day as the server counts it (its own answer, never the browser's clock). */
export async function businessDay(): Promise<string> {
  const st = await venue.ok("manager1", "GET", "day-close");
  return st.day as string;
}

/** Parse the server's CSV (quoted fields, commas, new lines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Make the burger a recipe dish with costed ingredients (as the manager and the accountant would set it up). */
export async function costTheBurger(): Promise<{ id: string; minceId: string }> {
  const menu = await venue.ok("manager1", "GET", "menu/workspace");
  const burger = menu.items.find((i: { name: string }) => /^beef burger$/i.test(i.name)) ?? menu.items.find((i: { name: string }) => /burger/i.test(i.name));
  const rec = await venue.ok("manager1", "GET", `inventory/recipes/${burger.id}`);
  const stock = await venue.ok("manager1", "GET", "inventory/items");
  let minceId = "";
  for (const l of rec.baseIngredients as Array<{ inventoryItemId: string; unit: string }>) {
    const it = stock.find((s: { id: string }) => s.id === l.inventoryItemId);
    const kind = /^(kg|g)$/.test(l.unit) ? "WEIGHT" : /^(l|ml)$/.test(l.unit) ? "VOLUME" : "COUNT";
    if (/mince/i.test(it.name)) minceId = it.id;
    await venue.ok("manager1", "PATCH", `stock/items/${it.id}`, { stockKind: kind });
    await venue.ok("accountant1", "PUT", `stock/items/${it.id}/cost`, { unitCost: kind === "COUNT" ? "800" : "18000" });
  }
  await venue.ok("manager1", "PATCH", `menu/items/${burger.id}/sold-as`, { soldAs: "RECIPE" });
  return { id: burger.id, minceId };
}

/**
 * Stock movements so the stock reports have rows (as the store keeper and manager would make them):
 * a delivery of mince, a waste entry, a staff meal, and a count of mince closed with a manager's note.
 */
export async function stockDay(): Promise<void> {
  const stores = await venue.ok("manager1", "GET", "stores");
  const main = (stores.stores as Array<{ id: string; kind: string }>).find((s) => s.kind === "MAIN") ?? stores.stores[0];
  const stock = await venue.ok("manager1", "GET", "inventory/items");
  const mince = stock.find((i: { name: string }) => /mince/i.test(i.name));
  await venue.ok("manager1", "PATCH", `stock/items/${mince.id}`, { stockKind: "WEIGHT" });
  await venue.ok("manager1", "POST", "deliveries", { supplierName: "Lakeview Butchery", storeId: main.id, lines: [{ inventoryItemId: mince.id, amount: "10", unit: "kg", unitCost: "18000" }] });
  await venue.ok("manager1", "POST", "stock/take-out", { inventoryItemId: mince.id, amount: "0.5", unit: "kg", reason: "SPOILED_OR_EXPIRED", note: "Left out overnight" });
  await venue.ok("manager1", "POST", "stock/take-out", { inventoryItemId: mince.id, amount: "0.2", unit: "kg", reason: "STAFF_MEAL", forWhom: "Kitchen team" });
  const count = await venue.ok("manager1", "POST", "stock-counts", { storeId: main.id, kind: "SPOT", inventoryItemIds: [mince.id] });
  await venue.ok("manager1", "PUT", `stock-counts/${count.id}/lines/${mince.id}`, { amount: "6", unit: "kg" });
  const closed = await venue.call("manager1", "POST", `stock-counts/${count.id}/close`, {});
  if (closed.status >= 300) {
    await venue.ok("manager1", "POST", `stock-counts/${count.id}/manager-note`, { note: "Some went to the second kitchen and was not written down" });
    await venue.ok("manager1", "POST", `stock-counts/${count.id}/close`, {});
  }
}
