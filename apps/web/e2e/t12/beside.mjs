// T12 — Done-when 2: each drawn report, day close, Today and settings screen beside its drawing.
// Reads reports/proof/T12/<shot>.png and design/screens/png/<drawing>.png; writes
// reports/proof/T12/beside/<shot>.png and reports/proof/T12/BESIDE.md.
//   PLAYWRIGHT_BROWSERS_PATH=… node e2e/t12/beside.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../../../../", import.meta.url).pathname;
const proof = `${root}reports/proof/T12/`;
const drawings = `${root}design/screens/png/`;
const REPORTS = ["Report-Day", "Report-Till", "Report-Voids", "Report-Sales-By-Item", "Report-Ticket-Times", "Report-Stock-On-Hand", "Report-Count-Differences", "Report-Cost-Margin"];
export const PAIRS = [
  ...REPORTS.flatMap((r) => [[r, r], [`${r}-Phone`, `${r}-Phone`]]),
  ["Manager-Waste-Report", "Manager-Waste-Report"],
  ["Manager-Waste-Report-Phone", "Manager-Waste-Report"],
  ["Report-Day-Closed", "Report-Day"],
  ["Owner-Phone-Report-Day", "Report-Day-Phone"],
  ["Day-Close", "Day-Close"],
  ["Day-Close-Ready", "Day-Close"],
  ["Day-Close-Walk-Out", "Day-Close"],
  ["Day-Close-Change-Method", "Day-Close"],
  ["Day-Close-Phone", "Day-Close-Phone"],
  ["Day-Close-Phone-Ways-Out", "Day-Close-Phone"],
  ["Manager-Today", "Manager-Today"],
  ["Manager-Today-Phone", "Manager-Today-Phone"],
  ["Owner-Phone-Today", "Owner-Phone-Today"],
  ["Owner-Phone-Today-Day-Report", "Owner-Phone-Today"],
  ["Owner-Today-Laptop", "Owner-Branches"],
  ["Owner-Branches", "Owner-Branches"],
  ["Owner-Alerts", "Owner-Branches"],
  ["Accountant-Today", "Accountant-Costs"],
  ["Accountant-Costs", "Accountant-Costs"],
  ["Accountant-Costs-Dishes", "Accountant-Costs"],
  ["Accountant-Phone-Costs", "Accountant-Phone-Costs"],
  ["Accountant-Phone-Costs-Dishes", "Accountant-Phone-Costs"],
  ["Accountant-Report-Cost-Margin", "Report-Cost-Margin"],
  ["Settings-Limits", "Settings-Limits"],
  ["Settings-Limits-Phone", "Settings-Limits-Phone"],
  ["Settings-Stations", "Settings-Stations"],
  ["Settings-Stations-Phone", "Settings-Stations-Phone"],
  ["Settings-Business-Day", "Settings-Business-Day"],
  ["Settings-Business-Day-Phone", "Settings-Business-Day-Phone"],
  ["Settings-Stock", "Settings-Limits"],
  ["Settings-Stock-Phone", "Settings-Limits-Phone"],
  ["Settings-Money", "Settings-Limits"],
  ["Settings-Money-Phone", "Settings-Limits-Phone"],
  ["Settings-Happy-Hours", "Settings-Limits"],
  ["Settings-Happy-Hours-Phone", "Settings-Limits-Phone"],
  ["Owner-Branch", "Owner-Branch"],
  ["Owner-Branch-Phone", "Owner-Branch-Phone"],
  ["Owner-Branches-Phone", "Owner-Branches-Phone"],
  ["Owner-Alerts-Phone", "Owner-Phone-Today"],
  ["Manager-Item", "Manager-Item"],
  ["Manager-Item-Phone", "Manager-Item"],
  ["Accountant-Today-Phone", "Accountant-Phone-Costs"],
  ["Report-Choose-Dates", "Report-Voids"],
  ["Report-Other-Dates-Phone", "Report-Voids-Phone"],
  ["Day-Close-Count", "Day-Close"],
  ["Day-Close-Reference", "Day-Close"],
  ["Day-Close-Carry", "Day-Close"],
  ["Day-Close-Carry-Phone", "Day-Close-Phone"],
  ["Reports-List", "Report-Day"],
  ["Reports-List-Phone", "Report-Day-Phone"],
];

mkdirSync(`${proof}beside`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2000, height: 1000 } });
const lines = ["# T12 screens beside their drawings", "", "Left: the approved drawing (or, for a screen with no drawing of its own, the drawn layout it follows, SCREENS-2 group 9). Right: the built screen on the demo venue (production build, last of the three runs).", "", "| Built screen | Drawing | Side by side |", "|---|---|---|"];
for (const [shot, drawing] of PAIRS) {
  const a = `${drawings}${drawing}.png`;
  const b = `${proof}${shot}.png`;
  if (!existsSync(b)) { lines.push(`| ${shot} | ${drawing} | not taken |`); continue; }
  const img = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
  await page.setContent(`<body style="margin:0;background:#E5E7EB;font:16px sans-serif"><div style="display:flex;gap:24px;padding:24px;align-items:flex-start">
    <figure style="margin:0;flex:1"><figcaption style="margin-bottom:8px">Drawing · ${drawing}</figcaption>${existsSync(a) ? `<img style="width:100%" src="${img(a)}">` : "no drawing"}</figure>
    <figure style="margin:0;flex:1"><figcaption style="margin-bottom:8px">Built · ${shot}</figcaption><img style="width:100%" src="${img(b)}"></figure></div></body>`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${proof}beside/${shot}.png`, fullPage: true });
  lines.push(`| [${shot}](${shot}.png) | [${drawing}](../../../design/screens/png/${drawing}.png) | [beside](beside/${shot}.png) |`);
}
lines.push("", "The other 15 reports of the book follow the drawn layout of group 9; their screenshots are `Report-<key>.png` and `Report-<key>-Phone.png` in this folder.");
writeFileSync(`${proof}BESIDE.md`, lines.join("\n") + "\n");
await browser.close();
console.log(`beside: ${PAIRS.length} pairs`);
