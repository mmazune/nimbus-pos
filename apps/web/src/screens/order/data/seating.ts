/**
 * Tables and people (T2 E3): move, join and split again, move a line, the four bill splits,
 * change waiter, hand-overs and tabs. Each call is T2's locked route; nothing is decided here.
 */
import { ApiError, apiRequest } from "@/lib/api/client";

import { toMinor, type Minor } from "./money";

type Ctx = { token: string; branchId: string };

/**
 * J1 (T14 asked): every move, join, split and change of waiter carries an Idempotency-Key. The key
 * belongs to the intent (what, and on which tables, lines and amounts), not to the tap: when the
 * answer is lost (no connection, a time-out) the key is kept, so the tap again sends the same key
 * and the server answers as it did the first time, moving people once. Once the server answers
 * (done, or refused in words) the key is dropped; it is kept two minutes at most.
 */
const held = new Map<string, { key: string; at: number }>();
const HOLD_MS = 120_000;

function keyFor(intent: string) {
  const h = held.get(intent);
  if (h && Date.now() - h.at < HOLD_MS) return h.key;
  const r = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  const key = `j1:${intent.slice(0, 40)}:${r}`.slice(0, 128);
  held.set(intent, { key, at: Date.now() });
  return key;
}

async function once<T>(intent: string, call: (headers: Record<string, string>) => Promise<T>): Promise<T> {
  try {
    const out = await call({ "Idempotency-Key": keyFor(intent) });
    held.delete(intent);
    return out;
  } catch (e) {
    // The server answered with a refusal: the next tap is a new try. No answer (status 0: no
    // connection or a time-out), a gateway that lost it (502, 503, 504) or "not sure it went
    // through": keep the key, so the tap again is answered as the first was.
    // The API sends its code at the top of the body (BG3: `{ code, message, scope }`), which lands in
    // `details.code`; a body that nests it under `error` lands in `code`. Either is read.
    const code = e instanceof ApiError ? String((e.details as { code?: unknown } | undefined)?.code ?? e.code ?? "") : "";
    const unsure =
      !(e instanceof ApiError) ||
      e.status === 0 ||
      e.status === 502 ||
      e.status === 503 ||
      e.status === 504 ||
      code === "IDEMPOTENCY_OUTCOME_UNKNOWN" ||
      code === "IDEMPOTENCY_IN_FLIGHT";
    if (!unsure) held.delete(intent);
    throw e;
  }
}

export async function moveTable(ctx: Ctx, tableId: string, toTableId: string) {
  return once(`move:${tableId}:${toTableId}`, (headers) => apiRequest(`/api/tables/${tableId}/move`, { ...ctx, method: "POST", body: { toTableId }, headers }));
}

/** `otherId`'s bill joins this table's bill (one bill on `hostId`). */
export async function joinTables(ctx: Ctx, hostId: string, otherId: string) {
  return once(`join:${hostId}:${otherId}`, (headers) => apiRequest(`/api/tables/${hostId}/join`, { ...ctx, method: "POST", body: { tableId: otherId }, headers }));
}

/** Undo a join: `otherId` gets its own bill back. */
export async function splitTables(ctx: Ctx, hostId: string, otherId: string) {
  return once(`unjoin:${hostId}:${otherId}`, (headers) => apiRequest(`/api/tables/${hostId}/split`, { ...ctx, method: "POST", body: { tableId: otherId }, headers }));
}

export async function moveLine(ctx: Ctx, orderId: string, itemId: string, toTableId: string, quantity?: number) {
  return once(`line:${itemId}:${toTableId}:${quantity ?? "all"}`, (headers) =>
    apiRequest<{ toTable?: { label?: string } }>(`/api/pos/orders/${orderId}/lines/${itemId}/move`, {
      ...ctx,
      method: "POST",
      body: { toTableId, ...(quantity ? { quantity } : {}) },
      headers,
    }),
  );
}

/** By guest: one bill per guest, from the guest each line was ordered for. */
export async function splitByGuest(ctx: Ctx, orderId: string) {
  return once(`guest:${orderId}`, (headers) =>
    apiRequest<{ children?: Array<{ guest: number; orderId: string; total: string }> }>(`/api/pos/orders/${orderId}/split-by-guest`, {
      ...ctx,
      method: "POST",
      body: {},
      headers,
    }),
  );
}

/** By item: the picked lines become a second bill on the same table. */
export async function splitByItem(ctx: Ctx, orderId: string, items: Array<{ orderItemId: string; quantity: number }>) {
  const what = items.map((i) => `${i.orderItemId}x${i.quantity}`).join(",");
  return once(`items:${orderId}:${what}`, (headers) => apiRequest(`/api/pos/orders/${orderId}/split-items`, { ...ctx, method: "POST", body: { items }, headers }));
}

/** By amount: the shares are recorded for the cashier (the bill stays one bill until paid). */
export async function splitByAmount(ctx: Ctx, orderId: string, amountsMinor: Minor[]) {
  const groups = amountsMinor.map((m, i) => ({ label: `Bill ${i + 1}`, amount: (m / 100).toFixed(2) }));
  return once(`amounts:${orderId}:${amountsMinor.join(",")}`, (headers) =>
    apiRequest(`/api/pos/orders/${orderId}/split-bill`, { ...ctx, method: "POST", body: { mode: "CUSTOM", groups }, headers }),
  );
}

export async function splitEvenly(ctx: Ctx, orderId: string, count: number) {
  return once(`even:${orderId}:${count}`, (headers) => apiRequest(`/api/pos/orders/${orderId}/split-bill`, { ...ctx, method: "POST", body: { mode: "EQUAL", count }, headers }));
}

/** Even shares in whole shillings; the first share takes what does not divide (Split-Even). */
export function evenShares(totalMinor: Minor, count: number): Minor[] {
  const shillings = Math.round(totalMinor / 100);
  const each = Math.floor(shillings / count);
  const extra = shillings - each * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? each + extra : each) * 100);
}

export async function changeWaiterAt(ctx: Ctx, tableId: string, toUserId: string) {
  return once(`waiter:${tableId}:${toUserId}`, (headers) => apiRequest(`/api/tables/${tableId}/change-waiter`, { ...ctx, method: "POST", body: { toUserId }, headers }));
}

export type Handover = {
  id: string;
  status: string;
  fromUserId: string;
  toUserId: string;
  fromName: string;
  toName: string;
  tables: Array<{ id: string; label: string }>;
  createdAt: string | null;
};

type ApiHandover = {
  id: string;
  status?: string;
  fromUserId?: string;
  toUserId?: string;
  fromUser?: { firstName?: string | null; lastName?: string | null } | null;
  toUser?: { firstName?: string | null; lastName?: string | null } | null;
  from?: string | null;
  to?: string | null;
  tables?: Array<{ id: string; label?: string | null }> | null;
  tableIds?: string[] | null;
  tableLabels?: string[] | null;
  createdAt?: string | null;
};

const short = (u?: { firstName?: string | null; lastName?: string | null } | null, fallback?: string | null) => {
  if (fallback) return fallback;
  const f = (u?.firstName ?? "").trim();
  const l = (u?.lastName ?? "").trim();
  return [f, l ? `${l.charAt(0)}.` : ""].filter(Boolean).join(" ") || "A colleague";
};

function mapHandover(h: ApiHandover): Handover {
  const tables = h.tables?.length
    ? h.tables.map((t) => ({ id: t.id, label: (t.label ?? "").trim() || "Table" }))
    : (h.tableIds ?? []).map((id, i) => ({ id, label: h.tableLabels?.[i] ?? "Table" }));
  return {
    id: h.id,
    status: h.status ?? "PENDING",
    fromUserId: h.fromUserId ?? "",
    toUserId: h.toUserId ?? "",
    fromName: short(h.fromUser, h.from),
    toName: short(h.toUser, h.to),
    tables,
    createdAt: h.createdAt ?? null,
  };
}

export async function listHandovers(ctx: Ctx): Promise<{ incoming: Handover[]; outgoing: Handover[] }> {
  const res = await apiRequest<{ incoming?: ApiHandover[]; outgoing?: ApiHandover[] }>("/api/handovers", ctx);
  return { incoming: (res.incoming ?? []).map(mapHandover), outgoing: (res.outgoing ?? []).map(mapHandover) };
}

export async function offerHandover(ctx: Ctx, toUserId: string, tables: { tableIds: string[] } | { all: true }) {
  return apiRequest(`/api/handovers`, { ...ctx, method: "POST", body: { toUserId, ...tables } });
}

export async function answerHandover(ctx: Ctx, id: string, answer: "accept" | "decline" | "cancel") {
  return apiRequest(`/api/handovers/${id}/${answer}`, { ...ctx, method: "POST", body: {} });
}

export async function openTab(ctx: Ctx, areaId: string, note?: string) {
  return apiRequest<{ id: string; label?: string; tabNumber?: number }>(`/api/areas/${areaId}/tabs`, {
    ...ctx,
    method: "POST",
    body: note?.trim() ? { note: note.trim() } : {},
  });
}

/** Colleagues holding tables now, from the open orders a waiter may read (no staff list is readable to a waiter). */
export type Colleague = { userId: string; name: string; tables: number; openMinor: Minor };

export async function colleaguesOnFloor(ctx: Ctx, meId: string | null): Promise<Colleague[]> {
  type Row = { userId?: string | null; tableId?: string | null; total?: string | number | null; user?: { id?: string; firstName?: string | null; lastName?: string | null } | null };
  const res = await apiRequest<{ data?: Row[] }>("/api/pos/orders?excludeStatus=CLOSED,VOIDED&pageSize=500", ctx);
  const by = new Map<string, Colleague & { tableIds: Set<string> }>();
  for (const o of res.data ?? []) {
    const id = o.userId ?? o.user?.id;
    if (!id || id === meId) continue;
    const c = by.get(id) ?? { userId: id, name: short(o.user), tables: 0, openMinor: 0, tableIds: new Set<string>() };
    if (o.tableId) c.tableIds.add(o.tableId);
    c.openMinor += toMinor(o.total) ?? 0;
    c.tables = c.tableIds.size;
    by.set(id, c);
  }
  return [...by.values()].map(({ tableIds: _t, ...c }) => c).sort((a, b) => a.name.localeCompare(b.name));
}
