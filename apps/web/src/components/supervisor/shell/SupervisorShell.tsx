import { useQueries, useQuery } from "@tanstack/react-query";
import { ReactNode } from "react";

import { OperationalIdleLogoutHandler } from "@/components/pos-shell/OperationalIdleLogoutHandler";
import { TouchLegacyBody, TouchShell } from "@/components/pos-shell/TouchShell";
import { SupervisorSessionGuard } from "@/components/supervisor/shell/SupervisorSessionGuard";
import { shouldRetryApiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";
import { approvalKeys, type ApprovalWorkspaceDomain } from "@/lib/supervisor/approvals-contract";
import { fetchNeedsAction } from "@/lib/supervisor/approvals-workspace";
import { REQUESTS_KEY, useRequestsLeft } from "@/screens/approvals/RequestsCard";
import { listApprovalRequests } from "@/screens/shared/approval-requests";
import { live } from "@/lib/api/live";

type SupervisorShellProps = {
  children: ReactNode;
  /** The screen is a kit screen that lays itself out; otherwise the old body gutters. */
  bare?: boolean;
};

const DOMAINS: readonly ApprovalWorkspaceDomain[] = ["discount", "leave", "shift-swap", "anomaly"];

/**
 * The waiting count on the Approvals tab (drawing Supervisor-Approvals). The same queries,
 * keys and reader as the Approvals screen, so on that screen they are one read, not two.
 */
function useWaitingApprovals(): number | undefined {
  const { accessToken, branchId } = useAuth();
  const ready = Boolean(accessToken && branchId);
  const qs = useQueries({
    queries: DOMAINS.map((d) => ({
      queryKey: approvalKeys.queue(branchId as string, d, "needs-action"),
      enabled: ready,
      queryFn: () => fetchNeedsAction(d, accessToken as string, branchId as string),
      retry: shouldRetryApiRequest,
      staleTime: 15_000,
      ...live(60_000),
    })),
  });
  // The void and discount requests asked on a device, read with the Approvals screen's
  // own key (one read). A discount asked on a device is also a pending discount: it counts once.
  const reqQ = useQuery({
    queryKey: [...REQUESTS_KEY, branchId as string],
    enabled: ready,
    queryFn: () => listApprovalRequests({ token: accessToken as string, branchId: branchId as string }, "waiting"),
    retry: shouldRetryApiRequest,
    ...live(15_000),
  });
  // As on the Approvals screen: a request leaving "waiting" reads the queue again (its copy of the discount).
  useRequestsLeft(reqQ.data, branchId);
  const reqs = reqQ.data ?? [];
  const asked = new Set(reqs.map((r) => (r.kind === "DISCOUNT" ? String((r.payload as { discountId?: unknown } | null)?.discountId ?? "") : "")).filter(Boolean));
  if (!qs.every((q) => q.data)) return undefined;
  const queue = qs.reduce((n, q, i) => n + (q.data?.items ?? []).filter((it) => !(DOMAINS[i] === "discount" && asked.has(it.id))).length, 0);
  return queue + reqs.length;
}

function Body({ children, bare }: SupervisorShellProps) {
  const waiting = useWaitingApprovals();
  return (
    <TouchShell role="supervisor" idleHandler={<OperationalIdleLogoutHandler />} counts={waiting ? { approvals: waiting } : undefined}>
      {bare ? children : <TouchLegacyBody>{children}</TouchLegacyBody>}
    </TouchShell>
  );
}

export function SupervisorShell({ children, bare = false }: SupervisorShellProps) {
  return (
    <SupervisorSessionGuard>
      <Body bare={bare}>{children}</Body>
    </SupervisorSessionGuard>
  );
}
