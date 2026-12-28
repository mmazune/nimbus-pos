/**
 * T8 phase 2 — start of a shift, on the demo venue, as real people at the terminal.
 *
 * Real case "A new waiter sets her own PIN": a manager onboards her through the API (the answer
 * carries a one-time setup token and no PIN); since J1 the manager opens her PIN step on the
 * terminal from Staff (the code in memory only, never on screen or in the address); she types her own
 * PIN twice, signs in on the lock screen, starts her shift and opens a table. Her PIN is made by
 * this test in memory, typed on the pad, and checked to appear in no answer, screen or log.
 *
 * Each phase-2 screen is saved beside its drawing (reports/proof/T8) at 1280 × 800 and 390 × 844
 * and measured by rule 10.
 */
import { randomInt } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { api, apiRaw, as, BRANCH, expectNoPin, openTable, pinSignIn, rule10, save8, shot8, tableByLabel, terminal, venuePerson } from "./support";

const SIZES = [
  { w: 1280, h: 800, tag: "1280x800" },
  { w: 390, h: 844, tag: "390x844" },
] as const;

/** A 6-digit PIN that is not a run or a repeat (T6 refuses those). */
function ownPin(): string {
  for (;;) {
    const p = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const d = [...p].map(Number);
    const run = d.every((x, i) => i === 0 || x === d[i - 1] + 1) || d.every((x, i) => i === 0 || x === d[i - 1] - 1);
    if (!run && new Set(d).size >= 3) return p;
  }
}

/**
 * J1 (rule 23: T15 section 6 took the code off the screen and out of the address): the manager
 * signs in on this terminal, opens the person on Staff, sends a PIN reset and presses "Open on
 * this till"; the PIN step opens with the code in the tab's memory only.
 */
async function managerOpensPinStep(page: Page, employeeId: string) {
  const mgr = venuePerson("manager1");
  await page.goto("/owner/sign-in");
  await page.getByLabel("Email").fill(mgr.email);
  await page.getByLabel("Password").fill(mgr.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
  await page.goto(`/manager/staff/directory/${employeeId}`);
  await page.getByRole("button", { name: /(a PIN reset|choose a PIN)$/ }).first().click();
  await page.locator("[data-pin-handover]").first().getByRole("button", { name: "Open on this till" }).click();
  await expect(page.locator("[data-pin-set='first']")).toBeVisible();
  expect(page.url()).not.toMatch(/pst_|token=/);
}

async function typePin(page: Page, pin: string) {
  for (const digit of pin) await page.locator("[data-pin-keys]").getByRole("button", { name: digit, exact: true }).click();
}

async function asTerminal(page: Page) {
  // The terminal was set up once by a manager: it knows its branch and venue (never a PIN).
  await page.addInitScript(([b]) => {
    try {
      window.localStorage.setItem("nimbus.stationBranchId", b);
      window.localStorage.setItem("nimbus.stationVenueName", "Tapas Downtown");
    } catch {
      /* storage blocked */
    }
  }, [BRANCH()]);
}

test("A new waiter sets her own PIN: onboarded, PIN typed twice, signed in, shift started, a table opened", async ({ browser }) => {
  test.setTimeout(240_000);
  const answers: string[] = [];
  const m = (await as("manager1")).token;
  const suffix = String(randomInt(100, 999));
  const onboard = await api<Record<string, any>>(m, "POST", "/hr/frontline-staff/onboard", {
    firstName: "Joy",
    lastName: `Mirembe${suffix}`,
    phone: `+256700000${suffix}`,
    roleName: "Waiter",
    issueQuickPin: true,
    employee: { hireDate: "2026-12-01", employmentType: "PERMANENT" },
  });
  answers.push(JSON.stringify(onboard));
  const setupToken = onboard?.quickPin?.pinSetup?.setupToken as string;
  expect(setupToken, "onboarding answers a setup token").toBeTruthy();
  expect(JSON.stringify(onboard)).not.toMatch(/"pin"\s*:\s*"\d{4,8}"/);
  const pin = ownPin();

  const log: Record<string, unknown> = {};
  const { ctx, page } = await terminal(browser);
  await asTerminal(page);
  page.on("response", async (r) => {
    if (!new URL(r.url()).pathname.startsWith("/api/")) return;
    try {
      answers.push(await r.text());
    } catch {
      /* a body that cannot be read (a redirect) */
    }
  });
  const consoleLines: string[] = [];
  page.on("console", (msg) => consoleLines.push(msg.text()));

  // J1: the manager opens her PIN step on this terminal and hands it over (a reset: the
  // onboarding's own code is never shown, so it is spent by a reset's new one).
  await managerOpensPinStep(page, onboard.employee.id as string);
  await expect(page.getByText(/Welcome, Joy/)).toBeVisible();
  expect(page.url()).not.toContain(setupToken);
  await typePin(page, pin.slice(0, 3));
  await shot8(page, "phase2-new-waiter-PIN-Set-Own-1280x800.png");
  await rule10(page, "PIN-Set-Own 1280", log);
  await typePin(page, pin.slice(3));
  await expect(page.locator("[data-pin-set='again']")).toBeVisible();
  // A mismatch is refused on the screen, and she starts again.
  await typePin(page, pin.slice(0, 5) + String((Number(pin[5]) + 1) % 10));
  await expect(page.getByText("The two did not match. Start again.")).toBeVisible();
  await typePin(page, pin);
  await typePin(page, pin);
  await expect(page.locator("[data-pin-done]")).toBeVisible();
  // The onboarding's code was replaced by the reset's, which worked once: the old one is refused.
  expect((await apiRaw(null, "POST", "/auth/pin-setup/check", { setupToken })).status).toBeGreaterThanOrEqual(400);

  // Sign in on the lock screen: a wrong PIN first, then hers.
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("[data-lock-pad]")).toBeVisible();
  await shot8(page, "phase2-new-waiter-Lock-PIN-1280x800.png");
  await rule10(page, "Lock-PIN 1280", log);
  const wrong = pin.split("").reverse().join("") === pin ? "918273" : pin.split("").reverse().join("");
  await typePin(page, wrong);
  await page.locator("[data-lock-pad]").getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That PIN is not right. Type it again.")).toBeVisible();
  await shot8(page, "phase2-new-waiter-Lock-Wrong-PIN-1280x800.png");
  await rule10(page, "Lock-Wrong-PIN 1280", log);
  await typePin(page, pin);
  await page.locator("[data-lock-pad]").getByRole("button", { name: "Sign in" }).click();

  // No shift yet: Start my shift.
  await page.waitForURL(/\/shift\/start/);
  await expect(page.getByRole("button", { name: "Start my shift" })).toBeVisible();
  await expect(page.getByText(/Joy M\./).first()).toBeVisible();
  await shot8(page, "phase2-new-waiter-Shift-Start-1280x800.png");
  await rule10(page, "Shift-Start 1280", log);
  await page.getByRole("button", { name: "Start my shift" }).click();
  await page.waitForURL(/\/waiter\/floor/);

  // She opens a free table (one with no booking waiting) and sends a drink.
  const free = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const candidates = free.filter((t) => t.status === "AVAILABLE" && !busy.has(t.id)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  let table = candidates[0];
  for (const t of candidates) {
    await openTable(page, "waiter", t.id);
    // Wait for the screen to settle: the menu, or a booking card in its place.
    await page.locator("[data-order-menu], [data-order-reserved]").first().waitFor({ state: "visible", timeout: 15_000 });
    if (await page.locator("[data-order-menu]").count()) {
      table = t;
      break;
    }
    await page.locator("[data-order-screen]").getByRole("button", { name: "Floor" }).first().click();
    await expect(page.locator("[data-order-screen]")).toHaveCount(0);
  }
  // A drink by search (Order-Search), the way a waiter finds one item in a long menu.
  const ws = await api<{ items: Array<{ name: string; itemType?: string; price?: string | number; available?: boolean }> }>(m, "GET", "/menu/workspace");
  const drink = ws.items.find((i) => /cola|soda|water/i.test(i.name)) ?? ws.items[0];
  await page.getByRole("button", { name: "Search the whole menu" }).click();
  await page.getByLabel("Search the whole menu").fill(drink.name.slice(0, 5));
  await page.getByRole("button", { name: new RegExp(`^${drink.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},`) }).first().click();
  const sheet = page.locator("[data-order-item-sheet]");
  if (await sheet.count()) await sheet.getByRole("button", { name: /^Add/ }).click();
  await page.locator("[data-order-panel]").getByRole("button", { name: /^Send/ }).click();
  await expect(page.locator("[data-order-panel] [data-order-round]")).toHaveCount(1, { timeout: 15_000 });
  const hers = (await api<{ data: Array<{ tableId: string; userId: string }> }>(m, "GET", `/pos/orders?tableId=${table.id}&excludeStatus=CLOSED,VOIDED`)).data;
  expect(hers.length).toBe(1);
  log.newWaiter = { table: table.label, orders: hers.length };

  // Rule 15: her PIN is in no answer, no console line, nowhere on screen.
  expectNoPin(answers.join("\n"), [pin], "an API answer");
  expectNoPin(consoleLines.join("\n"), [pin], "the console");
  expectNoPin(await page.content(), [pin], "the page");
  await ctx.close();
  save8("phase2-new-waiter.json", log);
});

test("phase 2 screens at both sizes: lock, wrong PIN, set PIN, start shift, the Floor before the shift, the cashier's Floor, a named tab", async ({ browser }) => {
  test.setTimeout(240_000);
  const log: Record<string, unknown> = {};
  const m = (await as("manager1")).token;
  for (const s of SIZES) {
    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await asTerminal(page);
    await page.goto("/lock");
    await expect(page.locator("[data-lock-pad]")).toBeVisible();
    await typePin(page, "12");
    await shot8(page, `phase2-Lock-PIN-${s.tag}.png`);
    await rule10(page, `Lock-PIN ${s.tag}`, log);
    await page.locator("[data-pin-keys]").getByRole("button", { name: "Clear the PIN" }).click();
    await typePin(page, "000000");
    await page.locator("[data-lock-pad]").getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That PIN is not right. Type it again.")).toBeVisible();
    await shot8(page, `phase2-Lock-Wrong-PIN-${s.tag}.png`);
    await rule10(page, `Lock-Wrong-PIN ${s.tag}`, log);
    await page.goto("/pin/set");
    await expect(page.locator("[data-pin-code]")).toBeVisible();
    await shot8(page, `phase2-PIN-Set-Own-code-${s.tag}.png`);
    await rule10(page, `PIN-Set-Own code ${s.tag}`, log);
    // The PIN pad step, with a setup code a manager made for a new person at this size.
    const sfx = String(randomInt(100, 999));
    const made = await api<Record<string, any>>(m, "POST", "/hr/frontline-staff/onboard", { firstName: "Esther", lastName: `Lubega${sfx}`, phone: `+256700000${sfx}`, roleName: "Waiter", issueQuickPin: true, employee: { hireDate: "2026-12-01", employmentType: "PERMANENT" } });
    await managerOpensPinStep(page, made.employee.id as string);
    await typePin(page, "247");
    await shot8(page, `phase2-PIN-Set-Own-${s.tag}.png`);
    await rule10(page, `PIN-Set-Own ${s.tag}`, log);

    // A waiter with no shift: the Floor says so, with Start my shift.
    const w = venuePerson("waiter4");
    const wt = (await as("waiter4")).token;
    const active = await api<{ id?: string } | null>(wt, "GET", "/shifts/active", undefined, [200, 404]);
    const mine = (await api<{ data: Array<{ userId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
    const me4 = await api<{ id: string }>(wt, "GET", "/auth/me");
    if (active?.id && !mine.some((o) => o.userId === me4.id)) await api(wt, "POST", `/shifts/${active.id}/close`, {}, [200, 201, 409]);
    expect(w.pin).toBeTruthy();
    await pinSignIn(page, "waiter4");
    await page.goto("/waiter/floor");
    await expect(page.getByText("Your shift has not started.")).toBeVisible();
    await expect(page.locator("[data-floor-tile]").first()).toBeVisible();
    await shot8(page, `phase2-Floor-Shift-Not-Started-${s.tag}.png`);
    await rule10(page, `Floor-Shift-Not-Started ${s.tag}`, log);
    await page.goto("/shift/start");
    await expect(page.getByRole("button", { name: "Start my shift" })).toBeVisible();
    await shot8(page, `phase2-Shift-Start-${s.tag}.png`);
    await rule10(page, `Shift-Start ${s.tag}`, log);
    await page.getByRole("button", { name: "Start my shift" }).click();
    await page.waitForURL(/\/waiter\/floor/);
    await expect(page.getByText("Your shift has not started.")).toHaveCount(0);
    await ctx.close();

    // The cashier's Floor.
    const c = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(c.page, "cashier1");
    await c.page.goto("/cashier/floor");
    await expect(c.page.locator("[data-floor-grid]").first()).toBeVisible();
    await shot8(c.page, `phase2-Cashier-Floor-${s.tag}.png`);
    await rule10(c.page, `Cashier-Floor ${s.tag}`, log);
    await c.ctx.close();

    // A tab with a name (T5 built New tab): the Tabs area on the waiter's Floor.
    const t = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(t.page, "waiter1");
    await t.page.goto("/waiter/floor");
    // The venue's Tabs area is made by a manager, as T5 does (T5 decision 12).
    const areas = await api<{ areas: Array<{ kind: string }> }>(m, "GET", "/areas");
    if (!areas.areas.some((a) => a.kind === "TABS")) await api(m, "POST", "/areas", { name: "Tabs", kind: "TABS" });
    await t.page.reload();
    // "All tables", then the Tabs area (a chip on a terminal, ‹ › on a phone), as a waiter would.
    await expect(t.page.locator("[data-floor-grid]").first()).toBeVisible();
    const tabs = t.page.getByRole("group", { name: "Areas" }).getByRole("button", { name: /^Tabs/ });
    if (await tabs.count()) await tabs.first().click();
    const all = t.page.getByRole("tab", { name: /^All (tables|tabs)$/ });
    if (await all.count()) await all.first().click();
    for (let i = 0; i < 10 && !(await t.page.getByRole("button", { name: /New tab/ }).count()); i += 1) {
      const next = t.page.getByRole("button", { name: "Next area" });
      if (!(await next.count())) break;
      await next.click();
    }
    await t.page.getByRole("button", { name: /New tab/ }).first().click();
    await expect(t.page.getByRole("dialog")).toBeVisible();
    await shot8(t.page, `phase2-Tab-Name-${s.tag}.png`);
    await rule10(t.page, `Tab-Name ${s.tag}`, log);
    await t.ctx.close();
  }
  void tableByLabel;
  save8("phase2-screens-measured.json", log);
});
