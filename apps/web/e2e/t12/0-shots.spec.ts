import { expect, test } from "@playwright/test";

import { LAPTOP, PHONE, costTheBurger, prove, signIn, venue } from "./helpers";

/**
 * T12 — the screens T12 changed that the journeys do not photograph (Done-when 5), each measured for
 * rule 10: the owner's branch, the item screen's saved cost, the accountant's and owner's phone
 * pages, the date sheet on both sizes (the phone's other periods live there), and the day-close
 * sheets, with one loose end cleared on a phone. It runs before journeys.spec.ts (the file name
 * sorts first) because it needs the business day still open, and it settles the payment it leaves
 * pending so the journeys find the venue as they expect.
 */
test.describe.configure({ mode: "serial" });

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

test("changed screens, and the date sheet on both sizes", async ({ browser }) => {
  const { id } = await costTheBurger();
  const branches = await venue.ok("owner1", "GET", "branches");
  const own = await signIn(browser, "owner1", LAPTOP);
  await own.goto(`/owner/branches/${branches[0].id}`);
  await expect(own.getByRole("heading", { name: "This week, UGX" })).toBeVisible();
  await prove(own, "Owner-Branch");
  const ownPh = await signIn(browser, "owner1", PHONE);
  await ownPh.goto(`/owner/branches/${branches[0].id}`);
  await expect(ownPh.getByRole("heading", { name: "This week, UGX" })).toBeVisible();
  await prove(ownPh, "Owner-Branch-Phone");
  await ownPh.goto("/owner/alerts");
  await expect(ownPh.getByText("What you are told about")).toBeVisible();
  await prove(ownPh, "Owner-Alerts-Phone");
  await ownPh.goto("/owner/branches");
  await prove(ownPh, "Owner-Branches-Phone");

  const man = await signIn(browser, "manager1", LAPTOP);
  await man.goto(`/manager/menu/items/${id}`);
  await expect(man.locator("[data-served-cost]")).toBeVisible();
  await prove(man, "Manager-Item");
  const manPh = await signIn(browser, "manager1", PHONE);
  await manPh.goto(`/manager/menu/items/${id}`);
  await expect(manPh.locator("[data-served-cost]")).toBeVisible();
  await prove(manPh, "Manager-Item-Phone");

  // The date sheet: on a laptop any range; on a phone also Yesterday, Last week and This month.
  await man.goto("/manager/reports/voids");
  await man.getByRole("button", { name: "Choose dates", exact: true }).click();
  await expect(man.getByRole("dialog")).toBeVisible();
  await prove(man, "Report-Choose-Dates");
  const day = (await venue.ok("manager1", "GET", "day-close")).day as string;
  // Three business days back, so the range is never the one already on screen.
  const first = new Date(Date.parse(`${day}T12:00:00Z`) - 3 * 864e5).toISOString().slice(0, 10);
  await man.getByRole("dialog").getByLabel("From").fill(first);
  await man.getByRole("dialog").getByLabel("To").fill(day);
  const asked = man.waitForRequest((q) => q.url().includes("/api/report-book/voids?") && q.url().includes(`from=${first}`) && q.url().includes(`to=${day}`));
  await man.getByRole("dialog").getByRole("button", { name: "Show these days" }).click();
  await asked;
  await manPh.goto("/manager/reports/voids");
  await manPh.getByRole("button", { name: "Other dates", exact: true }).click();
  await prove(manPh, "Report-Other-Dates-Phone");
  const lastWeek = manPh.waitForRequest((q) => q.url().includes("/api/report-book/voids?") && !q.url().includes(`from=${day}`));
  await manPh.getByRole("dialog").getByRole("button", { name: "Last week", exact: true }).click();
  await lastWeek;
  await expect(manPh.getByRole("button", { name: "Other dates", exact: true })).toHaveAttribute("aria-pressed", "true");

  const acc = await signIn(browser, "accountant1", PHONE);
  await acc.goto("/accounting/today");
  await expect(acc.getByText("Needs you", { exact: true })).toBeVisible();
  await prove(acc, "Accountant-Today-Phone");

  // Day-close sheets on a laptop: count, reference, carry.
  const st = await venue.ok("manager1", "GET", "day-close");
  const open = (st.looseEnds as Json[]).find((e) => e.kind === "OPEN_TABLE");
  const pend = await venue.ok("cashier1", "POST", `pos/orders/${open!.subjectId}/payments/pending`, { amount: "5000", payerPhone: "+256700000125" });
  await man.goto("/manager/overview/close");
  await man.locator('[data-loose-end="TILL_NOT_COUNTED"]').getByRole("button", { name: "Count and close" }).click();
  await prove(man, "Day-Close-Count");
  await man.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await man.locator('[data-loose-end="PAYMENT_PENDING"]').getByRole("button", { name: "Enter the reference" }).click();
  await prove(man, "Day-Close-Reference");
  await man.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await man.locator('[data-loose-end="OPEN_TABLE"]').first().getByRole("button", { name: "Carry to tomorrow" }).click();
  await prove(man, "Day-Close-Carry");
  await man.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  // One loose end cleared on a phone: a table carried to tomorrow.
  const before = (await venue.ok("manager1", "GET", "day-close")).looseEnds.filter((e: Json) => e.kind === "OPEN_TABLE").length;
  await manPh.goto("/manager/overview/close");
  await manPh.getByRole("button", { name: /still open/ }).first().click();
  await manPh.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" }).click();
  await manPh.getByRole("dialog").getByLabel("Why, if you want to say").fill("Guests past midnight");
  await prove(manPh, "Day-Close-Carry-Phone");
  await manPh.getByRole("dialog").getByRole("button", { name: "Carry to tomorrow" }).click();
  await expect(manPh.getByRole("dialog")).toHaveCount(0);
  const after = (await venue.ok("manager1", "GET", "day-close")).looseEnds.filter((e: Json) => e.kind === "OPEN_TABLE").length;
  expect(after, "one table carried to tomorrow from the phone").toBe(before - 1);
  await venue.ok("manager1", "POST", `payments/${pend.id}/confirm-pending`, { reference: "MP-T12-0002" });
  for (const p of [own, ownPh, man, manPh, acc]) await p.context().close();
});

test("Suspend stops the PIN even when the PIN list has not loaded", async ({ browser }) => {
  // The waiter's PIN works; the manager opens her record with every PIN-status read held back 3 s,
  // and presses Suspend at once. The PIN must be refused straight after the screen says so.
  const w = venue.people.waiter1;
  const pinLogin = async () =>
    (await fetch(`${venue.api}/api/auth/quick-pin-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branchId: venue.branch, pin: w.pin, platform: "POS_DESKTOP" }) })).status;
  expect([200, 201]).toContain(await pinLogin());
  const staff = await venue.ok("manager1", "GET", "hr/employees?take=100");
  const emp = staff.data.find((e: Json) => e.email === w.email);
  const man = await signIn(browser, "manager1", LAPTOP);
  await man.route("**/quick-pin-status", async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await man.goto(`/manager/staff/directory/${emp.id}`);
  await man.getByRole("button", { name: "Suspend" }).click();
  await expect(man.getByText(/is suspended; their PIN no longer opens a terminal\./)).toBeVisible({ timeout: 30_000 });
  expect(await pinLogin(), "the PIN is refused at once").toBeGreaterThanOrEqual(400);
  await man.getByRole("button", { name: "Make active again" }).click();
  await expect(man.getByText(/is active again\./)).toBeVisible({ timeout: 30_000 });
  expect([200, 201]).toContain(await pinLogin());
  await man.context().close();
});

