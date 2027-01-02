// S0, Done-when 1: the real case on the gallery. Every frame of /kit (the cases at 20:12 and 23:48
// among them) is opened alone and fitted to the window, at 360, 390, 800, 1366 and 1920, in the three
// sizes of letters, and the rendered screen is read:
//   cut       a line of text whose box is narrower than its text (overflow hidden, ellipsis), or
//             whose letters fall outside a box that clips them
//   on text   two lines of text whose letters cross (not one inside the other)
//   sideways  the page, or any box inside it, scrolls sideways
// Only what is drawn counts: nothing with no box, nothing hidden, no screen-reader-only text.
//   PW_BASE_URL=http://localhost:4390 node e2e/s0/gallery-case.mjs [label]
// Writes reports/proof/S0/gallery-case-<label>.txt; exits 1 on any hit, and when it read nothing.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.PW_BASE_URL || "http://localhost:4390";
const label = process.argv[2] || "run";
const ONLY = process.env.CASE_ONLY ? process.env.CASE_ONLY.split(",") : null;
const SIZES = [[360, 780], [390, 844], [800, 1280], [1366, 768], [1920, 1080]];
const TEXT = ["s", "m", "l"];
// Parts made for one kind of screen are read only at the widths of that screen (S0-D23). The terminal
// parts (the bar at the foot of a terminal, its headers and its sheets) stand on screens of 1024 and
// wider: a phone has the phone bar, the header band and the bottom sheet instead. The manager's
// laptop frame (menu at the top) is for a machine with a mouse, 800 and wider. Every width left out
// is written in the result as "not its screen", never skipped in silence.
import { notItsScreen } from "./ranges.mjs";
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
mkdirSync(proof, { recursive: true });

const browser = await chromium.launch();
const list = await browser.newPage({ viewport: { width: 1366, height: 900 } });
await list.goto(`${BASE}/kit`, { waitUntil: "networkidle" });
await list.locator("[data-kit-frame]").first().waitFor();
let frames = await list.$$eval("[data-kit-frame]", (els) => [...new Set(els.map((e) => e.getAttribute("data-kit-frame")))]);
if (ONLY) frames = frames.filter((f) => ONLY.some((o) => f.startsWith(o)));
await list.close();

/** Runs in the page: every fault on the screen. */
function read() {
  const out = { texts: 0, cut: [], onText: [], sideways: [] };
  const name = (el) => {
    const part = el.closest("[data-kit-part]")?.getAttribute("data-kit-part");
    return `${part ? part + " " : ""}<${el.tagName.toLowerCase()}> "${el.textContent.trim().slice(0, 28)}"`;
  };
  const shown = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.display === "none" || c.visibility === "hidden" || Number(c.opacity) === 0) return false;
      if (e.clientWidth <= 1 && e.clientHeight <= 1 && c.position === "absolute") return false; // sr-only
      if (c.position === "absolute" && /rect\(0px,? 0px,? 0px,? 0px\)/.test(c.clip)) return false; // sr-only by clip
      if (e.getAttribute("aria-hidden") === "true" && e.tagName.toLowerCase() === "svg") return false;
    }
    return true;
  };
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 1) out.sideways.push(`the page: ${doc.scrollWidth} in ${doc.clientWidth}`);
  const fr = document.querySelector("[data-kit-frame]");
  if (fr && fr.scrollWidth > fr.clientWidth + 1) out.sideways.push(`the frame: ${fr.scrollWidth} in ${fr.clientWidth}`);
  const leaves = [];
  for (const el of document.body.querySelectorAll("*")) {
    const c = getComputedStyle(el);
    if ((c.overflowX === "auto" || c.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1 && shown(el))
      out.sideways.push(`${name(el)}: ${el.scrollWidth} in ${el.clientWidth}`);
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length || !shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const range = document.createRange();
    const rects = [];
    for (const n of own) {
      range.selectNodeContents(n);
      for (const q of range.getClientRects()) if (q.width > 0.5 && q.height > 0.5) rects.push(q);
    }
    if (!rects.length) continue;
    out.texts++;
    // what of it can be seen: each box that clips or scrolls it cuts its letters to that box
    let vis = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ac = getComputedStyle(a);
      if (ac.overflowX === "visible" && ac.overflowY === "visible") continue;
      const b = a.getBoundingClientRect();
      vis = { left: Math.max(vis.left, b.left), top: Math.max(vis.top, b.top), right: Math.min(vis.right, b.right), bottom: Math.min(vis.bottom, b.bottom) };
    }
    const seen = rects
      .map((q) => ({ left: Math.max(q.left, vis.left), top: Math.max(q.top, vis.top), right: Math.min(q.right, vis.right), bottom: Math.min(q.bottom, vis.bottom) }))
      .filter((q) => q.right - q.left > 0.5 && q.bottom - q.top > 0.5);
    leaves.push({ el, rects: seen });
    if ((c.overflowX !== "visible" || c.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1)
      out.cut.push(`${name(el)}: text ${el.scrollWidth} in a box of ${el.clientWidth}`);
    else if (rects.some((q) => q.left < -1)) {
      // past the window's left edge: no scroll reaches it
      const off = rects.find((q) => q.left < -1);
      out.cut.push(`${name(el)}: letters at ${Math.round(off.left)},${Math.round(off.top)}-${Math.round(off.right)},${Math.round(off.bottom)} past the window's left edge`);
    } else {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ac = getComputedStyle(a);
        const clips = ac.overflowX === "hidden" || ac.overflowX === "clip" || ac.overflowY === "hidden" || ac.overflowY === "clip";
        const scrolls = ["auto", "scroll"].includes(ac.overflowX) || ["auto", "scroll"].includes(ac.overflowY);
        if (scrolls) {
          // a scroller reaches what is below and to the right of its start, never what is to its left or above
          const b = a.getBoundingClientRect();
          const off = rects.find((q) => q.left < b.left - 1 - a.scrollLeft);
          if (off) out.cut.push(`${name(el)}: letters at ${Math.round(off.left)},${Math.round(off.top)} left of ${name(a)}, which scrolls from ${Math.round(b.left)}`);
          break;
        }
        if (!clips) continue;
        const b = a.getBoundingClientRect();
        const off = rects.find((q) => q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1);
        if (off) {
          out.cut.push(`${name(el)}: letters at ${Math.round(off.left)},${Math.round(off.top)}-${Math.round(off.right)},${Math.round(off.bottom)} outside ${name(a)} ${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)}`);
          break;
        }
      }
    }
  }
  // Two lines that cross are both seen unless something with a ground of its own (a panel, a sheet,
  // a bar) lies over one of them at that point: then the one beneath is covered, not crossed.
  const bothSeen = (a, b, x, y) => {
    const top = document.elementFromPoint(x, y);
    if (!top) return true;
    const over = a.contains(top) || a === top ? a : b.contains(top) || b === top ? b : null;
    const under = over === a ? b : a;
    let common = over || top;
    while (common && !common.contains(under)) common = common.parentElement;
    let ground = false, laid = false;
    for (let e = top; e && e !== common; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.backgroundColor && c.backgroundColor !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c.backgroundColor)) ground = true;
      if (["fixed", "absolute", "sticky"].includes(c.position)) laid = true;
    }
    return !(ground && laid);
  };
  for (let i = 0; i < leaves.length; i++)
    for (let j = i + 1; j < leaves.length; j++) {
      const A = leaves[i], B = leaves[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      for (const p of A.rects)
        for (const q of B.rects) {
          const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          if (w > 2 && h > 2 && bothSeen(A.el, B.el, Math.max(p.left, q.left) + w / 2, Math.max(p.top, q.top) + h / 2))
            out.onText.push(`${name(A.el)} crosses ${name(B.el)} by ${Math.round(w)}x${Math.round(h)}`);
        }
    }
  out.onText = [...new Set(out.onText)];
  return out;
}

const lines = [`# S0 Done-when 1: the real case on the gallery, ${new Date().toISOString()}`, `# ${BASE}, ${frames.length} frames x ${SIZES.length} sizes x ${TEXT.length} sizes of letters`, ""];
let hits = 0, looks = 0, texts = 0;
const ctx = await browser.newContext({ reducedMotion: "reduce" });
for (const t of TEXT) {
  await ctx.clearCookies();
  for (const [w, h] of SIZES) {
    const page = await ctx.newPage();
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript((t) => { try { localStorage.setItem("nimbus.textSize", t); } catch {} }, t);
    for (const f of frames) {
      if (notItsScreen(f, w)) { lines.push(`n/a   ${f} at ${w}x${h}, letters ${t}: ${notItsScreen(f, w)}`); continue; }
      await page.goto(`${BASE}/kit?only=${encodeURIComponent(f)}&fit=1`, { waitUntil: "load" });
      const frame = page.locator(`[data-kit-frame="${f}"]`);
      await frame.waitFor({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(120);
      const r = await page.evaluate(read);
      looks++;
      texts += r.texts;
      const n = r.cut.length + r.onText.length + r.sideways.length;
      hits += n;
      lines.push(`${n ? "FAULT" : "ok   "} ${f} at ${w}x${h}, letters ${t}: ${r.texts} lines read, cut ${r.cut.length}, on text ${r.onText.length}, sideways ${r.sideways.length}`);
      for (const x of [...r.cut.slice(0, 4).map((s) => "  cut: " + s), ...r.onText.slice(0, 4).map((s) => "  on text: " + s), ...r.sideways.slice(0, 2).map((s) => "  sideways: " + s)]) lines.push(x);
    }
    await page.close();
  }
}
await browser.close();
lines.push("", `looked ${looks} times, ${texts} lines of text read, ${hits} faults`);
writeFileSync(`${proof}gallery-case-${label}.txt`, lines.join("\n") + "\n");
console.log(lines.filter((l) => l.startsWith("FAULT") || l.startsWith("looked")).slice(0, 60).join("\n"));
process.exit(hits || !looks || !texts ? 1 : 0);
