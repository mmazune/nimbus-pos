import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { api, as, pinSignIn, REPO, terminal, venuePerson } from "../t8/support";
import { tapTable } from "../t5/floor";

/**
 * K3 part 4: every page opened once as the person it belongs to, on the demo venue, to find what the code
 * did not show. For each page: where it landed, its first heading, every control drawn on screen (its words,
 * kind, link, data-action and the record attribute it repeats over) and the API calls the page made while
 * opening. Nothing is pressed except a table tile on a Floor, to open the order screen once. No PIN,
 * password or token is written; ids are replaced by ":" in what is saved. Output goes to K3_OUT (outside
 * the tree by default), never a picture.
 */
type Json = Record<string, any>;
type Seen = { tag: string; role: string | null; name: string; href: string | null; action: string | null; group: string | null; disabled: boolean };
type PageSeen = { page: string; landed: string; heading: string; controls: Seen[]; calls: string[] };
const OUT = process.env.K3_OUT || join(REPO, "..", "k3-inventory-out");
mkdirSync(OUT, { recursive: true });

const ID = /[a-z0-9]{20,}/gi;
const norm = (s: string) => s.replace(ID, ":");

async function seen(page: Page): Promise<Seen[]> {
  return page.evaluate(() => {
    const sel =
      'button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], input[type="checkbox"], input[type="radio"], select, [data-action]';
    const out: Array<Record<string, unknown>> = [];
    const keep = new Set<Element>();
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      if (keep.has(el)) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue;
      if (el.closest('[aria-hidden="true"], [inert]')) continue;
      keep.add(el);
      const name = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.getAttribute("placeholder") || (el as HTMLInputElement).value || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);
      let group: string | null = null;
      for (let x: HTMLElement | null = el, i = 0; x && i < 4 && !group; x = x.parentElement, i += 1) {
        for (const a of Array.from(x.attributes)) if (/^data-[\w-]*-id$/.test(a.name)) group = a.name;
      }
      const href = el instanceof HTMLAnchorElement ? new URL(el.href, location.href).pathname + new URL(el.href, location.href).search : null;
      out.push({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute("role"),
        name,
        href,
        action: el.getAttribute("data-action"),
        group,
        disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true",
      });
    }
    return out as Seen[];
  });
}

async function open(page: Page, path: string, log: PageSeen[], calls: string[]) {
  calls.length = 0;
  await page.goto(path);
  await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
  await page.waitForTimeout(400);
  const heading = ((await page.locator("h1").first().textContent({ timeout: 1_000 }).catch(() => "")) || "").trim();
  const u = new URL(page.url());
  const controls = (await seen(page)).map((c) => ({ ...c, name: norm(c.name), href: c.href ? norm(c.href) : null }));
  log.push({ page: path.replace(ID, ":"), landed: norm(u.pathname + u.search), heading, controls, calls: [...new Set(calls)] });
}

function recorder(page: Page) {
  const calls: string[] = [];
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (!url.pathname.startsWith("/api/")) return;
    calls.push(`${res.request().method()} ${norm(url.pathname)} ${res.status()}`);
  });
  return calls;
}

async function signedIn(browser: Browser, key: string, size = { width: 1440, height: 900 }) {
  const t = await terminal(browser, size);
  const p = venuePerson(key);
  if (p.pin) {
    await pinSignIn(t.page, key);
  } else {
    await t.page.goto(key.startsWith("accountant") ? "/accounting/sign-in" : "/owner/sign-in");
    await t.page.getByLabel("Email").fill(p.email);
    await t.page.getByLabel("Password").fill(p.password);
    await t.page.getByRole("button", { name: "Sign in", exact: true }).click();
    await t.page.waitForURL((u) => !u.pathname.endsWith("/sign-in"), { timeout: 30_000 });
  }
  return t;
}

/** The first link on the pages seen so far whose path matches a dynamic page, to open that page once. */
function firstLink(log: PageSeen[], rx: RegExp): string | null {
  for (const p of log) for (const c of p.controls) if (c.href && rx.test(c.href)) return c.href;
  return null;
}

const save = (who: string, log: PageSeen[]) => writeFileSync(join(OUT, `${who}.json`), JSON.stringify(log, null, 1));

const STATION: Record<string, string[]> = {
  waiter1: ["/waiter", "/waiter/floor", "/waiter/reservations", "/waiter/ready", "/waiter/me", "/waiter/orders", "/shift/start", "/pin/set", "/lock", "/"],
  cashier1: ["/cashier", "/cashier/floor", "/cashier/receipts", "/cashier/till", "/cashier/me", "/cashier/printing", "/cashier/queue"],
  supervisor1: ["/supervisor/floor", "/supervisor/reservations", "/supervisor/approvals", "/supervisor/team", "/supervisor/me", "/supervisor/printing", "/supervisor/orders"],
  chef1: ["/kitchen", "/kitchen/done", "/kitchen/sold-out", "/kitchen/store"],
  bartender1: ["/kitchen", "/kitchen/done", "/kitchen/sold-out"],
};

test.describe.configure({ mode: "serial" });

test("signed out: the sign-in pages", async ({ browser }) => {
  const t = await terminal(browser, { width: 1440, height: 900 });
  const log: PageSeen[] = [];
  const calls = recorder(t.page);
  for (const p of ["/login", "/owner/sign-in", "/owner/forgot-password", "/accounting/sign-in"]) await open(t.page, p, log, calls);
  save("signed-out", log);
  await t.ctx.close();
});

for (const [who, pages] of Object.entries(STATION)) {
  test(`${who}: every page of the role, once`, async ({ browser }) => {
    test.setTimeout(240_000);
    const tok = (await as(who)).token;
    await api(tok, "POST", "/shifts/open", {}, [200, 201, 400, 403, 409]);
    const t = await signedIn(browser, who);
    const log: PageSeen[] = [];
    const calls = recorder(t.page);
    for (const p of pages) await open(t.page, p, log, calls);
    // A Floor: open one table that has an order, so the order screen's own controls are seen once.
    const floor = pages.find((p) => p.endsWith("/floor"));
    if (floor) {
      await t.page.goto(floor);
      await expect(t.page.locator("[data-floor-grid]").first()).toBeVisible();
      const open = await api<Json>((await as("manager1")).token, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=100");
      const me = (await as(who)).userId;
      const mine = ((open.data as Json[]) ?? []).find((o) => o.tableId && (who !== "waiter1" || o.waiterId === me || o.userId === me));
      if (mine) {
        calls.length = 0;
        await tapTable(t.page, mine.tableId);
        await expect(t.page.locator("[data-order-screen]")).toBeVisible();
        await t.page.waitForTimeout(600);
        log.push({ page: `${floor} + a table with an order`, landed: norm(new URL(t.page.url()).pathname), heading: "", controls: (await seen(t.page)).map((c) => ({ ...c, name: norm(c.name), href: c.href ? norm(c.href) : null })), calls: [...new Set(calls)] });
      }
    }
    save(who, log);
    await t.ctx.close();
  });
}

test("store1: every store page, once", async ({ browser }) => {
  test.setTimeout(240_000);
  const t = await signedIn(browser, "store1");
  const log: PageSeen[] = [];
  const calls = recorder(t.page);
  for (const p of ["/store", "/store/stock", "/store/count", "/store/receive", "/store/requests", "/store/to-buy", "/store/me"]) await open(t.page, p, log, calls);
  save("store1", log);
  await t.ctx.close();
});

test("accountant1: every books page, once", async ({ browser }) => {
  test.setTimeout(240_000);
  const t = await signedIn(browser, "accountant1");
  const log: PageSeen[] = [];
  const calls = recorder(t.page);
  for (const p of ["/accounting", "/accounting/today", "/accounting/costs", "/accounting/purchases", "/accounting/stock-value", "/accounting/reports", "/accounting/more"]) await open(t.page, p, log, calls);
  const report = firstLink(log, /^\/accounting\/reports\/[^/]+$/);
  if (report) await open(t.page, report, log, calls);
  save("accountant1", log);
  await t.ctx.close();
});

test("owner1: every owner page, once", async ({ browser }) => {
  test.setTimeout(240_000);
  const t = await signedIn(browser, "owner1");
  const log: PageSeen[] = [];
  const calls = recorder(t.page);
  for (const p of ["/owner", "/owner/today", "/owner/alerts", "/owner/branches", "/owner/reports", "/owner/more"]) await open(t.page, p, log, calls);
  for (const rx of [/^\/owner\/branches\/[^/?]+$/, /^\/owner\/reports\/[^/?]+$/]) {
    const href = firstLink(log, rx);
    if (href) await open(t.page, href, log, calls);
  }
  save("owner1", log);
  await t.ctx.close();
});

/** The pages with an id or key in the address: their lists open them with a button, so the id comes from the venue. */
test("pages opened by a record: one record each", async ({ browser }) => {
  test.setTimeout(240_000);
  const branch = process.env.PW_BRANCH_ID as string;
  const staffId = (await as("waiter1")).userId;
  const m = (await as("manager1")).token;
  const list = await api<Json>(m, "GET", "/approval-requests?status=PENDING", undefined, [200, 404]).catch(() => null);
  const items = (Array.isArray(list) ? list : (list?.data ?? list?.items ?? [])) as Json[];
  const approval = items[0]?.id as string | undefined;
  for (const [who, paths] of [
    ["manager1", ["/manager/reports/day", `/manager/staff/directory/${staffId}`, ...(approval ? [`/manager/approvals/${approval}`] : [])]],
    ["owner1", ["/owner/reports/day", `/owner/branches/${branch}`]],
    ["accountant1", ["/accounting/reports/day"]],
  ] as const) {
    const t = await signedIn(browser, who);
    const log: PageSeen[] = [];
    const calls = recorder(t.page);
    for (const p of paths) await open(t.page, p, log, calls);
    save(`${who}-records`, log);
    await t.ctx.close();
  }
});

test("manager1: every manager page, once", async ({ browser }) => {
  test.setTimeout(600_000);
  const t = await signedIn(browser, "manager1");
  const log: PageSeen[] = [];
  const calls = recorder(t.page);
  const PAGES = [
    "/manager", "/manager/overview", "/manager/overview/close", "/manager/operations", "/manager/operations/floor", "/manager/operations/orders",
    "/manager/operations/reservations", "/manager/operations/tables", "/manager/approvals", "/manager/menu", "/manager/stock", "/manager/stock/count",
    "/manager/stock/receive", "/manager/stock/stores", "/manager/stock/to-buy", "/manager/staff", "/manager/staff/directory", "/manager/staff/invitations",
    "/manager/staff/leave", "/manager/staff/onboarding", "/manager/staff/quick-pin", "/manager/staff/shift-swaps", "/manager/reports", "/manager/reports/catalog",
    "/manager/reports/runs", "/manager/reports/waste", "/manager/settings", "/manager/settings/general", "/manager/settings/floor", "/manager/me", "/manager/more",
    "/manager/accounting", "/manager/accounting/dashboard", "/manager/accounting/journals",
    "/manager/accounting/bank/accounts", "/manager/accounting/bank/reconciliation", "/manager/accounting/bank/statements",
    "/manager/accounting/closing/fiscal-periods", "/manager/accounting/closing/period-close-runs",
    "/manager/accounting/configuration/chart-of-accounts", "/manager/accounting/configuration/cost-centres", "/manager/accounting/configuration/posting-source-maps", "/manager/accounting/configuration/tax-config",
    "/manager/accounting/customers/accounts", "/manager/accounting/customers/credit-notes", "/manager/accounting/customers/invoices",
    "/manager/accounting/reporting/aged-payable", "/manager/accounting/reporting/aged-receivable", "/manager/accounting/reporting/budgets", "/manager/accounting/reporting/demand-calendar", "/manager/accounting/reporting/forecast",
    "/manager/accounting/review/audit-trail", "/manager/accounting/review/posting-errors", "/manager/accounting/review/posting-runs",
    "/manager/accounting/vendors/bills", "/manager/accounting/vendors/credit-notes", "/manager/accounting/vendors/payments", "/manager/accounting/vendors/recurring", "/manager/accounting/vendors/reminders", "/manager/accounting/vendors/suppliers",
  ];
  for (const p of PAGES) await open(t.page, p, log, calls);
  for (const rx of [/^\/manager\/menu\/items\/[^/?]+$/, /^\/manager\/staff\/directory\/[^/?]+$/, /^\/manager\/approvals\/[^/?]+$/, /^\/manager\/reports\/(?!catalog|runs|waste)[^/?]+$/]) {
    const href = firstLink(log, rx);
    if (href) await open(t.page, href, log, calls);
  }
  // The menu item and staff pages by id, when no link on a list carried one.
  if (!log.some((p) => /^\/manager\/menu\/items\//.test(p.page))) {
    const ws = await api<Json>((await as("manager1")).token, "GET", "/menu/workspace");
    await open(t.page, `/manager/menu/items/${(ws.items as Json[])[0].id}`, log, calls);
  }
  // The floor with a table open (the manager's order screen, laptop frame).
  const open0 = await api<Json>((await as("manager1")).token, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=100");
  const any = ((open0.data as Json[]) ?? []).find((o) => o.tableId);
  if (any) {
    await t.page.goto("/manager/operations/floor");
    await expect(t.page.locator("[data-floor-grid]").first()).toBeVisible();
    calls.length = 0;
    await tapTable(t.page, any.tableId);
    await expect(t.page.locator("[data-order-screen]")).toBeVisible();
    await t.page.waitForTimeout(600);
    log.push({ page: "/manager/operations/floor + a table with an order", landed: norm(new URL(t.page.url()).pathname), heading: "", controls: (await seen(t.page)).map((c) => ({ ...c, name: norm(c.name), href: c.href ? norm(c.href) : null })), calls: [...new Set(calls)] });
  }
  save("manager1", log);
  await t.ctx.close();
});
