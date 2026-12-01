import { useQueries } from "@tanstack/react-query";

import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";

import { BO, useBoQuery } from "./api";
import { useBackOffice } from "./session";
import type { ApprovalRequest, DashManager, Page, ToBuy, Unavailable } from "./types";

export type Branch = { id: string; name: string; code?: string; status?: string; currencyCode?: string };

export type BranchToday = {
  branch: Branch;
  dash?: DashManager;
  waiting?: Page<ApprovalRequest>;
  toBuy?: ToBuy;
  soldOut?: Unavailable;
  loading: boolean;
  error: boolean;
};

/** The owner's branches (`GET /api/branches`) and, for each, the reads that answer today, under its own X-Branch-Id. */
export function useBranchesToday() {
  const s = useBackOffice();
  const list = useBoQuery<Branch[]>(["branches"], "/api/branches");
  const branches = (list.data ?? []).filter((b) => (b.status ?? "ACTIVE") === "ACTIVE");
  const reads = [
    ["dash", "/api/dash/manager"],
    ["waiting", "/api/approval-requests?scope=waiting"],
    ["toBuy", "/api/to-buy"],
    ["soldOut", "/api/menu/availability/unavailable"],
  ] as const;
  const results = useQueries({
    queries: branches.flatMap((b) =>
      reads.map(([k, path]) => ({
        queryKey: [BO, b.id, "branch-today", k],
        enabled: Boolean(s.token),
        queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<unknown>(path, { token: s.token, branchId: b.id, signal }),
        retry: shouldRetryApiRequest,
        refetchInterval: 60_000,
        staleTime: 10_000,
      })),
    ),
  });
  const rows: BranchToday[] = branches.map((b, i) => {
    const part = results.slice(i * reads.length, (i + 1) * reads.length);
    return {
      branch: b,
      dash: part[0]?.data as DashManager | undefined,
      waiting: part[1]?.data as Page<ApprovalRequest> | undefined,
      toBuy: part[2]?.data as ToBuy | undefined,
      soldOut: part[3]?.data as Unavailable | undefined,
      loading: part.some((r) => r.isLoading),
      error: Boolean(part[0]?.isError),
    };
  });
  return { list, rows, refetch: () => { void list.refetch(); results.forEach((r) => void r.refetch()); } };
}
