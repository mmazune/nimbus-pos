/**
 * the requests for approval in Approvals: a till over the limit, a refund after the day, a
 * take-out above the limit, a count that needs a manager's note. Each is answered here by the
 * supervisor (or, after the climb or for a manager-level request, a manager) with Approve or
 * Decline; the server refuses one's own request and a level one cannot answer, and says so.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { Banner, Button, Card, Pill, RowGroup, Text } from "@/components/kit";
import { useAuth } from "@/lib/auth/AuthProvider";

import { decideApprovalRequest, listApprovalRequests, personShort, staleWords, type ApprovalRequest } from "../shared/approval-requests";
import { groupCents, toCents } from "../floor/floor-model";
import { live } from "@/lib/api/live";

const KIND_WORD: Record<string, string> = {
  TILL_VARIANCE: "Till difference",
  REFUND: "Refund",
  STOCK_TAKE_OUT: "Take out of stock",
  WASTE: "Take out of stock",
  COUNT_NOTE: "Count difference",
  VOID_LINE: "Void after it was sent",
  DISCOUNT: "Discount",
};

function waited(sec: number | null) {
  if (sec === null || !Number.isFinite(sec)) return "";
  const m = Math.floor(sec / 60);
  return m < 1 ? "just now" : `${m} min`;
}

function codeOf(e: unknown) {
  const status = e && typeof e === "object" && "status" in e ? Number((e as { status: unknown }).status) : 0;
  const d = e && typeof e === "object" && "details" in e ? (e as { details?: unknown }).details : null;
  return { status, code: d && typeof d === "object" && typeof (d as { code?: unknown }).code === "string" ? (d as { code: string }).code : null };
}

/** Why Approve or Decline was refused, in words (no PIN is typed here). */
export function decideRefusal(code: string | null, status: number) {
  if (code === "OWN_REQUEST") return "You cannot answer your own request.";
  if (code === "NEEDS_MANAGER") return "This needs a manager.";
  if (code === "NEEDS_SUPERVISOR") return "This needs a supervisor.";
  if (status === 409) return "Someone has already answered this.";
  if (status === 403) return "You cannot answer this request.";
  return "That did not go through. Nothing changed. Try again.";
}

export const REQUESTS_KEY = ["approval-requests", "waiting"] as const;

/**
 * When a request leaves the waiting list (answered here or by PIN on the device, cancelled, stale),
 * the approvals queue is read again. A discount asked on a device is also in the queue, hidden only while
 * its request waits; this way the queue's old copy is never shown as waiting, and nothing else is hidden.
 */
export function useRequestsLeft(reqs: ApprovalRequest[] | undefined, branchId: string | null | undefined) {
  const qc = useQueryClient();
  const seen = useRef<Set<string> | null>(null);
  const ids = reqs ? reqs.map((r) => r.id).sort().join(",") : null;
  useEffect(() => {
    if (ids === null) return;
    const now = new Set(ids ? ids.split(",") : []);
    const before = seen.current;
    seen.current = now;
    if (branchId && before && [...before].some((id) => !now.has(id))) void qc.invalidateQueries({ queryKey: ["supervisor", "approvals", branchId] });
  }, [ids, branchId, qc]);
}

export function RequestsCard() {
  const { accessToken, branchId, user } = useAuth();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: [...REQUESTS_KEY, branchId],
    enabled: Boolean(ctx),
    queryFn: () => listApprovalRequests(ctx!, "waiting"),
    ...live(5_000), // As often as the alerts that badge Approvals
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  const rows = q.data ?? [];
  if (!q.isSuccess || (rows.length === 0 && !note)) return null;

  const answer = async (r: ApprovalRequest, decision: "APPROVE" | "DECLINE") => {
    if (!ctx) return;
    setBusy(r.id);
    setNote(null);
    try {
      await decideApprovalRequest(ctx, r.id, decision);
      setNote({ tone: "green", text: `${KIND_WORD[r.kind] ?? "Request"} ${decision === "APPROVE" ? "approved" : "declined"}.` });
    } catch (e) {
      const { status, code } = codeOf(e);
      setNote({ tone: "red", text: staleWords(e) ?? decideRefusal(code, status) });
    } finally {
      setBusy(null);
      void qc.invalidateQueries({ queryKey: REQUESTS_KEY });
    }
  };

  return (
    <Card label="Asked on a device">
      <div className="flex flex-col gap-kit-8 p-kit-4" data-approval-requests>
        {note ? <Banner tone={note.tone} title={note.text} /> : null}
        <RowGroup>
          {rows.map((r) => {
            const mine = r.requestedById === user?.id;
            const amount = r.amount !== null && r.amount !== undefined ? `UGX ${groupCents(toCents(String(r.amount).replace("-", "")))}` : null;
            return (
              <div key={r.id} className="flex flex-col gap-kit-8 px-kit-12 py-kit-12" data-approval-request={r.id} data-approval-kind={r.kind}>
                <div className="flex items-start justify-between gap-kit-12">
                  <div className="flex min-w-kit-0 flex-col">
                    <Text variant="row">{[KIND_WORD[r.kind] ?? "Request", amount].filter(Boolean).join(" · ")}</Text>
                    <Text variant="sup" tone="muted">
                      {[personShort(r.requestedBy) ? `Asked by ${personShort(r.requestedBy)}` : null, waited(r.waitingSeconds)].filter(Boolean).join(" · ")}
                    </Text>
                  </div>
                  <Pill tone={r.level === "MANAGER" ? "amber" : "brand"}>{r.level === "MANAGER" ? "Manager" : "Supervisor"}</Pill>
                </div>
                {/* The server's own line carries codes and raw figures ("short by 30000"); the title
                    already says the kind and the amount in UGX, so only a request without an amount shows it. */}
                {r.summary && !amount ? <Text variant="sup">{r.summary}</Text> : null}
                {mine ? (
                  <Text variant="sup" tone="muted">You asked. Another person answers it.</Text>
                ) : (
                  <div className="flex gap-kit-8">
                    <Button tone="text" disabled={busy === r.id} onClick={() => void answer(r, "DECLINE")}>
                      Decline
                    </Button>
                    <Button tone="tonal" fill disabled={busy === r.id} onClick={() => void answer(r, "APPROVE")}>
                      Approve
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </RowGroup>
      </div>
    </Card>
  );
}
