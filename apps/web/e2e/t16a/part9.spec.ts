/**
 * T16A part 9, on the demo venue: the least a person needs on today's screens.
 *
 * The waiter opens a free table, says four guests with the stepper and sends a dish: the order
 * carries guestCount 4. The cashier opens it, takes payment by mobile money with the code from the
 * guest's message and says "Seen": the payment keeps the last 4 digits and who saw it. The bill in
 * pay mode and the receipt show the VAT inside the prices by rate, equal to the server's figure.
 * Each state is saved for the look review (reports/qa/t16a) and measured by rule 10.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { settle } from "../t1/support";
import { REPO, api, as, openTable, pinSignIn, rule10, terminal } from "../t8/support";

type Json = Record<string, any>;
const SHOTS = process.env.T16A_SHOTS || join(REPO, "reports", "qa", "t16a");
mkdirSync(SHOTS, { recursive: true });

async function shot(page: Page, name: string) {
  await settle(page);
  await page.screenshot({ path: join(SHOTS, name), fullPage: false });
}

async function freeTable(prefix: RegExp): Promise<{ id: string; label: string }> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables
    .filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && prefix.test(x.label))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free table");
  return t;
}

const SIZES = [
  { w: 1280, h: 800, tag: "1280x800", tables: /^T\d/, digits: "4417" },
  { w: 1440, h: 768, tag: "1440x768", tables: /^T\d/, digits: "5521" },
  { w: 390, h: 844, tag: "390x844", tables: /^V\d/, digits: "6630" },
] as const;

for (const s of SIZES) {
  test(`part 9 at ${s.tag}: guests when the table opens, seen when mobile money is taken, VAT by rate`, async ({ browser }) => {
    test.setTimeout(240_000);
    const log: Record<string, unknown> = {};
    const phone = s.w < 640;

    // ── The waiter: a free table, four guests, one dish sent ──
    const w = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(w.page, "waiter1");
    await api((await as("waiter1")).token, "POST", "/shifts/open", {}, [200, 201, 409]);
    const table = await freeTable(s.tables);
    await openTable(w.page, "waiter", table.id);
    const box = w.page.getByRole("textbox", { name: "Search the whole menu" });
    const opener = w.page.getByRole("button", { name: "Search the whole menu" });
    // On a terminal the search opens from the header; on a phone it is a field on the screen.
    if (phone) await expect(box).toBeVisible();
    else if (!(await box.isVisible())) await opener.click();
    await box.fill("Chips");
    await w.page.getByRole("button", { name: /^Chips, / }).first().click();
    const sheet = w.page.locator("[data-order-item-sheet]");
    if (await sheet.count()) await sheet.getByRole("button", { name: /^Add/ }).click();
    // On a phone the order's panel opens from its foot ("Order · n").
    if (phone) await w.page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
    const guests = w.page.locator("[data-order-guests]");
    await expect(guests).toBeVisible();
    for (let i = 0; i < 4; i += 1) await guests.getByRole("button", { name: "More guests" }).click();
    await expect(guests).toContainText("4");
    // By keyboard as well: Fewer, then More, each by Enter; back at 4.
    await guests.getByRole("button", { name: "Fewer guests" }).focus();
    await w.page.keyboard.press("Enter");
    await expect(guests).toContainText("3");
    await guests.getByRole("button", { name: "More guests" }).focus();
    await w.page.keyboard.press("Enter");
    await expect(guests).toContainText("4");
    await shot(w.page, `Order-Guests-${s.tag}.png`);
    await rule10(w.page, `Order-Guests ${s.tag}`, log);
    // On a phone the order sheet holds Send; the foot's own Send sits behind the scrim.
    await (phone ? w.page.getByRole("dialog") : w.page).getByRole("button", { name: /^Send/ }).first().click();
    const m = (await as("manager1")).token;
    const open = await expect
      .poll(async () => {
        const list = (await api<{ data: Json[] }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
        return list.find((o) => o.tableId === table.id)?.id ?? null;
      }, { timeout: 15_000 })
      .not.toBeNull();
    void open;
    const list = (await api<{ data: Json[] }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
    const orderId = list.find((o) => o.tableId === table.id)!.id as string;
    const sent = await api<Json>(m, "GET", `/pos/orders/${orderId}`);
    expect(sent.guestCount).toBe(4);
    await w.ctx.close();

    // ── The cashier: mobile money by its code, said seen ──
    const c = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(c.page, "cashier1");
    await api((await as("cashier1")).token, "POST", "/shifts/open", {}, [200, 201, 409]);
    await openTable(c.page, "cashier", table.id);
    // On a phone the foot carries Take payment (the order sheet's own button leaves the sheet open: a gap noted in the report).
    await c.page.locator(phone ? "[data-order-foot]" : "[data-order-panel]").getByRole("button", { name: "Take payment" }).first().click();
    const bill = await api<Json>(m, "GET", `/pos/orders/${orderId}`);
    const vatRow = c.page.locator('[data-order-tax="18"]');
    if (!phone) {
      await expect(vatRow).toBeVisible();
      await expect(vatRow).toContainText(Number(bill.tax).toLocaleString("en-UG", { maximumFractionDigits: 0 }));
    }
    await c.page.getByRole("button", { name: /^Mobile money/ }).click();
    await c.page.getByLabel(/Code from the guest/).fill(`MP${Date.now().toString().slice(-4)}${s.digits}`);
    const seen = c.page.locator("[data-pay-seen]");
    await expect(seen).toBeVisible();
    // The kit's Segmented is a tab list; no choice is made for the cashier.
    await expect(seen.getByRole("tab", { selected: true })).toHaveCount(0);
    // By keyboard: Not seen by Space, then Seen by a tap.
    await seen.getByRole("tab", { name: "Not seen", exact: true }).focus();
    await c.page.keyboard.press("Space");
    await expect(seen.getByRole("tab", { name: "Not seen", exact: true })).toHaveAttribute("aria-selected", "true");
    await seen.getByRole("tab", { name: "Seen", exact: true }).click();
    await expect(seen.getByRole("tab", { name: "Seen", exact: true })).toHaveAttribute("aria-selected", "true");
    await shot(c.page, `Pay-Mobile-Seen-${s.tag}.png`);
    await rule10(c.page, `Pay-Mobile-Seen ${s.tag}`, log);
    await c.page.getByRole("button", { name: /by mobile money$/ }).click();
    await expect(c.page.locator("[data-order-paid]")).toBeVisible({ timeout: 15_000 });
    const receiptVat = c.page.locator('[data-receipt-tax="18"]');
    await expect(receiptVat).toBeVisible({ timeout: 15_000 });
    await expect(receiptVat).toContainText(Number(bill.tax).toLocaleString("en-UG", { maximumFractionDigits: 0 }));
    await shot(c.page, `Pay-Paid-Receipt-VAT-${s.tag}.png`);
    await rule10(c.page, `Pay-Paid-Receipt-VAT ${s.tag}`, log);

    const pays = await api<Json>(m, "GET", `/pos/orders/${orderId}/payments`);
    const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
    const momo = rows.find((p) => p.method === "MOMO")!;
    expect(momo.seen).toBe("SEEN");
    expect(momo.momoLast4).toBe(s.digits);
    expect(momo.verificationStatus).toBe("VERIFIED");
    log.server = { guestCount: sent.guestCount, tax: bill.tax, total: bill.total, momo: { seen: momo.seen, last4: momo.momoLast4 } };
    writeFileSync(join(SHOTS, `part9-${s.tag}.json`), JSON.stringify(log, null, 2));
    await c.ctx.close();
  });
}
