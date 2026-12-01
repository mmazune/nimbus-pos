// T10 — a driver for looking at screens while building, run inside stack.sh:
//   e2e/t10/stack.sh node e2e/t10/driver.mjs          (keeps the venue, the API and one Chromium up)
//   curl -s -XPOST 'http://127.0.0.1:4299/run?file=/abs/path/job.mjs'
// A job exports `default async (kit) => result`; kit = { browser, signIn, venue, shot, measure }.
// Sign-ins stay in this process's memory; nothing is written but the screenshots a job asks for.
import http from "node:http";
import { chromium } from "@playwright/test";

import * as venue from "./venue.mjs";

const base = process.env.PW_BASE_URL;
let browser = null;
process.on("uncaughtException", (e) => console.error("t10-driver: uncaught", String(e).slice(0, 200)));

async function signIn(key, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const p = venue.people[key];
  await page.goto(`${base}/owner/sign-in`);
  await page.getByLabel("Email").fill(p.email);
  await page.getByLabel("Password").fill(p.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"), { timeout: 30_000 });
  return page;
}

/** Rule 10: no sideways scroll, no clipped text, no target under 44 px, no text under 12 px, at most one filled button. */
async function measure(page) {
  return page.evaluate(() => {
    const out = { sideways: document.documentElement.scrollWidth > window.innerWidth, small: [], clipped: [], tiny: [], filled: 0 };
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || el.closest("next-route-announcer,[aria-live=assertive]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(cs.fontSize) < 12 && !el.closest(".sr-only")) out.small.push(el.textContent.trim().slice(0, 30));
      if (own && !el.closest(".sr-only") && (el.scrollWidth > el.clientWidth + 1) && cs.overflow !== "visible") out.clipped.push(`${el.tagName}.${(el.className && el.className.baseVal === undefined ? el.className : "").toString().slice(0, 60)} ${el.textContent.trim().slice(0, 30)}`);
      const tap = el.matches("a[href],button,input,select,[role=button]");
      if (tap && !el.closest(".sr-only") && (r.height < 44 || r.width < 44) && el.type !== "hidden") out.tiny.push(`${el.tagName} ${Math.round(r.width)}x${Math.round(r.height)} ${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}`);
      if (el.tagName === "BUTTON" && cs.backgroundColor === "rgb(0, 0, 51)" && !el.closest("header,nav") && !el.matches("[aria-pressed=true],[aria-selected=true],[aria-current]")) out.filled++;
    }
    return out;
  });
}

async function shot(page, name) {
  await page.waitForTimeout(400);
  const path = new URL(`../../../../reports/proof/T10/${name}.png`, import.meta.url).pathname;
  await page.screenshot({ path, fullPage: true });
  return path;
}

const kit = { signIn, venue, shot, measure, base };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    browser = await chromium.launch({ args: ["--disable-gpu"] });
    const mod = await import(`${url.searchParams.get("file")}?t=${Date.now()}`);
    const result = await mod.default(kit);
    res.end(JSON.stringify({ ok: true, result }, null, 1));
  } catch (e) {
    res.end(JSON.stringify({ ok: false, error: String(e?.stack || e).slice(0, 2000) }));
  } finally {
    await browser?.close().catch(() => {});
  }
});
server.listen(4299, "127.0.0.1", () => console.error("t10-driver: ready on 127.0.0.1:4299"));
await new Promise(() => {});
