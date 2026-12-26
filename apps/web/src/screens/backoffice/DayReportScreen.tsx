import { useRouter } from "next/router";
import { useMemo } from "react";

import { Banner, Card, Pill, Row, RowGroup, Text, type PillTone } from "@/components/kit";
import { DataTable, StatRow, type Stat } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import type { ReportAnswer } from "@/lib/backoffice/reports";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { useBackOffice } from "@/lib/backoffice/session";
import { clock } from "@/lib/backoffice/time";

import { BackOfficeShell } from "./BackOfficeShell";
import { Failed, Skeleton } from "./parts";
import { NotYours, REPORTS_PATH, ReportControls, SideCard, periodMeta, useDownload, useReportAnswer, useReportBook, useReportFrame } from "./ReportScreen";

type Closed = { day: string; closedAt: string; closedById: string | null; report: Record<string, unknown> };
type Wrong = { key: string; text: string; pill: string; tone: PillTone };

const c = (v: unknown) => toCents(v === null || v === undefined ? "0" : String(v));
const num = (v: unknown) => Number(v ?? 0);

/**
 * The day report (drawings Report-Day, Report-Day-Phone; report 1): what we sold, how it was paid,
 * what went wrong, what sold most, for one business day or a range. Built only from the report
 * book's answers; a closed day also says when and by whom it was closed.
 */
export function DayReportScreen() {
  const s = useBackOffice();
  const router = useRouter();
  const role = (s.role ?? "manager") as BackOfficeRole;
  const book = useReportBook();
  const entry = book.data?.reports.find((r) => r.key === "day");
  const allowed = entry ? s.permissions.has(entry.right) : null;
  const frame = useReportFrame("today");
  const on = Boolean(allowed);
  const day = useReportAnswer("day", frame, {}, on);
  const pay = useReportAnswer("payments-by-method", frame, {}, on && s.permissions.has("pos:reports:payment-mix:generate"));
  const items = useReportAnswer("sales-by-item", frame, {}, on);
  const soldOut = useReportAnswer("sold-out", frame, {}, on);
  const tickets = useReportAnswer("ticket-times", frame, {}, on);
  const oneDay = frame.from && frame.from === frame.to ? frame.from : null;
  const closed = useBoQuery<Closed>(["day-close", "report", oneDay], oneDay && on ? `/api/day-close/report?day=${oneDay}` : null, { branchId: frame.branchId });
  const staff = useStaffNames();
  const download = useDownload("day", frame);
  const t = useMemo(() => day.data?.totals ?? {}, [day.data]);

  const bills = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of (pay.data as ReportAnswer | undefined)?.rows ?? []) if (r.status === "COMPLETED") m.set(String(r.method), (m.get(String(r.method)) ?? 0) + num(r.count));
    return m;
  }, [pay.data]);
  const billCount = [...bills.values()].reduce((a, b) => a + b, 0);
  const paid = c(t.paidTotal);

  const wrong = useMemo<Wrong[]>(() => {
    const out: Wrong[] = [];
    const tillDiff = c(t.tillDifference);
    if (tillDiff !== 0n) out.push({ key: "till", text: `The tills were UGX ${figure(tillDiff < 0n ? -tillDiff : tillDiff)} ${tillDiff < 0n ? "short" : "over"}`, pill: "Counted", tone: "neutral" });
    if (num(t.voidLines) > 0) out.push({ key: "voids", text: `${num(t.voidLines)} void${num(t.voidLines) === 1 ? "" : "s"}, UGX ${figure(c(t.voidValue))}`, pill: "Voids", tone: "neutral" });
    if (num(t.walkOuts) > 0) out.push({ key: "walk", text: `${num(t.walkOuts)} walk-out${num(t.walkOuts) === 1 ? "" : "s"}, UGX ${figure(c(t.walkOutValue))} unpaid`, pill: "Walk-out", tone: "red" });
    for (const r of ((soldOut.data as ReportAnswer | undefined)?.rows ?? []).slice(0, 3)) out.push({ key: `so-${r.item}-${r.from}`, text: `${r.item} ran out ${clock(String(r.from))}${r.to ? ` to ${clock(String(r.to))}` : " to close"}`, pill: "Sold out", tone: "amber" });
    const late = ((tickets.data as ReportAnswer | undefined)?.rows ?? []).reduce((k, r) => k + num(r.late), 0);
    if (late > 0) out.push({ key: "late", text: `${late} ticket${late === 1 ? "" : "s"} late`, pill: "Late", tone: "amber" });
    if (c(t.wasteValue) > 0n) out.push({ key: "waste", text: `Waste, UGX ${figure(c(t.wasteValue))}`, pill: "Waste", tone: "neutral" });
    if (num(t.paymentsPending) > 0) out.push({ key: "pending", text: `${num(t.paymentsPending)} payment${num(t.paymentsPending) === 1 ? "" : "s"} still pending`, pill: "Pending", tone: "amber" });
    if (num(t.alertsLeftOpen) > 0) out.push({ key: "alerts", text: `${num(t.alertsLeftOpen)} alert${num(t.alertsLeftOpen) === 1 ? "" : "s"} left open`, pill: "Open", tone: "amber" });
    return out;
  }, [t, soldOut.data, tickets.data]);

  const top = useMemo(() => [...((items.data as ReportAnswer | undefined)?.rows ?? [])].sort((a, b) => (c(b.value) > c(a.value) ? 1 : -1)).slice(0, 5), [items.data]);
  const closedShort = closed.data ? `closed ${clock(closed.data.closedAt)}` : oneDay && oneDay === frame.today ? "so far" : oneDay ? "not closed" : "";
  const closedLine = closed.data ? `closed ${clock(closed.data.closedAt)} by ${staff.name(closed.data.closedById)}` : oneDay && oneDay === frame.today ? "the day so far" : oneDay ? "not closed" : "";
  const meta = [periodMeta(frame), closedLine, frame.branchList.length > 1 ? frame.branchName : null].filter(Boolean).join(" · ");

  const stats: Stat[] = [
    { key: "sales", label: "Paid, UGX", value: figure(paid), line: pay.data ? `${billCount} payment${billCount === 1 ? "" : "s"}` : "paid" },
    { key: "usual", label: "Usual payment, UGX", value: billCount ? figure(paid / BigInt(billCount)) : "—", line: "average" },
    { key: "voids", label: "Voids, UGX", value: figure(c(t.voidValue)), line: `${num(t.voidLines)} line${num(t.voidLines) === 1 ? "" : "s"}` },
    { key: "discounts", label: "Discounts", value: String(num(t.discountsApproved)), line: "approved" },
  ];
  const methods: Array<[string, string, string]> = [
    ["Cash", "CASH", String(t.paidCash ?? "0")],
    ["Mobile money", "MOMO", String(t.paidMobileMoney ?? "0")],
    ["Card", "CARD", String(t.paidCard ?? "0")],
    ["Bank transfer", "BANK_TRANSFER", String(t.paidBank ?? "0")],
  ];
  const back = () => void router.push(REPORTS_PATH[role]);

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      laptopKey={role === "manager" ? "more" : "reports"}
      phoneKey="reports"
      panel={{ trail: [{ label: "Reports", onClick: back }], title: "Day report", meta, actions: <ReportControls frame={frame} phone={false} busy={download.busy} onDownload={() => void download.run("Day report")} showBranch /> }}
      phoneTitle="Day report"
      phoneSummary={[frame.from && frame.to ? (frame.from === frame.to ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${frame.from}T12:00:00Z`)) : periodMeta(frame, true)) : "", closedShort].filter(Boolean).join(" · ")}
      onPhoneBack={back}
    >
      {(phone) => {
        if (allowed === false) return <NotYours role={role} />;
        const body =
          day.isError ? (
            <Failed what="The day report" onRetry={() => void day.refetch()} />
          ) : !day.data ? (
            <Skeleton rows={5} />
          ) : phone ? (
            <div className="flex flex-col gap-kit-14">
              <StatRow label="The day" stats={[stats[0], stats[2]]} />
              <Card label="How it was paid" size="touch">
                <RowGroup>
                  {methods.filter(([, k, v]) => c(v) > 0n || k !== "BANK_TRANSFER").map(([label, k, v]) => (
                    <Row key={k} title={label} line={`${bills.get(k) ?? 0} payment${bills.get(k) === 1 ? "" : "s"}`} trailing={<Text variant="body" strong nowrap>{figure(c(v))}</Text>} />
                  ))}
                </RowGroup>
              </Card>
              <Card label="What went wrong" padding="roomy">
                <Text variant="cap" tone="muted" as="h2">What went wrong</Text>
                <Text variant="sup">{wrong.length ? wrong.map((w) => w.text).join(". ") + "." : "Nothing went wrong."}</Text>
              </Card>
              <SideCard label="Sold most, sent, UGX" lines={top.map((r) => ({ key: String(r.item), label: `${r.item} · ${r.quantity}`, value: figure(c(r.value)) }))} quiet="Nothing sold." phone />
            </div>
          ) : (
            <div className="grid grid-cols-3 items-start gap-kit-20">
              <div className="col-span-2 flex flex-col gap-kit-20">
                <StatRow label="The day" stats={stats} />
                <DataTable
                  label="How it was paid"
                  columns={[
                    { key: "m", label: "How it was paid", span: 6, strong: true },
                    { key: "n", label: "Payments", span: 3, align: "end" },
                    { key: "v", label: "UGX", span: 3, align: "end" },
                  ]}
                  rows={[
                    ...methods.map(([label, k, v]) => ({ id: k, label, cells: { m: label, n: String(bills.get(k) ?? 0), v: figure(c(v)) } })),
                    { id: "pending", label: "Pending at the end", cells: { m: "Pending at the end", n: String(num(t.paymentsPending)), v: "—" } },
                    { id: "total", label: "Total", cells: { m: "Total", n: String(billCount), v: figure(paid) } },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-kit-14">
                <Card label="What went wrong" size="laptop">
                  <div className="px-kit-20 pt-kit-16">
                    <Text variant="cap" tone="muted" as="h2">What went wrong</Text>
                  </div>
                  <div className="flex flex-col px-kit-20 pb-kit-12 pt-kit-4">
                    {wrong.length === 0 ? (
                      <Text variant="sup" tone="muted">Nothing went wrong.</Text>
                    ) : (
                      wrong.map((w) => (
                        <div key={w.key} className="flex items-center justify-between gap-kit-12 py-kit-8">
                          <Text variant="body">{w.text}</Text>
                          <Pill tone={w.tone}>{w.pill}</Pill>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
                <SideCard label="Sold most, sent, UGX" lines={top.map((r) => ({ key: String(r.item), label: `${r.item} · ${r.quantity}`, value: figure(c(r.value)) }))} quiet="Nothing sold." phone={false} />
              </div>
            </div>
          );
        return (
          <>
            {phone ? <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run("Day report")} showBranch part="period" /> : null}
            {download.said ? <Banner tone={download.said.tone} title={download.said.text} /> : null}
            {body}
            {phone ? <ReportControls frame={frame} phone busy={download.busy} onDownload={() => void download.run("Day report")} part="download" /> : null}
          </>
        );
      }}
    </BackOfficeShell>
  );
}
