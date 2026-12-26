import { useRouter } from "next/router";
import { useMemo } from "react";

import { Button, Card, Text } from "@/components/kit";
import { BarRow, StatRow, type Stat } from "@/components/kit/laptop";
import { alertNeed, useNeedsYou } from "@/lib/backoffice/alerts";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { businessDay, type ReportAnswer } from "@/lib/backoffice/reports";
import { useBackOffice } from "@/lib/backoffice/session";
import { clock, dayLabel, waited } from "@/lib/backoffice/time";
import type { ApprovalRequest, DashManager, Page, TodaySummary } from "@/lib/backoffice/types";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, MoneyLine, NeedsYou, Section, Skeleton, type Need } from "@/screens/backoffice/parts";

type OpenOrders = { total: number; orders: Array<{ total: string }> };
type Settings = { businessDayEndsHour?: number | null };

/**
 * Manager · Today (drawings Manager-Today, Manager-Today-Phone): sales so far, what is open, voids
 * and discounts, how it was paid with what is pending, sales by hour, and "Needs you": the approvals
 * waiting and every open alert the engine holds for the manager, each of which clears itself when its
 * cause is gone. The day report so far and Close the day sit in the control panel.
 */
export function ManagerTodayScreen() {
  const router = useRouter();
  const bo = useBackOffice();
  const dash = useBoQuery<DashManager>(["dash", "manager"], "/api/dash/manager", { refetchMs: 60_000 });
  const summary = useBoQuery<TodaySummary>(["dash", "today"], "/api/dash/today-summary", { refetchMs: 60_000 });
  const open = useBoQuery<OpenOrders>(["dash", "open"], "/api/dash/open-orders", { refetchMs: 60_000 });
  const waiting = useBoQuery<Page<ApprovalRequest>>(["approvals", "waiting"], "/api/approval-requests?scope=waiting", { refetchMs: 30_000 });
  const alerts = useNeedsYou();
  const settings = useBoQuery<Settings>(["settings"], "/api/settings");
  const day = settings.data ? businessDay(settings.data.businessDayEndsHour ?? 5) : null;
  const report = (key: string) => (day ? `/api/report-book/${key}?from=${day}&to=${day}` : null);
  const dayFig = useBoQuery<ReportAnswer>(["report", "day", day, day, "{}"], report("day"), { refetchMs: 60_000 });
  const hours = useBoQuery<ReportAnswer>(["report", "sales-by-hour", day, day, "{}"], report("sales-by-hour"), { refetchMs: 60_000 });
  const pay = useBoQuery<ReportAnswer>(["report", "payments-by-method", day, day, "{}"], report("payments-by-method"), { refetchMs: 60_000 });

  const asAt = clock(dash.data?.calculatedAt ?? summary.data?.calculatedAt);
  // Today is report 1 so far (05-reports): the business day's payments, not the calendar day's.
  const t0 = dayFig.data?.totals;
  const sales = t0 ? String(t0.paidTotal ?? "0") : undefined;
  const bills = (pay.data?.rows ?? []).filter((r) => r.status === "COMPLETED").reduce((a, r) => a + Number(r.count ?? 0), 0);
  const openValue = useMemo(() => (open.data?.orders ?? []).reduce((a, o) => a + toCents(o.total), 0n), [open.data]);
  const openCount = open.data?.total ?? dash.data?.openOrders ?? 0;
  const t = dayFig.data?.totals;
  const pending = (pay.data?.rows ?? []).filter((r) => r.status === "PENDING");
  const pendingValue = pending.reduce((a, r) => a + toCents(String(r.value ?? "0")), 0n);
  const pendingCount = pending.reduce((a, r) => a + Number(r.count ?? 0), 0);

  const needs = useMemo<Need[]>(() => {
    const out: Need[] = [];
    const w = waiting.data?.data ?? [];
    if (w.length) {
      const oldest = Math.max(...w.map((r) => r.waitingSeconds ?? 0));
      out.push({
        key: "approvals",
        icon: "approvals",
        title: `${w.length} approval${w.length === 1 ? "" : "s"} waiting`,
        line: `The oldest has waited ${waited(oldest)}`,
        onClick: () => void router.push("/manager/approvals"),
      });
    }
    for (const a of (alerts.data?.data ?? []).filter((x) => x.kind !== "APPROVAL_WAITING")) {
      const n = alertNeed(a, "manager");
      out.push({ key: n.key, icon: n.icon, title: n.title, line: n.line, onClick: n.href ? () => void router.push(n.href as string) : undefined });
    }
    return out;
  }, [waiting.data, alerts.data, router]);

  const stats: Stat[] = [
    { key: "sales", label: "Paid today", value: sales ? ugx(sales) : "…", line: `${bills} payment${bills === 1 ? "" : "s"}`, onClick: () => void router.push("/manager/reports/day") },
    { key: "open", label: "Open now", value: `${openCount} bill${openCount === 1 ? "" : "s"}`, line: ugx(openValue), onClick: () => void router.push("/manager/operations/floor") },
    { key: "voids", label: "Voids", value: t ? String(Number(t.voidLines ?? 0)) : "…", line: t ? ugx(String(t.voidValue ?? "0")) : "", onClick: () => void router.push("/manager/reports/voids") },
    { key: "discounts", label: "Discounts", value: summary.data ? ugx(summary.data.discountTotal) : "…", line: summary.data && toCents(summary.data.refundsTotal) > 0n ? `Refunds ${ugx(summary.data.refundsTotal)}` : "Today", onClick: () => void router.push("/manager/reports/discounts") },
  ];

  const mix = summary.data?.paymentMix;
  const failed = dash.isError || summary.isError;
  // A business day runs past midnight: hours before the day's end hour come last (00:00 after 23:00).
  const endsHour = settings.data?.businessDayEndsHour ?? 5;
  const hourRows = [...(hours.data?.rows ?? [])].sort((a, b) => {
    const h = (r: { hour?: unknown }) => { const x = Number(String(r.hour ?? "0").slice(0, 2)); return x < endsHour ? x + 24 : x; };
    return h(a) - h(b);
  });
  const most = hourRows.reduce((m, r) => (toCents(String(r.value ?? "0")) > m ? toCents(String(r.value ?? "0")) : m), 0n);
  const hourTotal = hourRows.reduce((a, r) => a + toCents(String(r.value ?? "0")), 0n);
  const actions = (phone: boolean) => (
    <>
      <Button tone="tonal" size={phone ? "touch" : "laptop"} fill={phone} onClick={() => void router.push("/manager/reports/day")}>Day report so far</Button>
      <Button tone="tonal" size={phone ? "touch" : "laptop"} fill={phone} onClick={() => void router.push("/manager/overview/close")}>Close the day</Button>
    </>
  );

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      phoneKey="today"
      panel={{ trail: [{ label: bo.branchName }], title: `Today · ${day ? dayLabel(`${day}T12:00:00Z`) : dayLabel()}`, meta: asAt ? `as at ${asAt}` : undefined, actions: actions(false) }}
      phoneTitle="Today"
      phoneSummary={`${bo.branchName}${asAt ? ` · as at ${asAt}` : ""}`}
    >
      {(phone) =>
        failed ? (
          <Failed what="Today's figures" onRetry={() => { void dash.refetch(); void summary.refetch(); }} />
        ) : !dash.data ? (
          <Skeleton rows={4} />
        ) : phone ? (
          <>
            <Card label="Paid today" padding="roomy">
              <Text variant="cap" tone="muted">Paid today</Text>
              <Text variant="titleLg" as="p">{sales ? ugx(sales) : "…"}</Text>
              <Text variant="sup" tone="muted">{`${bills} payments · ${openCount} open now${t ? ` · ${Number(t.voidLines ?? 0)} voids` : ""}`}</Text>
            </Card>
            <NeedsYou needs={needs} phone quiet="Nothing waits for you right now." />
            <div className="flex gap-kit-12">{actions(true)}</div>
          </>
        ) : (
          <div className="grid grid-cols-3 items-start gap-kit-20">
            <div className="col-span-2 flex flex-col gap-kit-20">
              <StatRow label="Today so far" stats={stats} />
              <NeedsYou needs={needs} phone={false} quiet="Nothing waits for you right now." />
            </div>
            <div className="flex flex-col gap-kit-20">
              <Section label="How it was paid" phone={false}>
                {mix ? (
                  <>
                    <MoneyLine label="Cash" value={ugx(String(t0?.paidCash ?? mix.cash))} />
                    <MoneyLine label="Mobile money" value={ugx(String(t0?.paidMobileMoney ?? mix.momo))} />
                    <MoneyLine label="Card" value={ugx(String(t0?.paidCard ?? mix.card))} />
                    <MoneyLine label="Pending" value={pay.data ? `${pendingCount} · ${ugx(pendingValue)}` : "…"} />
                  </>
                ) : (
                  <Skeleton rows={3} />
                )}
              </Section>
              <Section label="Sent by hour, UGX thousands" phone={false}>
                <div className="flex flex-col px-kit-20 pb-kit-12">
                  {hourRows.length === 0 ? (
                    <Text variant="sup" tone="muted">Nothing sent yet today.</Text>
                  ) : (
                    hourRows.map((r) => {
                      const v = toCents(String(r.value ?? "0"));
                      return <BarRow key={String(r.hour)} label={String(r.hour)} value={figure(((v / 100n + 500n) / 1000n) * 100n)} share={most ? Number((v * 100n) / most) : 0} />;
                    })
                  )}
                  {hourRows.length ? (
                    <div className="pt-kit-8">
                      <Text variant="small" tone="muted">{`Lines sent, at their price before a bill discount; they add up to UGX ${figure(hourTotal)}.`}</Text>
                    </div>
                  ) : null}
                </div>
              </Section>
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}
