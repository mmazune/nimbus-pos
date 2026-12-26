/**
 * T8 — T6's stock and stores (03-stock-stores-availability.md) for the touch screens: levels, the
 * suggested request, requests between stores, take-out, counts, deliveries, To buy.
 *
 * Amounts travel in whole base units (thousandths of a piece, grams, millilitres) and are shown in
 * the display unit (pieces, kg, L), never as a float sum: the base unit is an integer and the display
 * divides once for the words. Amounts typed by a person are sent as a decimal string with their unit.
 * A PIN (receive, take-out above the limit) goes in one request body and nowhere else.
 */
import { apiRequest } from "@/lib/api/client";

export type Ctx = { token: string; branchId: string };
export type StockKind = "COUNT" | "WEIGHT" | "VOLUME";

export const DISPLAY_UNIT: Record<StockKind, string> = { COUNT: "pc", WEIGHT: "kg", VOLUME: "L" };

/** 1500 g → "1.5 kg"; 24000 thousandths of a piece → "24 pieces"; 800 g → "800 g". */
export function amountWords(base: number | null | undefined, kind: StockKind | null | undefined): string {
  if (base === null || base === undefined || Number.isNaN(base)) return "—";
  const sign = base < 0 ? "−" : "";
  const abs = Math.abs(base);
  if (kind === "COUNT" || !kind) {
    const whole = Math.trunc(abs / 1000);
    const part = abs % 1000;
    const n = part === 0 ? String(whole) : (abs / 1000).toFixed(3).replace(/0+$/, "");
    return `${sign}${n} ${n === "1" ? "piece" : "pieces"}`;
  }
  const small = kind === "WEIGHT" ? "g" : "ml";
  const big = kind === "WEIGHT" ? "kg" : "L";
  if (abs < 1000) return `${sign}${abs} ${small}`;
  const s = (abs / 1000).toFixed(3).replace(/\.?0+$/, "");
  return `${sign}${s} ${big}`;
}

/** What a person typed ("1.5") in the display unit → the API's amount and unit. */
export function typedAmount(typed: string, kind: StockKind | null | undefined): { amount: string; unit: string } {
  const clean = typed.replace(/,/g, "").trim();
  return { amount: clean || "0", unit: kind === "WEIGHT" ? "kg" : kind === "VOLUME" ? "l" : "pc" };
}

export type Store = { id: string; name: string; kind: "MAIN" | "SECONDARY" | "POINT" | string; feedsFromStoreId: string | null };
export type StationLink = { station: string; storeId: string };

export async function loadStores(ctx: Ctx): Promise<{ stores: Store[]; stations: StationLink[] }> {
  return apiRequest(`/api/stores`, ctx);
}

/** The store a station takes from: its link, else the main store (T6 D20). */
export function storeForStations(data: { stores: Store[]; stations: StationLink[] } | undefined, stations: readonly string[]): Store | null {
  if (!data) return null;
  for (const s of stations) {
    const link = data.stations.find((l) => l.station === s);
    if (link) return data.stores.find((x) => x.id === link.storeId) ?? null;
  }
  return data.stores.find((x) => x.kind === "MAIN") ?? null;
}

export type Level = { storeId: string; inventoryItemId: string; name: string; kind: StockKind | null; onHand: number; negative?: boolean; minimum?: number | null; fillTo?: number | null };

export async function loadLevels(ctx: Ctx): Promise<{ stores: Store[]; levels: Level[] }> {
  return apiRequest(`/api/stock/levels`, ctx);
}

export type SuggestionLine = { inventoryItemId: string; name?: string; onHand: number; minimum: number; fillTo: number; onItsWay: number; need: number; packSize: number | null; amount: number };

export async function loadSuggestion(ctx: Ctx, storeId: string): Promise<{ storeId: string; feedsFromStoreId: string | null; lines: SuggestionLine[] }> {
  return apiRequest(`/api/stores/${storeId}/suggestion`, ctx);
}

export type RequestLine = { id: string; inventoryItemId: string; requested: number; issued: number | null; received: number | null; shortBy: number | null; shortValue: string | null };
export type StoreRequestStatus = "REQUESTED" | "ISSUED" | "RECEIVED" | "RECEIVED_SHORT" | "DECLINED" | "NOT_ARRIVED";
export type StoreRequest = {
  id: string;
  status: StoreRequestStatus | string;
  fromStoreId: string;
  toStoreId: string;
  suggested?: boolean;
  note?: string | null;
  requestedById?: string;
  createdAt?: string;
  issuedAt?: string | null;
  receivedAt?: string | null;
  resolvedAt?: string | null;
  lines: RequestLine[];
  /** The value lost on the way (decimal string, UGX). */
  transitLoss?: string | null;
};

export async function listRequests(ctx: Ctx, q: { status?: string; storeId?: string; losses?: boolean } = {}): Promise<StoreRequest[]> {
  const p = new URLSearchParams();
  if (q.status) p.set("status", q.status);
  if (q.storeId) p.set("storeId", q.storeId);
  if (q.losses) p.set("losses", "open");
  const r = await apiRequest<{ data: StoreRequest[] } | StoreRequest[]>(`/api/store-requests${p.toString() ? `?${p}` : ""}`, ctx);
  return Array.isArray(r) ? r : r.data ?? [];
}

export async function askFromSuggestion(ctx: Ctx, toStoreId: string, note?: string) {
  return apiRequest<StoreRequest>(`/api/store-requests`, { ...ctx, method: "POST", body: { toStoreId, fromSuggestion: true, ...(note ? { note } : {}) } });
}

/**
 * T14 (Kitchen-Store lift, T11 decision 28): a request of chosen items, each amount set by hand.
 * Amounts go in base units (g, ml) or pieces, as the API reads them.
 */
export async function askForLines(ctx: Ctx, toStoreId: string, lines: Array<{ inventoryItemId: string; base: number; kind: StockKind | null | undefined }>) {
  return apiRequest<StoreRequest>(`/api/store-requests`, {
    ...ctx,
    method: "POST",
    body: {
      toStoreId,
      lines: lines.map((l) =>
        l.kind === "WEIGHT" ? { inventoryItemId: l.inventoryItemId, amount: String(l.base), unit: "g" } : l.kind === "VOLUME" ? { inventoryItemId: l.inventoryItemId, amount: String(l.base), unit: "ml" } : { inventoryItemId: l.inventoryItemId, amount: String(l.base / 1000), unit: "piece" },
      ),
    },
  });
}

/** One −/+ step on an asked amount: a piece, or half a kilo or litre. */
export function askStep(kind: StockKind | null | undefined) {
  return kind === "WEIGHT" || kind === "VOLUME" ? 500 : 1000;
}

export async function issueRequest(ctx: Ctx, id: string, lines?: Array<{ lineId: string; amount: string; unit: string }>) {
  return apiRequest<StoreRequest>(`/api/store-requests/${id}/issue`, { ...ctx, method: "POST", body: lines ? { lines } : {} });
}

export async function declineRequest(ctx: Ctx, id: string, note?: string) {
  return apiRequest<StoreRequest>(`/api/store-requests/${id}/decline`, { ...ctx, method: "POST", body: note ? { note } : {} });
}

export async function receiveRequest(ctx: Ctx, id: string, pin: string, lines?: Array<{ lineId: string; amount: string; unit: string }>) {
  return apiRequest<StoreRequest>(`/api/store-requests/${id}/receive`, { ...ctx, method: "POST", body: { pin, ...(lines ? { lines } : {}) } });
}

export type TakeOutReason = "SPOILED_OR_EXPIRED" | "BURNT_DROPPED_OR_BROKEN" | "STAFF_MEAL" | "MISSING" | "RETURNED_TO_SUPPLIER";
export const TAKE_OUT_WORDS: Record<TakeOutReason, string> = {
  SPOILED_OR_EXPIRED: "Spoiled or expired",
  BURNT_DROPPED_OR_BROKEN: "Burnt, dropped or broken",
  STAFF_MEAL: "Staff meal",
  MISSING: "Missing",
  RETURNED_TO_SUPPLIER: "Returned to supplier",
};

export async function takeOut(ctx: Ctx, body: { inventoryItemId: string; amount: string; unit: string; reason: TakeOutReason; note?: string; forWhom?: string; supervisorPin?: string }) {
  return apiRequest(`/api/stock/take-out`, { ...ctx, method: "POST", body });
}

export type Movement = { id: string; type: string; amount: number; inventoryItemId: string; storeId?: string; note?: string | null; createdAt: string; reason?: string | null; inventoryItem?: { name?: string; stockKind?: StockKind } | null };

export async function loadMovements(ctx: Ctx, q: { inventoryItemId?: string; take?: number } = {}): Promise<Movement[]> {
  const p = new URLSearchParams();
  if (q.inventoryItemId) p.set("inventoryItemId", q.inventoryItemId);
  p.set("take", String(q.take ?? 50));
  const r = await apiRequest<{ data: Movement[] }>(`/api/stock/movements?${p}`, ctx);
  return r.data ?? [];
}

export async function setLevels(ctx: Ctx, storeId: string, itemId: string, minimum: string, fillTo: string, unit: string) {
  return apiRequest(`/api/stores/${storeId}/levels/${itemId}`, { ...ctx, method: "PUT", body: { minimum, fillTo, unit } });
}

/** A count; while a blind count is open the counter sees only what they typed (bookAtSave etc. hidden). */
export type Count = { id: string; storeId: string; status: string; kind: string; blind?: boolean; lines: Array<{ id: string; inventoryItemId: string; counted: number | null; savedAt?: string | null; bookAtSave?: number | null; difference?: number | null; value?: string | null }> };

export async function openCount(ctx: Ctx, storeId: string, inventoryItemIds?: string[]) {
  return apiRequest<Count>(`/api/stock-counts`, { ...ctx, method: "POST", body: { storeId, kind: inventoryItemIds ? "SPOT" : "FULL", blind: true, ...(inventoryItemIds ? { inventoryItemIds } : {}) } });
}
export async function getCount(ctx: Ctx, id: string) {
  return apiRequest<Count>(`/api/stock-counts/${id}`, ctx);
}
export async function countLine(ctx: Ctx, id: string, itemId: string, amount: string, unit: string) {
  return apiRequest(`/api/stock-counts/${id}/lines/${itemId}`, { ...ctx, method: "PUT", body: { amount, unit } });
}
export async function closeCount(ctx: Ctx, id: string) {
  return apiRequest<{ closedTrips?: string[] }>(`/api/stock-counts/${id}/close`, { ...ctx, method: "POST", body: {} });
}

export type ToBuyLine = { inventoryItemId: string; name?: string; onHand: number; minimum: number; fillTo: number; onOrder: number; amount: number };
export async function loadToBuy(ctx: Ctx): Promise<{ storeId: string; lines: ToBuyLine[] }> {
  return apiRequest(`/api/to-buy`, ctx);
}

export type DeliveryLineIn = { inventoryItemId: string; amount: string; unit: string; unitCost: string };
export async function receiveDelivery(ctx: Ctx, body: { purchaseOrderId?: string; supplierName?: string; storeId?: string; lines: DeliveryLineIn[] }) {
  return apiRequest<{ lines?: Array<{ inventoryItemId: string; outcome?: string; costChanged?: boolean; changePct?: number | string }> }>(`/api/deliveries`, { ...ctx, method: "POST", body });
}

export function personShort(p: { firstName?: string | null; lastName?: string | null } | null | undefined) {
  const f = (p?.firstName ?? "").trim();
  const l = (p?.lastName ?? "").trim();
  return f ? (l ? `${f} ${l.charAt(0)}.` : f) : null;
}

export function codeOf(e: unknown) {
  const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  return { status, code: d && typeof d === "object" && typeof (d as { code?: unknown }).code === "string" ? (d as { code: string }).code : null, details: d as Record<string, unknown> | null };
}
