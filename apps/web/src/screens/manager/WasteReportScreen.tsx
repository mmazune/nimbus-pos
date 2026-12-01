import { useRouter } from "next/router";
import { useMemo } from "react";

import { Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { DataTable, StatRow } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import { amountText, displayUnit, useStockItems, type Movement } from "@/lib/backoffice/stock";
import { clock, isToday } from "@/lib/backoffice/time";
import type { Unavailable } from "@/lib/backoffice/types";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Section, Skeleton } from "@/screens/backoffice/parts";

const REASON: Record<string, string> = {
  SPOILED_OR_EXPIRED: "Spoiled or expired",
  BURNT_DROPPED_OR_BROKEN: "Burnt, dropped or broken",
  STAFF_MEAL: "Staff meal",
  MISSING: "Missing",
  RETURNED_TO_SUPPLIER: "Returned to supplier",
};

/**
 * Waste and sold out (drawing Manager-Waste-Report), from the stock ledger:
 * what was taken out today and why, with its value; staff meals are shown apart
 * and never counted as waste (R21); and what sold out today. A void "made, it
 * is waste" lives on the order, not in the ledger: that part waits for T9.
 */
export function WasteReportScreen() {
  const router = useRouter();
  const waste = useBoQuery<{ data: Movement[] }>(["stock", "moves", "waste"], "/api/stock/movements?type=WASTE&take=500");
  const meals = useBoQuery<{ data: Movement[] }>(["stock", "moves", "meals"], "/api/stock/movements?type=STAFF_MEAL&take=500");
  const missing = useBoQuery<{ data: Movement[] }>(["stock", "moves", "missing"], "/api/stock/movements?type=MISSING&take=500");
  const sold = useBoQuery<Unavailable>(["menu", "unavailable"], "/api/menu/availability/unavailable");
  const items = useStockItems();
  const staff = useStaffNames();
  const today = useMemo(() => [...(waste.data?.data ?? []), ...(missing.data?.data ?? [])].filter((m) => isToday(m.createdAt)), [waste.data, missing.data]);
  const mealsToday = (meals.data?.data ?? []).filter((m) => isToday(m.createdAt));
  const value = (ms: readonly Movement[]) => ms.reduce((a, m) => a + toCents(m.value), 0n);
  const byReason = useMemo(() => {
    const m = new Map<string, { n: number; v: bigint }>();
    for (const x of today) {
      const k = x.type === "MISSING" ? "MISSING" : x.reason ?? "SPOILED_OR_EXPIRED";
      const e = m.get(k) ?? { n: 0, v: 0n };
      m.set(k, { n: e.n + 1, v: e.v + toCents(x.value) });
    }
    return [...m.entries()].sort((a, b) => (b[1].v > a[1].v ? 1 : -1));
  }, [today]);
  const soldOut = (sold.data?.items ?? []).filter((i) => i.availability.state === "SOLD_OUT");

  return (
    <BackOfficeShell
      role={["manager", "owner"]}
      laptopKey="more"
      phoneKey="reports"
      panel={{ trail: [{ label: "Reports", onClick: () => void router.push("/manager/reports") }], title: "Waste and sold out", meta: "Today" }}
      phoneTitle="Waste and sold out"
      phoneSummary="Today"
      onPhoneBack={() => void router.push("/manager/reports")}
    >
      {(phone) =>
        waste.isError ? (
          <Failed what="Waste" onRetry={() => void waste.refetch()} />
        ) : !waste.data || !items.query.data ? (
          <Skeleton rows={5} />
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
            <div className={phone ? "flex flex-col gap-kit-14" : "col-span-2 flex flex-col gap-kit-20"}>
              <StatRow
                label="Today"
                stats={[
                  { key: "w", label: "Waste, UGX", value: figure(value(today)), line: `${today.length} entries` },
                  { key: "s", label: "Sold out", value: String(soldOut.length), line: "Items today" },
                  { key: "m", label: "Staff meals, UGX", value: figure(value(mealsToday)), line: "Not waste" },
                ].slice(0, phone ? 2 : 3)}
              />
              {today.length === 0 ? (
                <Card label="Entries"><Empty icon="stock" line="Nothing was taken out as waste today." /></Card>
              ) : phone ? (
                <Card label="Entries">
                  <RowGroup>
                    {today.map((m) => {
                      const it = items.byId.get(m.inventoryItemId);
                      return <Row key={m.id} title={it?.name ?? "Item"} line={`${REASON[m.type === "MISSING" ? "MISSING" : m.reason ?? ""] ?? "Waste"} · ${clock(m.createdAt)} · ${staff.name(m.userId)}`} trailing={<Text variant="body" strong nowrap>{figure(toCents(m.value))}</Text>} />;
                    })}
                  </RowGroup>
                </Card>
              ) : (
                <DataTable
                  label="Entries"
                  columns={[
                    { key: "time", label: "Time", span: 1 },
                    { key: "item", label: "Item", span: 3, strong: true },
                    { key: "amount", label: "Amount", span: 2, align: "end" },
                    { key: "why", label: "Why", span: 3 },
                    { key: "who", label: "Who", span: 1 },
                    { key: "value", label: "Value, UGX", span: 2, align: "end" },
                  ]}
                  rows={today.map((m) => {
                    const it = items.byId.get(m.inventoryItemId);
                    return {
                      id: m.id,
                      label: it?.name ?? "Item",
                      cells: {
                        time: clock(m.createdAt),
                        item: it?.name ?? "Item",
                        amount: `${amountText(Math.abs(m.amount))} ${it ? displayUnit(it) : ""}`,
                        why: `${REASON[m.type === "MISSING" ? "MISSING" : m.reason ?? ""] ?? "Waste"}${m.note ? ` · ${m.note}` : ""}`,
                        who: staff.name(m.userId),
                        value: figure(toCents(m.value)),
                      },
                    };
                  })}
                />
              )}
            </div>
            <div className="flex flex-col gap-kit-14">
              <Section label="By reason" phone={phone}>
                {byReason.length === 0 ? <div className="px-kit-20 py-kit-8"><Text variant="sup" tone="muted">None today.</Text></div> : (
                  <RowGroup>
                    {byReason.map(([k, e]) => <Row key={k} title={REASON[k] ?? k} line={`${e.n} entr${e.n === 1 ? "y" : "ies"}`} trailing={<Text variant="body" strong nowrap>{figure(e.v)}</Text>} />)}
                  </RowGroup>
                )}
              </Section>
              <Section label="Sold out today" phone={phone}>
                {soldOut.length === 0 ? <div className="px-kit-20 py-kit-8"><Text variant="sup" tone="muted">Nothing sold out.</Text></div> : (
                  <RowGroup>
                    {soldOut.map((s) => <Row key={s.menuItemId} title={s.name} line={s.availability.since ? `Since ${clock(s.availability.since)}` : undefined} trailing={<Pill tone="red">Sold out</Pill>} />)}
                  </RowGroup>
                )}
              </Section>
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}
