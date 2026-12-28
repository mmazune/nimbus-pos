/**
 * T11 phase 4 — T9's money-exception routes, as the touch screens call them. Money goes as a
 * decimal string of whole shillings; a PIN goes in one request body and nowhere else.
 */
import { apiRequest } from "@/lib/api/client";

import { toMinor } from "./money";

type Ctx = { token: string; branchId: string };

/** T14 phase 4: every money write carries an Idempotency-Key (T13); a double tap is also stopped by the busy button. */
function oneKey(what: string) {
  const r = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `t14:${what}:${r}`;
}

export function stableKey(what: string, id: string, ref: string) {
  return `t14:${what}:${id}:${ref.replace(/[^A-Za-z0-9._-]/g, "")}`.slice(0, 128);
}

export function openItem(ctx: Ctx, orderId: string, body: { name: string; price: string; quantity?: number; station?: "KITCHEN" | "BAR"; supervisorPin?: string }) {
  return apiRequest(`/api/pos/orders/${orderId}/open-item`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": oneKey("open-item") } });
}

export function changeLinePrice(ctx: Ctx, orderId: string, itemId: string, body: { price: string; reason: string; supervisorPin: string }) {
  return apiRequest(`/api/pos/orders/${orderId}/lines/${itemId}/price`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": oneKey("price") } });
}

export function giveLine(ctx: Ctx, orderId: string, itemId: string, body: { kind: "ON_THE_HOUSE" | "STAFF_MEAL"; reason: string; forWhom?: string }) {
  return apiRequest(`/api/pos/orders/${orderId}/lines/${itemId}/give`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": stableKey("give", itemId, body.kind) } });
}

export function walkOut(ctx: Ctx, orderId: string, reason: string) {
  return apiRequest<{ orderId: string; status: string; walkOut?: { reason: string; value: string } }>(`/api/pos/orders/${orderId}/walk-out`, { ...ctx, method: "POST", body: { reason }, headers: { "Idempotency-Key": oneKey("walk-out") } });
}

export function addTip(ctx: Ctx, orderId: string, body: { amount: string; method: "CASH" | "CARD" | "MOMO" | "BANK_TRANSFER" }) {
  return apiRequest(`/api/pos/orders/${orderId}/tip`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": oneKey("tip") } });
}

export type PendingPayment = { id: string; amount: string; method: string; status: string; createdAt?: string };

export function payPending(ctx: Ctx, orderId: string, body: { amount: string; payerPhone?: string }) {
  return apiRequest<PendingPayment>(`/api/pos/orders/${orderId}/payments/pending`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": oneKey("pending") } });
}

export function confirmPending(ctx: Ctx, paymentId: string, reference: string) {
  // The same payment confirmed with the same code is one intent: a resend is answered as the first.
  return apiRequest(`/api/payments/${paymentId}/confirm-pending`, { ...ctx, method: "POST", body: { reference }, headers: { "Idempotency-Key": stableKey("confirm", paymentId, reference) } });
}

/** J1 (RF S1): a manager's way out of a payment that will never arrive; it becomes FAILED with the reason. */
export function cancelPending(ctx: Ctx, paymentId: string, reason: string) {
  return apiRequest<{ paymentId: string; status: string }>(`/api/payments/${paymentId}/cancel-pending`, { ...ctx, method: "POST", body: { reason }, headers: { "Idempotency-Key": stableKey("stop-waiting", paymentId, reason.slice(0, 40)) } });
}

export function changeMethod(ctx: Ctx, paymentId: string, body: { method: "CASH" | "CARD" | "MOMO" | "BANK_TRANSFER"; reason: string; supervisorPin?: string; reference?: string }) {
  return apiRequest(`/api/payments/${paymentId}/change-method`, { ...ctx, method: "POST", body, headers: { "Idempotency-Key": oneKey("method") } });
}

export function noSale(ctx: Ctx, tillId: string, reason: string) {
  return apiRequest(`/api/tills/${tillId}/no-sale`, { ...ctx, method: "POST", body: { reason }, headers: { "Idempotency-Key": oneKey("no-sale") } });
}

export type HappyHour = { id: string; menuItemId: string; price: string; days: number[]; startMinute: number; endMinute: number };

export async function listHappyHours(ctx: Ctx): Promise<HappyHour[]> {
  const r = await apiRequest<{ data?: HappyHour[] }>("/api/happy-hours", ctx);
  return r.data ?? [];
}

/** Day of week (0 = Sunday) and minute of the day in Kampala (the server's own rule, T9 happy-hour.ts). */
export function kampalaClock(at: Date) {
  const k = new Date(at.getTime() + 3 * 3600_000);
  return { day: k.getUTCDay(), minute: k.getUTCHours() * 60 + k.getUTCMinutes() };
}

/** The happy hour on an item now, or null; a window may cross midnight. The server prices the line. */
export function happyHourNow(rows: readonly HappyHour[], menuItemId: string, at = new Date()): HappyHour | null {
  const { day, minute } = kampalaClock(at);
  for (const h of rows) {
    if (h.menuItemId !== menuItemId) continue;
    const inside =
      h.startMinute <= h.endMinute
        ? h.days.includes(day) && minute >= h.startMinute && minute < h.endMinute
        : (h.days.includes(day) && minute >= h.startMinute) || (h.days.includes((day + 6) % 7) && minute < h.endMinute);
    if (inside) return h;
  }
  return null;
}

export function hhmmOfMinute(m: number): string {
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** What the pay pane needs beyond the total: the service charge in it, the tip switch, pending mobile money. */
export type PayExtras = {
  serviceChargeMinor: number;
  serviceChargePct: string | null;
  tipsOn: boolean;
  pending: Array<{ id: string; amountMinor: number; createdAt: string | null }>;
  /** T11: the parts already paid (Pay-Split-Part): method, amount, and whether the network confirmed it. */
  paid: Array<{ id: string; method: string; amountMinor: number; checked: boolean }>;
};

export async function loadPayExtras(ctx: Ctx, orderId: string): Promise<PayExtras> {
  type Pay = { id: string; amount?: string | number | null; status?: string | null; method?: string | null; createdAt?: string | null; verificationStatus?: string | null };
  const [order, pays, settings] = await Promise.all([
    apiRequest<{ serviceCharge?: string | number | null }>(`/api/pos/orders/${orderId}`, ctx).catch(() => null),
    apiRequest<{ payments?: Pay[] } | Pay[]>(`/api/pos/orders/${orderId}/payments`, ctx).catch(() => null),
    // The org's settings need a right a cashier does not hold (403): then the tip is offered and the
    // server says if the venue takes none (T11 decision 20).
    apiRequest<{ tipsAtPayment?: boolean | null; serviceChargePct?: string | number | null }>("/api/settings", ctx).catch(() => null),
  ]);
  const list = !pays ? [] : Array.isArray(pays) ? pays : pays.payments ?? [];
  const pct = settings?.serviceChargePct;
  return {
    serviceChargeMinor: toMinor(order?.serviceCharge ?? 0) ?? 0,
    serviceChargePct: pct !== undefined && pct !== null && Number(pct) > 0 ? String(Number(pct)) : null,
    tipsOn: settings ? Boolean(settings.tipsAtPayment) : true,
    pending: list
      .filter((p) => String(p.status ?? "").toUpperCase() === "PENDING")
      .map((p) => ({ id: p.id, amountMinor: toMinor(p.amount ?? 0) ?? 0, createdAt: p.createdAt ?? null })),
    paid: list
      .filter((p) => String(p.status ?? "").toUpperCase() === "COMPLETED")
      .map((p) => ({ id: p.id, method: String(p.method ?? ""), amountMinor: toMinor(p.amount ?? 0) ?? 0, checked: String(p.verificationStatus ?? "").toUpperCase() !== "UNVERIFIED" })),
  };
}

/**
 * The menu with the happy-hour prices that are on now: the tile shows the happy price with the usual
 * one struck, and "Happy hour". Only items sold as one thing (a measure row keeps its own prices).
 */
type HappyItem = { id: string; priceMinor: number; normalPriceMinor?: number; happyUntil?: string; servings: Array<{ priceMinor: number }> };
export function withHappyHours<I extends HappyItem, M extends { items: Record<string, I> }>(menu: M | undefined, rows: readonly HappyHour[] | undefined, at = new Date()): M | undefined {
  if (!menu || !rows?.length) return menu;
  let items: Record<string, I> | null = null;
  for (const id of new Set(rows.map((r) => r.menuItemId))) {
    const item = menu.items[id];
    if (!item || item.servings.length > 1) continue;
    const h = happyHourNow(rows, id, at);
    if (!h) continue;
    const price = toMinor(h.price);
    if (price === null) continue;
    const usual = item.servings[0]?.priceMinor ?? item.priceMinor;
    if (price >= usual) continue;
    items = items ?? { ...menu.items };
    items[id] = {
      ...item,
      priceMinor: price,
      normalPriceMinor: usual,
      happyUntil: hhmmOfMinute(h.endMinute),
      servings: item.servings.map((v) => ({ ...v, priceMinor: price })),
    };
  }
  return items ? { ...menu, items } : menu;
}
