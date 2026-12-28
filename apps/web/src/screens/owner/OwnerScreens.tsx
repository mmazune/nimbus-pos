import { useQueries } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo } from "react";

import { apiRequest, shouldRetryApiRequest } from "@/lib/api/client";

import { Button, Card, Row, RowGroup, Text } from "@/components/kit";
import { BarRow, DataTable, ShareRow, StatRow } from "@/components/kit/laptop";
import { alertNeed } from "@/lib/backoffice/alerts";
import { BO, useBoQuery } from "@/lib/backoffice/api";
import { addDays, periodRange, type ReportAnswer } from "@/lib/backoffice/reports";
import { useBackOffice } from "@/lib/backoffice/session";
import { useBranchesToday, type BranchToday } from "@/lib/backoffice/branches";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { clock, waited } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, MoneyLine, NeedsYou, Section, Skeleton, type Need } from "@/screens/backoffice/parts";

/** What needs the owner, across branches: approvals waiting and every open alert the engine holds for the owner (each clears itself). */
function ownerNeeds(rows: readonly BranchToday[], go: (path: string) => void): Need[] {
  const out: Need[] = [];
  const many = rows.length > 1;
  for (const r of rows) {
    const pre = many ? `${r.branch.name}: ` : "";
    const w = r.waiting?.data ?? [];
    if (w.length) {
      out.push({
        key: `w-${r.branch.id}`,
        icon: "approvals",
        title: `${pre}${w.length} approval${w.length === 1 ? "" : "s"} waiting`,
        line: `The oldest has waited ${waited(Math.max(...w.map((x) => x.waitingSeconds ?? 0)))}`,
        onClick: () => go(`/owner/branches/${r.branch.id}`),
      });
    }
    for (const a of (r.alerts?.data ?? []).filter((x) => x.kind !== "APPROVAL_WAITING")) {
      const n = alertNeed(a, "owner");
      const href = n.href ? `${n.href}${n.href.includes("?") ? "&" : "?"}branch=${r.branch.id}` : undefined;
      out.push({ key: `${r.branch.id}-${n.key}`, icon: n.icon, title: `${pre}${n.title}`, line: n.line, onClick: href ? () => go(href) : undefined });
    }
  }
  return out;
}

/** "Tue 1 Dec". */
function dayWord(d: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
}

/** The latest closed day of each branch, one tap to its day report (02 section 11: it reaches the owner's Today). */
function DayReports({ rows, phone, go }: { rows: readonly BranchToday[]; phone: boolean; go: (p: string) => void }) {
  const closed = rows.filter((r) => r.closed);
  return (
    <Card label="Day report" size={phone ? "touch" : "laptop"}>
      <div className="px-kit-20 pt-kit-16">
        <Text variant="cap" tone="muted" as="h2">Day report</Text>
      </div>
      {closed.length === 0 ? (
        <div className="px-kit-20 py-kit-12"><Text variant="sup" tone="muted">No day has been closed yet. The day report comes here when the manager closes the day.</Text></div>
      ) : (
        <RowGroup>
          {closed.map((r) => {
            const c = r.closed!;
            const rep = c.report as { paidTotal?: string; voidLines?: number; voidValue?: string };
            return (
              <Row
                key={r.branch.id}
                title={`${rows.length > 1 ? `${r.branch.name} · ` : ""}${dayWord(c.day)}, closed ${clock(c.closedAt)}`}
                line={`Sales ${ugx(rep.paidTotal ?? "0")} · ${rep.voidLines ?? 0} voids, ${ugx(rep.voidValue ?? "0")}`}
                chevron
                onClick={() => go(`/owner/reports/day?from=${c.day}&to=${c.day}&branch=${r.branch.id}`)}
              />
            );
          })}
        </RowGroup>
      )}
    </Card>
  );
}

/** Paid so far in the business day (report 1 so far), not the calendar day. */
const paidOf = (r: BranchToday) => toCents(String(r.today?.totals.paidTotal ?? "0"));

function totals(rows: readonly BranchToday[]) {
  let sales = 0n;
  let bills = 0;
  let open = 0;
  let voids = 0n;
  let voidLines = 0;
  let week = 0n;
  for (const r of rows) {
    sales += paidOf(r);
    bills += r.dash?.today.orderCount ?? 0;
    open += r.dash?.openOrders ?? 0;
    voids += toCents(String(r.today?.totals.voidValue ?? "0"));
    voidLines += Number(r.today?.totals.voidLines ?? 0);
    week += toCents(String(r.week?.totals.paidTotal ?? "0"));
  }
  return { sales, bills, open, voids, voidLines, week };
}

/** Owner · Today (drawing Owner-Phone-Today; on a laptop the same, wider): sales, voids and this week across branches, Needs you from the alerts, the last day report. */
export function OwnerTodayScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const sum = totals(t.rows);
  const asAt = clock(t.rows.find((r) => r.dash)?.dash?.calculatedAt);
  const needs = useMemo(() => ownerNeeds(t.rows, (p) => void router.push(p)), [t.rows, router]);
  const n = t.rows.length;
  const max = t.rows.reduce((m, r) => (paidOf(r) > m ? paidOf(r) : m), 1n);
  const branchRows = (
    <Card label="Branches">
      <RowGroup>
        {t.rows.map((r) => (
          <ShareRow
            key={r.branch.id}
            title={r.branch.name}
            line={`${r.dash?.openOrders ?? 0} open · ${Number(r.today?.totals.voidLines ?? 0)} voids`}
            value={r.today ? figure(paidOf(r)) : "…"}
            share={Number((paidOf(r) * 100n) / max)}
            onClick={() => void router.push(`/owner/branches/${r.branch.id}`)}
          />
        ))}
      </RowGroup>
    </Card>
  );
  return (
    <BackOfficeShell
      role="owner"
      laptopKey="today"
      phoneKey="today"
      panel={{ title: "Today", meta: `${n === 1 ? "1 branch" : `All ${n} branches`}${asAt ? ` · as at ${asAt}` : ""}`, actions: <Button tone="tonal" size="laptop" onClick={() => void router.push("/owner/reports/day")}>Day report so far</Button> }}
      phoneSummary={`${n === 1 ? "1 branch" : `All ${n} branches`}${asAt ? ` · as at ${asAt}` : ""}`}
    >
      {(phone) =>
        t.list.isError ? (
          <Failed what="Your branches" onRetry={t.refetch} />
        ) : !t.list.data || t.rows.some((r) => r.loading && !r.dash) ? (
          <Skeleton rows={4} />
        ) : phone ? (
          <>
            <Card label="Paid today" padding="roomy">
              <Text variant="cap" tone="muted">Paid today</Text>
              <Text variant="titleLg" as="p">{ugx(sum.sales)}</Text>
              <Text variant="sup" tone="muted">{`${sum.open} open now · this business day`}</Text>
            </Card>
            {branchRows}
            <NeedsYou needs={needs} phone quiet="Nothing needs you at any branch." />
            <DayReports rows={t.rows} phone go={(p) => void router.push(p)} />
          </>
        ) : (
          <div className="grid grid-cols-3 items-start gap-kit-20">
            <div className="col-span-2 flex flex-col gap-kit-20">
              <StatRow
                label="All branches"
                stats={[
                  { key: "sales", label: "Paid today", value: ugx(sum.sales), line: "this business day" },
                  { key: "open", label: "Open now", value: `${sum.open} bills`, line: n === 1 ? "1 branch" : `${n} branches` },
                  { key: "voids", label: "Voids today", value: ugx(sum.voids), line: `${sum.voidLines} line${sum.voidLines === 1 ? "" : "s"}` },
                  { key: "week", label: "Paid this week", value: ugx(sum.week), line: "from Monday" },
                ]}
              />
              {branchRows}
            </div>
            <div className="flex flex-col gap-kit-20">
              <NeedsYou needs={needs} phone={false} quiet="Nothing needs you at any branch." />
              <DayReports rows={t.rows} phone={false} go={(p) => void router.push(p)} />
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · Branches (drawings Owner-Branches, Owner-Branches-Phone). */
export function OwnerBranchesScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const q = typeof router.query.q === "string" ? router.query.q.toLowerCase() : "";
  const rows = t.rows.filter((r) => !q || r.branch.name.toLowerCase().includes(q));
  return (
    <BackOfficeShell role="owner" laptopKey="branches" phoneKey="branches" panel={{ title: "Branches", meta: `${rows.length} branch${rows.length === 1 ? "" : "es"} today${clock(t.rows.find((r) => r.dash)?.dash?.calculatedAt) ? ` · as at ${clock(t.rows.find((r) => r.dash)?.dash?.calculatedAt)}` : ""}` }} phoneSummary={`${rows.length} branch${rows.length === 1 ? "" : "es"}`}>
      {(phone) =>
        t.list.isError ? (
          <Failed what="Your branches" onRetry={t.refetch} />
        ) : !t.list.data ? (
          <Skeleton rows={3} />
        ) : phone ? (
          <Card label="Branches">
            <RowGroup>
              {rows.map((r) => (
                <Row
                  key={r.branch.id}
                  title={r.branch.name}
                  line={`${r.dash?.openOrders ?? 0} open · ${r.waiting?.total ?? 0} waiting`}
                  trailing={<Text variant="body" strong nowrap>{r.today ? figure(paidOf(r)) : "…"}</Text>}
                  chevron
                  onClick={() => void router.push(`/owner/branches/${r.branch.id}`)}
                />
              ))}
            </RowGroup>
          </Card>
        ) : (
          <div className="grid grid-cols-3 items-start gap-kit-20">
          <div className="col-span-2 flex flex-col gap-kit-20">
          <StatRow
            label="All branches today"
            stats={(() => {
              const sum = totals(rows);
              return [
                { key: "sales", label: "Paid today", value: ugx(sum.sales), line: "this business day" },
                { key: "open", label: "Open now", value: `${sum.open} bills`, line: `${rows.length} branch${rows.length === 1 ? "" : "es"}` },
                { key: "voids", label: "Voids today", value: ugx(sum.voids), line: `${sum.voidLines} line${sum.voidLines === 1 ? "" : "s"}` },
                { key: "week", label: "Paid this week", value: ugx(sum.week), line: "from Monday" },
              ];
            })()}
          />
          <DataTable
            label="Branches today"
            onOpen={(id) => void router.push(`/owner/branches/${id}`)}
            columns={[
              { key: "name", label: "Branch", span: 3, strong: true },
              { key: "sales", label: "Paid today, UGX", span: 3, align: "end" },
              { key: "open", label: "Now", span: 4, align: "end" },
              { key: "voids", label: "Voids, UGX", span: 2, align: "end" },
            ]}
            rows={rows.map((r) => {
              return {
                id: r.branch.id,
                label: r.branch.name,
                cells: {
                  name: r.branch.name,
                  sales: r.today ? figure(paidOf(r)) : "…",
                  open: r.dash ? `${r.dash.openOrders ?? 0} open · ${r.waiting?.total ?? 0} waiting` : "…",
                  voids: r.today ? figure(toCents(String(r.today.totals.voidValue ?? "0"))) : "…",
                },
              };
            })}
          />
          </div>
          <div className="flex flex-col gap-kit-20">
            <NeedsYou needs={ownerNeeds(t.rows, (p) => void router.push(p))} phone={false} quiet="Nothing needs you at any branch." />
            <DayReports rows={t.rows} phone={false} go={(p) => void router.push(p)} />
          </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · one branch (drawings Owner-Branch, Owner-Branch-Phone): today, this week from the report book, the last closed day. "Who is on" has no endpoint for the owner yet. */
export function OwnerBranchScreen({ branchId }: { branchId: string }) {
  const router = useRouter();
  const bo = useBackOffice();
  const t = useBranchesToday();
  const r = t.rows.find((x) => x.branch.id === branchId);
  const needs = useMemo(() => (r ? ownerNeeds([r], (p) => void router.push(p)).map((n) => ({ ...n, title: n.title.replace(`${r.branch.name}: `, "") })) : []), [r, router]);
  const name = r?.branch.name ?? "Branch";
  // This week, one business day at a time (drawing Owner-Branch, "This week, UGX"): each day's own day report.
  const week = t.day ? periodRange("week", t.day) : null;
  const days: string[] = [];
  if (week) for (let d = week.from; d <= week.to; d = addDays(d, 1)) days.push(d);
  const weekly = useQueries({
    queries: days.map((d) => ({
      queryKey: [BO, branchId, "owner-week-day", d],
      enabled: Boolean(bo.token),
      queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<ReportAnswer>(`/api/report-book/day?from=${d}&to=${d}`, { token: bo.token, branchId, signal }),
      retry: shouldRetryApiRequest,
      staleTime: 30_000,
    })),
  });
  const perDay = days.map((d, i) => ({ d, v: toCents(String(weekly[i]?.data?.totals.paidTotal ?? "0")), ready: Boolean(weekly[i]?.data) }));
  const most = perDay.reduce((m, x) => (x.v > m ? x.v : m), 0n);
  const shortDay = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const tt = r?.today?.totals;
  const dayReport = () => void router.push(`/owner/reports/day?branch=${branchId}`);
  return (
    <BackOfficeShell
      role="owner"
      laptopKey="branches"
      phoneKey="branches"
      panel={{
        trail: [{ label: "Branches", onClick: () => void router.push("/owner/branches") }],
        title: name,
        meta: r?.dash ? `as at ${clock(r.dash.calculatedAt)} · read only` : "read only",
        actions: <Button tone="tonal" size="laptop" onClick={dayReport}>Day report so far</Button>,
      }}
      phoneTitle={name}
      phoneSummary={r?.dash ? `as at ${clock(r.dash.calculatedAt)} · read only` : "read only"}
      onPhoneBack={() => void router.push("/owner/branches")}
    >
      {(phone) =>
        !t.list.data ? (
          <Skeleton rows={4} />
        ) : !r ? (
          <Card label="Not found"><Empty icon="branch" line="This branch is not one of yours." /></Card>
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
            <div className={phone ? "flex flex-col gap-kit-14" : "col-span-2 flex flex-col gap-kit-20"}>
              <StatRow
                label="Today"
                stats={[
                  { key: "sales", label: "Paid today, UGX", value: figure(paidOf(r)), line: "this business day" },
                  { key: "open", label: "Open now", value: `${r.dash?.openOrders ?? 0} bills` },
                  { key: "voids", label: "Voids today, UGX", value: figure(toCents(String(tt?.voidValue ?? "0"))), line: `${Number(tt?.voidLines ?? 0)} lines` },
                  { key: "week", label: "Paid this week, UGX", value: figure(toCents(String(r.week?.totals.paidTotal ?? "0"))), line: "from Monday" },
                ].slice(0, phone ? 2 : 4)}
              />
              <Section label="This week, UGX" phone={phone}>
                <div className="flex flex-col px-kit-20 pb-kit-12">
                  {perDay.map((x) => (
                    <BarRow wide key={x.d} label={`${shortDay(x.d)}${x.d === t.day ? ", so far" : ""}`} value={x.ready ? figure(x.v) : "…"} share={most ? Number((x.v * 100n) / most) : 0} />
                  ))}
                </div>
              </Section>
              <DayReports rows={[r]} phone={phone} go={(p) => void router.push(p)} />
            </div>
            <div className="flex flex-col gap-kit-14">
              <NeedsYou needs={needs} phone={phone} quiet="Nothing needs you here." />
              <Section label="How it was paid, UGX" phone={phone}>
                <MoneyLine label="Cash" value={figure(toCents(String(tt?.paidCash ?? "0")))} />
                <MoneyLine label="Mobile money" value={figure(toCents(String(tt?.paidMobileMoney ?? "0")))} />
                <MoneyLine label="Card" value={figure(toCents(String(tt?.paidCard ?? "0")))} />
              </Section>
              {phone ? <div className="flex w-full"><Button tone="tonal" fill onClick={dayReport}>Day report so far</Button></div> : null}
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}

/** Owner · Alerts: every open alert for the owner at every branch, from the alert engine; each clears itself when its cause is gone. */
const KIND_WORD: Record<string, string> = {
  ITEM_SOLD_OUT: "An item sold out", REQUEST_SHORT: "A store request arrived short", TO_BUY: "The main store needs buying",
  STOCK_MISSING: "Stock taken out as missing", STOCK_NEGATIVE: "A store reads below zero", REQUEST_WAITING: "A store request waits too long",
  COUNT_VARIANCE: "A count difference over the limit", COST_CHANGED: "A cost changed on a delivery", APPROVAL_WAITING: "A request for approval waits",
  TILL_DIFFERENCE: "A till over or short", PAYMENT_PENDING: "Mobile money not confirmed", DAY_NOT_CLOSED: "A day not closed",
};

/** T14 (T12 D18): "7 days", "2 h", "30 min" — never "168 h". */
function waitWords(min: number): string {
  if (min >= 1440 && min % 1440 === 0) return min === 1440 ? "1 day" : `${min / 1440} days`;
  if (min >= 60) return `${Math.round(min / 60)} h`;
  return `${min} min`;
}

export function OwnerAlertsScreen() {
  const router = useRouter();
  const t = useBranchesToday();
  const kinds = useBoQuery<{ kinds: Array<{ kind: string; firstTold: string[]; climbsTo: string[]; climbAfterMin: number | null; wired: boolean }> }>(["alerts", "kinds"], "/api/alerts/kinds");
  const mine = (kinds.data?.kinds ?? []).filter((k) => k.wired && (k.firstTold.includes("OWNER") || k.climbsTo.includes("OWNER")) && KIND_WORD[k.kind]);
  const needs = useMemo(() => ownerNeeds(t.rows, (p) => void router.push(p)), [t.rows, router]);
  return (
    <BackOfficeShell role="owner" laptopKey="alerts" phoneKey="alerts" panel={{ title: "Alerts", meta: `${needs.length} need you` }} phoneSummary={`${needs.length} need you`}>
      {(phone) =>
        !t.list.data ? (
          <Skeleton rows={3} />
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
            <div className={phone ? "flex flex-col" : "col-span-2"}>
              <NeedsYou needs={needs} phone={phone} quiet="Nothing needs you at any branch. An alert clears by itself when its cause is gone." />
            </div>
            <Card label="What you are told about" size={phone ? "touch" : "laptop"}>
              <div className="px-kit-20 pt-kit-16">
                <Text variant="cap" tone="muted" as="h2">What you are told about</Text>
              </div>
              {/* T14 (T12 D18): "straight away" said once for the group, not on every row; waits in days or hours. */}
              {mine.some((k) => k.firstTold.includes("OWNER")) ? (
                <div className="px-kit-20 pb-kit-4">
                  <Text variant="sup" tone="muted">Without a wait time: to you straight away, on Today and here.</Text>
                </div>
              ) : null}
              <RowGroup>
                {mine.map((k) => (
                  <Row key={k.kind} title={KIND_WORD[k.kind]} line={k.firstTold.includes("OWNER") ? undefined : k.climbAfterMin ? `To you if nobody acts in ${waitWords(k.climbAfterMin)}` : "To you when it climbs"} />
                ))}
              </RowGroup>
            </Card>
          </div>
        )
      }
    </BackOfficeShell>
  );
}

