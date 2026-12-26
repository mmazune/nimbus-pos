/**
 * T8 — T6's requests for approval (`/api/approval-requests`), for the screens.
 *
 * A request is made by the route that needs it (a till over the limit, a refund after the day, a
 * take-out above the limit…) and answered either by a supervisor's PIN on the asking device
 * (`/:id/pin`, only from the requester's own session) or from Approvals (`/:id/decide`). After the
 * climb (3 minutes by default) it is shown to managers too. The PIN goes in one request body and is
 * never kept, logged or put in a query key.
 */
import { apiRequest } from "@/lib/api/client";

type Ctx = { token: string; branchId: string };

export type ApprovalKind = string;
export type ApprovalStatus = "PENDING" | "APPROVED" | "DECLINED" | string;

export type ApprovalRequest = {
  id: string;
  kind: ApprovalKind;
  status: ApprovalStatus;
  level: "SUPERVISOR" | "MANAGER" | string;
  subjectType: string | null;
  subjectId: string | null;
  summary: string | null;
  amount: string | null;
  requestedById: string | null;
  requestedAt: string | null;
  climbsAt: string | null;
  climbedAt: string | null;
  askedOf: string[];
  waitingSeconds: number | null;
  requestedBy?: { firstName?: string | null; lastName?: string | null } | null;
  decidedBy?: { firstName?: string | null; lastName?: string | null } | null;
  decidedVia?: string | null;
  decidedById?: string | null;
  decidedAt?: string | null;
  /** T13: REQ-… number, and what was asked (VOID_LINE: orderId, item, quantity, reason, wasMade, value; DISCOUNT: orderId, type, value, amount, reason). */
  number?: string | null;
  payload?: Record<string, unknown> | null;
  decisionNote?: string | null;
};

export async function listApprovalRequests(ctx: Ctx, scope: "waiting" | "mine" | "all" = "waiting") {
  const r = await apiRequest<{ data: ApprovalRequest[]; total: number }>(`/api/approval-requests?scope=${scope}`, { ...ctx });
  return r.data ?? [];
}

export async function getApprovalRequest(ctx: Ctx, id: string) {
  return apiRequest<ApprovalRequest>(`/api/approval-requests/${encodeURIComponent(id)}`, { ...ctx });
}

export async function decideApprovalRequest(ctx: Ctx, id: string, decision: "APPROVE" | "DECLINE", note?: string) {
  return apiRequest<ApprovalRequest>(`/api/approval-requests/${encodeURIComponent(id)}/decide`, { ...ctx, method: "POST", body: { decision, note } });
}

/** The supervisor's PIN typed on the asking device. Throws ApiError (401 PIN_NOT_RECOGNISED, 403 NEEDS_*, 429 PIN_TRIES_USED). */
export async function answerWithPin(ctx: Ctx, id: string, pin: string, decision: "APPROVE" | "DECLINE", note?: string) {
  return apiRequest<ApprovalRequest>(`/api/approval-requests/${encodeURIComponent(id)}/pin`, { ...ctx, method: "POST", body: { pin, decision, note } });
}

/** Five wrong PINs per request (T6 MAX_PIN_TRIES_PER_REQUEST); after that it is answered from Approvals. */
export const PIN_TRIES_PER_REQUEST = 5;

export function personShort(p: { firstName?: string | null; lastName?: string | null } | null | undefined): string | null {
  const first = (p?.firstName ?? "").trim();
  const last = (p?.lastName ?? "").trim();
  if (!first && !last) return null;
  return last ? `${first} ${last.charAt(0)}.` : first;
}

/** What a refusal of a PIN means, in words (never the code). */
/**
 * T14 phase 2: T13 answers 409 REQUEST_STALE { reason } when the bill or the line changed after
 * the ask (the request is cancelled). Said as it is, never as "someone already answered".
 */
export function staleWords(e: unknown): string | null {
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  if (!d || typeof d !== "object" || (d as { code?: unknown }).code !== "REQUEST_STALE") return null;
  const reason = (d as { reason?: unknown }).reason;
  const why = typeof reason === "string" && reason ? reason.trim().replace(/\.$/, "") : "";
  // The API's reason may already say "ask again"; say it once (review round 1).
  return `This request is out of date${why ? `: ${why}` : ""}. Nothing was changed.${/ask again/i.test(why) ? "" : " Ask again if it is still needed."}`;
}

export function pinRefusalWords(code: string | null, status: number, triesLeft: number): string {
  if (status === 429 || code === "PIN_TRIES_USED") return "Too many wrong PINs. It waits in Approvals now.";
  if (code === "OWN_REQUEST") return "You cannot approve your own request. Another supervisor types their PIN.";
  if (code === "NEEDS_MANAGER") return "This needs a manager’s PIN.";
  if (code === "OWN_TILL") return "Whoever opened or works this till cannot sign it. Another supervisor types their PIN.";
  if (code === "NEEDS_SUPERVISOR") return "That PIN cannot approve this. A supervisor types their own PIN.";
  if (status === 409) return "Someone has already answered this.";
  return triesLeft > 0 ? `That PIN is not recognised. ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left.` : "That PIN is not recognised.";
}
