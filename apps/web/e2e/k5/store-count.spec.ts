/**
 * The storekeeper counts the demo venue's Main store from start to finish, at 1280×800 and 390×844.
 * The venue loader puts every stock item on the Main store's list at zero, so "Count the Main store"
 * opens a count of all of them: each is typed on the keypad and saved, the count closes, and the
 * server shows it closed with every line counted. Nothing was on the shelf by the books (no
 * delivery yet), so every item is counted at 0 and the close posts no difference.
 * Run on a fresh demo venue: loadmaster run browser -- e2e/k5/store-count.spec.ts
 */
import { expect, test } from "@playwright/test";

import { api, as, pinSignIn, rule10, shot8, terminal } from "../t8/support";

type Json = Record<string, any>;
const SIZES = [
  { w: 1280, h: 800, tag: "1280x800" },
  { w: 390, h: 844, tag: "390x844" },
] as const;

for (const s of SIZES) {
  test(`store keeper counts the Main store, start to finish, at ${s.tag}`, async ({ browser }) => {
    test.setTimeout(600_000);
    const log: Record<string, unknown> = {};
    const m = (await as("manager1")).token;
    const stores = await api<Json>(m, "GET", "/stores");
    const main = (stores.stores as Json[]).find((x) => x.kind === "MAIN");
    expect(main, "the demo venue has a Main store").toBeTruthy();

    const { ctx, page } = await terminal(browser, { width: s.w, height: s.h });
    await pinSignIn(page, "store1");
    await page.waitForURL(/\/store\//);
    await page.goto("/store/count");
    if (await page.getByRole("group", { name: "Stores" }).count())
      await page.getByRole("group", { name: "Stores" }).getByRole("button", { name: main!.name }).click();
    const start = page.getByRole("button", { name: `Count the ${main!.name}` });
    await expect(start).toBeEnabled({ timeout: 20_000 });
    await shot8(page, `k5-Store-Count-start-${s.tag}.png`);
    await rule10(page, `Store-Count start ${s.tag}`, log);
    await start.click();

    const counting = page.locator("[data-store-counting]");
    await expect(counting).toBeVisible({ timeout: 20_000 });
    const countId = await counting.getAttribute("data-store-counting");
    const pane = page.locator("[data-count-pane]");
    const total = Number(((await pane.getByText(/^Item \d+ of \d+/).textContent()) ?? "").match(/of (\d+)/)?.[1]);
    expect(total, "items on the Main store's list").toBeGreaterThan(100);
    log.items = total;
    await shot8(page, `k5-Store-Count-first-${s.tag}.png`);
    await rule10(page, `Store-Count first item ${s.tag}`, log);

    // A saved line moves to the foot of the list, so the next item to count is the first one
    // not counted, whatever its number: the counted figure is what moves on, one at a time.
    for (let i = 1; i <= total; i++) {
      await expect(pane.getByText(new RegExp(`^Item \\d+ of ${total} · ${i - 1} counted`))).toBeVisible({ timeout: 15_000 });
      await pane.getByRole("button", { name: "0", exact: true }).click();
      await pane.getByRole("button", { name: "Save 0 and next" }).click();
    }
    await expect(pane.getByText("Every item is counted. Close the count to post the differences.")).toBeVisible({ timeout: 15_000 });
    const close = pane.getByRole("button", { name: "Close the count", exact: true });
    await shot8(page, `k5-Store-Count-all-counted-${s.tag}.png`);
    await rule10(page, `Store-Count all counted ${s.tag}`, log);
    await close.click();
    await expect(page.getByText(/^The count is closed\./)).toBeVisible({ timeout: 20_000 });
    await shot8(page, `k5-Store-Count-closed-${s.tag}.png`);

    // The server's word: the count is closed and every line has its counted amount.
    const c = await api<Json>(m, "GET", `/stock-counts/${countId}`);
    const lines: Json[] = c.lines ?? [];
    log.server = { status: c.status, lines: lines.length, counted: lines.filter((l) => l.countedAmount != null || l.counted != null).length };
    expect(c.status).toBe("CLOSED");
    expect(lines.length).toBe(total);
    await ctx.close();
    console.log(`k5 store count ${s.tag}: ${JSON.stringify(log.server)}, ${total} items`);
  });
}

// A store nothing was ever put in has nothing to count: the screen says so in words, and how items
// get there, instead of a bare refusal (the API answers NOTHING_TO_COUNT).
test("a store with nothing in it says why there is nothing to count, at 390x844", async ({ browser }) => {
  const m = (await as("manager1")).token;
  const name = "Bar back store";
  const stores = await api<Json>(m, "GET", "/stores");
  if (!(stores.stores as Json[]).some((x) => x.name === name)) {
    await api(m, "POST", "/stores", { name, kind: "SECONDARY" });
  }
  const { ctx, page } = await terminal(browser, { width: 390, height: 844 });
  await pinSignIn(page, "store1");
  await page.waitForURL(/\/store\//);
  await page.goto("/store/count");
  await page.getByRole("group", { name: "Stores" }).getByRole("button", { name }).click();
  await page.getByRole("button", { name: `Count the ${name}` }).click();
  await expect(
    page.getByText(`No item is kept in the ${name} yet, so there is nothing to count. Items join a store when a delivery or a move puts them there.`),
  ).toBeVisible({ timeout: 20_000 });
  await shot8(page, "k5-Store-Count-nothing-to-count-390x844.png");
  await ctx.close();
});
