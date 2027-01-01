/**
 * What this person asked a supervisor for on this order (a void after sending, a
 * discount), read from `/api/approval-requests?scope=mine` every 5 seconds while one is waiting.
 * When a request that was waiting is answered, `answered` carries it once (Approved, Declined, or
 * out of date) so the screen says so and re-reads the order.
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { getApprovalRequest, listApprovalRequests, type ApprovalRequest } from "@/screens/shared/approval-requests";
import { live } from "@/lib/api/live";

type Ctx = { token: string; branchId: string };

const ASK_KINDS = new Set(["VOID_LINE", "DISCOUNT"]);

export function orderOf(r: ApprovalRequest): string | null {
  const id = r.payload && typeof r.payload === "object" ? (r.payload as { orderId?: unknown }).orderId : null;
  return typeof id === "string" ? id : null;
}

export function useMyAsks(ctx: Ctx | null, orderId: string | null, enabled: boolean) {
  const [answered, setAnswered] = useState<ApprovalRequest | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const q = useQuery({
    queryKey: ["order-screen", "my-asks", ctx?.branchId, orderId],
    enabled: Boolean(ctx && orderId && enabled),
    queryFn: async () => (await listApprovalRequests(ctx as Ctx, "mine")).filter((r) => ASK_KINDS.has(r.kind) && orderOf(r) === orderId),
    ...live((query: { state: { data?: ApprovalRequest[] } }): number | false =>((query.state.data ?? []).some((r) => r.status === "PENDING") || seen.current.size > 0 ? 5_000 : false)),
    retry: false,
  });
  const rows = q.data ?? [];
  const waiting = rows.filter((r) => r.status === "PENDING");

  useEffect(() => {
    for (const r of rows) {
      if (r.status === "PENDING") {
        seen.current.add(r.id);
      } else if (seen.current.has(r.id)) {
        seen.current.delete(r.id);
        // Who answered is on the one request (the list leaves the names out).
        void (ctx ? getApprovalRequest(ctx, r.id).catch(() => r) : Promise.resolve(r)).then((full) => setAnswered(full));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.dataUpdatedAt]);

  return {
    waiting,
    answered,
    clearAnswered: () => setAnswered(null),
    /** After an ask: read now and keep watching it. */
    watch: (id: string) => {
      seen.current.add(id);
      void q.refetch();
    },
    refetch: () => void q.refetch(),
  };
}
