import { useRouter } from "next/router";
import { useMemo, useState, type ReactNode } from "react";

import { Banner, Button, Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { DataTable, SelectInput, TextInput } from "@/components/kit/laptop";
import { boCode, boDetails, boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, toCents, ugx } from "@/lib/backoffice/money";
import { withUnit, amountText, perBaseToDisplayCents, costPerDisplayCents, costText, displayUnit, hasCost, useStockItems } from "@/lib/backoffice/stock";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Empty, Failed, Skeleton } from "@/screens/backoffice/parts";

type ToBuy = { storeId: string; lines: Array<{ inventoryItemId: string; name?: string; onHand: number; minimum: number; fillTo: number; onItsWay?: number; need: number; amount: number }> };
type Stores = { stores: Array<{ id: string; name: string; kind: string }> };
type DeliveryLine = { inventoryItemId: string; outcome?: string; averageBefore?: string; averageAfter?: string; costChanged?: boolean; changePct?: string | number };
type Count = {
  id: string;
  status: string;
  storeId: string;
  blind?: boolean;
  managerNote?: string | null;
  lines: Array<{ inventoryItemId: string; name?: string; counted: number | null; bookAtSave?: number | null; difference?: number | null; value?: string | null }>;
};

/** "1.5" kg → the amount the API takes, with the display unit it is typed in. */
const API_UNIT: Record<string, string> = { kg: "kg", L: "l", piece: "piece" };

function Shell({ title, trail, meta, children, actions }: { title: string; trail?: string; meta?: string; children: (phone: boolean) => ReactNode; actions?: ReactNode }) {
  const router = useRouter();
  return (
    <BackOfficeShell
      role="manager"
      laptopKey="stock"
      phoneKey="more"
      panel={{ trail: [{ label: trail ?? "Stock", onClick: () => void router.push("/manager/stock") }], title, meta, actions }}
      phoneTitle={title}
      phoneSummary={meta}
      onPhoneBack={() => void router.push("/manager/stock")}
    >
      {children}
    </BackOfficeShell>
  );
}

/** To buy (drawings To-Buy, To-Buy-Phone): everything below its minimum in the main store, suggested to fill-to, turned into one order. */
export function ToBuyScreen() {
  const router = useRouter();
  const toBuy = useBoQuery<ToBuy>(["stock", "to-buy"], "/api/to-buy");
  const items = useStockItems();
  const write = useBoWrite([["stock"]]);
  const [supplier, setSupplier] = useState("");
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string; poId?: string } | null>(null);
  const lines = toBuy.data?.lines ?? [];
  const total = lines.reduce((a, l) => {
    const it = items.byId.get(l.inventoryItemId);
    return a + (it ? (BigInt(l.amount) * costPerDisplayCents(it) + 500n) / 1000n : 0n);
  }, 0n);

  async function order() {
    setSaid(null);
    try {
      const po = (await write.mutateAsync({
        method: "POST",
        path: "/api/purchase-orders",
        body: {
          supplierName: supplier.trim(),
          lines: lines.map((l) => {
            const it = items.byId.get(l.inventoryItemId);
            const u = it ? displayUnit(it) : "piece";
            return { inventoryItemId: l.inventoryItemId, amount: amountText(l.amount).replace(/,/g, ""), unit: API_UNIT[u] ?? u, expectedUnitCost: it && hasCost(it) ? costText(it).replace(/,/g, "") : "0" };
          }),
        },
      })) as { id: string };
      setSaid({ tone: "amber", text: `Order to ${supplier.trim()} saved with ${lines.length} lines. Receive it when it arrives.`, poId: po.id });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  return (
    <Shell title="To buy">
      {(phone) =>
        toBuy.isError ? (
          <Failed what="To buy" onRetry={() => void toBuy.refetch()} />
        ) : !toBuy.data ? (
          <Skeleton rows={5} />
        ) : (
          <>
            {said ? <Banner tone={said.tone} title={said.text} action={said.poId ? { label: "Receive it now", onClick: () => void router.push(`/manager/stock/receive?order=${said.poId}&supplier=${encodeURIComponent(supplier.trim())}`) } : undefined} /> : null}
            {lines.length === 0 ? (
              <Card label="To buy"><Empty icon="purchases" line="Nothing in the main store is below its minimum." action={{ label: "Set minimums", onClick: () => void router.push("/manager/stock/stores") }} /></Card>
            ) : phone ? (
              <Card label="To buy">
                <RowGroup>
                  {lines.map((l) => {
                    const it = items.byId.get(l.inventoryItemId);
                    const u = it ? displayUnit(it) : "";
                    return <Row key={l.inventoryItemId} title={l.name ?? it?.name ?? "Item"} line={`${amountText(l.onHand)} of ${withUnit(l.minimum, u)} · fill to ${amountText(l.fillTo)}`} trailing={<Pill tone="amber">{`Buy ${withUnit(l.amount, u)}`}</Pill>} />;
                  })}
                </RowGroup>
              </Card>
            ) : (
              <DataTable
                label="To buy"
                columns={[
                  { key: "name", label: "Item", span: 4, strong: true },
                  { key: "onHand", label: "On hand", span: 2, align: "end" },
                  { key: "min", label: "Minimum", span: 2, align: "end" },
                  { key: "fill", label: "Fill to", span: 2, align: "end" },
                  { key: "buy", label: "Buy", span: 2, align: "end" },
                ]}
                rows={lines.map((l) => {
                  const it = items.byId.get(l.inventoryItemId);
                  const u = it ? displayUnit(it) : "";
                  return { id: l.inventoryItemId, label: l.name ?? "Item", cells: { name: l.name ?? it?.name ?? "Item", onHand: `${withUnit(l.onHand, u)}`, min: amountText(l.minimum), fill: amountText(l.fillTo), buy: `${withUnit(l.amount, u)}` } };
                })}
              />
            )}
            {lines.length ? (
              <Card label="Turn it into an order" size={phone ? "touch" : "laptop"} padding="roomy">
                <div className={phone ? "flex flex-col gap-kit-12" : "flex items-end gap-kit-12"}>
                  <div className="flex-1">
                    <TextInput label="Supplier" value={supplier} onChange={setSupplier} placeholder="Green Valley Farms" size={phone ? "touch" : "laptop"} />
                  </div>
                  <Button tone="filled" size={phone ? "touch" : "laptop"} disabled={!supplier.trim() || write.isPending} onClick={() => void order()}>
                    {`Order ${lines.length} item${lines.length === 1 ? "" : "s"}${total > 0n ? ` · about ${ugx(total)}` : ""}`}
                  </Button>
                </div>
              </Card>
            ) : null}
          </>
        )
      }
    </Shell>
  );
}

type RLine = { key: string; inventoryItemId: string; amount: string; unitCost: string };
let seq = 0;

/** Receive a delivery (drawing Store-Receive, on a laptop): line by line with its price; the answer shows each item's average cost before and after. */
export function ReceiveScreen() {
  const router = useRouter();
  const items = useStockItems();
  const stores = useBoQuery<Stores>(["stock", "stores"], "/api/stores");
  const write = useBoWrite([["stock"]]);
  const orderId = typeof router.query.order === "string" ? router.query.order : undefined;
  const [supplier, setSupplier] = useState(typeof router.query.supplier === "string" ? router.query.supplier : "");
  const [lines, setLines] = useState<RLine[]>([{ key: `r${++seq}`, inventoryItemId: "", amount: "", unitCost: "" }]);
  const [result, setResult] = useState<DeliveryLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receivedAlready, setReceivedAlready] = useState(false);
  const sorted = useMemo(() => [...items.items].sort((a, b) => a.name.localeCompare(b.name)), [items.items]);
  const main = stores.data?.stores.find((s) => s.kind === "MAIN");
  const total = lines.reduce((a, l) => a + (l.amount && l.unitCost ? (toCents(l.amount) * toCents(l.unitCost)) / 100n : 0n), 0n);

  async function receive() {
    setError(null);
    setReceivedAlready(false);
    try {
      const r = (await write.mutateAsync({
        method: "POST",
        path: "/api/deliveries",
        body: {
          ...(orderId ? { purchaseOrderId: orderId } : {}),
          supplierName: supplier.trim() || undefined,
          storeId: main?.id,
          lines: lines.filter((l) => l.inventoryItemId && l.amount).map((l) => {
            const it = items.byId.get(l.inventoryItemId);
            const u = it ? displayUnit(it) : "piece";
            return { inventoryItemId: l.inventoryItemId, amount: l.amount, unit: API_UNIT[u] ?? u, unitCost: l.unitCost || "0" };
          }),
        },
      })) as { lines?: DeliveryLine[] };
      setResult(r.lines ?? []);
    } catch (e) {
      const code = boCode(e);
      setError(code === "NO_KIND" ? "One item has no kind yet (piece, weight or volume). Set it on the item first." : boError(e));
      // J1: already received means nothing to type again: the way forward is the store's stock.
      setReceivedAlready(code === "PO_ALREADY_RECEIVED");
    }
  }

  return (
    <Shell title="Receive a delivery">
      {(phone) => {
        if (!items.query.data || !stores.data) return <Skeleton rows={4} />;
        if (result) {
          return (
            <Card label="Received" size={phone ? "touch" : "laptop"} padding="roomy">
              <div className="flex flex-col gap-kit-12" data-delivery-result>
                <Text variant="h" as="h2">{`Received into ${main?.name ?? "the main store"}`}</Text>
                <RowGroup>
                  {result.map((l) => {
                    const it = items.byId.get(l.inventoryItemId);
                    const u = it ? displayUnit(it) : "";
                    const before = l.averageBefore ? perBaseToDisplayCents(l.averageBefore) : 0n;
                    const after = l.averageAfter ? perBaseToDisplayCents(l.averageAfter) : 0n;
                    return (
                      <Row
                        key={l.inventoryItemId}
                        title={it?.name ?? "Item"}
                        line={`Average cost a ${u}: ${before ? figure(before) : "none"} → ${figure(after)}`}
                        trailing={l.costChanged ? <Pill tone="amber">Cost changed</Pill> : <Pill tone="green">Received</Pill>}
                      />
                    );
                  })}
                </RowGroup>
                <Text variant="sup" tone="muted">The average cost is what the accountant sees and what recipes cost from now on. A price more than 10% off goes on the accountant’s “Cost changed” list.</Text>
                <div className="flex gap-kit-8">
                  <Button tone="tonal" onClick={() => { setResult(null); setLines([{ key: `r${++seq}`, inventoryItemId: "", amount: "", unitCost: "" }]); }}>Receive another</Button>
                  <Button tone="text" onClick={() => void router.push("/manager/stock")}>See stock</Button>
                </div>
              </div>
            </Card>
          );
        }
        return (
          <Card label="Delivery" size={phone ? "touch" : "laptop"} padding="roomy">
            <div className="flex flex-col gap-kit-16">
              <TextInput label="Supplier" value={supplier} onChange={setSupplier} placeholder="Green Valley Farms" size={phone ? "touch" : "laptop"} />
              {orderId ? <Text variant="sup" tone="muted">Against the order you made from To buy.</Text> : null}
              {lines.map((l, i) => {
                const it = items.byId.get(l.inventoryItemId);
                const u = it ? displayUnit(it) : "";
                return (
                  <div key={l.key} className={phone ? "flex flex-col gap-kit-8 rounded-kit-control bg-kit-canvas p-kit-12" : "grid grid-cols-12 items-end gap-kit-8"}>
                    <div className={phone ? "" : "col-span-6"}>
                      <SelectInput label="Item" quiet={!phone && i > 0} value={l.inventoryItemId} size={phone ? "touch" : "laptop"} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, inventoryItemId: v } : x)))} options={[{ value: "", label: "Choose an item" }, ...sorted.map((s) => ({ value: s.id, label: `${s.name} · ${displayUnit(s)}` }))]} />
                    </div>
                    <div className={phone ? "grid grid-cols-2 gap-kit-8" : "col-span-6 grid grid-cols-2 gap-kit-8"}>
                      <TextInput label={`Amount${u ? `, ${u}` : ""}`} quiet={!phone && i > 0} value={l.amount} figures inputMode="decimal" size={phone ? "touch" : "laptop"} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, amount: v.replace(/[^\d.]/g, "") } : x)))} />
                      <TextInput label={`Price a ${u || "unit"}, UGX`} quiet={!phone && i > 0} value={l.unitCost} figures inputMode="numeric" size={phone ? "touch" : "laptop"} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, unitCost: v.replace(/[^\d]/g, "") } : x)))} />
                    </div>
                  </div>
                );
              })}
              <Button tone="text" icon="plus" size={phone ? "touch" : "laptop"} onClick={() => setLines([...lines, { key: `r${++seq}`, inventoryItemId: "", amount: "", unitCost: "" }])}>Add a line</Button>
              {error ? <Banner tone="red" title={error} action={receivedAlready ? { label: "Look at the stock", filled: true, onClick: () => void router.push("/manager/stock") } : undefined} /> : null}
              <Button tone={receivedAlready ? "tonal" : "filled"} size={phone ? "touch" : "laptop"} disabled={write.isPending || !lines.some((l) => l.inventoryItemId && l.amount && l.unitCost)} onClick={() => void receive()}>
                {write.isPending ? "Receiving…" : `Receive${total > 0n ? ` · ${ugx(total)}` : ""}`}
              </Button>
            </div>
          </Card>
        );
      }}
    </Shell>
  );
}

/**
 * Count (drawings Store-Count and Report-Count-Differences, on a laptop): open a
 * blind count of a store, type what is on the shelf, close it; a difference
 * above the limit needs the manager's note before it closes (R23, D23).
 */
export function CountScreen() {
  const router = useRouter();
  const countId = typeof router.query.count === "string" ? router.query.count : undefined;
  const stores = useBoQuery<Stores>(["stock", "stores"], "/api/stores");
  const items = useStockItems();
  const count = useBoQuery<Count>(["stock", "count", countId], countId ? `/api/stock-counts/${countId}` : null);
  const write = useBoWrite([["stock"]]);
  const [storeId, setStoreId] = useState("");
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [needsNote, setNeedsNote] = useState<string[] | null>(null);
  const chosen = storeId || stores.data?.stores.find((s) => s.kind === "MAIN")?.id || "";

  async function open() {
    setSaid(null);
    try {
      const c = (await write.mutateAsync({ method: "POST", path: "/api/stock-counts", body: { storeId: chosen, kind: "FULL", blind: true } })) as { id: string };
      void router.replace({ pathname: "/manager/stock/count", query: { count: c.id } }, undefined, { shallow: true });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  async function saveLines() {
    for (const [itemId, v] of Object.entries(typed)) {
      if (v === "") continue;
      const it = items.byId.get(itemId);
      const u = it ? displayUnit(it) : "piece";
      await write.mutateAsync({ method: "PUT", path: `/api/stock-counts/${countId}/lines/${itemId}`, body: { amount: v, unit: API_UNIT[u] ?? u } });
    }
  }

  async function close() {
    setSaid(null);
    try {
      await saveLines();
      if (note.trim()) await write.mutateAsync({ method: "POST", path: `/api/stock-counts/${countId}/manager-note`, body: { note: note.trim() } });
      await write.mutateAsync({ method: "POST", path: `/api/stock-counts/${countId}/close`, body: {} });
      setNeedsNote(null);
      setSaid({ tone: "amber", text: "Count closed. The differences are booked as count adjustments with your name." });
      void count.refetch();
    } catch (e) {
      const code = boCode(e);
      if (code === "NEEDS_MANAGER_NOTE") {
        const lines = boDetails<{ lines?: Array<{ inventoryItemId?: string; name?: string }> }>(e)?.lines ?? [];
        setNeedsNote(lines.map((l) => l.name ?? items.byId.get(l.inventoryItemId ?? "")?.name ?? "An item"));
        setSaid({ tone: "red", text: "A difference is above the limit. Write a note on what happened, then close." });
      } else if (code === "NOT_COUNTED") {
        setSaid({ tone: "red", text: "Every item in the count needs a number before it closes." });
      } else setSaid({ tone: "red", text: boError(e) });
    }
  }

  return (
    <Shell
      title={!countId ? "Start a count" : count.data && count.data.status !== "OPEN" ? "Count differences" : "Count"}
      meta={
        count.data
          ? `${stores.data?.stores.find((x) => x.id === count.data?.storeId)?.name ?? "Store"} · ${count.data.lines.filter((l) => l.counted !== null && l.counted !== undefined).length} of ${count.data.lines.length} counted`
          : undefined
      }
    >
      {(phone) => {
        if (!stores.data || !items.query.data) return <Skeleton rows={4} />;
        if (!countId) {
          return (
            <Card label="Start a count" size={phone ? "touch" : "laptop"} padding="roomy">
              <div className="flex flex-col gap-kit-12">
                <SelectInput label="Store" value={chosen} onChange={setStoreId} options={stores.data.stores.map((s) => ({ value: s.id, label: s.name }))} size={phone ? "touch" : "laptop"} />
                <Text variant="sup" tone="muted">A blind count: the counter types what is on the shelf and does not see the books. Selling goes on while it is open.</Text>
                {said ? <Banner tone={said.tone} title={said.text} /> : null}
                <Button tone="filled" size={phone ? "touch" : "laptop"} disabled={!chosen || write.isPending} onClick={() => void open()}>Start the count</Button>
              </div>
            </Card>
          );
        }
        if (count.isError) return <Failed what="This count" onRetry={() => void count.refetch()} />;
        if (!count.data) return <Skeleton rows={5} />;
        const c = count.data;
        const closed = c.status !== "OPEN";
        if (closed) {
          const total = c.lines.reduce((t, l) => t + toCents(l.value), 0n);
          return (
            <div className="flex max-w-4xl flex-col gap-kit-14">
              {said ? <Banner tone={said.tone} title={said.text} /> : null}
              {phone ? (
                <Card label="Count differences">
                  <RowGroup>
                    {c.lines.map((l) => {
                      const it = items.byId.get(l.inventoryItemId);
                      const u = it ? displayUnit(it) : "";
                      const d = l.difference ?? 0;
                      return (
                        <Row
                          key={l.inventoryItemId}
                          title={it?.name ?? "Item"}
                          line={`Books ${amountText(l.bookAtSave ?? 0)} · counted ${withUnit(l.counted ?? 0, u)}`}
                          trailing={<Pill tone={d === 0 ? "green" : "amber"}>{`${d > 0 ? "+" : ""}${withUnit(d, u)}`}</Pill>}
                        />
                      );
                    })}
                  </RowGroup>
                </Card>
              ) : (
                <DataTable
                  label="Count differences"
                  columns={[
                    { key: "item", label: "Item", span: 4, strong: true },
                    { key: "book", label: "Books", span: 2, align: "end" },
                    { key: "counted", label: "Counted", span: 2, align: "end" },
                    { key: "diff", label: "Difference", span: 2, align: "end" },
                    { key: "value", label: "Value, UGX", span: 2, align: "end" },
                  ]}
                  rows={c.lines.map((l) => {
                    const it = items.byId.get(l.inventoryItemId);
                    const u = it ? displayUnit(it) : "";
                    const d = l.difference ?? 0;
                    return {
                      id: l.inventoryItemId,
                      label: it?.name ?? "Item",
                      cells: {
                        item: it?.name ?? "Item",
                        book: `${withUnit(l.bookAtSave ?? 0, u)}`,
                        counted: `${withUnit(l.counted ?? 0, u)}`,
                        diff: <Pill tone={d === 0 ? "green" : "amber"}>{`${d > 0 ? "+" : ""}${withUnit(d, u)}`}</Pill>,
                        value: figure(toCents(l.value)),
                      },
                    };
                  })}
                />
              )}
              <Card label="Manager's note" size={phone ? "touch" : "laptop"} padding="roomy">
                <div className="flex flex-col gap-kit-4">
                  <Text variant="cap" tone="muted">{`Difference in value: ${ugx(total)}`}</Text>
                  <Text variant="body">{c.managerNote ? `Manager's note: “${c.managerNote}”` : "No note was needed."}</Text>
                </div>
              </Card>
            </div>
          );
        }
        return (
          <div className="flex max-w-2xl flex-col gap-kit-14">
            {said ? <Banner tone={said.tone} title={said.text} /> : null}
            <Card label="Count lines" size={phone ? "touch" : "laptop"}>
              <RowGroup>
                {c.lines.map((l) => {
                  const it = items.byId.get(l.inventoryItemId);
                  const u = it ? displayUnit(it) : "";
                  return (
                    <Row
                      key={l.inventoryItemId}
                      title={l.name ?? it?.name ?? "Item"}
                      line={closed && l.difference !== null && l.difference !== undefined ? `Difference ${l.difference > 0 ? "+" : ""}${withUnit(l.difference, u)}${l.value ? ` · ${ugx(l.value)}` : ""}` : `Counted in ${u}`}
                      trailing={
                        closed ? (
                          <Text variant="body" strong nowrap>{l.counted === null ? "Not counted" : `${withUnit(l.counted, u)}`}</Text>
                        ) : (
                          <div className="w-kit-tile">
                            <TextInput label={`${l.name ?? it?.name ?? "Item"}, ${u}`} quiet value={typed[l.inventoryItemId] ?? (l.counted !== null && l.counted !== undefined ? amountText(l.counted).replace(/,/g, "") : "")} onChange={(v) => setTyped({ ...typed, [l.inventoryItemId]: v.replace(/[^\d.]/g, "") })} inputMode="decimal" figures />
                          </div>
                        )
                      }
                    />
                  );
                })}
              </RowGroup>
            </Card>
            {!closed ? (
              <Card label="Close the count" size={phone ? "touch" : "laptop"} padding="roomy">
                <div className="flex flex-col gap-kit-12">
                  {needsNote ? <Text variant="sup">{`Above the limit: ${needsNote.join(", ")}.`}</Text> : null}
                  <TextInput label="Manager's note" value={note} onChange={setNote} placeholder="What happened: found the case in the cold room…" size={phone ? "touch" : "laptop"} hint="Needed when a difference is above the larger of 2% and UGX 20,000." />
                  <Button tone="filled" size={phone ? "touch" : "laptop"} disabled={write.isPending} onClick={() => void close()}>{write.isPending ? "Closing…" : "Close the count"}</Button>
                </div>
              </Card>
            ) : (
              <Card label="Closed" size={phone ? "touch" : "laptop"} padding="roomy">
                <Text variant="body">Closed.</Text>
              </Card>
            )}
          </div>
        );
      }}
    </Shell>
  );
}
