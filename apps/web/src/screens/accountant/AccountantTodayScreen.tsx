import { useRouter } from "next/router";

import { Card, Row, RowGroup, Text } from "@/components/kit";
import { StatRow } from "@/components/kit/laptop";
import { alertNeed, useNeedsYou } from "@/lib/backoffice/alerts";
import { figure, ugx } from "@/lib/backoffice/money";
import { displayUnit, hasCost, perBaseToDisplayCents, sumValue, useCostChanges, useLevels, useStockItems } from "@/lib/backoffice/stock";
import { clock } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, NeedsYou, Skeleton, type Need } from "@/screens/backoffice/parts";

/**
 * Accountant · Today: what waits for the accountant — the alert engine's rows (a cost
 * changed on a delivery), items with no cost yet — and the stock value. The bar is the drawn
 * Accountant-Phone-Costs bar: Today, Costs, Purchases, Reports, More.
 */
export function AccountantTodayScreen() {
  const router = useRouter();
  const items = useStockItems();
  const changes = useCostChanges();
  const levels = useLevels();
  const noCost = items.items.filter((i) => !hasCost(i)).length;
  const changed = changes.data?.total ?? 0;
  const value = sumValue(levels.data?.levels ?? []);
  const alerts = useNeedsYou();
  const needs: Need[] = [];
  // The alert engine's rows for the accountant (a cost that changed on a delivery, …); each clears itself once the cost is set.
  for (const a of alerts.data?.data ?? []) {
    const n = alertNeed(a, "accountant");
    needs.push({ key: n.key, icon: n.icon, title: n.title, line: n.line, onClick: n.href ? () => void router.push(n.href as string) : undefined });
  }
  if (noCost) needs.push({ key: "nocost", icon: "revenue", title: `${noCost} item${noCost === 1 ? "" : "s"} with no cost yet`, line: "Their recipes cost nothing until you set one", onClick: () => void router.push("/accounting/costs?view=no-cost") });
  if (changed && !(alerts.data?.data ?? []).some((a) => a.kind === "COST_CHANGED")) needs.push({ key: "changed", icon: "purchases", title: `${changed} cost${changed === 1 ? "" : "s"} changed on a delivery`, line: "More than 10% from the order or the average", onClick: () => void router.push("/accounting/costs?view=changed") });
  const asAt = clock(new Date());
  return (
    <BackOfficeShell role="accountant" phoneKey="today" panel={{ title: "Today", meta: `as at ${asAt}` }} phoneSummary={`as at ${asAt}`}>
      {(phone) =>
        items.query.isError ? (
          <Failed what="Item costs" onRetry={() => void items.query.refetch()} />
        ) : !items.query.data ? (
          <Skeleton rows={3} />
        ) : (
          <div className={phone ? "flex flex-col gap-kit-14" : "grid grid-cols-3 items-start gap-kit-20"}>
            <div className={phone ? "flex flex-col gap-kit-14" : "col-span-2 flex flex-col gap-kit-20"}>
              {phone ? (
                <Card label="Stock value" padding="roomy">
                  <Text variant="cap" tone="muted">Stock value</Text>
                  <Text variant="titleLg" as="p">{ugx(value)}</Text>
                  <Text variant="sup" tone="muted">{`${items.items.length} items · ${noCost} with no cost`}</Text>
                </Card>
              ) : (
                <StatRow
                  label="Books today"
                  stats={[
                    { key: "value", label: "Stock value", value: ugx(value), line: "What the stores hold, at cost", onClick: () => void router.push("/accounting/stock-value") },
                    { key: "nocost", label: "No cost yet", value: String(noCost), line: `of ${items.items.length} items`, onClick: () => void router.push("/accounting/costs?view=no-cost") },
                    { key: "changed", label: "Cost changed", value: String(changed), line: "On deliveries", onClick: () => void router.push("/accounting/costs?view=changed") },
                  ]}
                />
              )}
            </div>
            <div className="flex flex-col gap-kit-14">
              <NeedsYou needs={needs} phone={phone} quiet="Every item has a cost and nothing changed." />
              <Card label="Costs that changed" size={phone ? "touch" : "laptop"}>
                <div className="px-kit-20 pt-kit-16">
                  <Text variant="cap" tone="muted" as="h2">Costs that changed on a delivery</Text>
                </div>
                {(changes.data?.data ?? []).length === 0 ? (
                  <div className="px-kit-20 py-kit-12"><Text variant="sup" tone="muted">No delivery changed a cost.</Text></div>
                ) : (
                  <RowGroup>
                    {(changes.data?.data ?? []).slice(0, 5).map((ch) => {
                      const it = items.byId.get(ch.inventoryItemId);
                      const unit = it ? displayUnit(it) : "";
                      return (
                        <Row
                          key={ch.id}
                          title={it?.name ?? "An item"}
                          line={ch.delivery?.supplierName ? `From ${ch.delivery.supplierName}` : "On a delivery"}
                          trailing={<Text variant="body" strong nowrap>{`${figure(perBaseToDisplayCents(ch.averageBefore))} to ${figure(perBaseToDisplayCents(ch.averageAfter))}${unit ? ` a ${unit}` : ""}`}</Text>}
                          chevron
                          onClick={() => void router.push(`/accounting/costs?item=${ch.inventoryItemId}`)}
                        />
                      );
                    })}
                  </RowGroup>
                )}
              </Card>
            </div>
          </div>
        )
      }
    </BackOfficeShell>
  );
}
