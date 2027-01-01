// S0, Done-when 6 and 9: what every address opens for each of the 17 roles, and the waiter's first page
// over a slow line. Run inside the browser stack (it gives T5_SIGNIN, T8_DB_URL, PW_API_URL, PW_BRANCH_ID,
// PW_BASE_URL):
//   loadmaster run browser-probe -- e2e/s0/role-matrix.mjs <label> [shots-dir]
// Writes reports/proof/S0/matrix-<label>.tsv (role, asked, landed, heading, state) and
// reports/proof/S0/weight-<label>.txt. Screenshots (phone and laptop, once per address that opens) go to
// [shots-dir] when it is given: they stay outside the repository.
// The demo venue holds people for 9 of the 17 roles. The other 8 are made here, on this throwaway
// database only: a copy of waiter1's sign-in row under a new address, given the shipped role of that name.
// Their password is waiter1's, read from T5_SIGNIN; nothing is printed or written but the role key.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { chromium } from "@playwright/test";

const label = process.argv[2] || "run";
const shots = process.argv[3] || "";
const API = process.env.PW_API_URL;
const WEB = process.env.PW_BASE_URL;
const BRANCH = process.env.PW_BRANCH_ID;
const DB = process.env.T8_DB_URL;
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
mkdirSync(proof, { recursive: true });
if (shots) mkdirSync(shots, { recursive: true });

const people = new Map(
  (process.env.T5_SIGNIN || "").split(",").filter(Boolean).map((e) => {
    const i = e.indexOf("=");
    const [email, password, pin] = e.slice(i + 1).split("|");
    return [e.slice(0, i), { email, password, pin }];
  }),
);
const sql = (q) => execFileSync("psql", [DB, "-X", "-tA", "-c", q], { encoding: "utf8" }).trim();

const ROLES = [
  ["owner", "owner1"], ["manager", "manager1"], ["accountant", "accountant1"], ["supervisor", "supervisor1"],
  ["cashier", "cashier1"], ["waiter", "waiter1"], ["chef", "chef1"], ["bartender", "bartender1"],
  ["stock-manager", "store1"], ["procurement", "Procurement"], ["event-manager", "Event Manager"],
  ["host", "Host"], ["runner", "Runner"], ["head-chef", "Head Chef"], ["head-bartender", "Head Bartender"],
  ["store-manager", "Store Manager"], ["auditor", "Auditor"],
];

// The 8 roles nobody holds in the demo venue: made on this database only.
const w1 = people.get("waiter1");
const org = sql(`select organization_id from branches where id='${BRANCH}'`);
for (const [key, roleName] of ROLES) {
  if (people.has(roleName)) continue;
  if (/^[a-z]+\d$/.test(roleName)) continue;
  const email = `s0.${key}@tapas-downtown.test`;
  const roleId = sql(`select id from roles where name='${roleName}' and org_id is null and put_away_at is null limit 1`);
  if (!roleId) throw new Error(`no shipped role ${key}`);
  const uid = `s0${key.replace(/-/g, "")}`;
  sql(`insert into users (id, email, password_hash, first_name, last_name, is_active, updated_at)
       select '${uid}', '${email}', password_hash, 'Test', '${roleName}', true, now() from users where email='${w1.email}'
       on conflict (email) do nothing`);
  sql(`insert into user_roles (id, user_id, role_id, org_id, branch_id) values ('${uid}r', '${uid}', '${roleId}', '${org}', '${BRANCH}') on conflict do nothing`);
  sql(`insert into memberships (id, user_id, organization_id, branch_id, role_id, status, is_default_branch, updated_at)
       values ('${uid}m', '${uid}', '${org}', '${BRANCH}', '${roleId}', 'ACTIVE', true, now()) on conflict do nothing`);
  people.set(roleName, { email, password: w1.password, pin: "" });
}

// Every page of the app as an address. A name in square brackets gets a sample value.
const pagesDir = new URL("../../src/pages/", import.meta.url).pathname;
const SAMPLE = { key: "sales", id: "sample", orderId: "sample" };
function routes(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { routes(p, out); continue; }
    if (!/\.tsx?$/.test(n) || n.startsWith("_") || n === "404.tsx") continue;
    let r = "/" + relative(pagesDir, p).replace(/\.tsx?$/, "").replace(/(^|\/)index$/, "");
    r = r.replace(/\[(\w+)\]/g, (_, k) => SAMPLE[k] || "sample");
    out.push(r === "/" ? "/" : r.replace(/\/$/, ""));
  }
  return out;
}
const ALL = routes(pagesDir).sort();

async function signIn(p) {
  const res = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: p.email, password: p.password }) });
  if (!res.ok) throw new Error(`sign-in ${res.status}`);
  return res.json();
}

// What the page shows once it is still: where it landed, its first heading, and a coarse state.
async function look(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; };
    const h = [...document.querySelectorAll("h1, h2")].find(vis);
    const text = (document.body.innerText || "").replace(/\s+/g, " ").toLowerCase();
    const state = document.querySelector('input[type="password"]') && vis(document.querySelector('input[type="password"]')) ? "sign-in"
      : /not allowed|no access|not for your role|you cannot open|refused|isn.t yours|does not have the right/.test(text) ? "refused"
      : /could not load|something went wrong|try again/.test(text) ? "error" : "shown";
    return { landed: location.pathname + location.search, heading: (h?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60), state };
  });
}

const browser = await chromium.launch();
const rows = ["role\tasked\tlanded\theading\tstate"];
const shot = new Set();
// S0_ROLES=owner,manager,... runs only those roles (a part of the run; the 45 min limit of one task).
const PICK = process.env.S0_ROLES ? process.env.S0_ROLES.split(",") : null;
const PART = PICK ? `-${PICK[0]}` : "";
for (const [key, who] of ROLES.filter(([k]) => !PICK || PICK.includes(k))) {
  const p = people.get(who);
  const tokens = await signIn(p);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(([a, r, b]) => {
    if (sessionStorage.getItem("s0.seeded")) return;
    sessionStorage.setItem("s0.seeded", "1");
    localStorage.setItem("nimbus.accessToken", a);
    if (r) localStorage.setItem("nimbus.refreshToken", r);
    localStorage.setItem("nimbus.stationBranchId", b);
  }, [tokens.accessToken, tokens.refreshToken || "", BRANCH]);
  const page = await ctx.newPage();
  for (const r of ALL) {
    let out;
    try {
      await page.goto(WEB + r, { waitUntil: "load", timeout: 20000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      // S0 part 6: the one browser guard shows a quiet frame until it knows who is signed in; a build
      // without it (the "before") has no such frame, and this returns at once.
      await page.waitForFunction(() => !document.querySelector('[data-guard="waiting"]'), null, { timeout: 10000 }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      out = await look(page);
    } catch (e) {
      out = { landed: "?", heading: "", state: `failed ${String(e.message).slice(0, 40)}` };
    }
    rows.push([key, r, out.landed, out.heading, out.state].join("\t"));
    const base = out.landed.split("?")[0];
    // a picture only of the page itself: not of a role's access card (their words are not in the
    // state test above, which must stay as it was for before and after to compare), and never over
    // a picture an earlier part of the run already took
    const gate = shots && (await page.evaluate(() => /access required|belongs to another role|screen only|workspace only|keeper.s screen|not one of yours|not in this branch/i.test(document.body.innerText || "")));
    const name0 = base.replace(/^\//, "").replace(/\//g, "_") || "root";
    if (shots && out.state === "shown" && !gate && base === r && !shot.has(base) && !existsSync(join(shots, `${name0}-390.png`))) {
      shot.add(base);
      const name = base.replace(/^\//, "").replace(/\//g, "_") || "root";
      await page.screenshot({ path: join(shots, `${name}-1280.png`) });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(shots, `${name}-390.png`) });
      await page.setViewportSize({ width: 1280, height: 800 });
    }
  }
  console.log(`s0-matrix: ${key} ${ALL.length} addresses`);
  await ctx.close();
}
writeFileSync(join(proof, `matrix-${label}${PART}.tsv`), rows.join("\n") + "\n");

// Done-when 9: the waiter's first page on a cheap Android phone over slow 4G (Lighthouse's numbers:
// 150 ms, 1.6 Mbit/s down, 750 kbit/s up, CPU 4 times slower). Bytes over the wire, cold cache.
if (!PICK || PICK.includes("waiter")) {
  const tokens = await signIn(people.get("waiter1"));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript(([a, r, b]) => {
    localStorage.setItem("nimbus.accessToken", a);
    if (r) localStorage.setItem("nimbus.refreshToken", r);
    localStorage.setItem("nimbus.stationBranchId", b);
  }, [tokens.accessToken, tokens.refreshToken || "", BRANCH]);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let web = 0, api = 0, files = 0;
  cdp.on("Network.loadingFinished", (e) => { const u = urls.get(e.requestId) || ""; if (u.startsWith(API)) api += e.encodedDataLength; else { web += e.encodedDataLength; files++; } });
  const urls = new Map();
  cdp.on("Network.requestWillBeSent", (e) => urls.set(e.requestId, e.request.url));
  const t0 = Date.now();
  await page.goto(WEB + "/waiter/floor", { waitUntil: "load", timeout: 120000 });
  await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
  const ms = Date.now() - t0;
  const lines = [
    `S0 weight (${label}): the waiter's first page, /waiter/floor, cold cache, 390x844, slow 4G (150 ms, 1.6 Mbit/s) and CPU x4`,
    `landed ${new URL(page.url()).pathname}`,
    `app files: ${files} responses, ${web} bytes over the wire`,
    `API answers: ${api} bytes`,
    `until the network was still: ${ms} ms`,
  ];
  writeFileSync(join(proof, `weight-${label}.txt`), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  await ctx.close();
}
await browser.close();
console.log(`s0-matrix: ${rows.length - 1} rows, 17 roles, ${ALL.length} addresses`);
