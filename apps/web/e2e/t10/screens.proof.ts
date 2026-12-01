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
const PROOF = `${__dirname}/../../../../reports/proof/T10/`;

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

test("proof: an item sold by measure, the business day, the owner and accountant on a phone", async ({ browser }) => {
  const ws = await venue.ok("manager1", "GET", "menu/workspace");
  const measured = ws.items.find((i: { servings: unknown[] }) => i.servings.length >= 2) ?? ws.items.find((i: { servings: unknown[] }) => i.servings.length);
  const lap = await signIn(browser, "manager1", LAPTOP);
  if (measured) {
    await lap.goto(`/manager/menu/items/${measured.id}`);
    await lap.waitForSelector("text=How is it sold?");
    await lap.getByRole("button", { name: /^A measure/ }).click();
    await lap.waitForSelector("text=Servings");
    await prove(lap, "Manager-Item-Servings");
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
