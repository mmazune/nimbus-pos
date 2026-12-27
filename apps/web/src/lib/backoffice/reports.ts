import { API_BASE_URL } from "@/lib/api/client";

import { figure, toCents } from "./money";

/**
 * The report book (T9 phase 4, `GET /api/report-book/:key?from&to[&format=csv]`): the 24 reports of
 * docs/direction/05-reports.md over business days in one branch. This file holds what every report
 * screen shares: the periods (from the venue's business-day hour, never the browser's midnight),
 * the plain words for every column and value, and the CSV download (the server's own bytes).
 */
export type ReportCell = string | number | boolean | null;
export type ReportRow = Record<string, ReportCell>;
export type ReportAnswer = {
  report: string;
  number: number;
  title: string;
  question: string;
  branchId: string;
  from: string;
  to: string;
  window: { start: string; end: string };
  columns: string[];
  rows: ReportRow[];
  totals: ReportRow;
  notes: string[];
};
export type ReportListEntry = { key: string; number: number; title: string; question: string; right: string };

const KAMPALA_MS = 3 * 3600_000;
const DAY_MS = 24 * 3600_000;

/** "2026-12-01" for a UTC date at noon (the arithmetic below never meets a zone edge). */
function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function dateOf(day: string): Date {
  return new Date(`${day}T12:00:00.000Z`);
}
export function addDays(day: string, n: number): string {
  return iso(new Date(dateOf(day).getTime() + n * DAY_MS));
}

/** The business day `now` belongs to, as the server counts it: Kampala time, the day ends at `endsHour`. */
export function businessDay(endsHour: number, now: Date = new Date()): string {
  return iso(new Date(now.getTime() + KAMPALA_MS - endsHour * 3600_000));
}

/** A business day's window as instants: from `day` at `endsHour` Kampala time to the next day's, less 1 ms. */
export function businessDayWindow(day: string, endsHour: number): { from: string; to: string } {
  const start = Date.parse(`${day}T00:00:00.000Z`) - KAMPALA_MS + endsHour * 3600_000;
  return { from: new Date(start).toISOString(), to: new Date(start + DAY_MS - 1).toISOString() };
}

export type PeriodKey = "today" | "yesterday" | "week" | "last-week" | "month" | "dates";
export const PERIODS: ReadonlyArray<{ key: Exclude<PeriodKey, "dates">; label: string }> = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "This week" },
  { key: "last-week", label: "Last week" },
  { key: "month", label: "This month" },
];

/** A period's first and last business day (weeks start on Monday, as the drawings count them). */
export function periodRange(key: Exclude<PeriodKey, "dates">, today: string): { from: string; to: string } {
  const weekday = (dateOf(today).getUTCDay() + 6) % 7; // Monday 0
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case "week":
      return { from: addDays(today, -weekday), to: today };
    case "last-week":
      return { from: addDays(today, -weekday - 7), to: addDays(today, -weekday - 1) };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
  }
}

/** Which named period a range is, if any. */
export function periodOf(from: string, to: string, today: string): PeriodKey {
  for (const p of PERIODS) {
    const r = periodRange(p.key, today);
    if (r.from === from && r.to === to) return p.key;
  }
  return "dates";
}

const DAY_WORD = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const DAY_NUM = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });

/** "Thu 26 Nov", or "Mon 16 to Sun 22 Nov" for a range. */
export function rangeLabel(from: string, to: string): string {
  if (from === to) return DAY_WORD.format(dateOf(from));
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? DAY_NUM.format(dateOf(from)) : DAY_WORD.format(dateOf(from))} to ${DAY_WORD.format(dateOf(to))}`;
}

// ── Plain words for values ──────────────────────────────────────────────────────────────────────

export const WORDS: Record<string, Record<string, string>> = {
  method: { CASH: "Cash", CARD: "Card", MOMO: "Mobile money", MOBILE_MONEY: "Mobile money", BANK_TRANSFER: "Bank transfer", BANK: "Bank transfer" },
  payStatus: { COMPLETED: "Paid", PENDING: "Pending", FAILED: "Failed", REFUNDED: "Refunded" },
  voidReason: {
    GUEST_CHANGED_MIND: "Guest changed their mind",
    WRONG_ITEM: "Wrong item entered",
    KITCHEN_RAN_OUT: "Kitchen ran out",
    TOOK_TOO_LONG: "Took too long",
    GUEST_COMPLAINT: "Guest complaint",
    OTHER: "Another reason",
  },
  made: { yes: "Made, waste", no: "Not made" },
  discountType: { PERCENTAGE: "Discount, a share", FIXED: "Discount, an amount", ON_THE_HOUSE: "On the house", STAFF_MEAL_GIVEN: "Staff meal" },
  discountStatus: { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Declined", GIVEN: "Given" },
  refundStatus: { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Declined", COMPLETED: "Paid back", DECLINED: "Declined", PROCESSED: "Paid back" },
  exception: {
    LINE_PRICE_CHANGED: "Price changed",
    OPEN_ITEM_ADDED: "Open item",
    ON_THE_HOUSE: "On the house",
    STAFF_MEAL_GIVEN: "Staff meal",
    DRAWER_OPENED_NO_SALE: "Drawer opened, no sale",
    ORDER_WALKED_OUT: "Walk-out",
    PAYMENT_METHOD_CHANGED: "Payment method changed",
    PAYMENT_PENDING_SETTLED: "Pending payment settled",
    BILL_REPRINTED: "Bill printed again",
    BILL_CHANGED_AFTER_PRINT: "Bill changed after printing",
    ORDER_CARRIED_OVER: "Carried to tomorrow",
    SERVICE_CHARGE_REMOVED: "Service charge taken off",
    HAPPY_HOUR_PRICE: "Happy hour price",
    ORDER_SPLIT_BY_GUEST: "Split by guest",
    TIP_RECORDED: "Tip",
    MONEY_SETTING_CHANGED: "Money setting changed",
  },
  approvalKind: { REFUND: "Refund", TILL_VARIANCE: "Till difference" },
  approvalStatus: { PENDING: "Waiting", APPROVED: "Approved", DECLINED: "Declined", CANCELLED: "Withdrawn" },
  level: { SUPERVISOR: "Supervisor", MANAGER: "Manager", OWNER: "Owner" },
  via: { PIN_ON_DEVICE: "PIN on the till", DEVICE_PIN: "PIN on the till", OWN_DEVICE: "Own phone", PHONE: "Own phone", LAPTOP: "Laptop", SCREEN: "Own screen" },
  station: { KITCHEN: "Kitchen", HOT_KITCHEN: "Hot kitchen", COLD_KITCHEN: "Cold kitchen", GRILL: "Grill", BAR: "Bar", PASTRY: "Pastry", EXPO: "Pass" },
  moveType: {
    RECEIVE: "Received",
    ISSUE_OUT: "Sent to another store",
    ISSUE_IN: "Came from another store",
    SALE: "Sold",
    SALE_REVERSAL: "Sale voided, back to stock",
    REMAKE: "Remade",
    WASTE: "Waste",
    STAFF_MEAL: "Staff meal",
    ON_THE_HOUSE: "On the house",
    MISSING: "Missing",
    FOUND: "Found",
    COUNT_ADJUST: "Count correction",
    RETURN_TO_SUPPLIER: "Back to the supplier",
    OPENING: "Opening stock",
  },
  stockReason: {
    SPOILED_OR_EXPIRED: "Spoiled or expired",
    BURNT_DROPPED_OR_BROKEN: "Burnt, dropped or broken",
    STAFF_MEAL: "Staff meal",
    MISSING: "Missing",
    RETURNED_TO_SUPPLIER: "Back to the supplier",
    REMAKE: "Remade",
    // J1 (RF S18): stock that left one store and never reached the other.
    TRANSIT_LOSS: "Lost between stores",
  },
  requestStatus: { REQUESTED: "Asked", ISSUED: "On its way", RECEIVED: "Received", RECEIVED_SHORT: "Received short", DECLINED: "Declined", NOT_ARRIVED: "Did not arrive" },
  bookingStatus: { PENDING: "Not confirmed", CONFIRMED: "Confirmed", SEATED: "Seated", COMPLETED: "Finished", CANCELLED: "Cancelled", NO_SHOW: "No-show" },
  tillStatus: { OPEN: "Open", RECONCILED: "Counted", CLOSED: "Closed" },
};

/** The plain word for a value; a value with no word is shown as plain capitalised words, never as a code. */
export function word(group: keyof typeof WORDS | string, value: ReportCell): string {
  if (value === null || value === undefined || value === "") return "—";
  const v = String(value);
  const w = WORDS[group]?.[v];
  if (w) return w;
  return v.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Money cell, as a bare figure ("24,000"); the column label carries the currency. */
export function moneyCell(v: ReportCell): string {
  if (v === null || v === undefined || v === "") return "—";
  return figure(toCents(String(v)));
}

/** Whole numbers with digit groups. */
export function intCell(v: ReportCell): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-GB") : String(v);
}

// ── CSV: the server's bytes, fetched with the token ───────────────────────────────────────────────

export function reportPath(key: string, from: string, to: string, extra: Record<string, string | undefined> = {}, csv = false): string {
  const q = new URLSearchParams({ from, to });
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
  if (csv) q.set("format", "csv");
  return `/api/report-book/${encodeURIComponent(key)}?${q.toString()}`;
}

/** Download the report as the server made it, and hand it to the browser as a file. */
export async function downloadReportCsv(token: string, branchId: string, path: string, fileName: string): Promise<void> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort("timeout"), 30_000);
  try {
    const r = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}`, "X-Branch-Id": branchId },
      signal: controller.signal,
    });
    if (!r.ok) throw new Error(r.status === 403 ? "You are not allowed to download this report." : "The report could not be made. Nothing was saved; try again.");
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } finally {
    globalThis.clearTimeout(timer);
  }
}
