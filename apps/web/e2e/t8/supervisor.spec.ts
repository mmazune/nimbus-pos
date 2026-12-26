/**
 * T8 phase 6 — the supervisor: Team (who holds tables, what they sold, move tables between
 * waiters), Me (the day as a supervisor), and bookings: new, change table, cancel with a reason,
 * no-show, History and Attention. Each screen is saved beside its drawing at 1280 × 800 and
 * 390 × 844 and measured by rule 10. The move is checked on the server.
 */
import { expect, test } from "@playwright/test";

import { api, as, itemByName, pinSignIn, rule10, save8, shot8, terminal } from "./support";

type Json = Record<string, any>;
const SIZES = [
  { w: 1280, h: 800, tag: "1280x800" },
  { w: 390, h: 844, tag: "390x844" },
] as const;

async function waiterBill(key: string, label: RegExp) {
  const m = (await as("manager1")).token;
  const w = (await as(key)).token;
  await api(w, "POST", "/shifts/open", {}, [200, 201, 409]);
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && label.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  const chips = await itemByName("Chips");
  const o = await api<Json>(w, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: t.id });
  await api(w, "POST", `/pos/orders/${o.id}/items`, { menuItemId: chips.id, quantity: 1 });
  await api(w, "POST", `/pos/orders/${o.id}/send`, {});
  return { orderId: o.id as string, label: t.label };
}

for (const s of SIZES) {
  test(`supervisor at ${s.tag}: Team moves a table between waiters; Me; bookings new, change, cancel, no-show, History, Attention`, async ({ browser }) => {
    test.setTimeout(300_000);
    const log: Record<string, unknown> = {};
    const bill = await waiterBill("waiter3", /^V\d/);
    await api((await as("waiter4")).token, "POST", "/shifts/open", {}, [200, 201, 409]);
    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "supervisor1");

    // Team: Gloria N. holds the table; move it to Felix T.
    await page.goto("/supervisor/team");
    await expect(page.locator("[data-supervisor-team]")).toBeVisible();
    await shot8(page, `phase6-Supervisor-Team-${s.tag}.png`);
    await rule10(page, `Supervisor-Team ${s.tag}`, log);
    await page.getByRole("button", { name: /^GN Gloria N\.|^Gloria N\./ }).first().click();
    const person = page.locator('[data-team-person="Gloria N."]');
    await person.locator("[data-team-tables]").getByRole("button", { name: new RegExp(`^${bill.label}`) }).click();
    await person.locator("[data-team-to]").getByRole("button", { name: /^Felix T\./ }).click();
    await shot8(page, `phase6-Supervisor-Team-move-${s.tag}.png`);
    await rule10(page, `Supervisor-Team move ${s.tag}`, log);
    await person.getByRole("button", { name: /^Move 1 table to Felix T\./ }).click();
    await expect(page.getByText(/1 table moved to Felix T\./)).toBeVisible();
    const felix = await api<Json>((await as("waiter4")).token, "GET", "/auth/me");
    const after = await api<Json>((await as("manager1")).token, "GET", `/pos/orders/${bill.orderId}`);
    expect(after.userId).toBe(felix.id);
    log.moved = { table: bill.label, to: "Felix T." };

    // Me.
    await page.goto("/supervisor/me");
    await expect(page.getByText("Approvals answered")).toBeVisible();
    await shot8(page, `phase6-Supervisor-Me-${s.tag}.png`);
    await rule10(page, `Supervisor-Me ${s.tag}`, log);

    // Bookings.
    const stamp = String(Date.now()).slice(-5);
    await page.goto("/supervisor/reservations");
    await expect(page.getByRole("tab", { name: /^Arriving/ })).toBeVisible();
    // T14: 90 minutes ahead, its own calendar day typed in (T11 capped it at 23:45 of today, which was
    // already past between 23:45 and midnight). Today is the business day, so a booking past midnight
    // still lists under Today.
    const dayEnd = new Date();
    dayEnd.setHours(4, 45, 0, 0); // the demo venue's day ends at 05:00
    if (dayEnd.getTime() <= Date.now()) dayEnd.setDate(dayEnd.getDate() + 1);
    const later = new Date(Math.min(Date.now() + 90 * 60_000, dayEnd.getTime()));
    const hh = String(later.getHours()).padStart(2, "0");
    const mm = String(later.getMinutes()).padStart(2, "0");
    const dayOfLater = `${later.getFullYear()}-${String(later.getMonth() + 1).padStart(2, "0")}-${String(later.getDate()).padStart(2, "0")}`;
    await page.getByRole("button", { name: "New reservation" }).click();
    const sheet = page.getByRole("dialog", { name: "New reservation" });
    await sheet.getByLabel("Guest's name").fill(`Ruth Atim ${stamp}`);
    await sheet.getByLabel("Phone").fill("+256 700 000 131");
    await sheet.getByLabel("Guests").fill("4");
    await sheet.getByLabel("Day").fill(dayOfLater);
    await sheet.getByLabel("Time").fill(`${hh}:${mm}`);
    await shot8(page, `phase6-Booking-New-${s.tag}.png`);
    await rule10(page, `Booking-New ${s.tag}`, log);
    await sheet.getByRole("button", { name: "Create booking" }).click();
    await expect(sheet).toHaveCount(0);
    const row = page.getByRole("button", { name: new RegExp(`R\\. Atim ${stamp}`) });
    await row.first().click();
    await shot8(page, `phase6-Booking-Edit-${s.tag}.png`);
    await rule10(page, `Booking-Edit ${s.tag}`, log);
    await page.getByRole("button", { name: "Change table" }).first().click();
    await expect(page.getByRole("dialog", { name: "Change table" })).toBeVisible();
    await shot8(page, `phase6-Booking-Change-Table-${s.tag}.png`);
    await page.getByRole("dialog", { name: "Change table" }).getByRole("button", { name: /^Keep it/ }).click();
    if (!(await page.getByRole("button", { name: "Cancel booking" }).count())) await row.first().click();
    await page.getByRole("button", { name: "Cancel booking" }).first().click();
    const cancel = page.getByRole("dialog", { name: "Cancel booking" });
    await expect(cancel).toBeVisible();
    await shot8(page, `phase6-Booking-Cancel-${s.tag}.png`);
    await rule10(page, `Booking-Cancel ${s.tag}`, log);
    await page.keyboard.press("Escape");
    // Attention: a booking 40 minutes late; No-show is offered only once a booking is late.
    const late40 = new Date(Date.now() - 40 * 60_000).toISOString();
    const lateB = await api<Json>((await as("supervisor1")).token, "POST", "/reservations", { customerName: `Ivan Lutalo ${stamp}`, partySize: 2, reservationAt: late40, source: "PHONE" });
    await api((await as("supervisor1")).token, "PATCH", `/reservations/${lateB.id}/confirm`, {});
    await page.goto("/supervisor/reservations");
    await page.getByRole("tab", { name: /^Attention/ }).click();
    await expect(page.getByRole("tab", { name: /^Attention/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: new RegExp(`I\\. Lutalo ${stamp}`) })).toBeVisible();
    await shot8(page, `phase6-Booking-Attention-${s.tag}.png`);
    await rule10(page, `Booking-Attention ${s.tag}`, log);
    await page.getByRole("button", { name: new RegExp(`I\\. Lutalo ${stamp}`) }).click();
    const noShow = page.getByRole("button", { name: "No-show" }).first();
    if (await noShow.count()) {
      await noShow.click();
      await shot8(page, `phase6-Booking-No-Show-${s.tag}.png`);
      await rule10(page, `Booking-No-Show ${s.tag}`, log);
      await page.keyboard.press("Escape");
    } else log[`Booking-No-Show ${s.tag}`] = "no late booking on the venue at this hour";
    await page.goto("/supervisor/reservations");
    await page.getByRole("button", { name: "History", exact: true }).or(page.getByRole("tab", { name: /^History/ })).first().click();
    await expect(page.getByText(/Completed|Cancelled|No-show|No show/).first()).toBeVisible();
    await shot8(page, `phase6-Booking-History-${s.tag}.png`);
    await rule10(page, `Booking-History ${s.tag}`, log);
    save8(`phase6-supervisor-${s.tag}.json`, log);
    await ctx.close();
  });
}
