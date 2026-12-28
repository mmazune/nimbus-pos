import { useRouter } from "next/router";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Banner, Button, Card, Chip, Row, RowGroup, Sheet, Text } from "@/components/kit";
import { DataTable, SelectInput, SheetLayer, StatRow, TextInput } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import type { Branch } from "@/lib/backoffice/branches";
import { useStaffNames } from "@/lib/backoffice/people";
import {
  PERIODS,
  businessDay,
  downloadReportCsv,
  periodOf,
  periodRange,
  rangeLabel,
  reportPath,
  type PeriodKey,
  type ReportAnswer,
  type ReportCell,
  type ReportListEntry,
} from "@/lib/backoffice/reports";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";
import { useStockItems } from "@/lib/backoffice/stock";
import { clock } from "@/lib/backoffice/time";

import { BackOfficeShell } from "./BackOfficeShell";
import { Empty, Failed, Section, Skeleton } from "./parts";
import { specOf, type Lookups, type View } from "./report-book";

/** Shorter titles for the phone's header band, where a long title would wrap. */
const SHORT: Record<string, string> = {
  "sales-by-item": "Sales by item",
  discounts: "Discounts",
  refunds: "Refunds",
  "stock-movements": "Stock movements",
  "count-differences": "Count differences",
  "payments-by-method": "Payments",
};

export const REPORTS_PATH: Record<BackOfficeRole, string> = {
  manager: "/manager/reports",
  owner: "/owner/reports",
  accountant: "/accounting/reports",
};

type Settings = { businessDayEndsHour?: number | null };
type Store = { id: string; name: string };

/** The report book's list, with the right each report needs (shared by the list and every report). */
export function useReportBook() {
  return useBoQuery<{ reports: ReportListEntry[] }>(["report-book"], "/api/report-book");
}

/**
 * Where a report screen stands: the period (from the URL, defaulting to today's business day by
 * the venue's own hour), the branch (the owner may pick one of theirs), and the one item report 16
 * needs. Changing any of them replaces the URL, so Back and a reload keep the answer.
 */
export function useReportFrame(defaultPeriod: Exclude<PeriodKey, "dates"> = "today") {
  const router = useRouter();
  const s = useBackOffice();
  const settings = useBoQuery<Settings>(["settings"], "/api/settings");
  const today = settings.data ? businessDay(settings.data.businessDayEndsHour ?? 5) : null;
  const q = router.query;
  const fromQ = typeof q.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.from) ? q.from : null;
  const toQ = typeof q.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.to) ? q.to : null;
  const def = today ? periodRange(defaultPeriod, today) : null;
  const from = fromQ ?? def?.from ?? null;
  const to = toQ ?? (fromQ ? fromQ : def?.to ?? null);
  // The chip the person chose wins (on the 1st, "This month" and "Today" are the same days).
  const chosen = typeof q.period === "string" && PERIODS.some((p) => p.key === q.period) ? (q.period as PeriodKey) : null;
  const named = from && to && today ? periodOf(from, to, today) : null;
  const period: PeriodKey | null = !fromQ ? defaultPeriod : chosen && named && today && periodRange(chosen as Exclude<PeriodKey, "dates">, today).from === from && periodRange(chosen as Exclude<PeriodKey, "dates">, today).to === to ? chosen : named;
  const branches = useBoQuery<Branch[]>(["branches"], s.role === "owner" ? "/api/branches" : null);
  const branchList = (branches.data ?? []).filter((b) => (b.status ?? "ACTIVE") === "ACTIVE");
  const branchId = typeof q.branch === "string" && branchList.some((b) => b.id === q.branch) ? q.branch : s.branchId;
  const branchName = branchList.find((b) => b.id === branchId)?.name ?? s.branchName;
  const item = typeof q.item === "string" ? q.item : undefined;
  const set = (next: Record<string, string | undefined>) => {
    const query = Object.fromEntries(Object.entries({ ...q, ...next }).filter(([, v]) => v)) as Record<string, string>;
    void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true });
  };
  return {
    today,
    from,
    to,
    period,
    branchId,
    branchName,
    branchList,
    item,
    settingsFailed: settings.isError,
    choosePeriod: (k: Exclude<PeriodKey, "dates">) => today && set({ ...periodRange(k, today), period: k }),
    chooseDates: (f: string, t: string) => set({ from: f, to: t, period: "dates" }),
    chooseBranch: (id: string) => set({ branch: id }),
    chooseItem: (id: string) => set({ item: id }),
  };
}
export type ReportFrame = ReturnType<typeof useReportFrame>;

/** The answer for one report in the frame's period and branch. */
export function useReportAnswer(key: string, frame: ReportFrame, extra: Record<string, string | undefined> = {}, enabled = true) {
  const path = frame.from && frame.to && enabled ? reportPath(key, frame.from, frame.to, extra) : null;
  return useBoQuery<ReportAnswer>(["report", key, frame.from, frame.to, JSON.stringify(extra)], path, { branchId: frame.branchId });
}

/** Names for the ids in report rows: people, stock items, stores. */
export function useLookups(frame: ReportFrame): Lookups {
  const staff = useStaffNames();
  const items = useStockItems();
  const stores = useBoQuery<{ stores: Store[] }>(["stock", "stores"], "/api/stores", { branchId: frame.branchId });
  const settings = useBoQuery<{ countVariancePct?: string | null; countVarianceValue?: string | null }>(["settings"], "/api/settings");
  return useMemo(() => {
    const byName = new Map(items.items.map((i) => [i.name, i]));
    const storeNames = new Map((stores.data?.stores ?? []).map((x) => [x.id, x.name]));
    return {
      // A name never breaks across lines ("Daudi M.").
      staff: (id: ReportCell) => staff.name(id ? String(id) : null).replace(/ /g, "\u00a0"),
      itemById: (id: ReportCell) => (id ? items.byId.get(String(id)) : undefined),
      itemByName: (name: ReportCell) => (name ? byName.get(String(name)) : undefined),
      store: (id: ReportCell) => (id ? storeNames.get(String(id)) ?? "A store" : "—"),
      multiDay: Boolean(frame.from && frame.to && frame.from !== frame.to),
      countLimit: `${Number(settings.data?.countVariancePct ?? "2")}% or UGX ${figure(toCents(settings.data?.countVarianceValue ?? "20000"))}`,
    };
  }, [staff, items.items, items.byId, stores.data, settings.data, frame.from, frame.to]);
}

/** The period chips, "Choose dates" and Download, as the control panel shows them. */
export function ReportControls({
  frame,
  phone,
  onDownload,
  busy,
  showBranch,
  part = "all",
  noPeriod = false,
}: {
  frame: ReportFrame;
  phone: boolean;
  onDownload: () => void;
  busy: boolean;
  showBranch?: boolean;
  /** On a phone the period sits at the top and Download at the foot (drawing Report-Day-Phone). */
  part?: "all" | "period" | "download";
  /** T14 (T12 D18): a list of what is true now (to buy) has no period to choose. */
  noPeriod?: boolean;
}) {
  const [dates, setDates] = useState<{ from: string; to: string } | null>(null);
  const size = phone ? "touch" : "laptop";
  // A phone shows three chips (drawing Report-Day-Phone); the other periods and any dates sit behind "Other dates".
  const shown = phone ? PERIODS.filter((p) => p.key === "today" || p.key === "week") : PERIODS;
  const otherOn = phone ? !shown.some((p) => p.key === frame.period) : frame.period === "dates";
  const chips = (
    <div className="flex flex-wrap items-center gap-kit-8" role="group" aria-label="Period">
      {shown.map((p) => (
        <Chip key={p.key} label={p.label} current={frame.period === p.key} onClick={() => frame.choosePeriod(p.key)} />
      ))}
      <Chip label={phone ? "Other dates" : "Choose dates"} current={otherOn} onClick={() => setDates({ from: frame.from ?? "", to: frame.to ?? "" })} />
    </div>
  );
  const sheet = dates ? (
    <SheetLayer>
      <Sheet
        placement={phone ? "bottom" : "side"}
        title="Choose dates"
        summary="Business days, from the first to the last"
        onClose={() => setDates(null)}
        footer={
          <>
            <Button tone="text" size={size} onClick={() => setDates(null)}>Cancel</Button>
            <Button
              tone="filled"
              size={size}
              fill
              disabled={!dates.from || !dates.to || dates.to < dates.from}
              onClick={() => {
                frame.chooseDates(dates.from, dates.to);
                setDates(null);
              }}
            >
              Show these days
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-kit-12">
          {phone ? (
            <div className="flex flex-wrap gap-kit-8" role="group" aria-label="More periods">
              {PERIODS.filter((p) => p.key === "yesterday" || p.key === "last-week" || p.key === "month").map((p) => (
                <Chip key={p.key} label={p.label} current={frame.period === p.key} onClick={() => { frame.choosePeriod(p.key); setDates(null); }} />
              ))}
            </div>
          ) : null}
          <TextInput label="From" type="date" value={dates.from} onChange={(v) => setDates({ ...dates, from: v })} size={size} />
          <TextInput label="To" type="date" value={dates.to} onChange={(v) => setDates({ ...dates, to: v })} size={size} error={dates.to && dates.from && dates.to < dates.from ? "The last day comes before the first." : undefined} />
        </div>
      </Sheet>
    </SheetLayer>
  ) : null;
  const branch =
    showBranch && frame.branchList.length > 1 ? (
      <div className={phone ? "w-full" : "w-kit-search-w-sm"}>
        <SelectInput label="Branch" quiet={!phone} value={frame.branchId ?? ""} onChange={frame.chooseBranch} options={frame.branchList.map((b) => ({ value: b.id, label: b.name }))} size={size} />
      </div>
    ) : null;
  const download = (
    // A wrapper keeps the button's own height inside a column (fill would let flex squeeze it).
    <div className={phone ? "flex w-full" : "flex"}>
      <Button tone="tonal" size={size} fill={phone} disabled={busy || !frame.from} onClick={onDownload}>
        {busy ? "Downloading…" : "Download"}
      </Button>
    </div>
  );
  if (part === "download") return download;
  return (
    <>
      {branch}
      {noPeriod ? null : chips}
      {part === "all" ? download : null}
      {sheet}
    </>
  );
}

/** T14: "As at 19:42" for a list of what is true now. */
function asAtWords(at: number | undefined): string {
  return at ? `As at ${new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })}` : "As at now";
}

/** "Thu 26 Nov · to 19:42", "Mon 16 to Sun 22 Nov". */
export function periodMeta(frame: ReportFrame, short = false): string {
  if (!frame.from || !frame.to) return "";
  if (short && frame.period === "today") return `Today, ${rangeLabel(frame.from, frame.to)}`;
  if (frame.period === "month") return `This month, from ${rangeLabel(frame.from, frame.from)}`;
  if (frame.period === "week") return frame.from === frame.to ? `This week, ${rangeLabel(frame.from, frame.to)}` : `This week, ${rangeLabel(frame.from, frame.to)}`;
  const label = rangeLabel(frame.from, frame.to);
  return frame.from === frame.to && frame.from === frame.today ? `${label} · to ${clock(new Date())}` : label;
}

/** Download the report's CSV for the frame (the server's file, same period and branch as the screen). */
export function useDownload(key: string, frame: ReportFrame, extra: Record<string, string | undefined> = {}) {
  const s = useBackOffice();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  useEffect(() => {
    if (said?.tone !== "green") return;
    const t = globalThis.setTimeout(() => setSaid(null), 4000);
    return () => globalThis.clearTimeout(t);
  }, [said]);
  async function run(title: string) {
    if (!s.token || !frame.branchId || !frame.from || !frame.to) return;
    setBusy(true);
    setSaid(null);
    try {
      await downloadReportCsv(s.token, frame.branchId, reportPath(key, frame.from, frame.to, extra, true), `${key}_${frame.from}_${frame.to}.csv`);
      setSaid({ tone: "green", text: `${title}, ${rangeLabel(frame.from, frame.to)}: downloaded as a spreadsheet.` });
    } catch (e) {
      setSaid({ tone: "red", text: e instanceof Error ? e.message : "The report could not be made. Nothing was saved; try again." });
    } finally {
      setBusy(false);
    }
  }
  return { busy, said, run };
}

/** A side card: a capitals label, then label · value lines. */
export function SideCard({ label, lines, quiet, phone, children }: { label: string; lines: View["side"][number]["lines"]; quiet?: string; phone: boolean; children?: ReactNode }) {
  return (
    <Section label={label} phone={phone}>
      {lines.length === 0 && !children ? (
        <div className="px-kit-20 py-kit-8">
          <Text variant="sup" tone="muted">{quiet ?? "Nothing in this period."}</Text>
        </div>
      ) : (
        <div className="flex flex-col px-kit-20 pb-kit-8">
          {lines.map((x) => (
            <div key={x.key} className="flex items-start justify-between gap-kit-12 py-kit-8">
              <Text variant="sup" tone="muted">{x.label}</Text>
              <Text variant="body" strong align="end">{x.value}</Text>
            </div>
          ))}
          {children}
        </div>
      )}
    </Section>
  );
}

export function NoteCard({ text }: { text: string }) {
  return (
    <Card label="About this report" padding="roomy">
      <Text variant="sup">{text}</Text>
    </Card>
  );
}

/** The body every report shares (drawn layout of group 9): four tiles, the rows, a 420 px side. */
export function ReportBody({ view, phone, extraSide, shown, onMore }: { view: View; phone: boolean; extraSide?: ReactNode; shown: number; onMore: () => void }) {
  const rows = view.rows.slice(0, shown);
  const more = view.rows.length > rows.length ? (
    <Button tone="tonal" size={phone ? "touch" : "laptop"} onClick={onMore}>{`Show ${Math.min(25, view.rows.length - rows.length)} more of ${view.rows.length}`}</Button>
  ) : null;
  const tiles = <StatRow label="The answer" stats={phone ? view.tiles.slice(0, 2) : view.tiles} />;
  const table =
    view.rows.length === 0 ? (
      <Card label="Rows"><Empty icon="reports" line={view.empty} /></Card>
    ) : phone ? (
      <Card label="Rows" size="touch">
        <RowGroup>
          {rows.map((r, i) => {
            const p = view.phone(r);
            return <Row key={i} title={p.title} line={p.line || undefined} trailing={<Text variant="body" strong nowrap>{p.value}</Text>} />;
          })}
        </RowGroup>
      </Card>
    ) : (
      <DataTable
        label="Rows"
        columns={view.columns}
        rows={rows.map((r, i) => ({
          id: String(i),
          label: view.columns[0] ? view.columns.find((c) => c.strong)?.cell(r) ?? view.columns[0].cell(r) : String(i),
          cells: Object.fromEntries(view.columns.map((c) => [c.key, c.node ? c.node(r) : c.cell(r)])),
        }))}
      />
    );
  // With no rows the side cards would only say "nothing" again: the note alone stays.
  const side = (
    <div className="flex flex-col gap-kit-14">
      {view.rows.length ? view.side.map((sd) => <SideCard key={sd.label} label={sd.label} lines={sd.lines} quiet={sd.quiet} phone={phone} />) : null}
      {extraSide}
      <NoteCard text={view.note} />
    </div>
  );
  return phone ? (
    <div className="flex flex-col gap-kit-14">
      {tiles}
      {table}
      {more}
      {side}
    </div>
  ) : (
    <div className="grid grid-cols-3 items-start gap-kit-20">
      <div className="col-span-2 flex flex-col gap-kit-20">
        {tiles}
        {table}
        {more ? <div>{more}</div> : null}
      </div>
      {side}
    </div>
  );
}

/** What a person sees when a report is not theirs to read. */
export function NotYours({ role }: { role: BackOfficeRole }) {
  const router = useRouter();
  return (
    <Card label="Not your report" padding="roomy">
      <div className="flex flex-col items-start gap-kit-12">
        <Text variant="row" as="h2">This report is read by other roles</Text>
        <Text variant="sup" tone="muted">Your own reports are on the list.</Text>
        <Button tone="tonal" onClick={() => void router.push(REPORTS_PATH[role])}>Open my reports</Button>
      </div>
    </Card>
  );
}

/**
 * One report from the book, in the drawn layout of group 9 (Report-Voids, Report-Till,
 * Report-Sales-By-Item, Report-Ticket-Times, Report-Stock-On-Hand, Report-Count-Differences,
 * Report-Cost-Margin) and, for the other reports, the shared layout SCREENS-2 describes.
 */
export function ReportScreen({ reportKey }: { reportKey: string }) {
  const s = useBackOffice();
  const router = useRouter();
  const spec = specOf(reportKey);
  const role = (s.role ?? "manager") as BackOfficeRole;
  const book = useReportBook();
  const entry = book.data?.reports.find((r) => r.key === spec?.key);
  const allowed = entry ? s.permissions.has(entry.right) : null;
  const frame = useReportFrame(spec?.key === "cost-and-margin" ? "month" : "today");
  const items = useStockItems(Boolean(spec?.needsItem));
  // Report 16 opens on the item that moved last, so the first answer is never empty by accident.
  const latest = useBoQuery<{ data: Array<{ inventoryItemId: string }> }>(["stock", "moves", "latest"], spec?.needsItem && !frame.item ? "/api/stock/movements?take=1" : null);
  const item = spec?.needsItem ? frame.item ?? latest.data?.data[0]?.inventoryItemId ?? (latest.isFetched ? [...items.items].sort((a, b) => a.name.localeCompare(b.name))[0]?.id : undefined) : undefined;
  const extra = useMemo(() => (spec?.needsItem ? { inventoryItemId: item } : {}), [spec?.needsItem, item]);
  const answer = useReportAnswer(spec?.key ?? reportKey, frame, extra, Boolean(spec && allowed && (!spec.needsItem || item)));
  const lookups = useLookups(frame);
  const download = useDownload(spec?.key ?? reportKey, frame, extra);
  const [shown, setShown] = useState(25);
  const title = spec?.title ?? "Report";
  const view = useMemo(() => (answer.data && spec ? spec.view(answer.data, lookups) : null), [answer.data, spec, lookups]);
  const back = () => void router.push(REPORTS_PATH[role]);

  const itemPick = spec?.needsItem ? (
    (phone: boolean) => (
      <div className={phone ? "w-full" : "w-kit-search-w-sm"}>
        <SelectInput label="Item" value={item ?? ""} onChange={frame.chooseItem} options={[...items.items].sort((a, b) => a.name.localeCompare(b.name)).map((i) => ({ value: i.id, label: i.name }))} size={phone ? "touch" : "laptop"} />
      </div>
    )
  ) : null;

  return (
    <BackOfficeShell
      role={["manager", "owner", "accountant"]}
      laptopKey={role === "manager" ? "more" : "reports"}
      phoneKey="reports"
      panel={{
        trail: [{ label: "Reports", onClick: back }],
        title,
        meta: [spec?.now ? asAtWords(answer.dataUpdatedAt) : periodMeta(frame), frame.branchList.length > 1 ? frame.branchName : null].filter(Boolean).join(" · "),
        actions: <ReportControls frame={frame} phone={false} busy={download.busy} onDownload={() => void download.run(title)} showBranch noPeriod={spec?.now} />,
      }}
      phoneTitle={SHORT[spec?.key ?? ""] ?? title}
      phoneSummary={[spec?.now ? asAtWords(answer.dataUpdatedAt) : periodMeta(frame, true), frame.branchList.length > 1 ? frame.branchName : null].filter(Boolean).join(" · ")}
      onPhoneBack={back}
    >
      {(phone) => {
        if (!spec) return <Failed what="This report" onRetry={back} />;
        if (allowed === false) return <NotYours role={role} />;
        return (
          <>
            {/* T14 (T12 D18): the download's word first; the item picker then sits right on what it filters. */}
            {download.said ? <Banner tone={download.said.tone} title={download.said.text} /> : null}
            {phone ? (
              <div className="flex flex-col gap-kit-12">
                {itemPick?.(true)}
                <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run(title)} showBranch part="period" noPeriod={spec?.now} />
              </div>
            ) : itemPick ? (
              <div className="flex items-end gap-kit-12">{itemPick(false)}</div>
            ) : null}
            {answer.isError || frame.settingsFailed ? (
              <Failed what={title} onRetry={() => void answer.refetch()} />
            ) : !view ? (
              <Skeleton rows={5} />
            ) : (
              <ReportBody view={view} phone={phone} shown={shown} onMore={() => setShown(shown + 25)} />
            )}
            {phone ? <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run(title)} part="download" /> : null}
          </>
        );
      }}
    </BackOfficeShell>
  );
}
