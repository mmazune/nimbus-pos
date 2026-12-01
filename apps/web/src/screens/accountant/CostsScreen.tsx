import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Chip, Field, Pill, Row, RowGroup, Text } from "@/components/kit";
import { DataTable, Fact, SidePanel, TextInput } from "@/components/kit/laptop";
import { boCode, boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { withUnit, amountText, perBaseToDisplayCents, costPerDisplayCents, costText, displayUnit, hasCost, kindOf, useCostChanges, useLevels, useStockItems, type Movement } from "@/lib/backoffice/stock";
import { clock, dateLabel } from "@/lib/backoffice/time";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type View = "all" | "no-cost" | "changed";
const KIND_WORD = { COUNT: "Counted in pieces", WEIGHT: "Weighed", VOLUME: "Measured by volume" } as const;

/**
 * Item costs (drawings Accountant-Costs, Accountant-Phone-Costs) on T6's cost
 * routes: the same stock items the manager set up; only the accountant sets
 * what they cost. "No cost yet" and "Cost changed" (from deliveries) are views.
 * What each item sells for and its margin need the menu, which the accountant's
 * role does not read today: left out and listed.
 */
export function CostsScreen() {
  const router = useRouter();
  const items = useStockItems();
  const changes = useCostChanges();
  const levels = useLevels();
  const write = useBoWrite([["stock"]]);
  const view = (["all", "no-cost", "changed"].includes(String(router.query.view)) ? router.query.view : "all") as View;
  const itemId = typeof router.query.item === "string" ? router.query.item : undefined;
  const q = typeof router.query.q === "string" ? router.query.q.toLowerCase() : "";
  const moves = useBoQuery<{ data: Movement[] }>(["stock", "moves", itemId, "receive"], itemId ? `/api/stock/movements?inventoryItemId=${itemId}&type=RECEIVE&take=5` : null);
  const [cost, setCost] = useState("");
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [shownCount, setShownCount] = useState(15);

  const changedIds = useMemo(() => new Set((changes.data?.data ?? []).map((c) => c.inventoryItemId)), [changes.data]);
  const all = useMemo(() => [...items.items].sort((a, b) => a.name.localeCompare(b.name)), [items.items]);
  const noCost = all.filter((i) => !hasCost(i));
  const fullList = (view === "no-cost" ? noCost : view === "changed" ? all.filter((i) => changedIds.has(i.id)) : all).filter((i) => !q || i.name.toLowerCase().includes(q));
  const list = fullList.slice(0, shownCount);
  const more = fullList.length > list.length ? <Button tone="tonal" onClick={() => setShownCount(shownCount + 15)}>{`Show ${Math.min(15, fullList.length - list.length)} more`}</Button> : null;
  const item = itemId ? items.byId.get(itemId) : undefined;
  const go = (next: Record<string, string | undefined>) => {
    setSaid(null);
    setCost("");
    void router.replace({ pathname: "/accounting/costs", query: Object.fromEntries(Object.entries({ ...router.query, ...next }).filter(([, v]) => v)) as Record<string, string> }, undefined, { shallow: true });
  };

  async function save() {
    if (!item) return;
    setSaid(null);
    const unitCost = cost.replace(/[^\d]/g, "");
    try {
      if (!item.stockKind) {
        const k = kindOf(item);
        if (!k) throw new Error("This item has no kind yet (pieces, weight or volume); the manager sets it on the item.");
        try {
          await write.mutateAsync({ method: "PATCH", path: `/api/stock/items/${item.id}`, body: { stockKind: k } });
        } catch {
          throw new Error("This item is not yet set as counted in pieces, by weight or by volume. The manager sets that first; then its cost can be saved.");
        }
      }
      await write.mutateAsync({ method: "PUT", path: `/api/stock/items/${item.id}/cost`, body: { unitCost } });
      setSaid({ tone: "amber", text: `${item.name} now costs UGX ${figure(BigInt(unitCost) * 100n)} a ${displayUnit(item)}. Recipes that use it cost from this.` });
      setCost("");
    } catch (e) {
      const code = boCode(e);
      setSaid({ tone: "red", text: e instanceof Error && !("status" in e) ? e.message : code === "NO_KIND" ? "This item has no kind yet; the manager sets it on the item." : boError(e) });
    }
  }

  const panel = (phone: boolean) => {
    if (!item) return null;
    const unit = displayUnit(item);
    const k = kindOf(item);
    const here = (levels.data?.levels ?? []).filter((l) => l.inventoryItemId === item.id);
    const onHand = here.reduce((a, l) => a + l.onHand, 0);
    const worth = here.reduce((a, l) => a + toCents(l.value), 0n);
    return (
      <SidePanel title={item.name} line={k ? KIND_WORD[k] : "Not yet set as pieces, weight or volume"} onClose={() => go({ item: undefined })}>
        <div className="flex flex-col">
          <Text variant="cap" tone="muted">Cost now</Text>
          {hasCost(item) ? <Text variant="titleLg" as="p">{ugx(costPerDisplayCents(item))}</Text> : <Pill tone="amber">No cost yet</Pill>}
          <Text variant="sup" tone="muted">{`a ${unit} · the average of what is in store`}</Text>
        </div>
        <Fact label="In store" value={`${withUnit(onHand, unit)}${worth > 0n ? ` · worth ${ugx(worth)}` : ""}`} />
        {(moves.data?.data ?? []).map((m) => (
          <Fact key={m.id} label={`Bought ${dateLabel(m.createdAt)}`} value={`${withUnit(m.amount, unit)}${m.unitCost ? ` at ${figure(perBaseToDisplayCents(m.unitCost))} a ${unit}` : ""}`} />
        ))}
        {changedIds.has(item.id) ? <Banner tone="amber" title="Cost changed on a recent delivery" detail="More than 10% from the order or the average." /> : null}
        <TextInput label={`Set the cost yourself, a ${unit}`} value={cost ? `UGX ${figure(BigInt(cost.replace(/[^\d]/g, "") || "0") * 100n)}` : ""} placeholder={hasCost(item) ? `UGX ${costText(item)}` : "UGX"} onChange={(v) => setCost(v.replace(/[^\d]/g, ""))} inputMode="numeric" size={phone ? "touch" : "laptop"} />
        {said ? <Banner tone={said.tone} title={said.text} /> : null}
        <Button tone="filled" size={phone ? "touch" : "laptop"} disabled={!cost || write.isPending} onClick={() => void save()}>{write.isPending ? "Saving…" : "Save cost"}</Button>
        {phone ? <Button tone="text" onClick={() => go({ item: undefined })}>Back to the list</Button> : null}
      </SidePanel>
    );
  };

  const chips = (
    <div className="flex flex-wrap gap-kit-8">
      <Chip label="All" count={all.length} current={view === "all"} onClick={() => go({ view: undefined, item: undefined })} />
      <Chip label="No cost yet" count={noCost.length} current={view === "no-cost"} onClick={() => go({ view: "no-cost", item: undefined })} />
      <Chip label="Cost changed" count={changedIds.size} current={view === "changed"} onClick={() => go({ view: "changed", item: undefined })} />
    </div>
  );
  const search = (phone: boolean) => (
    <div className={phone ? "" : "w-kit-search-w-lg"}>
      <Field label="Find an item" search placeholder="Find an item" value={typeof router.query.q === "string" ? router.query.q : ""} onChange={(v) => go({ q: v || undefined })} size={phone ? "touch" : "laptop"} inputMode="search" />
    </div>
  );
  const empty = <Empty icon="revenue" line={view === "no-cost" ? "Every item has a cost." : view === "changed" ? "No cost changed on a delivery." : "No items match."} />;

  return (
    <BackOfficeShell
      role={["accountant", "manager"]}
      laptopKey="costs"
      phoneKey="costs"
      panel={{ title: "Item costs", meta: `${all.length} items · as at ${dateLabel(new Date())}, ${clock(new Date())}`, actions: search(false) }}
      phoneTitle="Costs"
      phoneSummary={`${noCost.length} with no cost yet`}
    >
      {(phone) => {
        if (items.query.isError) return <Failed what="Item costs" onRetry={() => void items.query.refetch()} />;
        if (!items.query.data) return <Skeleton rows={6} />;
        if (phone && item) return panel(true);
        if (phone) {
          return (
            <>
              {search(true)}
              {chips}
              <Card label="Items">
                {list.length === 0 ? empty : (
                  <RowGroup>
                    {list.map((i) => (
                      <Row
                        key={i.id}
                        title={i.name}
                        line={`a ${displayUnit(i)}${changedIds.has(i.id) ? " · cost changed" : ""}`}
                        trailing={hasCost(i) ? <Text variant="body" strong nowrap>{costText(i)}</Text> : <Pill tone="amber">No cost yet</Pill>}
                        chevron
                        onClick={() => go({ item: i.id })}
                      />
                    ))}
                  </RowGroup>
                )}
              </Card>
              {more}
            </>
          );
        }
        return (
          <div className={item ? "grid grid-cols-3 items-start gap-kit-20" : "flex flex-col gap-kit-12"}>
            <div className={item ? "col-span-2 flex flex-col gap-kit-12" : "flex flex-col gap-kit-12"}>
              {chips}
              <DataTable
                label="Item costs"
                currentId={itemId}
                onOpen={(id) => go({ item: id })}
                empty={empty}
                columns={[
                  { key: "name", label: "Item", span: 4, strong: true },
                  { key: "kind", label: "How it is counted", span: 3 },
                  { key: "unit", label: "Unit", span: 2 },
                  { key: "cost", label: "Cost, UGX", span: 3, align: "end" },
                ]}
                rows={list.map((i) => {
                  const k = kindOf(i);
                  return {
                    id: i.id,
                    label: i.name,
                    cells: {
                      name: i.name,
                      kind: k ? KIND_WORD[k] : "Not set",
                      unit: displayUnit(i),
                      cost: hasCost(i) ? (changedIds.has(i.id) ? <Pill tone="amber">{`${costText(i)} · changed`}</Pill> : costText(i)) : <Pill tone="amber">No cost yet</Pill>,
                    },
                  };
                })}
              />
              <div className="flex flex-wrap items-center justify-between gap-kit-12">
                <Text variant="sup" tone="muted">{`Showing ${list.length} of ${fullList.length}. The same items the manager set up; only you set what they cost.`}</Text>
                {more}
              </div>
            </div>
            {panel(false)}
          </div>
        );
      }}
    </BackOfficeShell>
  );
}
