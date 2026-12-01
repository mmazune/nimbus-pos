// T10 — Done-when 2: each built screen beside its drawing. Reads reports/proof/T10/<shot>.png and
// design/screens/png/<drawing>.png, writes reports/proof/T10/beside/<shot>.png and BESIDE.md.
//   PLAYWRIGHT_BROWSERS_PATH=… node e2e/t10/beside.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../../../../", import.meta.url).pathname;
const proof = `${root}reports/proof/T10/`;
const drawings = `${root}design/screens/png/`;
export const PAIRS = [
  ["Manager-Today", "Manager-Today"],
  ["Manager-Today-Phone", "Manager-Today-Phone"],
  ["Owner-Phone-Today", "Owner-Phone-Today"],
  ["Owner-Today-Laptop", "Owner-Branches"],
  ["Owner-Branches", "Owner-Branches"],
  ["Owner-Branches-Phone", "Owner-Branches-Phone"],
  ["Owner-Branch", "Owner-Branch"],
  ["Accountant-Today", "Accountant-Costs"],
  ["Accountant-Today-Phone", "Accountant-Phone-Costs"],
  ["Manager-Approvals", "Manager-Approvals"],
  ["Manager-Approvals-Phone", "Manager-Approvals-Phone"],
  ["Manager-Phone-Approve", "Manager-Phone-Approve"],
  ["Manager-Phone-Void", "Manager-Phone-Approve"],
  ["Manager-Menu-List", "Manager-Menu-List"],
  ["Manager-Menu-List-Phone", "Manager-Menu-List-Phone"],
  ["Manager-Item", "Manager-Item"],
  ["Manager-Item-Phone", "Manager-Item"],
  ["Manager-Item-Servings-Phone", "Manager-Item-Servings-Phone"],
  ["Manager-Item-Servings", "Manager-Item-Servings"],
  ["Manager-Floor", "Manager-Floor"],
  ["Settings-Areas", "Settings-Areas"],
  ["Settings-Areas-Phone", "Settings-Areas-Phone"],
  ["Settings-Limits", "Settings-Limits"],
  ["Settings-Limits-Phone", "Settings-Limits-Phone"],
  ["Settings-Stations", "Settings-Stations"],
  ["Settings-Stations-Phone", "Settings-Stations-Phone"],
  ["Stores-Setup", "Stores-Setup"],
  ["Stores-Setup-Phone", "Stores-Setup-Phone"],
  ["Manager-Staff", "Manager-Staff"],
  ["Manager-Staff-Phone", "Manager-Staff-Phone"],
  ["Manager-Staff-Setup-Code", "Manager-Person"],
  ["Manager-Person", "Manager-Person"],
  ["Manager-Person-Phone", "Manager-Person-Phone"],
  ["Report-Stock-On-Hand", "Report-Stock-On-Hand"],
  ["Report-Stock-On-Hand-Phone", "Report-Stock-On-Hand-Phone"],
  ["To-Buy-Manager", "To-Buy"],
  ["Manager-Receive", "Store-Receive"],
  ["Manager-Count", "Store-Count"],
  ["Report-Count-Differences", "Report-Count-Differences"],
  ["Accountant-Costs", "Accountant-Costs"],
  ["Accountant-Phone-Costs", "Accountant-Phone-Costs"],
  ["Accountant-Purchases", "Accountant-Purchases"],
  ["Accountant-Purchases-Phone", "Accountant-Purchases-Phone"],
  ["Accountant-Stock-Value", "Accountant-Stock-Value"],
  ["Accountant-Stock-Value-Phone", "Accountant-Stock-Value-Phone"],
  ["Manager-Waste-Report", "Manager-Waste-Report"],
  ["Manager-More-Phone", "Manager-Today-Phone"],
  ["Settings-Business-Day", "Settings-Business-Day"],
  ["Settings-Business-Day-Phone", "Settings-Business-Day-Phone"],
  ["Order-Laptop-Floor", "Order-Laptop"],
  ["Owner-Alerts-Phone", "Owner-Phone-Today"],
  ["Owner-Alerts", "Owner-Branches"],
  ["Owner-Reports", "Owner-Branches"],
  ["Accountant-More-Phone", "Accountant-Phone-Costs"],
];

mkdirSync(`${proof}beside`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2000, height: 1000 } });
const lines = ["# T10 screens beside their drawings", "", "Left: the approved drawing. Right: the built screen on the demo venue (production build, last of the three runs).", "", "| Built screen | Drawing | Side by side |", "|---|---|---|"];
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
writeFileSync(`${proof}BESIDE.md`, lines.join("\n") + "\n");
await browser.close();
console.log(`beside: ${PAIRS.length} pairs`);
