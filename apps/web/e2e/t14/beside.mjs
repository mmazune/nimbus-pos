// T14 — Done-when 3: each new screen beside its drawing. Reads reports/proof/T14/<shot>.png and
// design/screens/png/<drawing>.png (or reports/T14-drawings/<drawing>.png for a drawing T14 made),
// writes reports/proof/T14/beside/<shot>.png and BESIDE.md.
//   PLAYWRIGHT_BROWSERS_PATH=… node e2e/t14/beside.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../../../../", import.meta.url).pathname;
const proof = `${root}reports/proof/T14/`;
const drawn = [`${root}design/screens/png/`, `${root}reports/T14-drawings/`];
export const PAIRS = [
  ["Supervisor-Void", "Supervisor-Void"],
  ["Supervisor-Void-Phone", "Supervisor-Void"],
  ["Ask-Void-Pin", "Supervisor-Void"],
  ["Ask-Void-Pin-Phone", "Supervisor-Void"],
  ["Discount", "Discount"],
  ["Discount-Phone", "Discount-Phone"],
  ["Ask-Waiting", "Discount"],
  ["Ask-Waiting-Phone", "Discount-Phone"],
  ["Supervisor-Approvals", "Supervisor-Approvals"],
  ["Supervisor-Approvals-Phone", "Supervisor-Approvals"],
  ["Approvals-Stale", "Supervisor-Approvals"],
  ["Supervisor-Team", "Supervisor-Team"],
  ["Supervisor-Team-Phone", "Supervisor-Team-Phone"],
  ["Bill", "Bill-Phone"],
  ["Bill-Phone", "Bill-Phone"],
  ["Bill-Printed", "Bill-Phone"],
  ["Bill-Printed-Phone", "Bill-Phone"],
  ["Pay-Bill-Changed", "Pay-Bill-Changed"],
  ["Pay-Bill-Changed-Phone", "Pay-Bill-Changed-Phone"],
  ["Cashier-Receipts", "Cashier-Receipts"],
  ["Cashier-Receipts-Phone", "Cashier-Receipts"],
  ["Print-Queue", "Print-Queue"],
  ["Print-Queue-Phone", "Print-Queue"],
  ["Order-Held", "Offline-Held"],
  ["Order-Held-Phone", "Offline-Held-Phone"],
  ["Offline-Held", "Offline-Held"],
  ["Offline-Held-Phone", "Offline-Held-Phone"],
  ["Pay-Lost-Answer", "Pay-Bill-Changed"],
];

const drawingOf = (name) => drawn.map((d) => `${d}${name}.png`).find((p) => existsSync(p));
mkdirSync(`${proof}beside`, { recursive: true });
const browser = await chromium.launch();
// T14's own drawings (HTML on the kit's CSS) are rendered to PNG first, at their drawn size.
for (const f of readdirSync(drawn[1]).filter((n) => n.endsWith(".html"))) {
  const d = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await d.goto(`file://${drawn[1]}${f}`);
  await d.waitForTimeout(200);
  await d.screenshot({ path: `${drawn[1]}${f.replace(/\.html$/, ".png")}` });
  await d.close();
}
const page = await browser.newPage({ viewport: { width: 2000, height: 1000 } });
const lines = ["# T14 screens beside their drawings", "", "Left: the drawing. Right: the built screen on the demo venue (production build).", "", "| Built screen | Drawing | Side by side |", "|---|---|---|"];
let made = 0;
for (const [shot, drawing] of PAIRS) {
  const a = drawingOf(drawing);
  const b = `${proof}${shot}.png`;
  if (!existsSync(b)) {
    lines.push(`| ${shot} | ${drawing} | not taken |`);
    continue;
  }
  const img = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
  await page.setContent(`<body style="margin:0;background:#E5E7EB;font:16px sans-serif"><div style="display:flex;gap:24px;padding:24px;align-items:flex-start">
    <figure style="margin:0;flex:1"><figcaption style="margin-bottom:8px">Drawing · ${drawing}</figcaption>${a ? `<img style="width:100%" src="${img(a)}">` : "no drawing"}</figure>
    <figure style="margin:0;flex:1"><figcaption style="margin-bottom:8px">Built · ${shot}</figcaption><img style="width:100%" src="${img(b)}"></figure></div></body>`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${proof}beside/${shot}.png`, fullPage: true });
  made += 1;
  const rel = a ? a.replace(root, "../../../") : "";
  lines.push(`| [${shot}](${shot}.png) | ${a ? `[${drawing}](${rel})` : `${drawing} (none)`} | [beside](beside/${shot}.png) |`);
}
writeFileSync(`${proof}BESIDE.md`, lines.join("\n") + "\n");
await browser.close();
console.log(`beside: ${made} of ${PAIRS.length} pairs`);
