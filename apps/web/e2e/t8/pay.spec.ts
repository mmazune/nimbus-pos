/**
 * T8 phase 3 — paying, on the demo venue, as the cashier at the terminal and on a phone.
 *
 * A waiter's bill of two items is split evenly in two (recorded for the cashier). The cashier
 * prints the bill; the waiter then adds a drink, so the bill changes after printing. At Take
 * payment the cashier sees "Bill changed" with both totals, pays share 1 by mobile money with the
 * code from the guest's message (recorded, not yet checked: the pending state), then the rest by
 * card with the machine's approval code; the last part settles the bill and the receipt shows.
 * Each state is saved beside its drawing and measured by rule 10. The server agrees: CLOSED, two
 * payments, the right amounts.
 */
import { expect, test } from "@playwright/test";

import { api, as, itemByName, openTable, pinSignIn, rule10, save8, shot8, terminal } from "./support";

type Json = Record<string, any>;

async function freeTable(prefix: RegExp): Promise<{ id: string; label: string }> {
  const m = (await as("manager1")).token;
  const tables = await api<Array<{ id: string; label: string; status: string }>>(m, "GET", "/tables");
  const open = (await api<{ data: Array<{ tableId: string }> }>(m, "GET", "/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=200")).data;
  const busy = new Set(open.map((o) => o.tableId));
  const t = tables.filter((x) => x.status === "AVAILABLE" && !busy.has(x.id) && prefix.test(x.label)).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))[0];
  if (!t) throw new Error("no free table");
  return t;
}

const SIZES = [
  { w: 1280, h: 800, tag: "1280x800", tables: /^T\d/ },
  { w: 390, h: 844, tag: "390x844", tables: /^V\d/ },
] as const;

for (const s of SIZES) {
  test(`paying at ${s.tag}: bill changed, one share by mobile money (pending), the rest by card, paid with the receipt`, async ({ browser }) => {
    test.setTimeout(240_000);
    const log: Record<string, unknown> = {};
    const w = (await as("waiter1")).token;
    await api(w, "POST", "/shifts/open", {}, [200, 201, 409]);
    const table = await freeTable(s.tables);
    const burger = await itemByName("Chips");
    const o = await api<Json>(w, "POST", "/pos/orders", { serviceType: "DINE_IN", tableId: table.id });
    await api(w, "POST", `/pos/orders/${o.id}/items`, { menuItemId: burger.id, quantity: 2 });
    await api(w, "POST", `/pos/orders/${o.id}/send`, {});
    const before = await api<Json>(w, "GET", `/pos/orders/${o.id}`);
    // Evenly in two, recorded for the cashier (a supervisor's split).
    const sup = (await as("supervisor1")).token;
    await api(sup, "POST", `/pos/orders/${o.id}/split-bill`, { mode: "EQUAL", count: 2, reason: "Two guests pay" });

    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "cashier1");
    const c = (await as("cashier1")).token;
    await api(c, "POST", "/shifts/open", {}, [200, 201, 409]);
    await openTable(page, "cashier", table.id);
    // The cashier prints the bill on this terminal.
    page.on("dialog", (d) => void d.dismiss());
    await page.evaluate(() => {
      window.print = () => undefined;
    });
    // On a phone the bill's buttons sit in the order sheet ("Order · n").
    if (s.w < 640) await page.locator("[data-order-foot]").getByRole("button", { name: /^Order · / }).click();
    const print = page.getByRole("button", { name: "Print bill" }).first();
    await print.click();
    // T14: "Print bill" opens the bill first; its own button prints it (version 1).
    await page.getByRole("dialog").getByRole("button", { name: /^Print bill · / }).click();
    await expect(page.locator("[data-order-bill-printed]")).toHaveAttribute("data-bill-version", "1");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-order-bill-printed]")).toHaveCount(0);

    // The waiter adds a drink after the print and sends it: the bill changes.
    const drink = await itemByName("Chips");
    await api(w, "POST", `/pos/orders/${o.id}/items`, { menuItemId: drink.id, quantity: 1 });
    await api(w, "POST", `/pos/orders/${o.id}/send`, {});
    const after = await api<Json>(w, "GET", `/pos/orders/${o.id}`);
    expect(Number(after.total)).toBeGreaterThan(Number(before.total));

    // The cashier comes back to the table: the screen reads the bill again.
    await page.reload();
    await page.locator("[data-order-screen]").first().waitFor({ state: "visible", timeout: 8_000 }).catch(() => undefined);
    if (!(await page.locator("[data-order-screen]").count())) await openTable(page, "cashier", table.id);
    await page.locator("[data-order-panel], [data-order-phone]").getByRole("button", { name: "Take payment" }).first().click();
    await expect(page.locator("[data-order-bill-changed]")).toBeVisible();
    await shot8(page, `phase3-Pay-Bill-Changed-${s.tag}.png`);
    await rule10(page, `Pay-Bill-Changed ${s.tag}`, log);
    // T14: the changed bill is a banner over the payment workspace (drawing Pay-Bill-Changed), no step to pass.

    // Share 1 by mobile money, by the code from the guest's message.
    await page.getByRole("button", { name: /^Mobile money/ }).click();
    await expect(page.locator("[data-order-shares]")).toBeVisible();
    await page.locator("[data-order-shares]").getByRole("button", { name: /^Share 1/ }).click();
    await page.getByLabel(/Code from the guest/).fill(`MM${Date.now().toString().slice(-7)}`);
    await page.getByLabel("Their phone").fill("+256700000417");
    await shot8(page, `phase3-Pay-Mobile-Money-${s.tag}.png`);
    await rule10(page, `Pay-Mobile-Money ${s.tag}`, log);
    await page.getByRole("button", { name: /by mobile money$/ }).click();
    // T11: the parts paid are listed (Pay-Split-Part); mobile money by its code reads "not yet checked".
    await expect(page.locator("[data-order-paid-parts]")).toContainText("not yet checked", { timeout: 15_000 });
    await shot8(page, `phase3-Pay-Mobile-Pending-${s.tag}.png`);
    await rule10(page, `Pay-Mobile-Pending ${s.tag}`, log);

    // The rest by card: the part paid stays above the next method.
    await page.getByRole("button", { name: /^Card/ }).click();
    await expect(page.locator("[data-order-paid-parts]")).toBeVisible();
    await shot8(page, `phase3-Pay-Split-Part-${s.tag}.png`);
    await rule10(page, `Pay-Split-Part ${s.tag}`, log);
    await page.getByLabel(/Approval code/).fill(`AP${Date.now().toString().slice(-6)}`);
    await shot8(page, `phase3-Pay-Card-${s.tag}.png`);
    await rule10(page, `Pay-Card ${s.tag}`, log);
    await page.getByRole("button", { name: /by card$/ }).click();
    await expect(page.locator("[data-order-paid]")).toBeVisible();
    await expect(page.locator("[data-order-receipt]")).toBeVisible();
    await shot8(page, `phase3-Pay-Paid-${s.tag}.png`);
    await rule10(page, `Pay-Paid ${s.tag}`, log);

    const m = (await as("manager1")).token;
    const final = await api<Json>(m, "GET", `/pos/orders/${o.id}`);
    expect(final.status).toBe("CLOSED");
    const pays = await api<Json>(m, "GET", `/pos/orders/${o.id}/payments`);
    const rows: Json[] = Array.isArray(pays) ? pays : pays.payments ?? pays.data ?? [];
    const sum = rows.filter((p) => p.status === "COMPLETED").reduce((a, p) => a + Number(p.amount), 0);
    expect(sum).toBe(Number(final.total));
    expect(rows.map((p) => p.method).sort()).toEqual(["CARD", "MOMO"]);
    log.server = { status: final.status, total: final.total, payments: rows.map((p) => ({ method: p.method, amount: p.amount, verification: p.verificationStatus })) };
    save8(`phase3-pay-${s.tag}.json`, log);
    await ctx.close();
  });
}
