/**
 * T14 phase 3: printing through T13's print queue. A bill is saved as a numbered version on the
 * server (BIL-…, version 1, 2, …); "Bill changed" is the server's own comparison of what was
 * printed with the order now. Every print is a job on a station's queue; a print agent (or a
 * person at the station's screen) takes it. The 80 mm document itself is read with the person's
 * token and shown in the app, so a venue with no printer can still print it from the browser or
 * save it as a PDF.
 */
import { API_BASE_URL, apiRequest, ApiError } from "@/lib/api/client";

type Ctx = { token: string; branchId: string };

export type PrintJob = {
  id: string;
  station: string;
  kind: "BILL" | "RECEIPT" | string;
  status: "QUEUED" | "PRINTING" | "PRINTED" | "FAILED" | string;
  attempts: number;
  lastError: string | null;
  orderId: string | null;
  documentId: string;
  copyOfJobId: string | null;
  /** J1: the bill this paper was (BILL jobs; null for receipts). */
  billNumber?: string | null;
  version?: number | null;
  total?: string | null;
  html: string;
  pdf: string;
  createdAt: string;
  printedAt: string | null;
};

export type PrintedBill = {
  id: string;
  billNumber: string;
  version: number;
  total: string;
  replacesVersion: number | null;
  made: "FIRST" | "NEW_VERSION" | "AGAIN";
};

export type BillState = {
  orderId: string;
  printed: boolean;
  billPrintId?: string;
  billNumber: string | null;
  version: number | null;
  printedAt?: string;
  printedTotal?: string;
  currentTotal?: string;
  changed: boolean;
};

export function printKey(what: string, id: string): string {
  const r = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}`;
  return `t14:${what}:${id.slice(0, 24)}:${r}`;
}

export async function billState(ctx: Ctx, orderId: string): Promise<BillState> {
  return apiRequest<BillState>(`/api/pos/orders/${orderId}/bill`, { ...ctx });
}

export async function printBillOnServer(ctx: Ctx, orderId: string, key: string): Promise<{ bill: PrintedBill; job: PrintJob }> {
  return apiRequest(`/api/pos/orders/${orderId}/bill/print`, { ...ctx, method: "POST", body: {}, headers: { "Idempotency-Key": key } });
}

export async function printReceiptOnServer(ctx: Ctx, orderId: string, key: string): Promise<{ job: PrintJob }> {
  return apiRequest(`/api/pos/orders/${orderId}/receipt/print`, { ...ctx, method: "POST", body: {}, headers: { "Idempotency-Key": key } });
}

export async function listPrintJobs(ctx: Ctx, station?: string): Promise<PrintJob[]> {
  const q = station ? `?station=${encodeURIComponent(station)}` : "";
  const r = await apiRequest<{ data: PrintJob[] }>(`/api/print-jobs${q}`, { ...ctx });
  return r.data ?? [];
}

export async function retryJob(ctx: Ctx, id: string): Promise<PrintJob> {
  return apiRequest(`/api/print-jobs/${id}/retry`, { ...ctx, method: "POST", body: {} });
}

export async function printAgain(ctx: Ctx, id: string, key: string): Promise<PrintJob> {
  return apiRequest(`/api/print-jobs/${id}/again`, { ...ctx, method: "POST", body: {}, headers: { "Idempotency-Key": key } });
}

export async function markPrinted(ctx: Ctx, id: string): Promise<PrintJob> {
  return apiRequest(`/api/print-jobs/${id}/printed`, { ...ctx, method: "POST", body: {} });
}

export async function takeNext(ctx: Ctx, station: string): Promise<PrintJob | null> {
  const r = await apiRequest<PrintJob | { job: PrintJob | null } | null>(`/api/print-jobs/next?station=${encodeURIComponent(station)}`, { ...ctx, method: "POST", body: {} });
  if (!r) return null;
  return "job" in (r as object) ? (r as { job: PrintJob | null }).job : (r as PrintJob);
}

/** The 80 mm document (HTML text, or a PDF blob), read with the person's token. */
export async function readDocument(ctx: Ctx, path: string, as: "html"): Promise<string>;
export async function readDocument(ctx: Ctx, path: string, as: "pdf"): Promise<Blob>;
export async function readDocument(ctx: Ctx, path: string, as: "html" | "pdf"): Promise<string | Blob> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${ctx.token}`, "X-Branch-Id": ctx.branchId, Accept: as === "pdf" ? "application/pdf" : "text/html" },
  });
  if (!res.ok) throw new ApiError({ status: res.status, code: res.status === 404 ? "NOT_FOUND" : "UNKNOWN", message: "The document could not be read", details: null });
  return as === "pdf" ? res.blob() : res.text();
}
