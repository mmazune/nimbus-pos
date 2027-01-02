import type { OperationalIconName } from "@/components/pos-shell/role-icons";
import { en } from "@/words/en";

/**
 * The sections of the bar for each role — the one registry the bars read.
 *
 * Terminal (touch) roles: exactly as decision R9 lists them
 * (docs/direction/01-decisions.md). Phone bars for manager, owner and
 * accountant: as drawn in Nav-Roles, Manager-Phone-Today, Owner-Phone-Today and
 * Accountant-Phone-Costs (R13). No Orders, no Menu.
 *
 * `href` is the route the section will open. Several are new routes that later
 * milestones build (SCREENS.md); U0 does not wire the bar into the app (U1 does).
 * S0: the words come from the words file (apps/web/src/words/en.ts).
 */
export type KitSection = {
  key: string;
  label: string;
  icon: OperationalIconName;
  href: string;
  /** The word on the phone's tab bar when the full one does not fit (T7 decision 3: "Bookings"). */
  short?: string;
};

export type TerminalRole = "waiter" | "cashier" | "supervisor" | "kitchen" | "storeKeeper";
export type PhoneRole = "waiter" | "manager" | "owner" | "accountant";

const w = en.nav;

export const terminalSections: Record<TerminalRole, readonly KitSection[]> = {
  waiter: [
    { key: "floor", label: w.floor, icon: "floor", href: "/waiter/floor" },
    { key: "reservations", label: w.reservations, icon: "reservations", href: "/waiter/reservations" },
    { key: "ready", label: w.ready, icon: "ready", href: "/waiter/ready" },
    { key: "me", label: w.me, icon: "me", href: "/waiter/me" },
  ],
  cashier: [
    { key: "floor", label: w.floor, icon: "floor", href: "/cashier/floor" },
    { key: "receipts", label: w.receipts, icon: "cashierReceipts", href: "/cashier/receipts" },
    { key: "till", label: w.till, icon: "cashierTill", href: "/cashier/till" },
    { key: "me", label: w.me, icon: "me", href: "/cashier/me" },
  ],
  supervisor: [
    { key: "floor", label: w.floor, icon: "floor", href: "/supervisor/floor" },
    { key: "reservations", label: w.reservations, icon: "reservations", href: "/supervisor/reservations", short: w.bookings },
    { key: "approvals", label: w.approvals, icon: "approvals", href: "/supervisor/approvals" },
    { key: "team", label: w.team, icon: "staff", href: "/supervisor/team" },
    { key: "me", label: w.me, icon: "me", href: "/supervisor/me" },
  ],
  kitchen: [
    { key: "tickets", label: w.tickets, icon: "tickets", href: "/kitchen" },
    { key: "done", label: w.done, icon: "done", href: "/kitchen/done" },
    { key: "sold-out", label: w.soldOut, icon: "soldOut", href: "/kitchen/sold-out" },
    { key: "store", label: w.store, icon: "store", href: "/kitchen/store" },
  ],
  storeKeeper: [
    { key: "requests", label: w.requests, icon: "requests", href: "/store/requests" },
    { key: "stock", label: w.stock, icon: "stock", href: "/store/stock" },
    { key: "receive", label: w.receive, icon: "receive", href: "/store/receive" },
    { key: "count", label: w.count, icon: "count", href: "/store/count" },
    { key: "me", label: w.me, icon: "me", href: "/store/me" },
  ],
};

export const phoneSections: Record<PhoneRole, readonly KitSection[]> = {
  waiter: terminalSections.waiter,
  manager: [
    { key: "today", label: w.today, icon: "today", href: "/manager/overview" },
    { key: "floor", label: w.floor, icon: "floor", href: "/manager/operations/floor" },
    { key: "approvals", label: w.approvals, icon: "approvals", href: "/manager/approvals" },
    { key: "reports", label: w.reports, icon: "reportsChart", href: "/manager/reports" },
    { key: "more", label: w.more, icon: "more", href: "/manager/more" },
  ],
  owner: [
    { key: "today", label: w.today, icon: "today", href: "/owner/today" },
    { key: "branches", label: w.branches, icon: "branch", href: "/owner/branches" },
    { key: "reports", label: w.reports, icon: "reportsChart", href: "/owner/reports" },
    { key: "alerts", label: w.alerts, icon: "alerts", href: "/owner/alerts" },
    { key: "more", label: w.more, icon: "more", href: "/owner/more" },
  ],
  accountant: [
    { key: "today", label: w.today, icon: "today", href: "/accounting/today" },
    { key: "costs", label: w.costs, icon: "revenue", href: "/accounting/costs" },
    { key: "purchases", label: w.purchases, icon: "purchases", href: "/accounting/purchases" },
    { key: "reports", label: w.reports, icon: "reportsChart", href: "/accounting/reports" },
    { key: "more", label: w.more, icon: "more", href: "/accounting/more" },
  ],
};
