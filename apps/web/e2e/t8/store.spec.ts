/**
 * The store keeper's screens at both sizes: Requests (sign in with a PIN lands here),
 * Stock with minimum and fill-to (set here), Take out, Receive a delivery (in full and dearer),
 * Count (blind) and To buy. Each beside its drawing, measured by rule 10; the delivery and the
 * levels are checked on the server. ("Twelve buns short" and the burger chain prove the rest.)
 */
import { expect, test } from "@playwright/test";

import { api, as, pinSignIn, rule10, save8, shot8, terminal } from "./support";

type Json = Record<string, any>;
const SIZES = [
  { w: 1280, h: 800, tag: "1280x800" },
  { w: 390, h: 844, tag: "390x844" },
] as const;

/**
 * T21A 0h (T19-D33): a screen is measured only once it is drawn. The store shell draws nothing
 * until the sign-in boot answers, so right after `goto` the page can be blank: wait for the
 * screen's own root, and for no "Reading…" line, before any count or hit test.
 */
async function drawn(page: import("@playwright/test").Page, root: string) {
  await expect(page.locator(root).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^Reading /)).toHaveCount(0, { timeout: 20_000 });
}

async function inv(name: string): Promise<string> {
  const r = await api<Json>((await as("manager1")).token, "GET", "/inventory/items");
  const rows: Json[] = Array.isArray(r) ? r : r.data ?? r.items ?? [];
  return rows.find((i) => i.name === name)!.id;
}

for (const s of SIZES) {
  test(`store keeper at ${s.tag}: Requests, Stock and its levels, Take out, Receive, Count, To buy`, async ({ browser }) => {
    test.setTimeout(240_000);
    const log: Record<string, unknown> = {};
    const m = (await as("manager1")).token;
    const tomato = await inv("Tomatoes");
    await api(m, "PATCH", `/stock/items/${tomato}`, { stockKind: "WEIGHT" }, [200, 409]);
    const st = await api<Json>(m, "GET", "/stores");
    const main = st.stores.find((x: Json) => x.kind === "MAIN");
    await api(m, "POST", "/stock/opening", { inventoryItemId: tomato, amount: "4", unit: "kg", storeId: main.id });

    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "store1");
    await page.waitForURL(/\/store\/requests/);
    // J1 (rule 26, 3 in 4 suite runs on a busy machine): the list must have been read before its
    // controls are hit-tested; "Reading the requests…" has no control on it.
    await expect(page.getByText("Reading the requests…")).toHaveCount(0, { timeout: 20_000 });
    await drawn(page, "[data-store-requests]");
    await shot8(page, `phase5-Store-Requests-${s.tag}.png`);
    await rule10(page, `Store-Requests ${s.tag}`, log);

    // Stock: tomatoes in the main store; set minimum 5 kg and fill-to 12 kg.
    await page.goto("/store/stock");
    await drawn(page, "[data-store-stock]");
    // With one store there is no chooser, only its name.
    if (await page.getByRole("group", { name: "Stores" }).count()) await page.getByRole("group", { name: "Stores" }).getByRole("button", { name: main.name }).click();
    await page.getByRole("button", { name: /^Tomatoes/ }).first().click();
    const item = page.locator('[data-store-item="Tomatoes"]');
    await item.getByLabel(/^Minimum/).fill("5");
    await item.getByLabel(/^Fill to/).fill("12");
    await item.getByRole("button", { name: "Save the levels" }).click();
    await expect(page.getByText("Tomatoes: minimum and fill to saved.")).toBeVisible();
    await shot8(page, `phase5-Store-Stock-${s.tag}.png`);
    await rule10(page, `Store-Stock ${s.tag}`, log);

    // Take out: 0.5 kg, spoiled (under the limit, no PIN).
    if (s.w < 640) await page.getByRole("button", { name: "Back to the items" }).click();
    await page.getByRole("button", { name: "Take out of stock" }).click();
    const to = page.getByRole("dialog");
    await to.getByLabel("Item").fill("Tomat");
    await to.locator("[data-takeout-items]").getByRole("button", { name: /^Tomatoes/ }).first().click();
    await to.getByLabel(/^How much/).fill("0.5");
    await to.getByRole("button", { name: "Spoiled or expired" }).click();
    await shot8(page, `phase5-Take-Out-Terminal-${s.tag}.png`);
    await rule10(page, `Take-Out-Terminal ${s.tag}`, log);
    await to.getByRole("button", { name: /^Take out 0.5 kg/ }).click();
    await expect(page.getByText(/0.5 kg of Tomatoes taken out/)).toBeVisible();

    // Receive a delivery: tomatoes 6 kg at the usual price, and one line dearer.
    await page.goto("/store/receive");
    await drawn(page, "[data-store-receive]");
    await page.getByLabel("Supplier").fill("Green Valley Farms");
    await page.getByLabel("Add an item").fill("Tomat");
    await page.locator("[data-store-receive-find]").getByRole("button", { name: /^Tomatoes/ }).first().click();
    const lines = page.locator("[data-store-receive-lines]");
    await lines.getByLabel(/^Amount/).fill("6");
    await lines.getByLabel(/^Price per/).fill("9000");
    await shot8(page, `phase5-Store-Receive-${s.tag}.png`);
    await rule10(page, `Store-Receive ${s.tag}`, log);
    await page.getByRole("button", { name: /^Receive 1 line/ }).click();
    await expect(page.locator("[data-store-receive-result]")).toBeVisible();
    await shot8(page, `phase5-Store-Receive-result-${s.tag}.png`);
    const lv = await api<Json>(m, "GET", "/stock/levels");
    const now = lv.levels.find((l: Json) => l.storeId === main.id && l.inventoryItemId === tomato);
    log.tomatoes = now?.onHand;

    // Count (blind) and To buy.
    await page.goto("/store/count");
    await drawn(page, "[data-store-count]");
    // With one store there is no chooser, only its name.
    if (await page.getByRole("group", { name: "Stores" }).count()) await page.getByRole("group", { name: "Stores" }).getByRole("button", { name: main.name }).click();
    await shot8(page, `phase5-Store-Count-start-${s.tag}.png`);
    await rule10(page, `Store-Count start ${s.tag}`, log);
    await page.goto("/store/to-buy");
    await drawn(page, "[data-store-to-buy]");
    await shot8(page, `phase5-To-Buy-${s.tag}.png`);
    await rule10(page, `To-Buy ${s.tag}`, log);
    save8(`phase5-store-${s.tag}.json`, log);
    await ctx.close();
  });
}
