// S0, Done-when 7: Back. Ten steps in and ten steps out, each at the line where it was left.
// Run inside the browser stack (T5_SIGNIN, PW_API_URL, PW_BRANCH_ID, PW_BASE_URL):
//   loadmaster run browser-probe -- e2e/s0/back-walk.mjs <label>
// For each walk (a role at a size): on every page the scroller that holds the most is scrolled part
// of the way down, the line at the reading point is noted (its words and its distance from the top
// of the scroller), then a link on that page is pressed: ten times. Then Back ten times; after each,
// the same page must show the same line at the same place (within 4 px). A page too short to scroll
// is noted as such and only its address is checked.
// Writes reports/proof/S0/back-walk-<label>.txt; exits 1 on any step out of place or on fewer than
// ten steps in.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const label = process.argv[2] || "run";
const API = process.env.PW_API_URL;
const WEB = process.env.PW_BASE_URL;
const BRANCH = process.env.PW_BRANCH_ID;
const proof = new URL("../../../../reports/proof/S0/", import.meta.url).pathname;
mkdirSync(proof, { recursive: true });
const people = new Map((process.env.T5_SIGNIN || "").split(",").filter(Boolean).map((e) => {
  const i = e.indexOf("=");
  const [email, password] = e.slice(i + 1).split("|");
  return [e.slice(0, i), { email, password }];
}));

const WALKS = [
  { who: "manager1", start: "/manager/overview", size: { width: 1280, height: 800 } },
  { who: "owner1", start: "/owner/today", size: { width: 390, height: 844 } },
];

async function signIn(p) {
  const res = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: p.email, password: p.password }) });
  if (!res.ok) throw new Error(`sign-in ${res.status}`);
  return res.json();
}

/** In the page: the scroller that holds the most, as a path the page can find again. */
function place(scrollTo) {
  const all = [document.scrollingElement, ...document.querySelectorAll("main *, body > div *")];
  let best = null, room = 0;
  for (const el of all) {
    if (!el) continue;
    const c = el === document.scrollingElement ? null : getComputedStyle(el);
    if (c && !["auto", "scroll"].includes(c.overflowY)) continue;
    const r = el.scrollHeight - el.clientHeight;
    if (r > room + 8 && el.clientHeight > 120) { best = el; room = r; }
  }
  const path = (el) => {
    if (el === document.scrollingElement) return "document";
    const parts = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const i = [...e.parentElement.children].indexOf(e);
      parts.unshift(`${e.tagName.toLowerCase()}:${i}`);
    }
    return parts.join("/");
  };
  if (!best) return { scroller: null, top: 0, line: "", room: 0 };
  if (scrollTo != null) best.scrollTop = Math.round(room * scrollTo);
  const box = best === document.scrollingElement ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : best.getBoundingClientRect();
  const x = box.left + Math.min(box.width / 2, 160), y = box.top + Math.min(box.height * 0.4, innerHeight * 0.4);
  let el = document.elementFromPoint(x, y);
  while (el && el !== best && !(el.innerText || "").trim()) el = el.parentElement;
  const line = ((el && el.innerText) || "").replace(/\s+/g, " ").trim().slice(0, 50);
  const at = el ? Math.round(el.getBoundingClientRect().top - box.top) : 0;
  return { scroller: path(best), top: Math.round(best.scrollTop), line, at, room: Math.round(room) };
}

/** In the page: a link to press that is drawn (on screen or further down its scroller), leads inside
 *  the app and away from this page. A page not yet seen comes first, in the page body before the
 *  bars; a page seen before is taken only when none is left (a new history step all the same). */
function nextLink(seen) {
  const links = [...document.querySelectorAll("a[href^='/']")].filter((a) => {
    const r = a.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || getComputedStyle(a).visibility === "hidden") return false;
    const href = a.getAttribute("href").split("#")[0];
    return href.split("?")[0] !== location.pathname && !/sign-?out|logout|lock/.test(href);
  });
  const fresh = links.filter((l) => !seen.includes(l.getAttribute("href").split("#")[0].split("?")[0]));
  const a = fresh.find((l) => l.closest("main")) || fresh[0] || links.find((l) => l.closest("main")) || links[0];
  if (!a) return null;
  a.setAttribute("data-s0-next", "1");
  const r = a.getBoundingClientRect();
  // off screen: brought into view before the place is noted, so the place noted is the one left
  if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) a.scrollIntoView({ block: "center" });
  return a.getAttribute("href");
}

async function still(page) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('[data-guard="waiting"]'), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(400);
}

const lines = [`# S0 Done-when 7: Back, ${new Date().toISOString()}, ${WEB}`];
let bad = 0, steps = 0;
const browser = await chromium.launch();
for (const walk of WALKS) {
  const tokens = await signIn(people.get(walk.who));
  const ctx = await browser.newContext({ viewport: walk.size, reducedMotion: "reduce" });
  await ctx.addInitScript(([a, r, b]) => {
    if (sessionStorage.getItem("s0.seeded")) return;
    sessionStorage.setItem("s0.seeded", "1");
    localStorage.setItem("nimbus.accessToken", a);
    if (r) localStorage.setItem("nimbus.refreshToken", r);
    localStorage.setItem("nimbus.stationBranchId", b);
  }, [tokens.accessToken, tokens.refreshToken || "", BRANCH]);
  const page = await ctx.newPage();
  await page.goto(WEB + walk.start);
  await still(page);
  lines.push("", `## ${walk.who} at ${walk.size.width} x ${walk.size.height}, from ${walk.start}`);
  const trail = [];
  const seen = [];
  for (let i = 0; i < 10; i++) {
    const here = new URL(page.url()).pathname + new URL(page.url()).search;
    seen.push(new URL(page.url()).pathname);
    await page.evaluate(place, 0.6);
    const href = await page.evaluate(nextLink, seen);
    if (!href) { lines.push(`in ${i + 1}: no link left on ${here}`); break; }
    await page.waitForTimeout(150);
    const p = await page.evaluate(place, null);
    trail.push({ here, ...p });
    lines.push(`in ${i + 1}: ${here}, ${p.room ? `scrolled ${p.top} of ${p.room} in ${p.scroller}, line "${p.line}" at ${p.at}` : "too short to scroll"}; press ${href}`);
    await page.locator("[data-s0-next]").first().click();
    await page.waitForURL((u) => u.pathname + u.search !== here, { timeout: 10000 }).catch(() => {});
    await still(page);
  }
  steps += trail.length;
  if (trail.length < 10) bad++;
  for (let i = trail.length - 1; i >= 0; i--) {
    const want = trail[i];
    await page.goBack();
    await still(page);
    let got = null;
    for (let k = 0; k < 12; k++) {
      got = { url: new URL(page.url()).pathname + new URL(page.url()).search, ...(await page.evaluate(place, null)) };
      if (got.url === want.here && (!want.room || (Math.abs(got.top - want.top) <= 4 && got.line === want.line && Math.abs(got.at - want.at) <= 4))) break;
      await page.waitForTimeout(250);
    }
    const ok = got.url === want.here && (!want.room || (Math.abs(got.top - want.top) <= 4 && got.line === want.line && Math.abs(got.at - want.at) <= 4));
    if (!ok) bad++;
    lines.push(`out ${trail.length - i}: ${ok ? "ok   " : "WRONG"} ${got.url}${want.room ? `, scrolled ${got.top} (left at ${want.top}), line "${got.line}" at ${got.at} (left "${want.line}" at ${want.at})` : ""}`);
  }
  await ctx.close();
}
await browser.close();
lines.push("", `${steps} steps in, ${bad} out of place or short`);
writeFileSync(`${proof}back-walk-${label}.txt`, lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(bad || steps < 20 ? 1 : 0);
