import { useRouter } from "next/router";
import { useMemo } from "react";

import { Button, Card, Pill, Row, RowGroup, Segmented, Text } from "@/components/kit";
import { DataTable, SidePanel, StatRow } from "@/components/kit/laptop";
import { useBoQuery } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { useStaffNames } from "@/lib/backoffice/people";
import type { BackOfficeRole } from "@/lib/backoffice/role";
import { amountText, displayUnit, sumValue, useLevels, useStockItems, type Movement } from "@/lib/backoffice/stock";
import { clock, dateLabel } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

export const MOVE_WORD: Record<string, string> = {
  RECEIVE: "Delivered",
  ISSUE_OUT: "Sent to another store",
  ISSUE_IN: "Came from another store",
  SALE: "Sold",
  SALE_REVERSAL: "Void, not made: back",
  REMAKE: "Made again",
  WASTE: "Waste",
  STAFF_MEAL: "Staff meal",
  ON_THE_HOUSE: "On the house",
  MISSING: "Missing",
  FOUND: "Found",
  COUNT_ADJUST: "Count difference",
  RETURN_TO_SUPPLIER: "Returned to supplier",
  OPENING: "Opening stock",
};

/**
 * Stock on hand (drawings Report-Stock-On-Hand, Accountant-Stock-Value and their
 * phone versions): what each store holds and what it is worth, at the average
 * cost; one item opens its movements from the ledger (who, when, why). The
 * manager's way to To buy, receiving and counts sits on top.
 */
export function StockScreen({ role }: { role: BackOfficeRole }) {
  const router = useRouter();
  const levels = useLevels();
  const items = useStockItems();
  const staff = useStaffNames(role === "manager");
  const storeId = typeof router.query.store === "string" ? router.query.store : "ALL";
  const itemId = typeof router.query.item === "string" ? router.query.item : undefined;
  const moves = useBoQuery<{ data: Movement[]; total: number }>(["stock", "moves", itemId], itemId ? `/api/stock/movements?inventoryItemId=${itemId}&take=50` : null);
  const base = role === "manager" ? "/manager/stock" : "/accounting/stock-value";

  const stores = useMemo(() => levels.data?.stores ?? [], [levels.data]);
  const rows = useMemo(() => {
    const all = levels.data?.levels ?? [];
    return storeId === "ALL" ? all : all.filter((l) => l.storeId === storeId);
  }, [levels.data, storeId]);
  const byStore = useMemo(() => stores.map((s) => ({ s, value: sumValue((levels.data?.levels ?? []).filter((l) => l.storeId === s.id)) })), [stores, levels.data]);
  const total = sumValue(levels.data?.levels ?? []);
  const negative = rows.filter((l) => l.negative).length;
  const go = (q: Record<string, string | undefined>) =>
    void router.replace({ pathname: base, query: Object.fromEntries(Object.entries({ ...router.query, ...q }).filter(([, v]) => v)) as Record<string, string> }, undefined, { shallow: true });

  const item = itemId ? items.byId.get(itemId) : undefined;
  const unit = item ? displayUnit(item) : "";
  const panel = (phone: boolean) =>
    !itemId ? null : (
      <SidePanel title={item?.name ?? "Item"} line={item ? `Counted in ${unit}` : undefined} onClose={() => go({ item: undefined })}>
        {(levels.data?.levels ?? []).filter((l) => l.inventoryItemId === itemId).map((l) => (
          <Row
            key={l.storeId}
            title={stores.find((s) => s.id === l.storeId)?.name ?? "Store"}
            line={l.value !== undefined ? `Worth ${ugx(l.value)}` : undefined}
            trailing={<Text variant="body" strong nowrap>{`${amountText(l.onHand)} ${unit}`}</Text>}
          />
        ))}
        <Text variant="cap" tone="muted" as="h3">Movements</Text>
        {moves.isLoading ? <Skeleton rows={3} /> : (moves.data?.data ?? []).length === 0 ? <Text variant="sup" tone="muted">Nothing has moved yet.</Text> : (
          <RowGroup>
            {moves.data!.data.map((m) => (
              <Row
                key={m.id}
                title={`${MOVE_WORD[m.type] ?? m.type}${m.reason ? ` · ${m.reason.toLowerCase().replace(/_/g, " ")}` : ""}`}
                line={`${dateLabel(m.createdAt)} ${clock(m.createdAt)}${m.userId && role === "manager" ? ` · ${staff.name(m.userId)}` : ""}${m.note ? ` · ${m.note}` : ""}`}
                trailing={
                  <span className="flex flex-col items-end">
                    <Text variant="body" strong nowrap>{`${m.amount > 0 ? "+" : ""}${amountText(m.amount)} ${unit}`}</Text>
                    {m.value ? <Text variant="small" tone="muted" nowrap>{figure(toCents(m.value))}</Text> : null}
                  </span>
                }
              />
            ))}
          </RowGroup>
        )}
        {phone ? <Button tone="tonal" onClick={() => go({ item: undefined })}>Back to the list</Button> : null}
      </SidePanel>
    );

  const actions =
    role === "manager" ? (
      <>
        <Button tone="tonal" size="laptop" onClick={() => void router.push("/manager/stock/to-buy")}>To buy</Button>
        <Button tone="tonal" size="laptop" onClick={() => void router.push("/manager/stock/count")}>Count</Button>
        <Button tone="filled" size="laptop" icon="receive" onClick={() => void router.push("/manager/stock/receive")}>Receive a delivery</Button>
      </>
    ) : undefined;

  return (
    <BackOfficeShell
      role={role}
      laptopKey={role === "manager" ? "stock" : "stock-value"}
      phoneKey="more"
      panel={{ trail: [{ label: "Stock" }], title: role === "manager" ? "Stock on hand" : "Stock value", meta: `${rows.length} item${rows.length === 1 ? "" : "s"} · ${ugx(total)}`, actions }}
      phoneTitle={role === "manager" ? "Stock" : "Stock value"}
      phoneSummary={`Worth ${ugx(total)}`}
      onPhoneBack={() => void router.push(role === "manager" ? "/manager/more" : "/accounting/more")}
    >
      {(phone) => {
        if (levels.isError) return <Failed what="Stock" onRetry={() => void levels.refetch()} />;
        if (!levels.data || !items.query.data) return <Skeleton rows={6} />;
        if (phone && itemId) return panel(true);
        const storeSeg = (
          <Segmented
            label="Store"
            fill={phone}
            value={storeId}
            onChange={(k) => go({ store: k === "ALL" ? undefined : k, item: undefined })}
            options={[{ key: "ALL", label: "All stores" }, ...stores.slice(0, 3).map((s) => ({ key: s.id, label: s.name }))]}
          />
        );
        const empty = <Empty icon="stock" line="Nothing is counted in stock yet. Deliveries and opening stock start the records." action={role === "manager" ? { label: "Receive a delivery", onClick: () => void router.push("/manager/stock/receive") } : undefined} />;
        const stats = (
          <StatRow
            label="Value by store"
            stats={[
              { key: "all", label: "All stores, UGX", value: figure(total), line: `${(levels.data?.levels ?? []).length} item${(levels.data?.levels ?? []).length === 1 ? "" : "s"}` },
              ...byStore.slice(0, 2).map(({ s, value }) => ({ key: s.id, label: `${s.name}, UGX`, value: figure(value), onClick: () => go({ store: s.id }) })),
              { key: "neg", label: "Below zero", value: String(negative), line: negative ? "A count is due" : "None" },
            ].slice(0, phone ? 2 : 4)}
          />
        );
        if (phone) {
          return (
            <>
              {stats}
              {storeSeg}
              <Card label="Items">
                {rows.length === 0 ? empty : (
                  <RowGroup>
                    {rows.map((l) => {
                      const it = items.byId.get(l.inventoryItemId);
                      const u = it ? displayUnit(it) : "";
                      return (
                        <Row
                          key={`${l.storeId}-${l.inventoryItemId}`}
                          title={l.name}
                          line={`${stores.find((s) => s.id === l.storeId)?.name ?? ""}${l.value !== undefined ? ` · ${ugx(l.value)}` : ""}`}
                          trailing={l.negative ? <Pill tone="red">{`${amountText(l.onHand)} ${u}`}</Pill> : <Text variant="body" strong nowrap>{`${amountText(l.onHand)} ${u}`}</Text>}
                          chevron
                          onClick={() => go({ item: l.inventoryItemId })}
                        />
                      );
                    })}
                  </RowGroup>
                )}
              </Card>
              {role === "manager" ? (
                <div className="grid grid-cols-2 gap-kit-8">
                  <Button tone="tonal" onClick={() => void router.push("/manager/stock/to-buy")}>To buy</Button>
                  <Button tone="tonal" onClick={() => void router.push("/manager/stock/count")}>Count</Button>
                  <div className="col-span-2 flex flex-col">
                    <Button tone="filled" onClick={() => void router.push("/manager/stock/receive")}>Receive a delivery</Button>
                  </div>
                </div>
              ) : null}
            </>
          );
        }
        return (
          <div className="flex flex-col gap-kit-20">
            {stats}
            <div className={itemId ? "grid grid-cols-3 items-start gap-kit-20" : "flex flex-col gap-kit-12"}>
              <div className={itemId ? "col-span-2 flex flex-col gap-kit-12" : "flex flex-col gap-kit-12"}>
                {storeSeg}
                <DataTable
                  label="Stock"
                  currentId={itemId}
                  onOpen={(id) => go({ item: id.split(":")[1] })}
                  empty={empty}
                  columns={[
                    { key: "name", label: "Item", span: 4, strong: true },
                    { key: "store", label: "Store", span: 3 },
                    { key: "onHand", label: "On hand", span: 2, align: "end" },
                    { key: "value", label: "Worth, UGX", span: 3, align: "end" },
                  ]}
                  rows={rows.map((l) => {
                    const it = items.byId.get(l.inventoryItemId);
                    const u = it ? displayUnit(it) : "";
                    return {
                      id: `${l.storeId}:${l.inventoryItemId}`,
                      label: l.name,
                      cells: {
                        name: l.name,
                        store: stores.find((s) => s.id === l.storeId)?.name ?? "",
                        onHand: l.negative ? <Pill tone="red">{`${amountText(l.onHand)} ${u}`}</Pill> : `${amountText(l.onHand)} ${u}`,
                        value: l.value !== undefined ? figure(toCents(l.value)) : "",
                      },
                    };
                  })}
                />
              </div>
              {panel(false)}
            </div>
          </div>
        );
      }}
    </BackOfficeShell>
  );
}
