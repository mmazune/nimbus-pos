import { expect, Page } from "@playwright/test";

import { CFG } from "../supervisor-prompt3/fixtures";

/**
 * Prompt 5B1 Approvals helpers. All destructive/mutation data is created against
 * the ISOLATED disposable stack only (the Prompt 4D fail-closed launcher). Fresh
 * orders carry no payment, so the discounts they anchor are cleanly approvable.
 */

async function apiLogin(role: "supervisor" | "waiter" | "cashier" = "supervisor"): Promise<string> {
  const creds = CFG[role];
  const res = await fetch(`${CFG.api}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(creds),
  });
  const json = await res.json();
  return json.accessToken as string;
}

function h(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "X-Branch-Id": CFG.branchId,
    "Content-Type": "application/json",
  };
}

async function availableTables(token: string): Promise<string[]> {
  const tables = (await fetch(`${CFG.api}/api/tables`, { headers: h(token) }).then((r) => r.json())) as Array<{
    id: string;
    status: string;
  }>;
  const free = tables.filter((t) => String(t.status).toUpperCase() === "AVAILABLE").map((t) => t.id);
  if (!free.length) throw new Error("no free table on the venue");
  return free;
}

/** The venue's menu items, dearest first: the bill passes the approval limit in a few lines. */
async function dearestItems(token: string): Promise<string[]> {
  const items = (await fetch(`${CFG.api}/api/menu/items`, { headers: h(token) }).then((r) => r.json())) as Array<{
    id: string;
    price: string | number;
    isActive?: boolean;
  }>;
  return items
    .filter((i) => i.isActive !== false)
    .sort((a, b) => Number(b.price) - Number(a.price))
    .map((i) => i.id);
}

async function orderSubtotal(token: string, orderId: string): Promise<number> {
  const o = await fetch(`${CFG.api}/api/pos/orders/${orderId}`, { headers: h(token) }).then((r) => r.json());
  return Number(o.subtotal ?? 0);
}

/**
 * Create an order whose subtotal exceeds the org discount threshold (default
 * 5000) and request a discount that therefore stays PENDING — anchored to a
 * fresh, unpaid order and requested by the Supervisor (so self-approval copy
 * shows). Returns the pending discount id + its order id.
 */
export async function apiCreatePendingDiscount(): Promise<{ discountId: string; orderId: string }> {
  const token = await apiLogin("supervisor");
  await fetch(`${CFG.api}/api/shifts/open`, { method: "POST", headers: h(token), body: "{}" });
  const candidates = await dearestItems(token);
  // A table can still read AVAILABLE while an order holds it; the next free one is tried.
  let orderId = "";
  let refusal = "";
  for (const tableId of await availableTables(token)) {
    const res = await fetch(`${CFG.api}/api/pos/orders`, {
      method: "POST",
      headers: h(token),
      body: JSON.stringify({ serviceType: "DINE_IN", tableId }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.id) {
      orderId = body.id as string;
      break;
    }
    refusal = `${res.status} ${JSON.stringify(body).slice(0, 200)}`;
  }
  if (!orderId) throw new Error(`no order could be opened: ${refusal}`);

  // Add the dearest items until the bill passes UGX 160,000: above the venue's approval limit
  // (the 5,000 default, or 150,000 where a venue raised it), so the discount waits for approval.
  // An item the API refuses on its own (one that needs a choice) is skipped.
  let subtotal = 0;
  let lastRefusal = "";
  for (let i = 0; i < 24 && subtotal <= 160000 && candidates.length; i += 1) {
    const res = await fetch(`${CFG.api}/api/pos/orders/${orderId}/items`, {
      method: "POST",
      headers: h(token),
      body: JSON.stringify({ menuItemId: candidates[0], quantity: 3, notes: "P5B1-QA" }),
    });
    if (!res.ok) {
      lastRefusal = `${res.status} ${(await res.text()).slice(0, 200)}`;
      candidates.shift();
    }
    subtotal = await orderSubtotal(token, orderId);
  }
  if (subtotal <= 5000) throw new Error(`the bill reached only ${subtotal}; last refusal: ${lastRefusal}`);

  // FIXED discount equal to the subtotal → amount = subtotal (> 5000) → PENDING.
  const discount = await fetch(`${CFG.api}/api/pos/orders/${orderId}/discounts`, {
    method: "POST",
    headers: h(token),
    body: JSON.stringify({ type: "FIXED", value: Math.min(160000, Math.floor(subtotal)), reason: "P5B1-QA pending discount" }),
  }).then((r) => r.json());

  return { discountId: discount.id as string, orderId };
}

/** First seeded (P5B2-QA) anomaly id currently in the given status, or null. */
/**
 * A pending leave request from the waiter, so the leave specs never depend on demo rows
 * that an earlier spec in this folder has already decided. Dates are far ahead and vary
 * per call so two requests never overlap.
 */
export async function apiCreatePendingLeave(reason: string): Promise<void> {
  const token = await apiLogin("waiter");
  const me = await fetch(`${CFG.api}/api/auth/me`, { headers: h(token) }).then((r) => r.json());
  const offset = 400 + Math.floor(Math.random() * 3000);
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const res = await fetch(`${CFG.api}/api/hr/leave`, {
    method: "POST",
    headers: h(token),
    body: JSON.stringify({ employeeId: me?.employee?.id, leaveType: "ANNUAL", startsAt: `${day(offset)}T00:00:00.000Z`, endsAt: `${day(offset)}T23:59:00.000Z`, reason }),
  });
  if (!res.ok) throw new Error(`leave request not created: ${res.status}`);
}

export async function apiFirstAnomalyId(status: "OPEN" | "ACKNOWLEDGED"): Promise<string | null> {
  const token = await apiLogin("supervisor");
  const res = await fetch(`${CFG.api}/api/analytics/anomalies?status=${status}&limit=50`, { headers: h(token) }).then(
    (r) => r.json(),
  );
  const rows = (res?.data ?? []) as Array<{ id: string }>;
  const seeded = rows.find((r) => r.id.startsWith("p5b2qa-anom"));
  return (seeded ?? rows[0])?.id ?? null;
}

/** Deep-link straight to a specific approval's detail (deterministic, no queue navigation). */
export async function openApprovalDetail(page: Page, domain: string, id: string) {
  await page.goto(`/supervisor/approvals?id=${domain}:${id}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.locator("[data-approval]")).toBeVisible({ timeout: 45_000 });
}

/** The Approvals page, on Waiting. */
export async function gotoApprovals(page: Page) {
  await page.goto("/supervisor/approvals");
  await expect(page).toHaveURL(/\/supervisor\/approvals/);
  // the count in the tab appears once every list has been read, so a row count after it is real
  await expect(page.getByRole("tab", { name: /^Waiting · \d+/ })).toBeVisible({ timeout: 30_000 });
}

const WORD: Record<string, string> = { discounts: "Discount", leave: "Leave", "shift swaps": "Shift swap", anomalies: "Alert" };

/** No domain chips any more; the rows of one kind are those whose title starts with its word. */
export function domainRows(page: Page, label: RegExp) {
  const key = label.source.replace(/[\^$]/g, "").toLowerCase();
  const word = WORD[key] ?? key;
  return page.getByRole("button", { name: new RegExp(`^${word} · `) });
}

/** Kept for older callers: a no-op, there is nothing to filter by. */
export async function filterDomain(page: Page, label: RegExp) {
  void page;
  void label;
}

/** Every row of the list on screen. */
export function queueRows(page: Page) {
  return page.locator("section[aria-label='Waiting'], section[aria-label='Done today'], section[aria-label='History']").getByRole("button");
}

export async function selectRowWithAction(page: Page, action: RegExp, max = 8, rows = queueRows(page)): Promise<boolean> {
  const n = Math.min(await rows.count(), max);
  for (let i = 0; i < n; i += 1) {
    await rows.nth(i).click();
    // wait for the panel to draw before asking whether it has the action (count() does not wait)
    const panel = page.locator("[data-approval]");
    await panel.first().waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
    const btn = panel.getByRole("button", { name: action });
    try {
      await btn.first().waitFor({ state: "visible", timeout: 4000 });
      return true;
    } catch {
      /* keep scanning */
    }
  }
  return false;
}
