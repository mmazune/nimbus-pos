/**
 * T11 phase 3 — the alert engine's answers (T9 `GET /api/alerts/mine`), read once per terminal.
 *
 * The server already filters the list to the person's roles (04-alerts.md "first told", and
 * "climbs to" once the wait has passed), and clears a row itself when its cause is gone. The
 * screens only read it: nothing here dismisses an alert.
 */
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthProvider";

export type AlertSection = "Floor" | "Kitchen" | "Store" | "Approvals" | "Till" | "Today";

export type StaffAlert = {
  id: string;
  kind: string;
  subjectType: string;
  subjectId: string;
  state: string;
  summary: string;
  payload: Record<string, unknown> | null;
  raisedAt: string;
  climbsAt: string | null;
  climbedAt: string | null;
  section: AlertSection;
  toldTo: string[];
  seen: boolean;
};

/** How often a terminal reads its alerts: inside the 10 seconds a screen promises. */
export const ALERTS_POLL_MS = 5_000;

export const alertsKey = (branchId: string | null | undefined) => ["alerts", "mine", branchId] as const;

export async function loadMyAlerts(ctx: { token: string; branchId: string }): Promise<StaffAlert[]> {
  const res = await apiRequest<{ data?: StaffAlert[] }>("/api/alerts/mine", { token: ctx.token, branchId: ctx.branchId });
  return (res.data ?? []).filter((a) => a.state !== "CLEARED");
}

/** One shared read for every screen on the terminal (one query key, so one request per poll). */
export function useMyAlerts(enabled = true) {
  const { accessToken, branchId, isAuthenticated } = useAuth();
  const on = Boolean(enabled && accessToken && branchId && isAuthenticated);
  return useQuery({
    queryKey: alertsKey(branchId),
    enabled: on,
    queryFn: () => loadMyAlerts({ token: accessToken as string, branchId: branchId as string }),
    refetchInterval: ALERTS_POLL_MS,
    refetchIntervalInBackground: false,
    staleTime: ALERTS_POLL_MS,
    retry: false,
  });
}

/** Open alerts of these kinds. */
export function alertsOf(list: readonly StaffAlert[] | undefined, ...kinds: string[]): StaffAlert[] {
  return (list ?? []).filter((a) => kinds.includes(a.kind));
}

/** Badge numbers per section, as the server's `/api/alerts/counts` adds them up (open alerts). */
export function countBySection(list: readonly StaffAlert[] | undefined): Partial<Record<AlertSection, number>> {
  const out: Partial<Record<AlertSection, number>> = {};
  for (const a of list ?? []) out[a.section] = (out[a.section] ?? 0) + 1;
  return out;
}

export type BadgeRole = "waiter" | "cashier" | "supervisor" | "kitchen" | "storeKeeper";

/**
 * Which bar section of this role counts an alert (T11 decision 8). The server's `section` names
 * the place for most kinds; where a role's bar has no such word the alert goes to the section that
 * acts on it (a chef's sold-out is under Sold out; a store keeper's requests under Requests).
 */
export function badgeKeyFor(role: BadgeRole, a: Pick<StaffAlert, "kind" | "section">): string | null {
  switch (role) {
    case "waiter":
      return a.section === "Floor" ? "floor" : null;
    case "cashier":
      return a.section === "Till" ? "till" : a.section === "Floor" ? "floor" : null;
    case "supervisor":
      // A request or a payment passed up to the supervisor is listed in Approvals ("Also needs you").
      // RF S12: an approval waiting is already counted from the Approvals list itself (the shell's
      // own count): its alert is not counted a second time.
      if (a.kind === "APPROVAL_WAITING" || a.kind === "TILL_DIFFERENCE") return null;
      return a.section === "Approvals" || a.section === "Store" || a.section === "Till" ? "approvals" : a.section === "Floor" ? "floor" : null;
    case "kitchen":
      if (a.kind === "ITEM_SOLD_OUT") return "sold-out";
      return a.section === "Kitchen" ? "tickets" : a.section === "Store" ? "store" : null;
    case "storeKeeper":
      // A request waiting is on Requests; a trip that came short is listed there too but is not "waiting"
      // (the page's count), so it does not badge the bar (T11 look round 3).
      if (a.kind === "REQUEST_WAITING") return "requests";
      if (a.kind === "REQUEST_SHORT") return null;
      return a.section === "Store" ? "stock" : null;
  }
}

export function badgeCounts(role: BadgeRole, list: readonly StaffAlert[] | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of list ?? []) {
    const k = badgeKeyFor(role, a);
    if (k) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/**
 * A screen's own count and the alerts' count for the same section: the larger (they count the same
 * things), except where they count different things and the page lists both (`sum`): the
 * supervisor's Approvals lists the older domains (the screen's count) and the requests and alerts
 * (the alerts' count) one above the other.
 */
export function mergeCounts(a: Readonly<Record<string, number>> | undefined, b: Readonly<Record<string, number>>, sum: readonly string[] = []): Record<string, number> | undefined {
  const out: Record<string, number> = { ...(a ?? {}) };
  for (const [k, v] of Object.entries(b)) out[k] = sum.includes(k) ? (out[k] ?? 0) + v : Math.max(out[k] ?? 0, v);
  return Object.values(out).some((v) => v > 0) ? out : undefined;
}
