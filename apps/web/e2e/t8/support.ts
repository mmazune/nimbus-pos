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
/** How many controls the last offScreenActions call hit-tested (logged per screen by rule10). */
let lastHitTested = 0;

export async function offScreenActions(page: Page): Promise<string[]> {
  const res = await page.evaluate(() => {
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
    // T14 (review round 1): a control in view must answer a tap where it is drawn. The viewport test
    // above missed a filled button cut by its card under the tab bar and a keypad row under the pay
    // bar. The filled button and every keypad key must answer at their top and bottom; any other
    // control at its centre, unless it is only scrolled out of a pane that scrolls.
    let checked = 0;
    const answers = (el: HTMLElement, x: number, y: number) => {
      const h = document.elementFromPoint(x, y);
      return Boolean(h && el.contains(h));
    };
    const scrolledOut = (el: HTMLElement, y: number) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (!/(auto|scroll)/.test(ps.overflowY) || p.scrollHeight <= p.clientHeight + 1) continue;
        const pr = p.getBoundingClientRect();
        if (y < pr.top || y > pr.bottom) return true;
      }
      return false;
    };
    for (const el of Array.from(scope.querySelectorAll<HTMLElement>("button, a[href], [role='button'], [role='tab'], input, select, textarea"))) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.closest("[aria-hidden='true'], [inert]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cx < 0 || cx >= window.innerWidth || cy < 0 || cy >= window.innerHeight) continue;
      checked += 1;
      // A chosen chip or tile is filled too, but it is a choice, not the action: it may scroll in its pane.
      const chosen = el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true";
      // Keypad keys are held whole on a laptop, where the drawings fit the keypad on one screen. On a
      // phone the pay pane scrolls its keypad under the fixed foot (the drawings show none there); a
      // PIN pad in a sheet is held whole at every size.
      const strict = (cs.backgroundColor === primaryRgb && !chosen && !el.closest("header, nav")) || (el.hasAttribute("data-key") && (window.innerWidth >= 640 || Boolean(el.closest('[role="dialog"]'))));
      const points = strict ? [r.top + Math.min(6, r.height / 4), r.bottom - Math.min(6, r.height / 4)] : [cy];
      // A filled action wholly scrolled out of its pane is a question of reach (the viewport check above),
      // not of a cover; a key is never let off.
      if (strict && !el.hasAttribute("data-key") && scrolledOut(el, r.top + 1) && scrolledOut(el, r.bottom - 1)) continue;
      for (const y of points) {
        if (y < 0 || y >= window.innerHeight) {
          if (strict) out.push(`cut by the screen edge: ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)} ${Math.round(r.top)}..${Math.round(r.bottom)}`);
          break;
        }
        if (answers(el, cx, y)) continue;
        // Any other control scrolled out of its pane at its centre.
        if (!strict && scrolledOut(el, y)) continue;
        const over = document.elementFromPoint(cx, y);
        // A page that scrolls as a whole (phones): content passes under the fixed bars on its way.
        const pageScrolls = (document.scrollingElement?.scrollHeight ?? 0) > window.innerHeight + 1;
        if (pageScrolls && over && /^(fixed|sticky)$/.test(getComputedStyle(over.closest("nav, header, footer, [data-touch-bar]") ?? over).position)) continue;
        // A whole-screen layer (the pay workspace over the floor) hides the screen under it on purpose.
        let layer: Element | null = over;
        while (layer && !(getComputedStyle(layer).position === "fixed" && layer.getBoundingClientRect().width >= window.innerWidth * 0.9 && layer.getBoundingClientRect().height >= window.innerHeight * 0.9)) layer = layer.parentElement;
        if (layer && !layer.contains(el)) continue;
        out.push(`covered: ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)} at y ${Math.round(y)} by ${over ? over.tagName.toLowerCase() + (over.getAttribute("data-kit") ? `[${over.getAttribute("data-kit")}]` : "") : "nothing"}`);
        break;
      }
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
    return { out, checked };
  });
  lastHitTested = res.checked;
  return res.out;
}

export async function rule10(page: Page, label: string, log: Record<string, unknown>) {
  const off = await offScreenActions(page);
  log[`${label} · actions off screen`] = off;
  log[`${label} · controls hit-tested`] = lastHitTested;
  expect(lastHitTested, `${label}: controls hit-tested`).toBeGreaterThan(0);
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
