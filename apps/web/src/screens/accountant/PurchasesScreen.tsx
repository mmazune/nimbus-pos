import { useRouter } from "next/router";
import { useMemo } from "react";

import { Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { DataTable, StatRow } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { withUnit, amountText, perBaseToDisplayCents, displayUnit, useCostChanges, useStockItems, type Movement } from "@/lib/backoffice/stock";
import { dateLabel } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

/**
 * Purchases (drawings Accountant-Purchases, Accountant-Purchases-Phone): what was
 * delivered, at what price and value, from the ledger's delivery rows, with the
 * lines whose cost changed. Supplier names and "short" lines need a deliveries
 * list route (none yet): left out and listed.
 */
export function PurchasesScreen({ role }: { role: BackOfficeRole }) {
  const router = useRouter();
  const moves = useBoQuery<{ data: Movement[]; total: number }>(["stock", "moves", "receive-all"], "/api/stock/movements?type=RECEIVE&take=200");
  const items = useStockItems();
  const changes = useCostChanges();
  const changed = useMemo(() => new Set((changes.data?.data ?? []).map((c) => c.inventoryItemId)), [changes.data]);
  const rows = moves.data?.data ?? [];
  const total = rows.reduce((a, m) => a + toCents(m.value), 0n);
  return (
    <BackOfficeShell
      role={role}
      laptopKey="purchases"
      phoneKey="purchases"
      panel={{ title: "Purchases", meta: `${rows.length} delivery line${rows.length === 1 ? "" : "s"} · ${ugx(total)}` }}
      phoneSummary={`${rows.length} line${rows.length === 1 ? "" : "s"} · ${ugx(total)}`}
    >
      {(phone) =>
        moves.isError ? (
          <Failed what="Purchases" onRetry={() => void moves.refetch()} />
        ) : !moves.data || !items.query.data ? (
          <Skeleton rows={5} />
        ) : rows.length === 0 ? (
          <Card label="Purchases"><Empty icon="purchases" line="No delivery has been received yet." /></Card>
        ) : phone ? (
          <>
            <StatRow label="Purchases" stats={[{ key: "v", label: "Bought, UGX", value: figure(total) }, { key: "c", label: "Cost changed", value: String(changed.size), onClick: () => void router.push("/accounting/costs?view=changed") }]} />
            <Card label="Delivery lines">
              <RowGroup>
                {rows.map((m) => {
                  const it = items.byId.get(m.inventoryItemId);
                  const u = it ? displayUnit(it) : "";
                  return <Row key={m.id} title={it?.name ?? "Item"} line={`${dateLabel(m.createdAt)} · ${withUnit(m.amount, u)}${m.unitCost ? ` at ${figure(perBaseToDisplayCents(m.unitCost))}` : ""}`} trailing={<Text variant="body" strong nowrap>{figure(toCents(m.value))}</Text>} />;
                })}
              </RowGroup>
            </Card>
          </>
        ) : (
          <>
            <StatRow
              label="Purchases"
              stats={[
                { key: "v", label: "Bought, UGX", value: figure(total), line: `${rows.length} line${rows.length === 1 ? "" : "s"}` },
                { key: "c", label: "Cost changed", value: String(changed.size), line: "Items", onClick: () => void router.push("/accounting/costs?view=changed") },
              ]}
            />
            <DataTable
              label="Delivery lines"
              columns={[
                { key: "date", label: "Day", span: 2 },
                { key: "item", label: "Item", span: 4, strong: true },
                { key: "amount", label: "Amount", span: 2, align: "end" },
                { key: "price", label: "Price a unit, UGX", span: 2, align: "end" },
                { key: "value", label: "Value, UGX", span: 2, align: "end" },
              ]}
              rows={rows.map((m) => {
                const it = items.byId.get(m.inventoryItemId);
                const u = it ? displayUnit(it) : "";
                return {
                  id: m.id,
                  label: it?.name ?? "Item",
                  cells: {
                    date: dateLabel(m.createdAt),
                    item: changed.has(m.inventoryItemId) ? <span className="flex flex-wrap items-center gap-kit-8">{it?.name ?? "Item"}<Pill tone="amber">Cost changed</Pill></span> : it?.name ?? "Item",
                    amount: `${withUnit(m.amount, u)}`,
                    price: m.unitCost ? figure(perBaseToDisplayCents(m.unitCost)) : "",
                    value: figure(toCents(m.value)),
                  },
                };
              })}
            />
          </>
        )
      }
    </BackOfficeShell>
  );
}
