import { createElement, type ReactNode } from "react";

import type { DataColumn } from "@/components/kit/laptop";
import { figure, percent, toCents } from "@/lib/backoffice/money";
import { intCell, moneyCell, word, type ReportAnswer, type ReportCell, type ReportRow } from "@/lib/backoffice/reports";
import { amountText, displayUnit, type StockItem } from "@/lib/backoffice/stock";
import { clock, dateLabel } from "@/lib/backoffice/time";

/**
 * How each of the 24 reports reads on screen (05-reports.md; drawings Report-* and
 * Manager-Waste-Report): which tiles answer the question, which columns the table shows with
 * plain words, and the side panel. Only what the answer holds is shown; a drawn tile the answer
 * cannot fill (a usual day, a sales estimate) is left out and named in the note (rule 13).
 */
export type Lookups = {
  staff: (userId: ReportCell) => string;
  itemById: (id: ReportCell) => StockItem | undefined;
  itemByName: (name: ReportCell) => StockItem | undefined;
  store: (id: ReportCell) => string;
  multiDay: boolean;
  /** The venue's count limit in words ("2% or UGX 20,000"), from Settings. */
  countLimit: string;
};
export type Tile = { key: string; label: string; value: string; line?: string };
export type Col = DataColumn & { cell: (r: ReportRow) => string; node?: (r: ReportRow) => ReactNode };
export type SideLine = { key: string; label: string; value: string };
export type View = {
  /** Up to four tiles; a phone shows the first two. */
  tiles: Tile[];
  columns: Col[];
  /** Rows in the order to show them. */
  rows: ReportRow[];
  /** The phone row: a title, a line, the figure on the right. */
  phone: (r: ReportRow) => { title: string; line: string; value: string };
  side: Array<{ label: string; lines: SideLine[]; quiet?: string }>;
  note: string;
  empty: string;
};
export type ReportSpec = {
  key: string;
  /** The drawing it is built to, or the shared layout. */
  drawing: string;
  /** Short name on the list and in the trail. */
  title: string;
  line: string;
  /** Needs one stock item (report 16). */
  needsItem?: boolean;
  /** T14 (T12 D18): what is true now, with no period (the to-buy list). */
  now?: boolean;
  view: (a: ReportAnswer, l: Lookups) => View;
};

const n = (v: ReportCell) => Number(v ?? 0);
const cents = (v: ReportCell) => toCents(v === null || v === undefined ? "0" : String(v));
const sumCents = (rows: ReportRow[], k: string) => rows.reduce((a, r) => a + cents(r[k]), 0n);
const ugxLine = (c: bigint) => `UGX ${figure(c)}`;
const plural = (k: number, one: string, many = `${one}s`) => `${k.toLocaleString("en-GB")} ${k === 1 ? one : many}`;
function when(v: ReportCell, multiDay: boolean): string {
  if (!v) return "—";
  return multiDay ? `${dateLabel(String(v)).replace(/ \d{4}$/, "")}, ${clock(String(v))}` : clock(String(v));
}
function signed(c: bigint): string {
  return c > 0n ? `+${figure(c)}` : figure(c);
}
function groupSum(rows: ReportRow[], by: (r: ReportRow) => string, value: (r: ReportRow) => bigint) {
  const m = new Map<string, { k: number; v: bigint }>();
  for (const r of rows) {
    const key = by(r);
    const e = m.get(key) ?? { k: 0, v: 0n };
    m.set(key, { k: e.k + 1, v: e.v + value(r) });
  }
  return [...m.entries()].sort((a, b) => (b[1].v > a[1].v ? 1 : b[1].v < a[1].v ? -1 : b[1].k - a[1].k));
}
/** Base units of a stock item → "8.4 kg", "36 pieces"; without the item, the bare amount. */
function amount(base: ReportCell, item: StockItem | undefined): string {
  if (base === null || base === undefined || base === "") return "—";
  const b = n(base);
  if (!item) return amountText(b);
  const u = displayUnit(item);
  const w = u === "piece" && Math.abs(b) !== 1000 ? "pieces" : u;
  return `${amountText(b)} ${w}`;
}
function signedAmount(base: ReportCell, item: StockItem | undefined): string {
  const t = amount(base, item);
  return n(base) > 0 ? `+${t}` : t;
}
function minutes(v: ReportCell): string {
  if (v === null || v === undefined || v === "") return "—";
  return `${Math.round(n(v))} min`;
}
/** A share as a short bar and its percent (drawing Report-Sales-By-Item). */
function shareBar(pct: number): ReactNode {
  return createElement(
    "span",
    { className: "flex items-center gap-kit-8" },
    createElement("span", { "aria-hidden": "true", className: "block h-kit-progress min-w-0 flex-1 rounded-kit-progress bg-kit-tonal" }, createElement("span", { className: "block h-kit-progress rounded-kit-progress bg-kit-primary", style: { width: `${Math.max(2, Math.min(100, pct))}%` } })),
    createElement("span", { className: "w-kit-target flex-none text-end tabular-nums" }, `${pct}%`),
  );
}
function tillName(code: ReportCell): string {
  return `Till ${String(code ?? "").replace(/^TILL-/, "")}`.trim();
}
/** A delivery line's value: whole base units × cost per base unit (six decimals), exact, in cents. */
function lineValue(r: ReportRow): bigint {
  if (r.value !== null && r.value !== undefined && r.value !== "") return cents(r.value);
  const [w, f = ""] = String(r.costPerBase ?? "0").split(".");
  const micro = BigInt(w || "0") * 1_000_000n + BigInt((f + "000000").slice(0, 6));
  return (micro * BigInt(Math.round(n(r.amount))) + 5_000n) / 10_000n;
}
const abs = (c: bigint) => (c < 0n ? -c : c);
/** A waste row's amount: a stock item in its unit, or a dish voided after it was made, as a count. */
function wasteAmount(r: ReportRow, l: Lookups): string {
  const item = l.itemByName(r.item);
  if (item) return amount(Math.abs(n(r.amount)), item);
  const k = Math.abs(n(r.amount));
  return `${k} made, voided`;
}
function hourRange(h: ReportCell): string {
  const s = String(h ?? "");
  const m = /^(\d{2}):00$/.exec(s);
  if (!m) return s || "—";
  const next = String((Number(m[1]) + 1) % 24).padStart(2, "0");
  return `${s} to ${next}:00`;
}

// ── The specs ───────────────────────────────────────────────────────────────────────────────────

export const REPORT_SPECS: readonly ReportSpec[] = [
  {
    key: "day",
    drawing: "Report-Day",
    title: "Day report",
    line: "What we sold, how it was paid, what went wrong",
    view: () => {
      throw new Error("The day report has its own screen");
    },
  },
  {
    key: "till",
    drawing: "Report-Till",
    title: "Till report",
    line: "Float, cash in, out, counted and the difference",
    view: (a, l) => {
      const rows = a.rows;
      const float = sumCents(rows, "float");
      const out = sumCents(rows, "paidOut") + sumCents(rows, "dropped");
      // What came in from bills. The till's expected cash is float + cash sales + paid in − drops − paid out
      // − cash refunds (tills.service computeExpectedCash), so cash sales less cash refunds =
      // expected − float − paid in + paid out + dropped (the answer's own figures).
      const fromBills = (r: ReportRow) => cents(r.expected) - cents(r.float) - cents(r.cashIn) + cents(r.paidOut) + cents(r.dropped);
      const cashIn = rows.reduce((a, r) => a + fromBills(r), 0n);
      const diff = cents(a.totals.difference);
      const expected = sumCents(rows, "expected");
      const counted = rows.filter((r) => r.counted !== null);
      return {
        tiles: [
          { key: "float", label: "Float, UGX", value: figure(float), line: plural(rows.length, "till") },
          { key: "in", label: "Cash from bills, UGX", value: figure(cashIn), line: "less any cash refunds" },
          { key: "out", label: "Out of the drawer, UGX", value: figure(out), line: "paid out and dropped" },
          { key: "diff", label: "Difference, UGX", value: counted.length ? signed(diff) : "—", line: counted.length === rows.length ? "every till counted" : `${rows.length - counted.length} not counted yet` },
        ],
        columns: [
          { key: "till", label: "Till", span: 2, strong: true, cell: (r) => tillName(r.tillCode) },
          { key: "opened", label: "Opened", span: 2, cell: (r) => when(r.openedAt, l.multiDay) },
          { key: "float", label: "Float", span: 1, align: "end", cell: (r) => moneyCell(r.float) },
          { key: "in", label: "Cash from bills", span: 2, align: "end", cell: (r) => figure(fromBills(r)) },
          { key: "out", label: "Out", span: 1, align: "end", cell: (r) => figure(cents(r.paidOut) + cents(r.dropped)) },
          { key: "counted", label: "Counted", span: 2, align: "end", cell: (r) => (r.counted === null ? "Not yet" : moneyCell(r.counted)) },
          { key: "diff", label: "Difference", span: 2, align: "end", cell: (r) => (r.difference === null ? "—" : signed(cents(r.difference))) },
        ],
        rows,
        phone: (r) => ({
          title: tillName(r.tillCode),
          line: `${word("tillStatus", r.status)} · float ${moneyCell(r.float)}${r.noSaleOpenings ? ` · ${plural(n(r.noSaleOpenings), "no-sale opening")}` : ""}`,
          value: r.difference === null ? "Not counted" : signed(cents(r.difference)),
        }),
        side: [
          {
            label: "Does the drawer match?",
            lines: [
              { key: "should", label: "Should be in the drawers", value: ugxLine(expected) },
              { key: "counted", label: "Counted, blind", value: counted.length ? ugxLine(sumCents(counted, "counted")) : "Not counted yet" },
              { key: "diff", label: "Difference", value: diff === 0n ? "None" : `UGX ${figure(diff < 0n ? -diff : diff)} ${diff < 0n ? "short" : "over"}` },
              { key: "nosale", label: "Drawer opened, no sale", value: plural(rows.reduce((k, r) => k + n(r.noSaleOpenings), 0), "time") },
            ],
          },
        ],
        note: "A cashier counts without seeing what the drawer should hold. Over the venue's limit, a supervisor signs the difference.",
        empty: "No till was open in this period.",
      };
    },
  },
  {
    key: "sales-by-item",
    drawing: "Report-Sales-By-Item",
    title: "Sales by item and group",
    line: "What sells, what does not",
    view: (a) => {
      const total = cents(a.totals.value);
      const groups = groupSum(a.rows, (r) => String(r.group ?? "No group"), (r) => cents(r.value));
      const rows = [...a.rows].sort((x, y) => (cents(y.value) > cents(x.value) ? 1 : -1));
      return {
        tiles: [
          { key: "sales", label: "Sent, UGX", value: figure(total), line: "lines sent, before bill discounts" },
          { key: "qty", label: "Items sold", value: intCell(a.totals.quantity), line: "lines sent, not voided" },
          { key: "groups", label: "Groups", value: String(groups.length), line: "with a sale" },
          { key: "items", label: "Items", value: String(rows.length), line: "with a sale" },
        ],
        columns: [
          { key: "item", label: "Item", span: 4, strong: true, cell: (r) => String(r.item ?? "") },
          { key: "group", label: "Group", span: 3, cell: (r) => String(r.group ?? "—") },
          { key: "qty", label: "Sold", span: 1, align: "end", cell: (r) => intCell(r.quantity) },
          { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
          {
            key: "share",
            label: "Share of sales",
            span: 2,
            cell: (r) => `${percent(cents(r.value), total) ?? 0}%`,
            node: (r) => shareBar(percent(cents(r.value), total) ?? 0),
          },
        ],
        rows,
        phone: (r) => ({ title: String(r.item ?? ""), line: `${r.group ?? "No group"} · ${intCell(r.quantity)} sold`, value: moneyCell(r.value) }),
        side: [{ label: "By group, UGX", lines: groups.slice(0, 6).map(([g, e]) => ({ key: g, label: g, value: figure(e.v) })) }],
        note: "Counts lines that were sent, at their line price before a bill discount. A voided line is not a sale; it is on the voids report.",
        empty: "Nothing was sold in this period.",
      };
    },
  },
  {
    key: "sales-by-hour",
    drawing: "shared layout",
    title: "Sales by hour",
    line: "When we are busy",
    view: (a) => {
      const total = cents(a.totals.value);
      const busiest = [...a.rows].sort((x, y) => (cents(y.value) > cents(x.value) ? 1 : -1));
      return {
        tiles: [
          { key: "sales", label: "Sent, UGX", value: figure(total), line: "lines sent, before bill discounts" },
          { key: "qty", label: "Items sold", value: intCell(a.totals.quantity), line: "lines sent, not voided" },
          { key: "busiest", label: "Busiest hour", value: busiest[0] ? String(busiest[0].hour) : "—", line: busiest[0] ? `UGX ${moneyCell(busiest[0].value)}` : "no sales" },
          { key: "hours", label: "Hours with a sale", value: String(a.rows.length), line: "in this period" },
        ],
        columns: [
          { key: "hour", label: "Hour", span: 4, strong: true, cell: (r) => hourRange(r.hour) },
          { key: "qty", label: "Items sold", span: 3, align: "end", cell: (r) => intCell(r.quantity) },
          { key: "value", label: "UGX", span: 3, align: "end", cell: (r) => moneyCell(r.value) },
          { key: "share", label: "Share", span: 2, align: "end", cell: (r) => `${percent(cents(r.value), total) ?? 0}%` },
        ],
        // The answer's window says where the business day starts; hours before it come after midnight.
        rows: [...a.rows].sort((x, y) => {
          const start = new Date(a.window.start).getUTCHours() + 3;
          const h = (r: ReportRow) => { const v = Number(String(r.hour ?? "0").slice(0, 2)); return (v - start + 48) % 24; };
          return h(x) - h(y);
        }),
        phone: (r) => ({ title: hourRange(r.hour), line: `${intCell(r.quantity)} items`, value: moneyCell(r.value) }),
        // T14 (T12 D18): not the table again in another order — the quietest hour with a sale, beside the busiest tile.
        // T14 (review round 1): no side panel; any order of these hours repeats the table.
        side: [],
        note: "Each line counts in the hour it was sent, Kampala time.",
        empty: "Nothing was sent in this period.",
      };
    },
  },
  {
    key: "sales-by-waiter",
    drawing: "shared layout",
    title: "Sales by waiter",
    line: "Who sold what; tables and the usual bill",
    view: (a) => ({
      tiles: [
        { key: "value", label: "Paid, UGX", value: moneyCell(a.totals.value), line: plural(n(a.totals.bills), "bill") },
        // J1 (RF S3): what went back, and what was kept, beside what was paid.
        { key: "refunded", label: "Given back, UGX", value: moneyCell(a.totals.refunded ?? 0), line: `kept ${moneyCell(a.totals.net ?? a.totals.value)}` },
        { key: "people", label: "Waiters", value: String(a.rows.length), line: "with a paid bill" },
        { key: "avg", label: "Usual bill, UGX", value: n(a.totals.bills) ? figure(cents(a.totals.value) / BigInt(n(a.totals.bills))) : "—", line: "average" },
      ],
      columns: [
        { key: "waiter", label: "Waiter", span: 2, strong: true, cell: (r) => String(r.waiter ?? "Someone") },
        { key: "bills", label: "Bills", span: 1, align: "end", cell: (r) => intCell(r.bills) },
        { key: "tables", label: "Tables", span: 1, align: "end", cell: (r) => intCell(r.tables) },
        { key: "value", label: "Paid, UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
        { key: "refunded", label: "Given back", span: 2, align: "end", cell: (r) => moneyCell(r.refunded ?? 0) },
        { key: "net", label: "Kept, UGX", span: 2, align: "end", cell: (r) => moneyCell(r.net ?? r.value) },
        { key: "avg", label: "Usual bill", span: 2, align: "end", cell: (r) => moneyCell(r.averageBill) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: String(r.waiter ?? "Someone"), line: `${plural(n(r.bills), "bill")} · given back ${moneyCell(r.refunded ?? 0)} · kept ${moneyCell(r.net ?? r.value)}`, value: moneyCell(r.value) }),
      // T14 (review round 1): no side panel; it repeated a column of the table.
      side: [],
      note: "Paid bills, counted to the waiter who opened them. A waiter sees their own figures on Me.",
      empty: "No bill was paid in this period.",
    }),
  },
  {
    key: "payments-by-method",
    drawing: "shared layout",
    title: "Payments by method",
    line: "Cash, mobile money, card; pending and failed",
    view: (a) => {
      const pending = a.rows.filter((r) => r.status === "PENDING");
      const failed = a.rows.filter((r) => r.status === "FAILED");
      return {
        tiles: [
          { key: "paid", label: "Paid, UGX", value: moneyCell(a.totals.completed), line: plural(a.rows.filter((r) => r.status === "COMPLETED").reduce((k, r) => k + n(r.count), 0), "payment") },
          { key: "pending", label: "Pending, UGX", value: figure(sumCents(pending, "value")), line: plural(pending.reduce((k, r) => k + n(r.count), 0), "payment") },
          { key: "failed", label: "Failed, UGX", value: figure(sumCents(failed, "value")), line: plural(failed.reduce((k, r) => k + n(r.count), 0), "payment") },
        ],
        columns: [
          { key: "method", label: "Method", span: 4, strong: true, cell: (r) => word("method", r.method) },
          { key: "status", label: "State", span: 3, cell: (r) => word("payStatus", r.status) },
          { key: "count", label: "Payments", span: 2, align: "end", cell: (r) => intCell(r.count) },
          { key: "value", label: "UGX", span: 3, align: "end", cell: (r) => moneyCell(r.value) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: word("method", r.method), line: `${word("payStatus", r.status)} · ${plural(n(r.count), "payment")}`, value: moneyCell(r.value) }),
        side: [],
        note: "A pending mobile-money payment is a loose end at day close until its reference is entered or its method changed.",
        empty: "No payment was taken in this period.",
      };
    },
  },
  {
    key: "voids",
    drawing: "Report-Voids",
    title: "Voids",
    line: "What was voided, by whom, why, made or not",
    view: (a, l) => {
      const made = a.rows.filter((r) => r.made === "yes");
      const notMade = a.rows.filter((r) => r.made === "no");
      return {
        tiles: [
          { key: "voided", label: "Voided, UGX", value: moneyCell(a.totals.value), line: plural(n(a.totals.lines), "line") },
          { key: "made", label: "Made, so waste, UGX", value: figure(sumCents(made, "value")), line: plural(made.length, "line") },
          { key: "back", label: "Not made, UGX", value: figure(sumCents(notMade, "value")), line: plural(notMade.length, "line") },
        ],
        columns: [
          { key: "item", label: "Item", span: 3, strong: true, cell: (r) => `${r.item ?? ""}${n(r.quantity) > 1 ? ` × ${r.quantity}` : ""}` },
          { key: "at", label: "When", span: 1, cell: (r) => when(r.at, l.multiDay) },
          { key: "by", label: "Voided by", span: 2, cell: (r) => l.staff(r.byUserId) },
          { key: "made", label: "Was it made?", span: 2, cell: (r) => word("made", r.made) },
          { key: "why", label: "Why", span: 2, cell: (r) => `${word("voidReason", r.reason)}${r.note ? ` · ${r.note}` : ""}` },
          { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: String(r.item ?? ""), line: `${word("made", r.made)} · ${word("voidReason", r.reason)} · ${l.staff(r.byUserId)}`, value: moneyCell(r.value) }),
        side: [
          { label: "By who voided", lines: groupSum(a.rows, (r) => l.staff(r.byUserId), (r) => cents(r.value)).map(([k, e]) => ({ key: k, label: k, value: `${e.k} · UGX ${figure(e.v)}` })), quiet: "No voids." },
          { label: "By reason", lines: groupSum(a.rows, (r) => word("voidReason", r.reason), (r) => cents(r.value)).map(([k, e]) => ({ key: k, label: k, value: `${e.k} · UGX ${figure(e.v)}` })), quiet: "No voids." },
        ],
        note: "A line that was made and then voided is waste; one that was not made goes back to stock.",
        empty: "Nothing was voided in this period.",
      };
    },
  },
  {
    key: "discounts",
    drawing: "shared layout",
    title: "Discounts and on the house",
    line: "Who gave what away, and why",
    view: (a, l) => {
      const given = a.rows.filter((r) => r.status !== "REJECTED" && r.status !== "PENDING");
      return {
        tiles: [
          { key: "given", label: "Given away, UGX", value: figure(sumCents(given, "value")), line: plural(given.length, "entry", "entries") },
          { key: "comp", label: "On the house, UGX", value: figure(sumCents(a.rows.filter((r) => r.type === "ON_THE_HOUSE"), "value")), line: "free to the guest" },
          { key: "meal", label: "Staff meals on a bill, UGX", value: figure(sumCents(a.rows.filter((r) => r.type === "STAFF_MEAL_GIVEN"), "value")), line: "never a discount" },
          { key: "waiting", label: "Waiting", value: String(a.rows.filter((r) => r.status === "PENDING").length), line: "for an approval" },
        ],
        columns: [
          { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
          { key: "type", label: "What", span: 2, strong: true, cell: (r) => word("discountType", r.type) },
          { key: "why", label: "Why", span: 3, cell: (r) => String(r.reason ?? "—") },
          { key: "by", label: "Given by", span: 2, cell: (r) => l.staff(r.byUserId) },
          { key: "status", label: "State", span: 1, cell: (r) => word("discountStatus", r.status) },
          { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: word("discountType", r.type), line: `${r.reason ?? "No reason"} · ${l.staff(r.byUserId)}`, value: moneyCell(r.value) }),
        side: [{ label: "By who gave it", lines: groupSum(given, (r) => l.staff(r.byUserId), (r) => cents(r.value)).map(([k, e]) => ({ key: k, label: k, value: `${e.k} · UGX ${figure(e.v)}` })), quiet: "Nothing given away." }],
        note: "On the house and staff meals are their own actions, never a discount, so each shows apart.",
        empty: "Nothing was given away in this period.",
      };
    },
  },
  {
    key: "refunds",
    drawing: "shared layout",
    title: "Refunds",
    line: "Money that went back",
    view: (a, l) => ({
      tiles: [
        { key: "back", label: "Refunded, UGX", value: moneyCell(a.totals.refunded), line: plural(a.rows.length, "refund") },
        { key: "waiting", label: "Waiting", value: String(a.rows.filter((r) => r.status === "PENDING").length), line: "for an approval" },
      ],
      columns: [
        { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
        { key: "why", label: "Why", span: 4, strong: true, cell: (r) => String(r.reason ?? "—") },
        { key: "by", label: "Asked by", span: 2, cell: (r) => l.staff(r.byUserId) },
        { key: "ok", label: "Approved by", span: 2, cell: (r) => (r.approvedById ? l.staff(r.approvedById) : "—") },
        { key: "amount", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.amount) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: String(r.reason ?? "Refund"), line: `${word("refundStatus", r.status)} · ${l.staff(r.byUserId)}`, value: moneyCell(r.amount) }),
      side: [{ label: "By state", lines: groupSum(a.rows, (r) => word("refundStatus", r.status), (r) => cents(r.amount)).map(([k, e]) => ({ key: k, label: k, value: `${e.k} · UGX ${figure(e.v)}` })), quiet: "No refunds." }],
      note: "Every refund in the period: what it was for, who asked, who approved it and the money that went back.",
      empty: "No money went back in this period.",
    }),
  },
  {
    key: "exceptions",
    drawing: "shared layout",
    title: "Exceptions",
    line: "Price changes, open items, no-sale openings, walk-outs",
    view: (a, l) => ({
      tiles: [
        { key: "all", label: "Exceptions", value: String(a.rows.length), line: "each with a name" },
        { key: "walk", label: "Walk-outs", value: String(a.rows.filter((r) => r.what === "ORDER_WALKED_OUT").length), line: "bills left unpaid" },
        { key: "price", label: "Prices changed", value: String(a.rows.filter((r) => r.what === "LINE_PRICE_CHANGED").length), line: "with a supervisor's PIN" },
        { key: "drawer", label: "Drawer, no sale", value: String(a.rows.filter((r) => r.what === "DRAWER_OPENED_NO_SALE").length), line: "openings" },
      ],
      columns: [
        { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
        { key: "what", label: "What", span: 3, strong: true, cell: (r) => word("exception", r.what) },
        { key: "who", label: "Who", span: 2, cell: (r) => String(r.who ?? "Someone") },
        { key: "why", label: "Why", span: 3, cell: (r) => String(r.why ?? "—") },
        { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: word("exception", r.what), line: `${r.who ?? "Someone"}${r.why ? ` · ${r.why}` : ""}`, value: moneyCell(r.value) }),
      side: [{ label: "By kind", lines: groupSum(a.rows, (r) => word("exception", r.what), () => 0n).map(([k, e]) => ({ key: k, label: k, value: String(e.k) })), quiet: "Nothing out of the ordinary." }],
      note: "Everything out of the ordinary in the period, with who did it and why.",
      empty: "Nothing out of the ordinary in this period.",
    }),
  },
  {
    key: "approvals",
    drawing: "shared layout",
    title: "Approvals log",
    line: "Who asked, who answered, how long it took",
    view: (a, l) => {
      const answered = a.rows.filter((r) => r.waitSeconds !== null && r.waitSeconds !== undefined);
      const usual = answered.length ? Math.round(answered.reduce((s, r) => s + n(r.waitSeconds), 0) / answered.length / 60) : null;
      return {
        tiles: [
          { key: "asked", label: "Requests", value: String(a.rows.length), line: "asked" },
          { key: "usual", label: "Usual wait", value: usual === null ? "—" : `${usual} min`, line: "until answered" },
          { key: "climbed", label: "Climbed", value: String(a.rows.filter((r) => r.climbed === true || r.climbed === "true").length), line: "to a manager" },
          { key: "open", label: "Waiting", value: String(a.rows.filter((r) => r.status === "PENDING").length), line: "not answered" },
        ],
        columns: [
          { key: "at", label: "Asked", span: 2, cell: (r) => when(r.askedAt, l.multiDay) },
          { key: "kind", label: "What", span: 2, strong: true, cell: (r) => word("approvalKind", r.kind) },
          { key: "asked", label: "Asked by", span: 2, cell: (r) => String(r.askedBy ?? "Someone") },
          { key: "status", label: "Answer", span: 2, cell: (r) => word("approvalStatus", r.status) },
          { key: "answered", label: "Answered by", span: 2, cell: (r) => String(r.answeredBy ?? "—") },
          { key: "wait", label: "Took", span: 2, align: "end", cell: (r) => (r.waitSeconds === null || r.waitSeconds === undefined ? "—" : minutes(n(r.waitSeconds) / 60)) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: word("approvalKind", r.kind), line: `${r.askedBy ?? "Someone"} · ${word("approvalStatus", r.status)}${r.answeredBy ? ` by ${r.answeredBy}` : ""}`, value: r.waitSeconds === null || r.waitSeconds === undefined ? "—" : minutes(n(r.waitSeconds) / 60) }),
        side: [{ label: "By what was asked", lines: groupSum(a.rows, (r) => word("approvalKind", r.kind), () => 0n).map(([k, e]) => ({ key: k, label: k, value: String(e.k) })), quiet: "No requests." }],
        note: "A request climbs to a manager when nobody answers it in the venue's wait.",
        empty: "Nobody asked for an approval in this period.",
      };
    },
  },
  {
    key: "ticket-times",
    drawing: "Report-Ticket-Times",
    title: "Ticket times",
    line: "How long food and drinks take; how many late",
    view: (a) => {
      const tickets = n(a.totals.tickets);
      const late = a.rows.reduce((k, r) => k + n(r.late), 0);
      const usual = tickets ? Math.round(a.rows.reduce((s, r) => s + n(r.averageMinutes) * n(r.tickets), 0) / tickets) : null;
      const byStation = new Map<string, { t: number; m: number; late: number }>();
      for (const r of a.rows) {
        const k = word("station", r.station);
        const e = byStation.get(k) ?? { t: 0, m: 0, late: 0 };
        byStation.set(k, { t: e.t + n(r.tickets), m: e.m + n(r.averageMinutes) * n(r.tickets), late: e.late + n(r.late) });
      }
      return {
        tiles: [
          { key: "tickets", label: "Tickets", value: tickets.toLocaleString("en-GB"), line: "all stations" },
          { key: "usual", label: "Usual, sent to ready", value: usual === null ? "—" : `${usual} min`, line: "all stations" },
          { key: "late", label: "Late", value: String(late), line: "over 15 minutes" },
        ],
        columns: [
          { key: "station", label: "Station", span: 3, strong: true, cell: (r) => word("station", r.station) },
          { key: "hour", label: "Hour", span: 3, cell: (r) => hourRange(r.hour) },
          { key: "tickets", label: "Tickets", span: 2, align: "end", cell: (r) => intCell(r.tickets) },
          { key: "usual", label: "Usual time", span: 2, align: "end", cell: (r) => minutes(r.averageMinutes) },
          { key: "late", label: "Late", span: 2, align: "end", cell: (r) => intCell(r.late) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: `${word("station", r.station)} · ${hourRange(r.hour)}`, line: `${plural(n(r.tickets), "ticket")} · ${n(r.late)} late`, value: minutes(r.averageMinutes) }),
        side: [{ label: "By station, sent to ready", lines: [...byStation.entries()].map(([k, e]) => ({ key: k, label: k, value: `${e.t ? Math.round(e.m / e.t) : 0} min · ${e.late} late` })), quiet: "No tickets." }],
        note: "Late means more than 15 minutes from sent to ready.",
        empty: "No ticket was sent in this period.",
      };
    },
  },
  {
    key: "sold-out",
    drawing: "shared layout",
    title: "Sold-out log",
    line: "What ran out, from when to when",
    view: (a, l) => ({
      tiles: [
        { key: "times", label: "Ran out", value: String(n(a.totals.times)), line: "times" },
        { key: "items", label: "Items", value: String(new Set(a.rows.map((r) => r.item)).size), line: "that ran out" },
        { key: "back", label: "Still out", value: String(a.rows.filter((r) => !r.to).length), line: "at the end" },
      ],
      columns: [
        { key: "item", label: "Item", span: 4, strong: true, cell: (r) => String(r.item ?? "") },
        { key: "from", label: "From", span: 2, cell: (r) => when(r.from, l.multiDay) },
        { key: "to", label: "To", span: 2, cell: (r) => (r.to ? when(r.to, l.multiDay) : "Still out") },
        { key: "lost", label: "Sales it probably cost, estimate", span: 4, align: "end", cell: (r) => (r.salesProbablyLost === null || r.salesProbablyLost === undefined ? "No estimate yet" : `about ${moneyCell(r.salesProbablyLost)}`) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: String(r.item ?? ""), line: `${when(r.from, l.multiDay)} to ${r.to ? when(r.to, l.multiDay) : "still out"}`, value: r.salesProbablyLost === null || r.salesProbablyLost === undefined ? "No estimate" : `about ${moneyCell(r.salesProbablyLost)}` }),
      side: [{ label: "Most often out", lines: groupSum(a.rows, (r) => String(r.item ?? ""), () => 0n).slice(0, 5).map(([k, e]) => ({ key: k, label: k, value: plural(e.k, "time") })), quiet: "Nothing ran out." }],
      note: "When each dish ran out and when it came back on.",
      empty: "Nothing ran out in this period.",
    }),
  },
  {
    key: "stock-on-hand",
    drawing: "Report-Stock-On-Hand",
    title: "Stock on hand",
    line: "What is in each store and what it is worth",
    view: (a, l) => {
      const byStore = groupSum(a.rows, (r) => String(r.store ?? "Store"), (r) => cents(r.value));
      const rows = a.rows.filter((r) => n(r.onHand) !== 0);
      const sorted = [...rows].sort((x, y) => (cents(y.value) > cents(x.value) ? 1 : -1));
      return {
        tiles: [
          { key: "all", label: "Worth, all stores, UGX", value: moneyCell(a.totals.value), line: plural(rows.length, "item") },
          ...byStore.slice(0, 3).map(([k, e]) => ({ key: k, label: `${k}, UGX`, value: figure(e.v), line: plural(a.rows.filter((r) => r.store === k && n(r.onHand) !== 0).length, "item") })),
        ],
        columns: [
          { key: "item", label: "Item", span: 4, strong: true, cell: (r) => String(r.item ?? "") },
          { key: "store", label: "Store", span: 3, cell: (r) => String(r.store ?? "") },
          { key: "on", label: "On hand", span: 3, align: "end", cell: (r) => amount(r.onHand, l.itemByName(r.item)) },
          { key: "value", label: "Worth, UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
        ],
        rows: sorted,
        phone: (r) => ({ title: String(r.item ?? ""), line: `${r.store ?? ""} · ${amount(r.onHand, l.itemByName(r.item))}`, value: moneyCell(r.value) }),
        side: [{ label: "Below zero", lines: a.rows.filter((r) => n(r.onHand) < 0).slice(0, 6).map((r) => ({ key: `${r.store}-${r.item}`, label: `${r.item} · ${r.store}`, value: amount(r.onHand, l.itemByName(r.item)) })), quiet: "Nothing reads below zero." }],
        note: "On hand is now, at the average cost of what is in the store. Items with no cost yet are worth nothing here until the accountant sets one.",
        empty: "No store holds any stock yet.",
      };
    },
  },
  {
    key: "to-buy",
    drawing: "shared layout",
    now: true,
    title: "Low stock and to buy",
    line: "What to order now",
    view: (a, l) => ({
      tiles: [
        { key: "lines", label: "Below minimum", value: String(n(a.totals.lines)), line: "items" },
        { key: "stores", label: "Stores", value: String(new Set(a.rows.map((r) => r.store)).size), line: "with an item below" },
      ],
      columns: [
        { key: "item", label: "Item", span: 3, strong: true, cell: (r) => String(r.item ?? "") },
        { key: "store", label: "Store", span: 3, cell: (r) => String(r.store ?? "") },
        { key: "on", label: "On hand", span: 2, align: "end", cell: (r) => amount(r.onHand, l.itemByName(r.item)) },
        { key: "min", label: "Minimum", span: 2, align: "end", cell: (r) => amount(r.minimum, l.itemByName(r.item)) },
        { key: "need", label: "To fill", span: 2, align: "end", cell: (r) => amount(r.need, l.itemByName(r.item)) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: String(r.item ?? ""), line: `${r.store ?? ""} · ${amount(r.onHand, l.itemByName(r.item))} of ${amount(r.minimum, l.itemByName(r.item))}`, value: amount(r.need, l.itemByName(r.item)) }),
      side: [{ label: "To fill, by store", lines: groupSum(a.rows, (r) => String(r.store ?? ""), () => 0n).map(([k, e]) => ({ key: k, label: k, value: plural(e.k, "item") })), quiet: "Nothing is below its minimum." }],
      note: "On hand is as at now.",
      empty: "Nothing is below its minimum.",
    }),
  },
  {
    key: "stock-movements",
    drawing: "shared layout",
    title: "Stock movements",
    line: "Everything in and out for one item",
    needsItem: true,
    view: (a, l) => {
      const ins = a.rows.filter((r) => n(r.amount) > 0);
      const outs = a.rows.filter((r) => n(r.amount) < 0);
      const item = l.itemByName(a.rows[0]?.item);
      return {
        tiles: [
          { key: "in", label: "In", value: amount(ins.reduce((s, r) => s + n(r.amount), 0), item), line: plural(ins.length, "movement") },
          { key: "out", label: "Out", value: amount(Math.abs(outs.reduce((s, r) => s + n(r.amount), 0)), item), line: plural(outs.length, "movement") },
        ],
        columns: [
          { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
          { key: "type", label: "What", span: 3, strong: true, cell: (r) => word("moveType", r.type) },
          { key: "why", label: "Why", span: 3, cell: (r) => (r.reason ? word("stockReason", r.reason) : String(r.note ?? "—")) },
          { key: "amount", label: "How much", span: 2, align: "end", cell: (r) => signedAmount(r.amount, l.itemByName(r.item)) },
          { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => moneyCell(r.value) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: word("moveType", r.type), line: `${when(r.at, l.multiDay)} · ${l.staff(r.byUserId)}`, value: signedAmount(r.amount, l.itemByName(r.item)) }),
        // T14 (T12 D18): how much each kind of movement came to, not "1 movement" on every line.
        side: [{
          label: "By what happened",
          lines: [...a.rows.reduce((m, r) => m.set(word("moveType", r.type), (m.get(word("moveType", r.type)) ?? 0) + n(r.amount)), new Map<string, number>()).entries()].map(([k, v]) => ({ key: k, label: k, value: signedAmount(v, item) })),
          quiet: "Nothing moved.",
        }],
        note: "Every movement of the item in every store, from the stock book.",
        empty: "This item did not move in this period.",
      };
    },
  },
  {
    key: "requests",
    drawing: "shared layout",
    title: "Requests",
    line: "Asked, issued, received, short; how long each took",
    view: (a, l) => {
      const short = a.rows.filter((r) => cents(r.shortValue) > 0n);
      const issued = a.rows.filter((r) => r.minutesToIssue !== null && r.minutesToIssue !== undefined);
      return {
        tiles: [
          { key: "asked", label: "Requests", value: String(a.rows.length), line: "asked" },
          { key: "issue", label: "Usual time to issue", value: issued.length ? `${Math.round(issued.reduce((s, r) => s + n(r.minutesToIssue), 0) / issued.length)} min` : "—", line: "asked to issued" },
          { key: "short", label: "Arrived short, UGX", value: figure(sumCents(short, "shortValue")), line: plural(short.length, "request") },
        ],
        columns: [
          { key: "at", label: "Asked", span: 2, cell: (r) => when(r.askedAt, l.multiDay) },
          { key: "route", label: "From and to", span: 4, strong: true, cell: (r) => `${l.store(r.fromStoreId)} to ${l.store(r.toStoreId)}` },
          { key: "status", label: "State", span: 2, cell: (r) => word("requestStatus", r.status) },
          { key: "issue", label: "To issue", span: 1, align: "end", cell: (r) => minutes(r.minutesToIssue) },
          { key: "recv", label: "To receive", span: 1, align: "end", cell: (r) => minutes(r.minutesToReceive) },
          { key: "short", label: "Short, UGX", span: 2, align: "end", cell: (r) => (cents(r.shortValue) > 0n ? moneyCell(r.shortValue) : "—") },
        ],
        rows: a.rows,
        phone: (r) => ({ title: `${l.store(r.fromStoreId)} to ${l.store(r.toStoreId)}`, line: `${word("requestStatus", r.status)} · ${plural(n(r.lines), "line")}`, value: cents(r.shortValue) > 0n ? `${moneyCell(r.shortValue)} short` : word("requestStatus", r.status) }),
        side: [{ label: "By state", lines: groupSum(a.rows, (r) => word("requestStatus", r.status), () => 0n).map(([k, e]) => ({ key: k, label: k, value: String(e.k) })), quiet: "No requests." }],
        note: "A request received short keeps the gap against the trip; the manager sees it on Today.",
        empty: "No store request was made in this period.",
      };
    },
  },
  {
    key: "waste",
    drawing: "Manager-Waste-Report",
    title: "Waste by reason",
    line: "What we threw away, why, and what it cost",
    view: (a, l) => ({
      tiles: (() => {
        // J1 (RF S18): stock lost between stores is waste too, and is named apart.
        const lost = a.rows.filter((r) => r.reason === "TRANSIT_LOSS");
        const lostSum = lost.reduce((s, r) => s + abs(cents(r.value)), 0n);
        return [
          { key: "waste", label: "Thrown away, UGX", value: figure(abs(cents(a.totals.value))), line: plural(a.rows.length, "entry", "entries") },
          { key: "lost", label: "Lost between stores, UGX", value: figure(lostSum), line: lost.length ? plural(lost.length, "delivery", "deliveries") + " short" : "none short" },
        ];
      })(),
      columns: [
        { key: "item", label: "Thrown away, biggest first", span: 3, strong: true, cell: (r) => String(r.item ?? "") },
        { key: "why", label: "Why", span: 2, cell: (r) => (r.reason ? word("stockReason", r.reason) : word("moveType", r.type)) },
        { key: "amount", label: "How much", span: 2, align: "end", cell: (r) => wasteAmount(r, l) },
        { key: "value", label: "Cost, UGX", span: 2, align: "end", cell: (r) => figure(abs(cents(r.value))) },
        { key: "who", label: "Who", span: 2, cell: (r) => l.staff(r.byUserId) },
        { key: "at", label: "When", span: 1, cell: (r) => when(r.at, l.multiDay) },
      ],
      rows: [...a.rows].sort((x, y) => (abs(cents(y.value)) > abs(cents(x.value)) ? 1 : -1)),
      phone: (r) => ({ title: String(r.item ?? ""), line: `${wasteAmount(r, l)} · ${r.reason ? word("stockReason", r.reason) : word("moveType", r.type)} · ${when(r.at, l.multiDay)}`, value: figure(abs(cents(r.value))) }),
      side: [{ label: "By reason", lines: groupSum(a.rows, (r) => (r.reason ? word("stockReason", r.reason) : word("moveType", r.type)), (r) => abs(cents(r.value))).map(([k, e]) => ({ key: k, label: k, value: ugxLine(e.v) })), quiet: "Nothing thrown away." }],
      note: "Cost is what the wasted stock cost the venue.",
      empty: "Nothing was thrown away in this period.",
    }),
  },
  {
    key: "staff-meals",
    drawing: "shared layout",
    title: "Staff meals",
    line: "What staff ate and its cost",
    view: (a, l) => ({
      tiles: [
        { key: "value", label: "Staff meals, UGX", value: figure(abs(cents(a.totals.value))), line: plural(a.rows.length, "entry", "entries") },
        { key: "people", label: "People", value: String(new Set(a.rows.map((r) => r.byUserId)).size), line: "who entered one" },
      ],
      columns: [
        { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
        { key: "item", label: "Item", span: 4, strong: true, cell: (r) => String(r.item ?? "") },
        { key: "amount", label: "How much", span: 2, align: "end", cell: (r) => wasteAmount(r, l) },
        { key: "who", label: "Entered by", span: 2, cell: (r) => l.staff(r.byUserId) },
        { key: "value", label: "Cost, UGX", span: 2, align: "end", cell: (r) => figure(abs(cents(r.value))) },
      ],
      rows: a.rows,
      phone: (r) => ({ title: String(r.item ?? ""), line: `${l.staff(r.byUserId)} · ${when(r.at, l.multiDay)}`, value: figure(abs(cents(r.value))) }),
      side: [{ label: "By who entered it", lines: groupSum(a.rows, (r) => l.staff(r.byUserId), (r) => abs(cents(r.value))).map(([k, e]) => ({ key: k, label: k, value: ugxLine(e.v) })), quiet: "No staff meals." }],
      note: "A staff meal is never waste and never a discount; it is counted here apart.",
      empty: "No staff meal was entered in this period.",
    }),
  },
  {
    key: "count-differences",
    drawing: "Report-Count-Differences",
    title: "Count differences",
    line: "What the count found against the books",
    view: (a, l) => {
      const short = a.rows.filter((r) => cents(r.value) < 0n);
      const over = a.rows.filter((r) => cents(r.value) > 0n);
      const noted = a.rows.filter((r) => r.managerNote);
      return {
        tiles: [
          { key: "lines", label: "Lines", value: String(a.rows.length), line: "with a difference" },
          { key: "short", label: "Short, UGX", value: figure(sumCents(short, "value")), line: plural(short.length, "item") },
          { key: "over", label: "Over, UGX", value: signed(sumCents(over, "value")), line: plural(over.length, "item") },
          { key: "noted", label: "With a note", value: plural(noted.length, "item"), line: "over the limit" },
        ],
        columns: [
          { key: "item", label: "Item", span: 2, strong: true, cell: (r) => l.itemById(r.inventoryItemId)?.name ?? "Item" },
          { key: "store", label: "Store", span: 2, cell: (r) => l.store(r.storeId) },
          { key: "book", label: "Books said", span: 1, align: "end", cell: (r) => amount(r.book, l.itemById(r.inventoryItemId)) },
          { key: "counted", label: "Counted", span: 1, align: "end", cell: (r) => amount(r.counted, l.itemById(r.inventoryItemId)) },
          { key: "diff", label: "Difference", span: 2, align: "end", cell: (r) => signedAmount(r.difference, l.itemById(r.inventoryItemId)) },
          { key: "value", label: "UGX", span: 1, align: "end", cell: (r) => signed(cents(r.value)) },
          { key: "note", label: "Manager's note", span: 3, cell: (r) => String(r.managerNote ?? "") },
        ],
        rows: a.rows,
        phone: (r) => ({ title: l.itemById(r.inventoryItemId)?.name ?? "Item", line: `${l.store(r.storeId)} · ${signedAmount(r.difference, l.itemById(r.inventoryItemId))}${r.managerNote ? ` · ${r.managerNote}` : ""}`, value: signed(cents(r.value)) }),
        side: [{ label: "The limit", lines: [{ key: "item", label: "An item", value: l.countLimit }, { key: "above", label: "Above it", value: "the manager writes a note" }] }],
        note: "Each line is compared with the books at the minute it was counted, so selling during a count does not show as a difference.",
        empty: "No count found a difference in this period.",
      };
    },
  },
  {
    key: "used-against-sold",
    drawing: "shared layout",
    title: "Used against sold",
    line: "What the recipes say against what left the store",
    view: (a, l) => {
      const gaps = a.rows.filter((r) => n(r.gap) !== 0);
      return {
        tiles: [
          { key: "items", label: "Items", value: String(n(a.totals.items)), line: "used by a recipe" },
          { key: "gaps", label: "With a gap", value: String(gaps.length), line: "more left than sold" },
        ],
        columns: [
          { key: "item", label: "Item", span: 3, strong: true, cell: (r) => String(r.item ?? "") },
          { key: "say", label: "Recipes say", span: 3, align: "end", cell: (r) => amount(r.recipesSay, l.itemByName(r.item)) },
          { key: "left", label: "Left the store", span: 3, align: "end", cell: (r) => amount(r.leftTheStore, l.itemByName(r.item)) },
          { key: "gap", label: "Gap", span: 3, align: "end", cell: (r) => signedAmount(r.gap, l.itemByName(r.item)) },
        ],
        rows: [...a.rows].sort((x, y) => Math.abs(n(y.gap)) - Math.abs(n(x.gap))),
        phone: (r) => ({ title: String(r.item ?? ""), line: `Recipes ${amount(r.recipesSay, l.itemByName(r.item))} · left ${amount(r.leftTheStore, l.itemByName(r.item))}`, value: signedAmount(r.gap, l.itemByName(r.item)) }),
        side: [{ label: "Biggest gaps", lines: [...gaps].sort((x, y) => Math.abs(n(y.gap)) - Math.abs(n(x.gap))).slice(0, 5).map((r) => ({ key: String(r.item), label: String(r.item ?? ""), value: signedAmount(r.gap, l.itemByName(r.item)) })), quiet: "No gaps." }],
        note: "Left the store counts every way stock went out, moves between stores apart.",
        empty: "No recipe used stock in this period.",
      };
    },
  },
  {
    key: "cost-and-margin",
    drawing: "Report-Cost-Margin",
    title: "Cost and margin",
    line: "Cost, price and margin per item; items with no cost",
    view: (a) => {
      const costed = a.rows.filter((r) => !r.noCost && r.noCost !== "true");
      const priced = costed.reduce((s, r) => s + cents(r.price), 0n);
      const left = costed.reduce((s, r) => s + cents(r.margin), 0n);
      const low = costed.filter((r) => n(r.marginPercent) < 30);
      return {
        tiles: [
          { key: "with", label: "Items with a cost", value: `${costed.length} of ${a.rows.length}`, line: "dishes and servings" },
          { key: "usual", label: "Usual margin", value: priced ? `${percent(left, priced) ?? 0}%` : "—", line: "food and drink" },
          { key: "none", label: "No cost yet", value: plural(a.rows.length - costed.length, "item"), line: "no margin shown" },
          { key: "low", label: "Margin under 30%", value: plural(low.length, "item"), line: "worth a look" },
        ],
        columns: [
          { key: "item", label: "Item", span: 4, strong: true, cell: (r) => `${r.item ?? ""}${r.serving ? `, ${r.serving}` : ""}` },
          { key: "price", label: "Sells for, UGX", span: 2, align: "end", cell: (r) => moneyCell(r.price) },
          { key: "cost", label: "Costs, UGX", span: 2, align: "end", cell: (r) => (r.cost === null || r.noCost === true || r.noCost === "true" ? "No cost yet" : moneyCell(r.cost)) },
          { key: "margin", label: "Left over, UGX", span: 2, align: "end", cell: (r) => (r.margin === null ? "—" : moneyCell(r.margin)) },
          { key: "pct", label: "Margin", span: 2, align: "end", cell: (r) => (r.marginPercent === null ? "—" : `${Math.round(n(r.marginPercent))}%`) },
        ],
        rows: [...a.rows].sort((x, y) => n(x.marginPercent ?? 999) - n(y.marginPercent ?? 999)),
        phone: (r) => ({ title: `${r.item ?? ""}${r.serving ? `, ${r.serving}` : ""}`, line: r.cost === null ? `Sells for ${moneyCell(r.price)} · no cost yet` : `Sells for ${moneyCell(r.price)} · costs ${moneyCell(r.cost)}`, value: r.marginPercent === null ? "—" : `${Math.round(n(r.marginPercent))}%` }),
        side: [{ label: "Lowest margins", lines: low.slice(0, 5).map((r) => ({ key: `${r.item}-${r.serving}`, label: `${r.item ?? ""}${r.serving ? `, ${r.serving}` : ""}`, value: `${Math.round(n(r.marginPercent))}%` })), quiet: "No margin under 30%." }],
        note: "Cost comes from what was paid on deliveries, averaged over what is in the store, as of now. An item with no cost shows no margin anywhere until the accountant sets one.",
        empty: "No item is sold by recipe or as bought yet.",
      };
    },
  },
  {
    key: "purchases",
    drawing: "shared layout",
    title: "Purchases",
    line: "What was bought, from whom, price changes",
    view: (a, l) => {
      const changed = a.rows.filter((r) => r.costChanged === true || r.costChanged === "true" || r.costChanged === "yes");
      return {
        tiles: [
          { key: "value", label: "Bought, UGX", value: figure(a.rows.reduce((t, r) => t + lineValue(r), 0n)), line: plural(a.rows.length, "line") },
          { key: "suppliers", label: "Suppliers", value: String(new Set(a.rows.map((r) => r.supplier ?? "")).size), line: "delivered" },
          { key: "changed", label: "Price changed", value: plural(changed.length, "line"), line: "above the venue's limit" },
        ],
        columns: [
          { key: "at", label: "When", span: 2, cell: (r) => when(r.at, l.multiDay) },
          { key: "item", label: "Item", span: 3, strong: true, cell: (r) => l.itemById(r.inventoryItemId)?.name ?? "Item" },
          { key: "supplier", label: "From", span: 2, cell: (r) => String(r.supplier ?? "—") },
          { key: "amount", label: "How much", span: 2, align: "end", cell: (r) => amount(r.amount, l.itemById(r.inventoryItemId)) },
          { key: "value", label: "UGX", span: 2, align: "end", cell: (r) => figure(lineValue(r)) },
          { key: "chg", label: "Change", span: 1, align: "end", cell: (r) => (r.costChanged === "yes" && r.changePct !== null && r.changePct !== undefined ? `${Math.round(n(r.changePct))}%` : "—") },
        ],
        rows: a.rows,
        phone: (r) => ({ title: l.itemById(r.inventoryItemId)?.name ?? "Item", line: `${r.supplier ?? "No supplier"} · ${amount(r.amount, l.itemById(r.inventoryItemId))}`, value: figure(lineValue(r)) }),
        side: [{ label: "By supplier, UGX", lines: groupSum(a.rows, (r) => String(r.supplier ?? "No supplier"), lineValue).map(([k, e]) => ({ key: k, label: k, value: figure(e.v) })), quiet: "Nothing was delivered." }],
        note: "From deliveries received. A price change above the venue's limit puts the item on Cost changed for the accountant.",
        empty: "Nothing was delivered in this period.",
      };
    },
  },
  {
    key: "bookings",
    drawing: "shared layout",
    title: "Bookings",
    line: "Seated, no-shows, cancelled, deposits",
    view: (a) => {
      const by = (s: string) => n(a.rows.find((r) => r.status === s)?.bookings ?? 0);
      return {
        tiles: [
          { key: "all", label: "Bookings", value: String(n(a.totals.bookings)), line: "in this period" },
          { key: "seated", label: "Seated", value: String(by("SEATED") + by("COMPLETED")), line: "came and sat" },
          { key: "noshow", label: "No-shows", value: String(by("NO_SHOW")), line: `${by("CANCELLED")} cancelled` },
          { key: "dep", label: "Deposits, UGX", value: moneyCell(a.totals.deposits), line: "taken" },
        ],
        columns: [
          { key: "status", label: "State", span: 6, strong: true, cell: (r) => word("bookingStatus", r.status) },
          { key: "n", label: "Bookings", span: 6, align: "end", cell: (r) => intCell(r.bookings) },
        ],
        rows: a.rows,
        phone: (r) => ({ title: word("bookingStatus", r.status), line: "", value: intCell(r.bookings) }),
        side: [],
        note: "Bookings for the days in the period, by where each stands now.",
        empty: "No booking was made for this period.",
      };
    },
  },
];

/** Drawn routes that name a report differently from its key (SCREENS-2 group 9). */
export const REPORT_ALIASES: Record<string, string> = { "cost-margin": "cost-and-margin" };

export function specOf(key: string): ReportSpec | undefined {
  const k = REPORT_ALIASES[key] ?? key;
  return REPORT_SPECS.find((s) => s.key === k);
}
