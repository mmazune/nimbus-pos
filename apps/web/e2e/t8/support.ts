import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, type Page } from "@playwright/test";

import { pageRules, settle } from "../t1/support";
import { expectRule10, measurePage } from "../order/fixture";
import { REPO } from "../t5/support";

/**
 * T8 shared e2e support, on the demo venue only (run through e2e/t8/stack.sh). It re-uses T5's
 * helpers (sign-in by the venue's load-time PINs, kept in memory only) and saves T8's proof under
 * reports/proof/T8. Nothing here writes, logs or prints a password or a PIN.
 */
export * from "../t5/support";
export { pageRules } from "../t1/support";
export { venuePerson, type VenueKey } from "../t5/venue";

// T11: runs write T8's screens under reports/proof/T11/t8 (T8's own proof stays as T8 left it).
export const PROOF8 = process.env.T8_PROOF_DIR || join(REPO, "reports", "proof", "T8");
mkdirSync(PROOF8, { recursive: true });

export async function shot8(page: Page, name: string) {
  await settle(page);
  await page.screenshot({ path: join(PROOF8, name), fullPage: false });
}

export function save8(name: string, value: unknown) {
  writeFileSync(join(PROOF8, name), JSON.stringify(value, null, 2));
}

/** Every visible button that names the server action it stands for. */
export async function visibleActions(page: Page): Promise<string[]> {
  const loc = page.locator("[data-action]");
  const out: string[] = [];
  for (let i = 0; i < (await loc.count()); i += 1) {
    const el = loc.nth(i);
    if (await el.isVisible()) out.push((await el.getAttribute("data-action")) as string);
  }
  return [...new Set(out)].sort();
}

/** Rule 15 in a test: no PIN of anyone's appears in this text. */
export function expectNoPin(text: string, pins: string[], where: string) {
  for (const p of pins.filter(Boolean)) expect(text.includes(p), `${where} shows a PIN`).toBe(false);
}

/**
 * Rule 10 on what is on screen now, as T5's rule10 does, with one change: T1's "measurer not
 * blind" floor (more than 3 targets) is 1 here, because some T8 screens truly hold two buttons
 * (Start my shift; the setup-code step). Every other rule is the same.
 */
/**
 * T8 addition to rule 10: a sheet's footer buttons, the order screen's filled button and any
 * footer marked `data-keep-in-view` are inside the viewport (not below the fold or cut by its edge).
 * Returns what lies outside.
 */
export async function offScreenActions(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const primary = getComputedStyle(document.documentElement).getPropertyValue("--kit-color-primary").trim();
    const probe = document.createElement("i");
    probe.style.color = primary;
    document.body.appendChild(probe);
    const primaryRgb = getComputedStyle(probe).color;
    probe.remove();
    const out: string[] = [];
    const modal = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')).find((d) => d.getBoundingClientRect().height > 0) ?? null;
    const scope: ParentNode = modal ?? document.body;
    for (const el of Array.from(scope.querySelectorAll<HTMLElement>("button"))) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // What must stay in view: a sheet's footer, the order screen's filled button, and any footer a
      // screen marks to stay in view. A long page may end with its button below the fold (Me, Log out).
      const filled = cs.backgroundColor === primaryRgb && !el.closest("header, nav");
      const inFooter = Boolean(modal && el.closest("[data-sheet-foot]"));
      const mustShow = inFooter || (filled && Boolean(el.closest("[data-order-screen], [data-keep-in-view]")));
      if (!mustShow) continue;
      if (r.bottom > window.innerHeight + 1 || r.top < -1 || r.right > window.innerWidth + 1) out.push(`${(el.textContent ?? "").trim().slice(0, 40)} ${Math.round(r.top)}..${Math.round(r.bottom)}`);
    }
    // A field inside a sheet must not be half hidden by the sheet's scrolling body (T8 round 3:
    // the Arrived field's lower edge sat under the footer; reachable by scrolling, but cut as drawn).
    if (modal) {
      for (const f of Array.from(modal.querySelectorAll<HTMLElement>("input, textarea, select"))) {
        const r = f.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        let box: HTMLElement | null = f.parentElement;
        while (box && box !== modal && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
        if (!box || box === modal) continue;
        const b = box.getBoundingClientRect();
        // Room for the 2 px focus ring drawn outside the field.
        const partBelow = r.top < b.bottom && r.bottom + 2 > b.bottom;
        const partAbove = r.bottom > b.top && r.top - 2 < b.top;
        if (partBelow || partAbove) out.push(`field cut ${f.getAttribute("name") ?? f.id} ${Math.round(r.top)}..${Math.round(r.bottom)} in ${Math.round(b.top)}..${Math.round(b.bottom)}`);
      }
    }
    return out;
  });
}

export async function rule10(page: Page, label: string, log: Record<string, unknown>) {
  const off = await offScreenActions(page);
  log[`${label} · actions off screen`] = off;
  expect(off, `${label}: the filled button or a sheet's footer is off screen, or a field is cut`).toEqual([]);
  if (await page.locator("[data-order-screen]").count()) {
    await settle(page);
    const m = await measurePage(page);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    log[label] = { ...m, sideways, viewport: page.viewportSize() };
    expectRule10({ ...m, sideways: Math.max(0, sideways) }, label);
    return m;
  }
  const r = await pageRules(page);
  log[label] = r;
  expect(r.checkedText, `${label}: text elements checked`).toBeGreaterThan(2);
  expect(r.checkedTargets, `${label}: targets checked`).toBeGreaterThan(0);
  expect(r.sideways, `${label}: sideways overflow px`).toBeLessThanOrEqual(0);
  expect(r.offEdge, `${label}: past the screen edge`).toEqual([]);
  expect(r.wrappedMoney, `${label}: money broken across lines`).toEqual([]);
  expect(r.clipped, `${label}: clipped text`).toEqual([]);
  expect(r.small, `${label}: targets under 44 px`).toEqual([]);
  expect(r.tinyText, `${label}: text under 12 px`).toEqual([]);
  expect(r.filled.length, `${label}: filled buttons: ${r.filled.join(", ")}`).toBeLessThanOrEqual(1);
  return r;
}

// T11 — T11's own proof folder.
export const PROOF11 = join(REPO, "reports", "proof", "T11");
mkdirSync(PROOF11, { recursive: true });

export async function shot11(page: Page, name: string) {
  await settle(page);
  await page.screenshot({ path: join(PROOF11, name), fullPage: false });
}

export function save11(name: string, value: unknown) {
  writeFileSync(join(PROOF11, name), JSON.stringify(value, null, 2));
}
