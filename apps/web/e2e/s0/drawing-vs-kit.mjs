// S0 part 7, Done-when 2: each part of the kit beside its picture out of the drawing.
//   loadmaster run browser-probe -- e2e/s0/drawing-vs-kit.mjs [label]
// The drawing (design/venue/index.html) is opened as a file and driven by its own APP (role, situation),
// the kit from the running web app (/kit?only=<frame>). For each pair, at the same width, it takes the
// first part of that kind on each side and measures: size, where its first line of words sits inside
// it, its ground, its ink, its letter size and weight, its corner; and the two pictures, pixel by pixel.
// Writes reports/proof/S0/drawing-vs-kit-<label>.tsv and the pictures to reports/proof/S0/drawing/
// (pictures stay out of git). Reads nothing secret.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const label = process.argv[2] || "run";
const WEB = process.env.PW_BASE_URL;
const drawing = new URL("../../../../design/venue/index.html", import.meta.url).pathname;
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
const pics = join(proof, "drawing");
mkdirSync(pics, { recursive: true });

// id, the drawing's role and house, width, the drawing's selector; the kit frame and selector.
const PAIRS = [
  ["table-mine", "waiter", "ok", 1366, ".tbl.mine", "stage-tables", '[data-kit-part="stage-table"][data-whose="mine"]'],
  ["table-free", "waiter", "ok", 1366, ".tbl:not(.mine):not(.add):not(.tw)", "stage-tables", '[data-kit-part="stage-table"][data-whose="free"]'],
  ["table-mine-phone", "waiter", "ok", 390, ".tbl.mine", "stage-tables-phone", '[data-kit-part="stage-table"][data-whose="mine"]'],
  ["table-add", "waiter", "ok", 1366, ".tbl.add", "stage-tables", '[data-kit-part="stage-add"]'],
  ["jump", "owner", "ok", 1366, ".jmp button", "case-floor-20:12-1920", '[data-kit-part="stage-jump"]', "F1"],
  ["ticket", "chef", "ok", 1366, ".tkt:not(.rest)", "case-board-20:12", '[data-kit-part="stage-ticket"]'],
  ["ticket-head", "chef", "ok", 1366, ".tkt:not(.rest) .tkh", "case-board-20:12", '[data-kit-part="stage-ticket"] [data-kit-part="ticket-head"]'],
  ["lane-head", "chef", "ok", 1366, ".gl", "case-board-20:12", '[data-kit-part="lane-head"]'],
  // The wall is drawn for a 1280 x 720 television and zoomed to the screen it stands on: compared there.
  ["wall", "kwall", "ok", 1280, ".wall", "case-wall-20:12-1280", '[data-kit-part="stage-wall"]'],
  ["wall-ticket", "kwall", "ok", 1280, ".wall .tkt:not(.rest)", "case-wall-20:12-1280", '[data-kit-part="stage-wall"] [data-kit-part="stage-ticket"]'],
  ["pad-key", "kwall", "ok", 1280, '[data-a="wkey"]:not(.ent)', "case-wall-20:12-1280", '[data-kit-part="pad-key"]'],
  ["lead-card", "owner", "ok", 1366, ".m-sh .hero", "page-parts-1366", '[data-kit-part="lead-card"]', "O1"],
  ["tile", "owner", "ok", 1366, ".m-sh .tile", "page-parts-1366", '[data-kit-part="page-tile"]', "O1"],
  ["button-filled", "owner", "ok", 1366, ".btn.p", "page-parts-1366", '[data-kit-part="buttons"] button[data-size="laptop"][data-tone="filled"]', "O1"],
  ["button-filled-touch", "waiter", "ok", 390, ".btn.p", "page-parts-390", '[data-kit-part="buttons"] button[data-size="touch"][data-tone="filled"]', "F7"],
  ["field", "owner", "ok", 1366, ".fld input", "page-parts-1366", '[data-kit-part="field"]', "O12"],
  ["heat", "owner", "ok", 1366, ".m-sh .heat", "page-parts-1366", '[data-kit-part="chart-heat"]', "O4"],
  ["waffle", "owner", "ok", 1366, ".m-sh .mosaic", "page-parts-1366", '[data-kit-part="chart-waffle"]', "O4"],
  // the parts the first fresh review named
  ["ticket-tag", "chef", "ok", 1366, ".tkt .tg1.ag", "case-board-20:12", '[data-warn="again"]'],
  ["ticket-pace", "chef", "ok", 1366, ".tkt:not(.rest) .pace", "case-board-20:12", '[data-kit-part="ticket-head"] > i'],
  ["band-phone", "waiter", "ok", 390, ".tbl.mine .bn", "stage-tables-phone", '[data-kit-part="stage-band"]'],
  ["tab-badge", "waiter", "ok", 390, "nav button .n", "tabbar-waiter", 'nav a span[aria-hidden="true"]'],
  ["top-menu", "manager", "ok", 1366, ".m-sh .top", "frame-manager-laptop", 'nav[data-menu="top"]'],
];

const MEASURE = (el) => {
  const r0 = el.getBoundingClientRect();
  // The drawing zooms and scales its machines to the window ("fit"); sizes are read in the part's own
  // CSS pixels (offsetWidth), and places are divided by the same scale.
  const k = el.offsetWidth ? r0.width / el.offsetWidth : 1;
  const r = { left: r0.left, top: r0.top, x: r0.x, y: r0.y, width: el.offsetWidth || r0.width, height: el.offsetHeight || r0.height };
  const s = getComputedStyle(el);
  // the first line of words inside it: where it sits, how large
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const t = walker.nextNode();
  let inner = null;
  if (t) {
    const range = document.createRange();
    range.selectNodeContents(t);
    const q = range.getClientRects()[0];
    const ps = getComputedStyle(t.parentElement);
    if (q) inner = { dx: Math.round((q.left - r.left) / k), dy: Math.round((q.top - r.top) / k), size: ps.fontSize, weight: ps.fontWeight, ink: ps.color, text: t.textContent.trim().slice(0, 24) };
  }
  let ground = s.backgroundColor;
  for (let e = el; e && /rgba\(0, 0, 0, 0\)|transparent/.test(ground); e = e.parentElement) ground = getComputedStyle(e).backgroundColor;
  return { x: r.x, y: r.y, w: Math.round(r.width), h: Math.round(r.height), k: Math.round(k * 1000) / 1000, ground, radius: s.borderTopLeftRadius, inner };
};

const browser = await chromium.launch();
const rows = [["part", "width", "drawing w×h", "kit w×h", "Δw", "Δh", "Δ words x,y", "ground drawing", "ground kit", "ground equal", "ink equal", "letters drawing", "letters kit", "corner d/k", "pixels differing", "verdict"].join("\t")];
const found = { d: 0, k: 0 };

async function drawingShot(role, sit, width, sel, id, code) {
  const height = width === 1280 ? 720 : 1000;
  const p = await browser.newPage({ viewport: { width, height: height + 52 }, reducedMotion: "reduce" });
  await p.goto("file://" + drawing);
  await p.evaluate(([role, sit, code]) => {
    window.APP.situation(sit);
    window.APP.setRole(window.APP.devs[0], role);
    // eslint-disable-next-line no-undef
    if (code) SHELL.go(window.APP.devs[0], code);
    window.APP.drawAll();
  }, [role, sit, code]);
  await p.waitForTimeout(300);
  const el = await p.evaluateHandle((sel) => [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && e.getBoundingClientRect().width > 4) || null, sel);
  const m = (await el.jsonValue()) === null ? null : await p.evaluate(MEASURE, el);
  if (m) await el.asElement().screenshot({ path: join(pics, `${id}-drawing.png`) }).catch(() => {});
  await p.close();
  return m;
}
async function kitShot(frame, width, sel, id, drawnWidth) {
  const p = await browser.newPage({ viewport: { width, height: width === 1280 ? 720 : 1000 }, reducedMotion: "reduce" });
  await p.goto(`${WEB}/kit?only=${encodeURIComponent(frame)}`, { waitUntil: "load" });
  await p.waitForSelector('[data-kit-ready="yes"]', { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(200);
  const el = await p.evaluateHandle((sel) => [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && e.getBoundingClientRect().width > 4) || null, sel);
  if ((await el.jsonValue()) === null) { await p.close(); return null; }
  // like for like: the part is given the drawing's width (the box it stands in differs between the
  // drawing's screen and the gallery's sample), so a size that still differs is the part's own
  if (drawnWidth) {
    await p.evaluate(([e, w]) => { e.style.width = `${w}px`; e.style.minWidth = `${w}px`; e.style.maxWidth = `${w}px`; e.style.flex = "none"; e.style.justifySelf = "start"; }, [el, drawnWidth]);
    await p.waitForTimeout(150);
  }
  const m = await p.evaluate(MEASURE, el);
  await el.asElement().screenshot({ path: join(pics, `${id}-kit.png`) }).catch(() => {});
  await p.close();
  return m;
}
// pixels that differ by more than 24 in any channel, over the part of the two pictures that overlap
async function pixelShare(id) {
  const p = await browser.newPage();
  let a, b;
  try { a = readFileSync(join(pics, `${id}-drawing.png`)).toString("base64"); b = readFileSync(join(pics, `${id}-kit.png`)).toString("base64"); } catch { await p.close(); return null; }
  const share = await p.evaluate(async ([a, b]) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "data:image/png;base64," + s; });
    const [A, B] = await Promise.all([load(a), load(b)]);
    const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
    const px = (I) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.drawImage(I, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const da = px(A), db = px(B);
    let n = 0;
    for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) > 24 || Math.abs(da[i + 1] - db[i + 1]) > 24 || Math.abs(da[i + 2] - db[i + 2]) > 24) n++;
    const all = Math.max(A.width, B.width) * Math.max(A.height, B.height);
    return (n + (all - w * h)) / all;
  }, [a, b]);
  await p.close();
  return share;
}

for (const [id, role, sit, width, dsel, frame, ksel, code] of PAIRS) {
  const d = await drawingShot(role, sit, width, dsel, id, code).catch((e) => (console.log(`s0-draw: ${id} drawing: ${String(e.message).split("\n")[0]}`), null));
  const k = await kitShot(frame, width, ksel, id, d?.w).catch((e) => (console.log(`s0-draw: ${id} kit: ${String(e.message).split("\n")[0]}`), null));
  if (d) found.d++;
  if (k) found.k++;
  if (!d || !k) {
    rows.push([id, width, d ? `${d.w}×${d.h}` : "not found", k ? `${k.w}×${k.h}` : "not found", "", "", "", "", "", "", "", "", "", "", "", "missing"].join("\t"));
    console.log(`s0-draw: ${id} ${d ? "" : "drawing part not found "}${k ? "" : "kit part not found"}`);
    continue;
  }
  // Pictures are compared pixel by pixel only when the drawing was not scaled for the window.
  const share = Math.abs(d.k - 1) < 0.01 ? await pixelShare(id) : null;
  const dw = k.w - d.w, dh = k.h - d.h;
  const wx = d.inner && k.inner ? `${k.inner.dx - d.inner.dx},${k.inner.dy - d.inner.dy}` : "";
  const gEq = d.ground === k.ground, iEq = d.inner && k.inner ? d.inner.ink === k.inner.ink : false;
  const within = Math.abs(dw) <= 2 && Math.abs(dh) <= 2 && (!wx || wx.split(",").every((v) => Math.abs(+v) <= 2));
  rows.push([
    id, width, `${d.w}×${d.h}`, `${k.w}×${k.h}`, dw, dh, wx, d.ground, k.ground, gEq ? "yes" : "no", iEq ? "yes" : "no",
    d.inner ? `${d.inner.size} ${d.inner.weight} "${d.inner.text}"` : "", k.inner ? `${k.inner.size} ${k.inner.weight} "${k.inner.text}"` : "",
    `${d.radius}/${k.radius}`, share === null ? `scaled ${d.k}` : `${(share * 100).toFixed(1)}%`, within && gEq && iEq ? "within" : "differs",
  ].join("\t"));
  console.log(`s0-draw: ${id} d ${d.w}x${d.h} k ${k.w}x${k.h} ground ${gEq ? "=" : "≠"} ink ${iEq ? "=" : "≠"} words ${wx} px ${share === null ? "?" : (share * 100).toFixed(1) + "%"}`);
}
await browser.close();
writeFileSync(join(proof, `drawing-vs-kit-${label}.tsv`), rows.join("\n") + "\n");
console.log(`s0-draw: ${PAIRS.length} pairs; drawing parts found ${found.d}, kit parts found ${found.k}`);
process.exit(found.d === PAIRS.length && found.k === PAIRS.length ? 0 : 1);
