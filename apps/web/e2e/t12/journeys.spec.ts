import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import { LAPTOP, PHONE, businessDay, costTheBurger, parseCsv, prove, signIn, stockDay, venue } from "./helpers";

/**
 * T12 phase 6, on a fresh demo venue at 1440 × 900 and 390 × 844:
 *   - every one of the 24 reports opens on its answer, filters by date and downloads its CSV;
 *   - the manager's voids CSV holds the rows the screen shows;
 *   - "A day that will not close": three loose ends, each cleared its own way, then the close, and the
 *     owner reads the day report on a phone;
 *   - the accountant changes a cost and sees the margin move;
 *   - the manager switches stock mode to block and the setting holds;
 *   - alerts on Today and the bars clear by themselves; the phase 4 settings save and read back.
 */
test.describe.configure({ mode: "serial" });

type Json = Record<string, any>;

/** Drawn report screens (SCREENS-2 group 9 and Manager-Waste-Report), by key. */
const DRAWN: Record<string, string> = {
  day: "Report-Day",
  till: "Report-Till",
  voids: "Report-Voids",
  "sales-by-item": "Report-Sales-By-Item",
  "ticket-times": "Report-Ticket-Times",
  "stock-on-hand": "Report-Stock-On-Hand",
  "count-differences": "Report-Count-Differences",
  "cost-and-margin": "Report-Cost-Margin",
  waste: "Manager-Waste-Report",
};

async function answered(page: Page) {
  await expect(page.getByRole("region", { name: /^(The answer|The day)$/ })).toBeVisible();
}

/** Void `n` sent lines on open tables through the API as the manager (made, waste), so the voids report has rows. */
async function voidLines(n: number) {
  const open = await venue.ok("manager1", "GET", "dash/open-orders");
  let done = 0;
  for (const o of open.orders as Json[]) {
    const order = await venue.ok("manager1", "GET", `pos/orders/${o.id}`);
    for (const it of order.items as Json[]) {
      if (done >= n) return done;
      if (!it.sentAt || it.voidedAt) continue;
      const r = await venue.call("manager1", "POST", `pos/orders/${o.id}/items/${it.id}/void`, { reason: done % 2 ? "WRONG_ITEM" : "GUEST_CHANGED_MIND", wasMade: done % 2 === 0, quantity: 1 });
      if (r.status < 300) done++;
    }
  }
  return done;
}

test("every report opens on its answer, filters by date and downloads its CSV", async ({ browser }) => {
  await costTheBurger();
  await stockDay();
  await voidLines(3);
  const book = await venue.ok("manager1", "GET", "report-book");
  expect(book.reports.length, "the report book has 24 reports").toBe(24);
  const lap = await signIn(browser, "manager1", LAPTOP);
  const ph = await signIn(browser, "manager1", PHONE);
  const opened: string[] = [];
  for (const r of book.reports as Json[]) {
    const url = r.key === "waste" ? "/manager/reports/waste" : `/manager/reports/${r.key}`;
    await lap.goto(url);
    await answered(lap);
    // T14 (a T12 D18 lift): "to buy" is a list of now; it has no period, so no date chips.
    if (r.key === "to-buy") {
      await expect(lap.getByRole("button", { name: "Yesterday", exact: true })).toHaveCount(0);
    }
    // Filter by date: Yesterday, and the request carries yesterday's business day.
    if (r.key !== "to-buy") {
      const asked = lap.waitForRequest((q) => q.url().includes(`/api/report-book/${r.key}?`) && /from=\d{4}-\d{2}-\d{2}/.test(q.url()) && !q.url().includes("format=csv"));
      await lap.getByRole("button", { name: "Yesterday", exact: true }).click();
      const req = await asked;
      const from = new URL(req.url()).searchParams.get("from");
      expect(lap.url(), `${r.key}: the period is in the address`).toContain(`from=${from}`);
      await expect(lap.getByRole("button", { name: "Yesterday", exact: true })).toHaveAttribute("aria-pressed", "true");
      await lap.getByRole("button", { name: "Today", exact: true }).click();
      await answered(lap);
    }
    // Download the CSV: the server's file, with a header row.
    const dl = lap.waitForEvent("download");
    await lap.getByRole("button", { name: "Download", exact: true }).click();
    const file = await dl;
    const text = readFileSync((await file.path()) as string, "utf8");
    expect(text.split(/\r?\n/)[0].length, `${r.key}: the CSV has a header`).toBeGreaterThan(3);
    expect(file.suggestedFilename(), `${r.key}: named after the report`).toContain(r.key);
    opened.push(r.key);
    await prove(lap, DRAWN[r.key] ?? `Report-${r.key}`);
    await ph.goto(url);
    await answered(ph);
    await prove(ph, `${DRAWN[r.key] ?? `Report-${r.key}`}-Phone`);
  }
  expect(opened.length).toBe(24);
  await lap.goto("/manager/reports");
  await expect(lap.getByText("Your reports")).toBeVisible();
  await prove(lap, "Reports-List");
  await ph.goto("/manager/reports");
  await expect(ph.getByText("Your reports")).toBeVisible();
  await prove(ph, "Reports-List-Phone");
  // The owner and the accountant open their own reports; a report not theirs says so.
  const acc = await signIn(browser, "accountant1", LAPTOP);
  await acc.goto("/accounting/reports/cost-and-margin");
  await answered(acc);
  await prove(acc, "Accountant-Report-Cost-Margin");
  await acc.goto("/accounting/reports/voids");
  await expect(acc.getByText("This report is read by other roles")).toBeVisible();
  await acc.context().close();
  await lap.context().close();
  await ph.context().close();
});

test("the manager downloads the voids CSV and its rows match the screen", async ({ browser }) => {
  await voidLines(2);
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/reports/voids");
  await answered(lap);
  const table = lap.getByRole("region", { name: "Rows" });
  const shown = await table.locator("[data-row]").allInnerTexts();
  expect(shown.length, "voids on the screen").toBeGreaterThan(0);
  const dl = lap.waitForEvent("download");
  await lap.getByRole("button", { name: "Download", exact: true }).click();
  const rows = parseCsv(readFileSync((await (await dl).path()) as string, "utf8"));
  const head = rows[0];
  const body = rows.slice(1);
  expect(body.length, "CSV rows = screen rows").toBe(shown.length);
  const vi = head.indexOf("value");
  const ii = head.indexOf("item");
  const fromCsv = body.map((r) => `${r[ii]}|${Number(r[vi]).toLocaleString("en-GB")}`).sort();
  const fromScreen = shown.map((t) => {
    const cells = t.split(/\n|\t/).map((x) => x.trim()).filter(Boolean);
    return `${cells[0].replace(/ × \d+$/, "")}|${cells[cells.length - 1]}`;
  }).sort();
  expect(fromScreen, "item and value of every row").toEqual(fromCsv);
  await prove(lap, "Report-Voids-After-Download");
  await lap.context().close();
});

test("the other ways out, each clicked once: carry to tomorrow, send, remove, change the method", async ({ browser }) => {
  const st = await venue.ok("manager1", "GET", "day-close");
  const ends = st.looseEnds as Json[];
  const unsent = ends.filter((e) => e.kind === "UNSENT_LINE");
  expect(unsent.length, "the venue has unsent lines").toBeGreaterThan(1);
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/overview/close");
  // Send one unsent line, remove another.
  const sendRow = lap.locator('[data-loose-end="UNSENT_LINE"]').first();
  await expect(sendRow.getByRole("button", { name: "Send it" })).toBeVisible();
  const before = await lap.locator('[data-loose-end="UNSENT_LINE"]').count();
  await sendRow.getByRole("button", { name: "Send it" }).click();
  await expect(lap.locator('[data-loose-end="UNSENT_LINE"]')).not.toHaveCount(before);
  const mid = await lap.locator('[data-loose-end="UNSENT_LINE"]').count();
  if (mid > 0) {
    await lap.locator('[data-loose-end="UNSENT_LINE"]').first().getByRole("button", { name: "Remove it" }).click();
    await expect(lap.locator('[data-loose-end="UNSENT_LINE"]')).not.toHaveCount(mid);
  }
  // Carry one open table to tomorrow, with a reason.
  const tables = await lap.locator('[data-loose-end="OPEN_TABLE"]').count();
  await lap.locator('[data-loose-end="OPEN_TABLE"]').first().getByRole("button", { name: "Carry to tomorrow" }).click();
  await lap.getByRole("dialog").getByLabel("Why, if you want to say").fill("Guests past midnight");
  await lap.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" }).click();
  await expect(lap.locator('[data-loose-end="OPEN_TABLE"]')).toHaveCount(tables - 1);
  // A pending mobile-money payment, settled by changing the method to cash.
  const open = (await venue.ok("manager1", "GET", "day-close")).looseEnds.find((e: Json) => e.kind === "OPEN_TABLE");
  const pend = await venue.ok("cashier1", "POST", `pos/orders/${open.subjectId}/payments/pending`, { amount: "5000", payerPhone: "+256700000124" });
  await lap.reload();
  await lap.locator('[data-loose-end="PAYMENT_PENDING"]').getByRole("button", { name: "Change the method" }).click();
  await lap.getByRole("dialog").getByLabel("Why the method changes").fill("Guest paid in cash instead");
  await prove(lap, "Day-Close-Change-Method");
  await lap.getByRole("dialog").getByRole("button", { name: "Change the method" }).click();
  await expect(lap.locator('[data-loose-end="PAYMENT_PENDING"]')).toHaveCount(0);
  const pays = await venue.ok("manager1", "GET", `pos/orders/${open.subjectId}/payments`);
  const p = (Array.isArray(pays) ? pays : pays.data ?? pays.payments ?? []).find((x: Json) => x.id === pend.id);
  expect(p?.method, "the method changed on the server").toBe("CASH");
  // The phone: tapping a loose end offers its ways out in a sheet.
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/overview/close");
  await ph.getByRole("button", { name: /still open/ }).first().click();
  await expect(ph.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" })).toBeVisible();
  await prove(ph, "Day-Close-Phone-Ways-Out");
  await ph.context().close();
  await lap.context().close();
});

test("a day that will not close: three loose ends, each cleared its own way, then the close", async ({ browser }) => {
  const day = await businessDay();
  // Set the day up as the floor leaves it at closing: every open bill but one carried to tomorrow by the
  // manager, a mobile-money payment left pending, and the till still uncounted (three loose ends).
  let st = await venue.ok("manager1", "GET", "day-close");
  const opens = (st.looseEnds as Json[]).filter((e) => e.kind === "OPEN_TABLE");
  const hasUnsent = new Set<string>();
  let last = "";
  for (const e of st.looseEnds as Json[]) {
    if (e.kind === "OPEN_TABLE") last = e.subjectId;
    if (e.kind === "UNSENT_LINE") hasUnsent.add(last);
  }
  const keep = opens.find((e) => !hasUnsent.has(e.subjectId))!;
  expect(keep, "an open table with every line sent").toBeTruthy();
  let pendOn = "";
  for (const e of opens) if (e.subjectId !== keep.subjectId) {
    pendOn ||= e.subjectId;
    await venue.ok("manager1", "POST", `pos/orders/${e.subjectId}/carry-over`, { reason: "Guests past midnight" });
  }
  const pend = await venue.ok("cashier1", "POST", `pos/orders/${pendOn}/payments/pending`, { amount: "10000", payerPhone: "+256700000123" });
  st = await venue.ok("manager1", "GET", "day-close");
  expect((st.looseEnds as Json[]).map((e) => e.kind).sort(), "three loose ends").toEqual(["OPEN_TABLE", "PAYMENT_PENDING", "TILL_NOT_COUNTED"]);
  const till = (st.looseEnds as Json[]).find((e) => e.kind === "TILL_NOT_COUNTED")!;

  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/overview/close");
  await expect(ph.getByRole("button", { name: "Close the day · 3 loose ends left" })).toBeDisabled();
  await prove(ph, "Day-Close-Phone");
  await ph.context().close();

  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/overview/close");
  const closeBtn = lap.getByRole("button", { name: /^Close the day/ }).first();
  await expect(closeBtn).toHaveText("Close the day · 3 loose ends left");
  await expect(closeBtn).toBeDisabled();
  await prove(lap, "Day-Close");
  // The server refuses too, naming the loose ends.
  const refused = await venue.call("manager1", "POST", "day-close", { day });
  expect(refused.status, "close refused with loose ends").toBe(409);

  // 1. The open table: a walk-out, with what happened.
  // T14 (a T12 D18 lift): the row keeps its usual way out; Walk-out is under "Other ways".
  await lap.locator('[data-loose-end="OPEN_TABLE"]').getByRole("button", { name: "Other ways" }).click();
  await lap.getByRole("dialog").getByRole("button", { name: "Walk-out" }).click();
  await lap.getByRole("dialog").getByLabel("What happened").fill("Left without paying after the band");
  await prove(lap, "Day-Close-Walk-Out");
  await lap.getByRole("dialog").getByRole("button", { name: "Walk-out" }).click();
  await expect(lap.locator('[data-loose-end="OPEN_TABLE"]')).toHaveCount(0);
  await expect(closeBtn).toHaveText("Close the day · 2 loose ends left");
  const walked = await venue.ok("manager1", "GET", `pos/orders/${keep.subjectId}`);
  expect(walked.status, "the bill is closed as a walk-out").toBe("VOIDED");

  // 2. The till: counted blind and closed, at what the drawer holds.
  const tills = await venue.ok("manager1", "GET", `report-book/till?from=${day}&to=${day}`);
  const tr = (tills.rows as Json[]).find((r) => r.status === "OPEN");
  await lap.locator('[data-loose-end="TILL_NOT_COUNTED"]').getByRole("button", { name: "Count and close" }).click();
  await lap.getByRole("dialog").getByLabel("Cash counted in the drawer, UGX").fill(String(Math.round(Number(tr?.expected ?? 0))));
  await lap.getByRole("dialog").getByRole("button", { name: "Count and close" }).click();
  await expect(lap.locator('[data-loose-end="TILL_NOT_COUNTED"]')).toHaveCount(0);
  const counted = await venue.ok("manager1", "GET", `tills/${till.subjectId}`);
  expect(counted.status, "the till is counted").not.toBe("OPEN");

  // 3. The pending mobile money: its reference entered.
  await lap.locator('[data-loose-end="PAYMENT_PENDING"]').getByRole("button", { name: "Enter the reference" }).click();
  await lap.getByRole("dialog").getByLabel("The mobile-money reference").fill("MP-T12-0001");
  await lap.getByRole("dialog").getByRole("button", { name: "Enter the reference" }).click();
  await expect(lap.locator('[data-loose-end="PAYMENT_PENDING"]')).toHaveCount(0);
  const payments = await venue.ok("manager1", "GET", `pos/orders/${pendOn}/payments`);
  const paid = (Array.isArray(payments) ? payments : payments.data ?? payments.payments ?? []).find((p: Json) => p.id === pend.id);
  expect(paid?.status, "the payment is confirmed").toBe("COMPLETED");

  // The close, then the day report.
  await expect(closeBtn).toHaveText("Close the day");
  await prove(lap, "Day-Close-Ready");
  await closeBtn.click();
  await lap.waitForURL(/\/manager\/reports\/day\?/);
  await answered(lap);
  await expect(lap.getByText(/closed \d{2}:\d{2} by/).first()).toBeVisible();
  await prove(lap, "Report-Day-Closed");
  const after = await venue.ok("manager1", "GET", "day-close");
  expect(after.closed || after.day !== day, "the day is closed on the server").toBeTruthy();
  const kept = await venue.ok("owner1", "GET", `day-close/report?day=${day}`);
  expect(Number(kept.report.walkOuts), "the walk-out is on the day report").toBe(1);
  await lap.context().close();

  // The owner reads the day report on a phone, from Today.
  const own = await signIn(browser, "owner1", PHONE);
  await own.goto("/owner/today");
  const row = own.getByRole("button", { name: /closed \d{2}:\d{2}/ }).first();
  await expect(row).toBeVisible();
  await prove(own, "Owner-Phone-Today-Day-Report");
  await row.click();
  await own.waitForURL(/\/owner\/reports\/day\?/);
  await answered(own);
  await expect(own.getByText(/walk-out/i).first()).toBeVisible();
  await prove(own, "Owner-Phone-Report-Day");
  await own.context().close();
});

test("the accountant changes a cost and sees the margin move", async ({ browser }) => {
  const { id, minceId } = await costTheBurger();
  const before = await venue.ok("accountant1", "GET", `cost/items/${id}`);
  const pctBefore = Math.round(Number(before.servings[0].marginPercent));
  const acc = await signIn(browser, "accountant1", LAPTOP);
  await acc.goto("/accounting/costs?view=dishes");
  const row = acc.getByRole("region", { name: "Dishes" }).locator("[data-row]").filter({ hasText: before.name }).first();
  await expect(row).toContainText(`${pctBefore}%`);
  await prove(acc, "Accountant-Costs-Dishes");
  await acc.goto(`/accounting/costs?item=${minceId}`);
  await expect(acc.getByText("Where it goes")).toBeVisible();
  await acc.getByLabel(/^Set the cost yourself/).fill("30000");
  await prove(acc, "Accountant-Costs");
  await acc.getByRole("button", { name: "Save cost" }).click();
  await expect(acc.getByText(/now costs UGX 30,000 a kg/)).toBeVisible();
  const after = await venue.ok("accountant1", "GET", `cost/items/${id}`);
  const pctAfter = Math.round(Number(after.servings[0].marginPercent));
  expect(pctAfter, "the margin moved down").toBeLessThan(pctBefore);
  await acc.goto("/accounting/costs?view=dishes");
  await expect(acc.getByRole("region", { name: "Dishes" }).locator("[data-row]").filter({ hasText: before.name }).first()).toContainText(`${pctAfter}%`);
  await acc.context().close();
  const ph = await signIn(browser, "accountant1", PHONE);
  await ph.goto("/accounting/costs?view=dishes");
  await expect(ph.getByText(`${pctAfter}%`).first()).toBeVisible();
  await prove(ph, "Accountant-Phone-Costs-Dishes");
  await ph.goto(`/accounting/costs?item=${minceId}`);
  await expect(ph.getByText("Where it goes")).toBeVisible();
  await prove(ph, "Accountant-Phone-Costs");
  await ph.context().close();
});

test("the manager switches stock mode to block and the setting holds", async ({ browser }) => {
  const { id } = await costTheBurger();
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/settings?page=stock");
  await lap.getByRole("tablist", { name: "Sold out from stock, for the venue" }).getByRole("tab", { name: "Block" }).click();
  await lap.getByLabel("Low mark, servings").first().fill("4");
  await prove(lap, "Settings-Stock");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  const s = await venue.ok("manager1", "GET", "settings");
  expect(s.stockAvailabilityMode, "the venue mode on the server").toBe("BLOCK");
  const st = await venue.ok("manager1", "GET", "menu/availability/stock");
  const it = (st.items as Json[]).find((x) => x.menuItemId === id);
  expect(it?.availability.stock.lowServings, "the item's low mark on the server").toBe(4);
  await lap.reload();
  await expect(lap.getByRole("tablist", { name: "Sold out from stock, for the venue" }).getByRole("tab", { name: "Block" })).toHaveAttribute("aria-selected", "true");
  // Changing only the low mark did not pin the item's own mode: it follows the venue (Block).
  expect(it?.availability.stock.mode, "the item follows the venue").toBe("BLOCK");
  // An item's own mode, chosen on the screen, is kept apart from the venue's.
  await lap.getByLabel("When it runs out").first().selectOption("OFF");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  const st2 = await venue.ok("manager1", "GET", "menu/availability/stock");
  expect((st2.items as Json[]).find((x) => x.menuItemId === id)?.availability.stock.mode, "the item's own mode on the server").toBe("OFF");
  await lap.context().close();
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/settings?page=stock");
  await expect(ph.getByRole("tab", { name: "Block" })).toHaveAttribute("aria-selected", "true");
  await prove(ph, "Settings-Stock-Phone");
  await ph.context().close();
});

test("the other settings save and read back from the server", async ({ browser }) => {
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto("/manager/settings?page=limits");
  await lap.getByLabel("Open item cap, UGX").fill("25000");
  await prove(lap, "Settings-Limits");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  expect((await venue.ok("manager1", "GET", "settings")).openItemCap).toMatch(/^25000(\.00)?$/);
  await lap.goto("/manager/settings?page=money");
  await lap.getByLabel("Service charge, %").fill("10");
  await lap.getByRole("tablist", { name: "Tips at payment" }).getByRole("tab", { name: "On" }).click();
  await prove(lap, "Settings-Money");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  const s = await venue.ok("manager1", "GET", "settings");
  expect(Number(s.serviceChargePct)).toBe(10);
  expect(s.tipsAtPayment).toBe(true);
  await lap.goto("/manager/settings?page=day");
  await lap.getByLabel("Hour the business day ends").selectOption("4");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  expect((await venue.ok("manager1", "GET", "settings")).businessDayEndsHour).toBe(4);
  await prove(lap, "Settings-Business-Day");
  await lap.goto("/manager/settings?page=happy");
  const menu = await venue.ok("manager1", "GET", "menu/workspace");
  const drink = (menu.items as Json[]).find((i) => i.section === "DRINKS");
  await lap.getByLabel("Item").selectOption(drink!.id);
  await lap.getByLabel("Happy-hour price, UGX").fill("5000");
  await prove(lap, "Settings-Happy-Hours");
  await lap.getByRole("button", { name: "Add happy hour" }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  const hh = await venue.ok("manager1", "GET", "happy-hours");
  expect((hh.data as Json[]).some((h) => h.menuItemId === drink!.id), "the happy hour on the server").toBe(true);
  await expect(lap.getByText(drink!.name).first()).toBeVisible();
  await lap.goto("/manager/settings?page=stations");
  const stations = await venue.ok("manager1", "GET", "kds/stations");
  const st0 = stations.stations[0];
  const amber = Math.round(st0.amberSeconds / 60) + 1;
  const red = Math.max(Math.round(st0.redSeconds / 60), amber + 1) + 1;
  await lap.getByLabel("Getting late, min", { exact: true }).first().fill(String(amber));
  await lap.getByLabel("Late, min", { exact: true }).first().fill(String(red));
  await prove(lap, "Settings-Stations");
  await lap.getByRole("button", { name: "Save", exact: true }).click();
  await expect(lap.getByText("Saved. Every screen uses the new values now.")).toBeVisible();
  const after = (await venue.ok("manager1", "GET", "kds/stations")).stations.find((x: Json) => x.station === st0.station);
  expect([after.amberSeconds, after.redSeconds], "late times on the server").toEqual([amber * 60, red * 60]);
  await lap.context().close();
  const ph = await signIn(browser, "manager1", PHONE);
  for (const p of ["limits", "money", "happy", "day", "stations"]) {
    await ph.goto(`/manager/settings?page=${p}`);
    await expect(ph.getByRole("button", { name: /^(Save|Add happy hour)$/ })).toBeVisible();
    await prove(ph, `Settings-${p === "limits" ? "Limits" : p === "money" ? "Money" : p === "happy" ? "Happy-Hours" : p === "stations" ? "Stations" : "Business-Day"}-Phone`);
  }
  await ph.context().close();
});

test("Today and the bars show alerts that clear by themselves", async ({ browser }) => {
  const menu = await venue.ok("manager1", "GET", "menu/workspace");
  const item = (menu.items as Json[]).find((i) => i.section === "FOOD" && i.availability.state === "AVAILABLE");
  const lap = await signIn(browser, "manager1", LAPTOP);
  await lap.goto(`/manager/menu/items/${item!.id}`);
  await lap.getByRole("button", { name: "Mark sold out" }).click();
  await lap.goto("/manager/overview");
  const need = lap.getByRole("button", { name: new RegExp(`${item!.name} is sold out`) });
  await expect(need).toBeVisible({ timeout: 30_000 });
  // The bell's count is polled every 20 s, like Needs you: the same 30 s wait.
  await expect(lap.getByRole("link", { name: /^Alerts, \d+/ }).or(lap.getByRole("button", { name: /^Alerts, \d+/ }))).toBeVisible({ timeout: 30_000 });
  await prove(lap, "Manager-Today");
  const ph = await signIn(browser, "manager1", PHONE);
  await ph.goto("/manager/overview");
  await expect(ph.getByRole("button", { name: new RegExp(`${item!.name} is sold out`) })).toBeVisible();
  await prove(ph, "Manager-Today-Phone");
  const own = await signIn(browser, "owner1", PHONE);
  await own.goto("/owner/today");
  await expect(own.getByRole("button", { name: new RegExp(`${item!.name} is sold out`) })).toBeVisible();
  await prove(own, "Owner-Phone-Today");
  // The cause goes away (back on the menu): the alert clears itself everywhere, nobody dismisses it.
  await lap.goto(`/manager/menu/items/${item!.id}`);
  await lap.getByRole("button", { name: "Back on the menu" }).click();
  await lap.goto("/manager/overview");
  await expect(lap.getByRole("button", { name: new RegExp(`${item!.name} is sold out`) })).toHaveCount(0, { timeout: 30_000 });
  await own.reload();
  await expect(own.getByRole("button", { name: new RegExp(`${item!.name} is sold out`) })).toHaveCount(0, { timeout: 30_000 });
  const counts = await venue.ok("manager1", "GET", "alerts/counts");
  expect(counts.bySection?.Floor?.open ?? 0, "nothing left on the Floor badge").toBe(0);
  const olap = await signIn(browser, "owner1", LAPTOP);
  await olap.goto("/owner/today");
  await expect(olap.getByText("Needs you", { exact: true })).toBeVisible();
  await prove(olap, "Owner-Today-Laptop");
  await olap.goto("/owner/alerts");
  await prove(olap, "Owner-Alerts");
  await olap.goto("/owner/branches");
  await prove(olap, "Owner-Branches");
  const acc = await signIn(browser, "accountant1", LAPTOP);
  await acc.goto("/accounting/today");
  await expect(acc.getByText("Needs you", { exact: true })).toBeVisible();
  await prove(acc, "Accountant-Today");
  for (const p of [lap, ph, own, olap, acc]) await p.context().close();
});
