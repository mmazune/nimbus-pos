import type { OperationalIconName } from "@/components/pos-shell/role-icons";

import { useBoQuery } from "./api";
import { groupDigits } from "./money";
import type { BackOfficeRole } from "./role";
import { clock } from "./time";

/**
 * The alert engine (T9 phase 2, 04-alerts.md): one row per kind and subject, raised once per
 * crossing, cleared by the engine when the cause is gone, climbing when nobody acts. The back office
 * reads "Needs you" and the badge counts; it never dismisses a solved problem by hand.
 */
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
  section: string;
  seen: boolean;
};
export type AlertCounts = { open: number; unseen: number; bySection: Record<string, { open: number; unseen: number }> };

export function useNeedsYou(enabled = true) {
  return useBoQuery<{ data: StaffAlert[]; total: number }>(["alerts", "needs-you"], enabled ? "/api/alerts/needs-you" : null, { refetchMs: 20_000 });
}
export function useAlertCounts(enabled = true) {
  return useBoQuery<AlertCounts>(["alerts", "counts"], enabled ? "/api/alerts/counts" : null, { refetchMs: 20_000 });
}

/** Large numbers in an engine sentence read as money ("short by 20000" → "short by UGX 20,000"). */
function plain(summary: string): string {
  return summary
    .replace(/\bTILL-(\d+)\b/g, "$1")
    .replace(/\bORD-0*(\d+)(-S\d+)?\b/g, "bill $1")
    .replace(/\b(of|by|is|at) (\d{4,})(\.\d+)?\b/g, (_m, w: string, d: string) => `${w} UGX ${groupDigits(d)}`)
    .replace(/\b(\d{4}-\d{2}-\d{2}) was not closed\b/, (_m, d: string) => `${new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`))} was not closed`)
    .replace(/\b([A-Z]{2,})_([A-Z_]+)\b/g, (m) => m.toLowerCase().replace(/_/g, " "));
}

/** Where an alert leads on each role's screens. */
function whereTo(a: StaffAlert, role: BackOfficeRole): string | undefined {
  const m = role === "manager";
  switch (a.kind) {
    case "ITEM_SOLD_OUT":
    case "ITEM_LOW":
      return m ? "/manager/menu?state=sold-out" : role === "owner" ? "/owner/reports/sold-out" : undefined;
    case "TO_BUY":
    case "STORE_LOW":
      return m ? "/manager/stock/to-buy" : role === "owner" ? "/owner/reports/to-buy" : "/accounting/reports/stock-on-hand";
    case "STOCK_NEGATIVE":
    case "STOCK_MISSING":
    case "REQUEST_SHORT":
    case "REQUEST_WAITING":
      return m ? "/manager/stock" : role === "owner" ? "/owner/reports/waste" : undefined;
    case "COUNT_VARIANCE":
      return m ? "/manager/stock/count" : role === "owner" ? "/owner/reports/count-differences" : "/accounting/reports/count-differences";
    case "COST_CHANGED":
      return role === "accountant" ? "/accounting/costs?view=changed" : m ? "/manager/reports/cost-and-margin" : undefined;
    case "APPROVAL_WAITING":
    case "TILL_DIFFERENCE":
      return m ? "/manager/approvals" : role === "owner" ? "/owner/reports/till" : "/accounting/reports/till";
    case "PAYMENT_PENDING":
    case "DAY_NOT_CLOSED":
      return m ? "/manager/overview/close" : role === "owner" ? "/owner/reports/day" : undefined;
    default:
      return undefined;
  }
}

const ICON: Record<string, OperationalIconName> = {
  ITEM_SOLD_OUT: "soldOut",
  ITEM_LOW: "soldOut",
  TO_BUY: "stock",
  STORE_LOW: "stock",
  STOCK_NEGATIVE: "warning",
  STOCK_MISSING: "warning",
  REQUEST_SHORT: "time",
  REQUEST_WAITING: "time",
  COUNT_VARIANCE: "count",
  COST_CHANGED: "purchases",
  APPROVAL_WAITING: "approvals",
  TILL_DIFFERENCE: "cashierTill",
  PAYMENT_PENDING: "cashierTill",
  DAY_NOT_CLOSED: "warning",
};

export type AlertNeed = { key: string; icon: OperationalIconName; title: string; line: string; href?: string };

/** One "Needs you" row for an alert: what happened in plain words, since when, where to act. */
export function alertNeed(a: StaffAlert, role: BackOfficeRole): AlertNeed {
  const since = `Since ${clock(a.raisedAt)}`;
  const climbed = a.climbedAt ? ` · came to you at ${clock(a.climbedAt)}` : "";
  const clears: Record<string, string> = {
    ITEM_SOLD_OUT: "clears when it is back on",
    ITEM_LOW: "clears when stock is back",
    TO_BUY: "clears when a delivery arrives",
    STORE_LOW: "clears when the store is filled",
    STOCK_NEGATIVE: "clears when it is counted",
    STOCK_MISSING: "clears when it is counted",
    REQUEST_WAITING: "clears when it is issued",
    COUNT_VARIANCE: "clears when the note is written",
    COST_CHANGED: "clears when the cost is set",
    TILL_DIFFERENCE: "clears when it is signed",
    PAYMENT_PENDING: "clears when the reference is entered",
    DAY_NOT_CLOSED: "clears when the day is closed",
  };
  return {
    key: a.id,
    icon: ICON[a.kind] ?? "alerts",
    title: plain(a.summary),
    line: `${since}${climbed}${clears[a.kind] ? ` · ${clears[a.kind]}` : ""}`,
    href: whereTo(a, role),
  };
}
