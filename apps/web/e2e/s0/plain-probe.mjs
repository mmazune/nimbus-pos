// S0 part 6, Done-when 5 and the flash half of 6. Run inside the browser stack, after web.sh rebuild
// (which builds out/ and serves it with the plain folder server e2e/s0/serve-out.mjs):
//   loadmaster run browser-probe -- e2e/s0/plain-probe.mjs
// Writes reports/proof/S0/plain-open.txt. Prints no password.
//
//  A. The built files: every page that is not open (sign-in, lock, kit) is, as a file, only the quiet
//     frame: no menu, no part, no words of the page.
//  B. Who answers on the web port: the folder server, no Next.js process.
//  C. A person signs in through the page (email and password) and the floor shows.
//  D. The small file beside the app is changed to another API address: the app asks that address.
//     The machine's own setting (nimbus.api) wins over the file. The file is put back.
//  E. Slowed line (150 ms, 400 kbit/s), one page per kind of shell: its rightful person first (the
//     control: the page's signature, its heading or its menu words, is seen), then another role and
//     nobody. Every frame is watched; a frame of theirs with the page's signature is a flash.
//  F. A page made per id (a branch) opened straight from its address: the 404.html hand-off.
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
  const body = readFileSync(join(out, f), "utf8").split(/<body[^>]*>/)[1] || "";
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
  await page.getByRole("button", { name: /^email$/i }).first().click();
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
// What a page looks like when its rightful person has it: its menu words and its first heading.
async function frames(tokens, address) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(([a, r, b]) => {
    if (a) { localStorage.setItem("nimbus.accessToken", a); if (r) localStorage.setItem("nimbus.refreshToken", r); }
    localStorage.setItem("nimbus.stationBranchId", b);
    const frames = [];
    window.__s0frames = frames;
    const look = () => {
      const t = (document.body?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const vis = (e) => e.getClientRects().length > 0;
      const nav = [...document.querySelectorAll("nav a, nav button, [role=navigation] a, [role=navigation] button, header a, [role=tablist] button")].filter(vis).map((e) => e.textContent.trim()).filter(Boolean).slice(0, 12).join("|");
      const h = ([...document.querySelectorAll("h1, h2")].find(vis)?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const k = `${location.pathname}#${nav}#${h}#${t.slice(0, 80)}`;
      if (frames[frames.length - 1]?.k !== k) frames.push({ k, at: Math.round(performance.now()), path: location.pathname, nav, h, t, quiet: Boolean(document.querySelector('[data-guard="waiting"]')) });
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
  const got = await page.evaluate(() => window.__s0frames);
  await ctx.close();
  return got;
}
const show = (f) => `     ${String(f.at).padStart(6)} ms  ${f.quiet ? "quiet" : f.path}  ${f.h ? `"${f.h}" ` : ""}${f.nav ? `[${f.nav.slice(0, 60)}] ` : ""}${f.quiet ? "" : f.t.slice(0, 50)}`;
// The page's own look, as its rightful person sees it at the end: its heading and its menu words.
const signature = (f) => ({ h: f.h, nav: new Set(f.nav.split("|").filter(Boolean)) });
const shows = (sig, f) => {
  if (f.quiet) return false;
  const shared = f.nav.split("|").filter((w) => sig.nav.has(w)).length;
  return (sig.h && f.h === sig.h) || (sig.nav.size >= 3 && shared >= 3);
};
// One page per kind of shell. The rightful person first (the control: the signature must be seen),
// then somebody else, and nobody; no frame of theirs may carry the page's signature.
const FAMILIES = [
  ["the manager's overview", "/manager/overview", "manager1", ["waiter1"]],
  ["the owner's today", "/owner/today", "owner1", ["waiter1"]],
  ["the cashier's floor", "/cashier/floor", "cashier1", ["chef1"]],
  ["the kitchen's tickets", "/kitchen", "chef1", ["waiter1"]],
  ["the store's requests", "/store/requests", "store1", ["waiter1"]],
  ["the supervisor's floor", "/supervisor/floor", "supervisor1", ["waiter1"]],
  ["the waiter's floor", "/waiter/floor", "waiter1", ["chef1"]],
];
const tokensOf = new Map();
const tok = async (who) => { if (!tokensOf.has(who)) tokensOf.set(who, await signIn(people.get(who))); return tokensOf.get(who); };
for (const [what, address, rightful, others] of FAMILIES) {
  const own = await frames(await tok(rightful), address);
  const end = own.at(-1);
  const sig = signature(end);
  say(`E. ${what}, ${address}, as ${rightful} over the slow line: ${own.length} frames, ends "${end.h}" [${end.nav.slice(0, 70)}]`);
  for (const f of own.slice(0, 5)) say(show(f));
  check(!end.quiet && shows(sig, end) && (sig.h || sig.nav.size >= 3), `control: ${rightful} sees ${address}, and its signature is seen (${sig.h ? "heading" : ""}${sig.nav.size >= 3 ? ` ${sig.nav.size} menu words` : ""})`);
  for (const who of [...others, null]) {
    const fr = await frames(who ? await tok(who) : null, address);
    const flashes = fr.filter((f) => shows(sig, f));
    say(`E. ${what} as ${who ?? "nobody signed in"}: ${fr.length} frames, ends at ${fr.at(-1)?.path} "${fr.at(-1)?.h || fr.at(-1)?.t.slice(0, 50)}"`);
    for (const f of fr.slice(0, 5)) say(show(f));
    check(flashes.length === 0, `${who ?? "nobody"} on ${address}: no frame shows the page${flashes.length ? ` (${flashes.length} did: ${show(flashes[0]).trim()})` : ""}`);
  }
}

// F. a page made per id, opened straight from its address (the 404.html hand-off), by its person
{
  const address = `/owner/branches/${BRANCH}`;
  const fr = await frames(await tok("owner1"), address);
  const end = fr.at(-1);
  say(`F. ${address} opened straight as owner1: ends at ${end.path} "${end.h}"`);
  for (const f of fr.slice(0, 6)) say(show(f));
  check(end.path === address && !end.quiet && !/There is no page here/.test(end.t) && Boolean(end.h), "a page made per id opens from its own address, keeping it");
}
await browser.close();

say(`plain-probe: ${bad ? `RED, ${bad} failed` : "green"}`);
writeFileSync(join(proof, "plain-open.txt"), lines.join("\n") + "\n");
process.exit(bad ? 1 : 0);
