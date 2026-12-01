import type { AppBarItem } from "@/components/kit/laptop";
import type { BackOfficeRole } from "@/lib/backoffice/role";

/**
 * The laptop bars, as drawn. Manager: the five words of the approved drawings
 * (Floor, Menu, Stock, Staff, More; Today is behind the mark; Approvals, Reports
 * and Settings sit under More, T7 decision 15). Owner: Today, Branches, Reports,
 * Alerts, More (T7 decision 18). Accountant: Costs, Stock value, Purchases,
 * Reports (drawing Accountant-Costs); the initials open the rest.
 * The phone bars are `phoneSections` in `components/kit/sections.ts`.
 */
export const LAPTOP_BAR: Record<BackOfficeRole, readonly AppBarItem[]> = {
  manager: [
    { key: "floor", label: "Floor", href: "/manager/operations/floor" },
    { key: "menu", label: "Menu", href: "/manager/menu" },
    { key: "stock", label: "Stock", href: "/manager/stock" },
    { key: "staff", label: "Staff", href: "/manager/staff/directory" },
    { key: "more", label: "More", href: "/manager/more" },
  ],
  owner: [
    { key: "today", label: "Today", href: "/owner/today" },
    { key: "branches", label: "Branches", href: "/owner/branches" },
    { key: "reports", label: "Reports", href: "/owner/reports" },
    { key: "alerts", label: "Alerts", href: "/owner/alerts" },
    { key: "more", label: "More", href: "/owner/more" },
  ],
  accountant: [
    { key: "costs", label: "Costs", href: "/accounting/costs" },
    { key: "stock-value", label: "Stock value", href: "/accounting/stock-value" },
    { key: "purchases", label: "Purchases", href: "/accounting/purchases" },
    { key: "reports", label: "Reports", href: "/accounting/reports" },
  ],
};

export const MORE_PATH: Record<BackOfficeRole, string> = {
  manager: "/manager/more",
  owner: "/owner/more",
  accountant: "/accounting/more",
};

export const ALERTS_PATH: Record<BackOfficeRole, string> = {
  manager: "/manager/approvals",
  owner: "/owner/alerts",
  accountant: "/accounting/today",
};

export const SEARCH_PATH: Record<BackOfficeRole, string> = {
  manager: "/manager/menu",
  owner: "/owner/branches",
  accountant: "/accounting/costs",
};
