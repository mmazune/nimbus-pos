import { useRouter } from "next/router";
import { useMemo } from "react";

import { Card, Text } from "@/components/kit";
import { StatRow, type Stat } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import { useBackOffice } from "@/lib/backoffice/session";
import { clock, dayLabel, waited } from "@/lib/backoffice/time";
import type { ApprovalRequest, DashManager, Page, StoreRequest, TodaySummary, ToBuy, Unavailable } from "@/lib/backoffice/types";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, MoneyLine, NeedsYou, Section, Skeleton, type Need } from "@/screens/backoffice/parts";

type OpenOrders = { total: number; orders: Array<{ total: string }> };
type InventoryItem = { id: string; name: string; unit: string };

/**
 * Manager · Today (drawings Manager-Today, Manager-Today-Phone): sales so far,
 * what is open, discounts, how it was paid, and "Needs you" from the approvals
 * waiting, stock below minimum, sold-out items and requests that arrived short.
 * Left out until an endpoint answers (T10 report): voids today and sales by hour
 * (T9's reports), "Pending" payments (E13), Day report and Close the day (E11).
 */
export function ManagerTodayScreen() {
  const router = useRouter();
  const bo = useBackOffice();
  const dash = useBoQuery<DashManager>(["dash", "manager"], "/api/dash/manager", { refetchMs: 60_000 });
  const summary = useBoQuery<TodaySummary>(["dash", "today"], "/api/dash/today-summary", { refetchMs: 60_000 });
  const open = useBoQuery<OpenOrders>(["dash", "open"], "/api/dash/open-orders", { refetchMs: 60_000 });
  const waiting = useBoQuery<Page<ApprovalRequest>>(["approvals", "waiting"], "/api/approval-requests?scope=waiting", { refetchMs: 30_000 });
  const toBuy = useBoQuery<ToBuy>(["stock", "to-buy"], "/api/to-buy");
  const soldOut = useBoQuery<Unavailable>(["menu", "unavailable"], "/api/menu/availability/unavailable", { refetchMs: 30_000 });
  const short = useBoQuery<Page<StoreRequest>>(["stock", "losses"], "/api/store-requests?losses=open");
  const items = useBoQuery<InventoryItem[]>(["stock", "items"], "/api/inventory/items");
  const staff = useStaffNames();

  const asAt = clock(dash.data?.calculatedAt ?? summary.data?.calculatedAt);
  const sales = dash.data?.today.grossSales;
  const bills = dash.data?.today.orderCount ?? 0;
  const openValue = useMemo(() => (open.data?.orders ?? []).reduce((a, o) => a + toCents(o.total), 0n), [open.data]);
  const openCount = open.data?.total ?? dash.data?.openOrders ?? 0;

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
    const names = new Map((items.data ?? []).map((i) => [i.id, i]));
    const low = toBuy.data?.lines ?? [];
    if (low.length) {
      const first = names.get(low[0].inventoryItemId)?.name ?? "An item";
      out.push({
        key: "low",
        icon: "stock",
        title: low.length === 1 ? `${first} is below its minimum` : `${low.length} items are below their minimum`,
        line: low.length === 1 ? "Main store · on the To buy list" : `${first} and ${low.length - 1} more · Main store`,
        onClick: () => void router.push("/manager/stock/to-buy"),
      });
    }
    for (const s of (soldOut.data?.items ?? []).filter((i) => i.availability.state === "SOLD_OUT").slice(0, 3)) {
      out.push({
        key: `sold-${s.menuItemId}`,
        icon: "soldOut",
        title: `${s.name} sold out${s.availability.since ? ` since ${clock(s.availability.since)}` : ""}`,
        line: s.availability.byUserId ? `Marked by ${staff.name(s.availability.byUserId)}` : "Marked from stock",
        onClick: () => void router.push(`/manager/menu?state=sold-out`),
      });
    }
    for (const r of (short.data?.data ?? []).slice(0, 2)) {
      out.push({
        key: `short-${r.id}`,
        icon: "time",
        title: `Request ${r.number ?? ""} arrived short`.replace("  ", " "),
        line: r.transitLoss?.value ? `${ugx(r.transitLoss.value)} kept against the trip · ${clock(r.createdAt)}` : clock(r.createdAt),
        onClick: () => void router.push("/manager/stock"),
      });
    }
    return out;
  }, [waiting.data, toBuy.data, soldOut.data, short.data, items.data, staff, router]);

  const stats: Stat[] = [
    {
      key: "sales",
      label: "Sales today",
      value: sales ? ugx(sales) : "…",
      line: `${bills} bill${bills === 1 ? "" : "s"} paid`,
      onClick: () => void router.push("/manager/operations/orders"),
    },
    {
      key: "open",
      label: "Open now",
      value: `${openCount} bill${openCount === 1 ? "" : "s"}`,
      line: ugx(openValue),
      onClick: () => void router.push("/manager/operations/floor"),
    },
    {
      key: "discounts",
      label: "Discounts",
      value: summary.data ? ugx(summary.data.discountTotal) : "…",
      line: summary.data && toCents(summary.data.refundsTotal) > 0n ? `Refunds ${ugx(summary.data.refundsTotal)}` : "Today",
    },
  ];

  const mix = summary.data?.paymentMix;
  const failed = dash.isError || summary.isError;

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      phoneKey="today"
      panel={{
        trail: [{ label: bo.branchName }],
        title: `Today · ${dayLabel()}`,
        meta: asAt ? `as at ${asAt}` : undefined,
      }}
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
            <Card label="Sales today" padding="roomy">
              <Text variant="cap" tone="muted">Sales today</Text>
              <Text variant="titleLg" as="p">{ugx(sales)}</Text>
              <Text variant="sup" tone="muted">{`${bills} bills · ${openCount} open now`}</Text>
            </Card>
            <NeedsYou needs={needs} phone quiet="Nothing waits for you right now." />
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
                    <MoneyLine label="Cash" value={ugx(mix.cash)} />
                    <MoneyLine label="Mobile money" value={ugx(mix.momo)} />
                    <MoneyLine label="Card" value={ugx(mix.card)} />
                    <div className="px-kit-20 pb-kit-8 pt-kit-4">
                      <Text variant="small" tone="muted">
                        {`Paid so far: UGX ${figure(toCents(mix.cash) + toCents(mix.momo) + toCents(mix.card))}`}
                      </Text>
                    </div>
                  </>
                ) : (
                  <Skeleton rows={3} />
                )}
              </Section>
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}
