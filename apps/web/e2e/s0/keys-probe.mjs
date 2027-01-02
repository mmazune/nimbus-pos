// S0, Done-when 8: keys and a screen reader, on every frame of the gallery.
//   PW_BASE_URL=http://localhost:4390 node e2e/s0/keys-probe.mjs [label]
// Each frame is opened alone, fitted to a laptop (1366 x 768) and a phone (390 x 844). Tab is pressed
// until focus comes round again. For every control that can be pressed on the screen:
//   reached   Tab lands on it
//   seen      while it has focus its look differs from its look at rest (ring, outline or ground),
//             and it is inside the window (scrolled into view)
//   named     the accessibility tree gives it a role and a name (what a screen reader says)
//   used      a control that is not a native button, link or field (role="button" on a div) answers
//             Enter: its key handler is found by pressing Enter and seeing the page change, or it is
//             listed
// Writes reports/proof/S0/keys-<label>.txt; exits 1 on any control not reached, not seen or not named.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { notItsScreen } from "./ranges.mjs";

const BASE = process.env.PW_BASE_URL || "http://localhost:4390";
const label = process.argv[2] || "run";
const ONLY = process.env.CASE_ONLY ? process.env.CASE_ONLY.split(",") : null;
const SIZES = [[1366, 768], [390, 844]];
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
mkdirSync(proof, { recursive: true });

const browser = await chromium.launch();
const list = await browser.newPage({ viewport: { width: 1366, height: 900 } });
await list.goto(`${BASE}/kit`, { waitUntil: "networkidle" });
await list.locator("[data-kit-frame]").first().waitFor();
let frames = await list.$$eval("[data-kit-frame]", (els) => [...new Set(els.map((e) => e.getAttribute("data-kit-frame")))]);
if (ONLY) frames = frames.filter((f) => ONLY.some((o) => f.startsWith(o)));
await list.close();

const CONTROLS = "button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex='-1']), [role='button'], [role='tab'], [role='switch'], [role='checkbox'], [role='radio'], [role='link'], [role='menuitem']";
const look = (el) => { const c = getComputedStyle(el); return [c.outlineStyle, c.outlineWidth, c.outlineColor, c.boxShadow, c.backgroundColor, c.borderColor].join("|"); };

const lines = [`# S0 Done-when 8: keys and a screen reader, ${new Date().toISOString()}, ${BASE}`, ""];
let faults = 0, controls = 0, keyed = 0, quiet = 0;
const ctx = await browser.newContext({ reducedMotion: "reduce" });
for (const [w, h] of SIZES) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: w, height: h });
  for (const f of frames) {
    if (notItsScreen(f, w)) { lines.push(`n/a   ${f} at ${w}x${h}: ${notItsScreen(f, w)}`); continue; }
    await page.goto(`${BASE}/kit?only=${encodeURIComponent(f)}&fit=1`, { waitUntil: "load" });
    await page.locator(`[data-kit-frame="${f}"]`).waitFor({ timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    // parts measure their box and may swap (a bar for a tab bar) after the first paint: mark only
    // once the frame's markup has stood still for three looks in a row
    for (let last = "", same = 0, i = 0; same < 3 && i < 40; i++) {
      const now = await page.locator(`[data-kit-frame="${f}"]`).evaluate((e) => e.innerHTML);
      same = now === last ? same + 1 : 0;
      last = now;
      await page.waitForTimeout(100);
    }
    // every control on the screen, marked so it can be found again
    const marked = await page.evaluate(([sel, lookSrc]) => {
      const look = new Function("el", `return (${lookSrc})(el)`);
      const shown = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden") return false; } const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const out = [];
      document.querySelectorAll(sel).forEach((el, i) => {
        if (!el.closest("[data-kit-frame]") || !shown(el) || el.disabled || el.getAttribute("aria-disabled") === "true") return;
        el.setAttribute("data-s0-k", String(i));
        out.push({ k: String(i), rest: look(el), what: `<${el.tagName.toLowerCase()}> "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24)}"` });
      });
      return out;
    }, [CONTROLS, look.toString()]);
    const all = marked.map((m) => m.k);
    const rest = Object.fromEntries(marked.map((m) => [m.k, m.rest]));
    const whatOf = Object.fromEntries(marked.map((m) => [m.k, m.what]));
    await page.evaluate(() => (document.activeElement && document.activeElement.blur && document.activeElement.blur(), document.body.focus()));
    const reached = new Map();
    for (let i = 0; i < all.length * 2 + 20; i++) {
      await page.keyboard.press("Tab");
      const k = await page.evaluate(() => document.activeElement?.getAttribute("data-s0-k") ?? null);
      if (k == null) { if (i > all.length) break; continue; }
      if (reached.has(k)) break;
      const el = page.locator(":focus");
      const seen = await el.evaluate((e, lookSrc) => {
        const look = new Function("el", `return (${lookSrc})(el)`);
        const r = e.getBoundingClientRect();
        return { now: look(e), inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
      }, look.toString());
      const snap = (await el.ariaSnapshot().catch(() => "")).split("\n")[0].trim();
      const native = await el.evaluate((e) => ["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"].includes(e.tagName));
      reached.set(k, { ...seen, changed: seen.now !== rest[k], snap, native });
    }
    // used: a control that is not native must answer Enter and Space itself. Press each key on it and
    // compare the frame before and after; where neither changes anything, click it: if the click
    // changes the frame the keys fail it, if nothing changes either way it is listed (no visible effect
    // to test in the gallery), never counted as passed.
    const frameHtml = () => page.locator(`[data-kit-frame="${f}"]`).evaluate((e) => e.innerHTML);
    const usedOf = new Map();
    for (const [k, r] of reached) {
      // a focusable region is a scroll box that takes focus so the keys can scroll it: nothing to press
      if (r.native || /^- region /.test(r.snap)) continue;
      const loc = page.locator(`[data-s0-k="${k}"]`);
      let used = "";
      for (const key of ["Enter", " "]) {
        if (!(await loc.count())) break;
        await loc.focus();
        const before = await frameHtml();
        await page.keyboard.press(key === " " ? "Space" : key);
        await page.waitForTimeout(120);
        const after = await frameHtml();
        if (after !== before) used = used ? `${used}+${key === " " ? "Space" : key}` : key === " " ? "Space" : key;
        if (after !== before) { await page.keyboard.press("Escape"); await page.waitForTimeout(60); }
      }
      if (!used && (await loc.count())) {
        const before = await frameHtml();
        await loc.click({ trial: false }).catch(() => {});
        await page.waitForTimeout(120);
        const after = await frameHtml();
        used = after !== before ? "FAIL" : "none";
        if (after !== before) { await page.keyboard.press("Escape"); await page.waitForTimeout(60); }
      }
      usedOf.set(k, used);
    }
    let here = 0;
    const bits = [];
    for (const k of all) {
      controls++;
      const r = reached.get(k);
      const what = r?.snap || whatOf[k];
      // a name holding a colon comes back quoted whole: - 'button "Place: switch"'
      const named = r && /^- '?[a-z]+ "[^"]+"/.test(r.snap);
      const used = usedOf.get(k);
      if (used !== undefined) { keyed++; if (used === "none") quiet++; }
      const fault = !r ? "not reached" : !r.changed ? "focus not seen" : !r.inView ? "focused out of view" : !named ? "no name" : used === "FAIL" ? "a click works, Enter and Space do not" : "";
      if (fault) { here++; bits.push(`  ${fault}: ${what}`); }
      else if (used === "none") bits.push(`  listed, no visible effect to test by click or key: ${what}`);
    }
    faults += here;
    lines.push(`${here ? "FAULT" : "ok   "} ${f} at ${w}x${h}: ${all.length} controls, ${reached.size} reached by Tab, ${[...usedOf.values()].filter((u) => u && u !== "none" && u !== "FAIL").length} of ${usedOf.size} not native answered the keys, ${here} faults`);
    lines.push(...bits.slice(0, 8));
    if (bits.length > 8) lines.push(`  and ${bits.length - 8} more`);
  }
  await page.close();
}
await browser.close();
lines.push("", `${controls} controls looked at, ${keyed} of them not native and pressed with Enter and Space (${quiet} with no visible effect to test, listed), ${faults} faults`);
writeFileSync(`${proof}keys-${label}.txt`, lines.join("\n") + "\n");
console.log(lines.filter((l) => !l.startsWith("  ")).join("\n"));
process.exit(faults || !controls ? 1 : 0);
