/**
 * T8 phase 1 — the till's difference and its sign-off (T6: over the venue's limit, a supervisor signs),
 * and T6's requests for approval in Approvals.
 *
 * 1. A cashier counts her till UGX 20,000 short (limit UGX 10,000): the count waits; the supervisor
 *    types their own PIN on her terminal. Before that the cashier reloads: the waiting count is still
 *    there and still asks for the sign-off. After the PIN the till is closed, signed by the supervisor.
 * 2. A second cashier's short count waits; the supervisor answers it from Approvals and declines:
 *    the till opens again for a recount (T6 D12).
 * Server checked each time. No PIN is in any answer, page or log line (the run's PIN scan, and here).
 */
import { expect, test } from "@playwright/test";

import { api, as, expectNoPin, pinSignIn, rule10, save8, shot8, terminal, venuePerson } from "./support";

type Json = Record<string, any>;

async function openTill(key: string) {
  const t = (await as(key)).token;
  await api(t, "POST", "/shifts/open", {}, [200, 201, 409]);
  const active = await api<Json | null>(t, "GET", "/tills/active", undefined, [200, 404]);
  if (active?.id) return active.id as string;
  const till = await api<Json>(t, "POST", "/tills/open", { tillCode: `T8-${key}-${Date.now()}`, openingFloat: 100000 });
  return till.id as string;
}

test("a till UGX 20,000 short waits; after a reload it still waits; the supervisor signs with a PIN on the cashier's terminal", async ({ browser }) => {
  test.setTimeout(180_000);
  const log: Record<string, unknown> = {};
  const tillId = await openTill("cashier1");
  const { ctx, page } = await terminal(browser);
  await pinSignIn(page, "cashier1");
  await page.goto("/cashier/till");
  await expect(page.getByText("A supervisor signs any difference over the venue’s limit.")).toBeVisible();
  const expected = await api<Json>((await as("cashier1")).token, "GET", `/tills/${tillId}/summary`);
  const short = Math.round(Number(expected.computedExpectedCash ?? expected.expectedCash ?? 100000)) - 20000;
  await page.getByLabel("Cash counted").fill(String(short));
  await page.getByLabel(/Why it does not match/).fill("Counted twice, still short");
  await page.getByRole("button", { name: "Count and close" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Close the till" }).click();
  // The count waits: the supervisor's PIN pad opens on this terminal.
  await expect(page.getByText("A supervisor’s PIN is needed")).toBeVisible();
  await shot8(page, "phase1-Till-sign-off-PIN-1280x800.png");
  await rule10(page, "Till sign-off PIN 1280", log);
  const waiting = await api<Json>((await as("manager1")).token, "GET", `/tills/${tillId}`);
  expect(waiting.closedAt ?? null).toBeNull();

  // A reload: the waiting count is found again from the cashier's own waiting request.
  await page.reload();
  await expect(page.locator("[data-till-waiting]")).toBeVisible();
  await shot8(page, "phase1-Till-waiting-after-reload-1280x800.png");
  await rule10(page, "Till waiting after reload 1280", log);
  // T11 (T9 RT6 R6): the demo venue's till for cashier1 was opened by supervisor1, and whoever
  // opened or works a drawer never signs its difference, so the second supervisor signs.
  await page.locator("[data-till-waiting]").getByRole("button", { name: "A supervisor signs here" }).click();
  for (const d of venuePerson("supervisor2").pin) await page.locator("[data-pin-pad]").getByRole("button", { name: d, exact: true }).click();
  await expect(page.getByText("A supervisor signed the difference. The till is closed.")).toBeVisible();
  const signed = await api<Json>((await as("manager1")).token, "GET", `/tills/${tillId}`);
  const sup = await api<Json>((await as("supervisor2")).token, "GET", "/auth/me");
  expect(signed.varianceSignedOffById).toBe(sup.id);
  expect(signed.closedAt).toBeTruthy();
  expectNoPin(await page.content(), [venuePerson("supervisor2").pin], "the till screen");
  log.signed = { by: "supervisor2", closed: Boolean(signed.closedAt) };
  save8("phase1-till.json", log);
  await ctx.close();
});

test("a second short count waits in Approvals; the supervisor declines it there and the till opens again", async ({ browser }) => {
  test.setTimeout(120_000);
  const tillId = await openTill("cashier2");
  const c2 = (await as("cashier2")).token;
  const sum = await api<Json>(c2, "GET", `/tills/${tillId}/summary`);
  const counted = Math.round(Number(sum.computedExpectedCash ?? sum.expectedCash ?? 100000)) - 30000;
  const r = await api<Json>(c2, "POST", `/tills/${tillId}/reconcile`, { countedCash: counted, varianceReason: "Short" });
  expect(r.signOff?.required).toBe(true);
  const { ctx, page } = await terminal(browser);
  await pinSignIn(page, "supervisor1");
  await page.goto("/supervisor/approvals");
  const card = page.locator(`[data-approval-request="${r.signOff.approvalRequestId}"]`);
  await expect(card).toContainText("Till difference");
  await shot8(page, "phase1-Approvals-requests-1280x800.png");
  // T14: a request is a row of the list; Approve and Decline are in its panel (drawing Supervisor-Approvals).
  await card.getByRole("button").first().click();
  await page.locator(`[data-approval="request:${r.signOff.approvalRequestId}"]`).getByRole("button", { name: "Decline" }).click();
  await expect(page.getByText("Till difference declined.")).toBeVisible();
  const after = await api<Json>((await as("manager1")).token, "GET", `/tills/${tillId}`);
  expect(after.status).toBe("OPEN");
  await ctx.close();
});
