import { useQueries } from "@tanstack/react-query";

import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";

import type { StaffAlert } from "./alerts";
import { BO, useBoQuery } from "./api";
import { addDays, businessDay, periodRange, type ReportAnswer } from "./reports";
import { useBackOffice } from "./session";
import type { ApprovalRequest, DashManager, Page, ToBuy, Unavailable } from "./types";
import { live } from "@/lib/api/live";

export type ClosedDay = { day: string; closedAt: string; closedById: string | null; report: Record<string, unknown> };

export type Branch = { id: string; name: string; code?: string; status?: string; currencyCode?: string };

export type BranchToday = {
  branch: Branch;
  dash?: DashManager;
  waiting?: Page<ApprovalRequest>;
  toBuy?: ToBuy;
  soldOut?: Unavailable;
  alerts?: Page<StaffAlert>;
  today?: ReportAnswer;
  week?: ReportAnswer;
  /** The latest closed business day: today's if it is closed, else yesterday's. */
  closed?: ClosedDay;
  loading: boolean;
  error: boolean;
};

/** The owner's branches (`GET /api/branches`) and, for each, the reads that answer today, under its own X-Branch-Id. */
export function useBranchesToday() {
  const s = useBackOffice();
  const list = useBoQuery<Branch[]>(["branches"], "/api/branches");
  const branches = (list.data ?? []).filter((b) => (b.status ?? "ACTIVE") === "ACTIVE");
  const settings = useBoQuery<{ businessDayEndsHour?: number | null }>(["settings"], "/api/settings");
  const day = settings.data ? businessDay(settings.data.businessDayEndsHour ?? 5) : "";
  const week = day ? periodRange("week", day) : { from: "", to: "" };
  const reads = [
    ["dash", "/api/dash/manager"],
    ["waiting", "/api/approval-requests?scope=waiting"],
    ["toBuy", "/api/to-buy"],
    ["soldOut", "/api/menu/availability/unavailable"],
    ["alerts", "/api/alerts/needs-you"],
    ["today", `/api/report-book/day?from=${day}&to=${day}`],
    ["week", `/api/report-book/day?from=${week.from}&to=${week.to}`],
    ["closedToday", `/api/day-close/report?day=${day}`],
    ["closedYesterday", day ? `/api/day-close/report?day=${addDays(day, -1)}` : ""],
  ] as const;
  const results = useQueries({
    queries: branches.flatMap((b) =>
      reads.map(([k, path]) => ({
        queryKey: [BO, b.id, "branch-today", k, day],
        enabled: Boolean(s.token) && (!path.includes("day") || Boolean(day)),
        queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<unknown>(path, { token: s.token, branchId: b.id, signal }),
        retry: shouldRetryApiRequest,
        ...live(k.startsWith("closed") ? 120_000 : 60_000),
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
      alerts: part[4]?.data as Page<StaffAlert> | undefined,
      today: part[5]?.data as ReportAnswer | undefined,
      week: part[6]?.data as ReportAnswer | undefined,
      closed: (part[7]?.data ?? part[8]?.data) as ClosedDay | undefined,
      loading: part.slice(0, 4).some((r) => r.isLoading),
      error: Boolean(part[0]?.isError),
    };
  });
  return { list, rows, day, refetch: () => { void list.refetch(); results.forEach((r) => void r.refetch()); } };
}
