// S0 part 6, Done-when 5 and the flash half of 6. Run inside the browser stack, after web.sh rebuild
// (which builds out/ and serves it with the plain folder server e2e/s0/serve-out.mjs):
//   loadmaster run browser-probe -- e2e/s0/plain-probe.mjs
// Writes reports/proof/S0/plain-open.txt and reports/proof/S0/no-flash.txt. Prints no password.
//
//  A. The built files: every page that is not open (sign-in, lock, kit) is, as a file, only the quiet
//     frame: no menu, no part, no words of the page.
//  B. Who answers on the web port: the folder server, no Next.js process.
//  C. A person signs in through the page (email and password) and the floor shows.
//  D. The small file beside the app is changed to another API address: the app asks that address.
//     The machine's own setting (nimbus.api) wins over the file. The file is put back.
//  E. Slowed line (150 ms, 400 kbit/s): a waiter opens a manager page, a signed-out person opens the
//     floor, a waiter opens the floor. Every frame is watched; a frame that shows the page to the wrong
//     person (its menu or its parts) is a flash.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { chromium } from "@playwright/test";

const API = process.env.PW_API_URL;
const WEB = process.env.PW_BASE_URL;
const BRANCH = process.env.PW_BRANCH_ID;
const out = new URL("../../out/", import.meta.url).pathname;
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
const people = new Map(
  (process.env.T5_SIGNIN || "").split(",").filter(Boolean).map((e) => {
    const i = e.indexOf("=");
    const [email, password, pin] = e.slice(i + 1).split("|");
    return [e.slice(0, i), { email, password, pin }];
  }),
);
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };
let bad = 0;
const check = (ok, s) => { if (!ok) bad++; say(`${ok ? "ok  " : "FAIL"} ${s}`); };

// A. the built files
const OPEN = new Set(["index.html", "login.html", "lock.html", "owner/sign-in.html", "owner/forgot-password.html", "accounting/sign-in.html", "kit.html", "404.html"]);
const html = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== "_next") walk(p); } else if (n.endsWith(".html")) html.push(relative(out, p)); } })(out);
let quiet = 0;
const loud = [];
for (const f of html) {
  if (OPEN.has(f)) continue;
  const body = readFileSync(join(out, f), "utf8").split("<body")[1] || "";
  const visible = body.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (body.includes('data-guard="waiting"') && !/<nav|data-kit-part|<h1|<h2/.test(body) && visible === "") quiet++;
  else loud.push(f);
}
say(`A. built files: ${html.length} pages in out/, ${html.length - OPEN.size} not open; ${quiet} are only the quiet frame`);
check(loud.length === 0 && quiet > 100, `no page file shows anything of its page${loud.length ? `: ${loud.slice(0, 6).join(", ")}` : ""}`);

// B. who answers on the web port
const port = new URL(WEB).port;
let who = "";
try { who = execFileSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fc"], { encoding: "utf8" }).split("\n").filter((l) => l.startsWith("c")).join(" "); } catch { who = "?"; }
const pid = execFileSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" }).trim().split("\n")[0];
const cmd = execFileSync("ps", ["-o", "command=", "-p", pid], { encoding: "utf8" }).trim();
say(`B. port ${port} is answered by: ${who} → ${cmd.replace(/^.*?(node)/, "$1")}`);
check(/serve-out\.mjs/.test(cmd) && !/next/.test(cmd), "the web port is the plain folder server, no Next.js server");

const browser = await chromium.launch();

// C. a person signs in and the floor shows
const w = people.get("waiter1");
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript((b) => { if (!localStorage.getItem("nimbus.stationBranchId")) localStorage.setItem("nimbus.stationBranchId", b); }, BRANCH);
  const page = await ctx.newPage();
  const asked = new Set();
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) asked.add(u.origin); });
  await page.goto(WEB + "/login", { waitUntil: "load" });
  await page.getByRole("button", { name: /password/i }).first().click();
  await page.locator('input[name="email"]').fill(w.email);
  await page.locator('input[name="password"]').fill(w.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/(waiter|shift|pin)/, { timeout: 30000 }).catch(() => {});
  if (!/\/waiter\/floor/.test(page.url())) await page.goto(WEB + "/waiter/floor", { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  const floor = await page.evaluate(() => ({ path: location.pathname, heading: (document.querySelector("h1,h2")?.textContent || "").trim(), tiles: document.querySelectorAll('[data-kit="table-tile"],[data-kit-part="stage-table"],[data-table-id],button[aria-label*="Table" i]').length }));
  say(`C. signed in as the waiter through the page; landed ${floor.path}, heading "${floor.heading}", ${floor.tiles} table tiles; API asked at ${[...asked].join(", ")}`);
  check(floor.path === "/waiter/floor" && floor.tiles > 0 && asked.has(new URL(API).origin), "a person signs in and the floor shows, from plain files");

  // D. the small file switches the API; the machine's own setting wins over it
  const file = join(out, "nimbus.json");
  const before = readFileSync(file, "utf8");
  const other = "http://localhost:5499";
  try {
    writeFileSync(file, JSON.stringify({ api: other }) + "\n");
    asked.clear();
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(3000);
    const toOther = asked.has(other);
    say(`D1. nimbus.json says ${other}: the app asked ${[...asked].join(", ") || "nothing"}`);
    check(toOther && !asked.has(new URL(API).origin), "changing the small file switches the API (no rebuild)");
    await page.evaluate((a) => localStorage.setItem("nimbus.api", a), API);
    asked.clear();
    await page.reload({ waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    say(`D2. the machine's own setting nimbus.api = ${API} over the file: the app asked ${[...asked].join(", ")}`);
    check(asked.has(new URL(API).origin) && !asked.has(other), "the machine's own setting wins over the file");
    await page.evaluate(() => localStorage.removeItem("nimbus.api"));
  } finally {
    writeFileSync(file, before);
  }
  say(`D3. nimbus.json put back: ${readFileSync(file, "utf8").trim().replace(/\s+/g, " ")}`);
  await ctx.close();
}

// E. no flash over a slowed line
async function signIn(p) {
  const res = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: p.email, password: p.password }) });
  return res.json();
}
async function watch(label, tokens, address, forbidden) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(([a, r, b]) => {
    if (a) { localStorage.setItem("nimbus.accessToken", a); if (r) localStorage.setItem("nimbus.refreshToken", r); }
    localStorage.setItem("nimbus.stationBranchId", b);
    const frames = [];
    window.__s0frames = frames;
    const look = () => {
      const t = (document.body?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const nav = [...document.querySelectorAll("nav a, nav button")].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 8).join("|");
      const k = `${location.pathname}#${nav}#${t.slice(0, 80)}`;
      if (frames[frames.length - 1]?.k !== k) frames.push({ k, at: Math.round(performance.now()), path: location.pathname, nav, t, quiet: Boolean(document.querySelector('[data-guard="waiting"]')) });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, [tokens?.accessToken || "", tokens?.refreshToken || "", BRANCH]);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  await page.goto(WEB + address, { waitUntil: "load", timeout: 120000 });
  await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const frames = await page.evaluate(() => window.__s0frames);
  const flashes = frames.filter((f) => forbidden(f));
  say(`E. ${label}: ${address} → ${frames.length} distinct frames; ends at ${frames.at(-1)?.path} "${frames.at(-1)?.t.slice(0, 70)}"`);
  for (const f of frames.slice(0, 8)) say(`     ${String(f.at).padStart(6)} ms  ${f.quiet ? "quiet" : f.path}  ${f.nav ? `[${f.nav}] ` : ""}${f.t.slice(0, 70)}`);
  check(flashes.length === 0, `${label}: no frame shows what this person may not see${flashes.length ? ` (${flashes.length}: ${flashes[0].t.slice(0, 60)})` : ""}`);
  await ctx.close();
}
const waiterTokens = await signIn(w);
const MANAGER_WORDS = /\b(Staff|Stock|Settings|Approvals|Accounting)\b/;
await watch("a waiter opens the manager's overview", waiterTokens, "/manager/overview", (f) => !f.quiet && MANAGER_WORDS.test(f.nav));
await watch("nobody signed in opens the floor", null, "/waiter/floor", (f) => !f.quiet && /\/waiter/.test(f.path) && /table/i.test(f.t) && !/sign|return|restor/i.test(f.t));
await watch("a waiter opens the floor", waiterTokens, "/waiter/floor", (f) => !f.quiet && f.path !== "/waiter/floor" && /password|quick pin/i.test(f.t));
await browser.close();

say(`plain-probe: ${bad ? `RED, ${bad} failed` : "green"}`);
writeFileSync(join(proof, "plain-open.txt"), lines.filter((l) => !/^(E\.| {5})/.test(l) || false).join("\n") + "\n");
writeFileSync(join(proof, "no-flash.txt"), lines.filter((l) => /^(E\.| {5})|no frame/.test(l)).join("\n") + "\n");
process.exit(bad ? 1 : 0);
