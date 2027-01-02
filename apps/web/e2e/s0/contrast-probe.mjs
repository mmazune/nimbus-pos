// S0, Done-when 4: every pair of text and ground, as drawn on the screen.
//   PW_BASE_URL=http://localhost:4390 node e2e/s0/contrast-probe.mjs [label]
// Each gallery frame alone, fitted to 1366 x 768 and to 390 x 844. For every line of words that is
// shown (not screen-reader-only, not hidden, with a box), its ink and the first solid ground behind it
// (walking up from the words; a see-through ground is mixed onto the one under it) give a contrast
// ratio (WCAG 2.x). The rule: 4.5 to 1, or 3 to 1 for big words (24 px, or 18.66 px bold). A disabled
// control is listed but not counted (WCAG 1.4.3 excepts it). Writes reports/proof/S0/contrast-<label>.txt
// with the lowest pair and every pair under the rule; exits 1 on any.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.PW_BASE_URL || "http://localhost:4390";
const label = process.argv[2] || "run";
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
mkdirSync(proof, { recursive: true });

const browser = await chromium.launch();
const list = await browser.newPage({ viewport: { width: 1366, height: 900 } });
await list.goto(`${BASE}/kit`, { waitUntil: "networkidle" });
await list.locator("[data-kit-frame]").first().waitFor();
const frames = await list.$$eval("[data-kit-frame]", (els) => [...new Set(els.map((e) => e.getAttribute("data-kit-frame")))]);
await list.close();

function measure() {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const hidden = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden" || Number(c.opacity) === 0) return true; if (c.position === "absolute" && (c.clip === "rect(0px, 0px, 0px, 0px)" || (parseFloat(c.width) <= 1 && parseFloat(c.height) <= 1))) return true; } return false; };
  const ground = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.backgroundImage && c.backgroundImage !== "none") return { img: true };
      const bg = parse(c.backgroundColor);
      if (bg && bg.a > 0) { layers.push(bg); if (bg.a >= 1) break; }
    }
    let g = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) g = over(layers[i], g);
    return g;
  };
  const out = [];
  const root = document.querySelector("[data-kit-frame]");
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || seen.has(el) || hidden(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const c = getComputedStyle(el);
    const g = ground(el);
    if (g.img) continue; // a hatch or a picture: no single ground to measure against
    const ink = over(parse(c.color), g);
    const size = parseFloat(c.fontSize), bold = Number(c.fontWeight) >= 700;
    const big = size >= 24 || (bold && size >= 18.66);
    const disabled = Boolean(el.closest("[disabled],[aria-disabled='true']"));
    out.push({ t: n.textContent.trim().slice(0, 28), ratio: ratio(ink, g), need: big ? 3 : 4.5, ink: c.color, ground: `rgb(${Math.round(g.r)}, ${Math.round(g.g)}, ${Math.round(g.b)})`, size, disabled });
  }
  return out;
}

const lines = [`# S0 Done-when 4: every pair of text and ground, as drawn, ${new Date().toISOString()}, ${BASE}`, ""];
let pairs = 0, under = 0, low = null;
const pairSet = new Map();
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  for (const f of frames) {
    await page.goto(`${BASE}/kit?only=${encodeURIComponent(f)}&fit=1`, { waitUntil: "load" });
    await page.locator(`[data-kit-frame="${f}"]`).waitFor({ timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    for (const p of await page.evaluate(measure)) {
      pairs++;
      pairSet.set(`${p.ink} on ${p.ground}`, Math.min(pairSet.get(`${p.ink} on ${p.ground}`) ?? 99, p.ratio));
      if (p.disabled) continue;
      if (!low || p.ratio < low.ratio) low = { ...p, f, w };
      if (p.ratio < p.need) { under++; lines.push(`UNDER ${f} at ${w}: "${p.t}" ${p.ratio.toFixed(2)} to 1 (needs ${p.need}), ${p.ink} on ${p.ground}, ${p.size}px`); }
    }
  }
  await page.close();
}
await browser.close();
lines.push("", `${pairs} lines of words measured in ${frames.length} frames at 1366 and 390; ${pairSet.size} different pairs of ink and ground`);
lines.push(`lowest: "${low.t}" in ${low.f} at ${low.w}, ${low.ratio.toFixed(2)} to 1 (needs ${low.need}), ${low.ink} on ${low.ground}`);
lines.push(`${under} under the rule`);
writeFileSync(`${proof}contrast-${label}.txt`, lines.join("\n") + "\n");
console.log(lines.slice(-3).join("\n"));
process.exit(under || !pairs ? 1 : 0);
