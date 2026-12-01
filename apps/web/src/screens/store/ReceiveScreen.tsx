/**
 * T8 phase 5 — Receive a delivery (drawings Store-Receive, Store-Receive-Phone): the supplier, then
 * each line as it comes off the van — the item, how much, the price on the invoice. The server
 * answers each line's outcome: in full, short of the order, or dearer (more than 10% over the last
 * price), which goes on the accountant's Cost changed list.
 *
 * Left out (T8 decision 21): picking the purchase order the delivery answers — no route lists open
 * purchase orders yet, so a delivery is received against its supplier, and "short of the order"
 * shows only when the server has an order to compare. Listed for T9.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Field, OptionTile, Pill, Row, RowGroup, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { errorWords } from "../shared/words";
import { loadLevels, receiveDelivery, typedAmount, type Level } from "./stock-data";

type Line = { item: Level; amount: string; unitCost: string };

const OUTCOME: Record<string, { word: string; tone: "green" | "amber" | "red" | "neutral" }> = {
  FULL: { word: "In full", tone: "green" },
  IN_FULL: { word: "In full", tone: "green" },
  SHORT: { word: "Short", tone: "red" },
  OVER: { word: "More than ordered", tone: "amber" },
  NO_ORDER: { word: "Received", tone: "green" },
};

export function ReceiveScreen() {
  const { accessToken, branchId } = useAuth();
  const qc = useQueryClient();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [supplier, setSupplier] = useState("");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<Array<{ name: string; outcome?: string; costChanged?: boolean; changePct?: number | string }> | null>(null);
  const q = useQuery({ queryKey: ["store", "levels", branchId], enabled: Boolean(ctx), queryFn: () => loadLevels(ctx!) });
  const main = q.data?.stores.find((s) => s.kind === "MAIN") ?? null;
  const items = useMemo(() => [...new Map((q.data?.levels ?? []).map((l) => [l.inventoryItemId, l])).values()], [q.data?.levels]);
  const found = query.trim() ? items.filter((i) => i.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6) : [];

  useTouchHeader({ title: "Receive", summary: main ? `Into the ${main.name}` : undefined });

  async function save() {
    if (!ctx) return;
    setBusy(true);
    setFailure(null);
    try {
      const r = await receiveDelivery(ctx, {
        supplierName: supplier.trim(),
        ...(main ? { storeId: main.id } : {}),
        lines: lines.map((l) => ({ inventoryItemId: l.item.inventoryItemId, ...typedAmount(l.amount, l.item.kind), unitCost: l.unitCost.replace(/,/g, "") })),
      });
      setResult((r.lines ?? []).map((x, i) => ({ name: lines[i]?.item.name ?? "An item", outcome: x.outcome, costChanged: x.costChanged, changePct: x.changePct })));
      setLines([]);
      await qc.invalidateQueries({ queryKey: ["store"] });
    } catch (e) {
      setFailure(errorWords(e, "The delivery was not saved. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const unitOf = (l: Level) => (l.kind === "WEIGHT" ? "kg" : l.kind === "VOLUME" ? "L" : "piece");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 overflow-y-auto px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-receive>
      {result ? (
        <Card padding="regular" label="Received">
          <div className="flex flex-col gap-kit-8" data-store-receive-result>
            <Text variant="h" as="h2">Received</Text>
            <RowGroup>
              {result.map((r, i) => (
                <Row key={i} title={r.name} line={r.costChanged ? `Dearer by ${Math.round(Number(r.changePct ?? 0))}%: on the Cost changed list` : undefined} trailing={<Pill tone={r.costChanged ? "amber" : OUTCOME[(r.outcome ?? "").split(",")[0]]?.tone ?? "neutral"}>{r.costChanged ? "Dearer" : OUTCOME[(r.outcome ?? "").split(",")[0]]?.word ?? "Received"}</Pill>} />
              ))}
            </RowGroup>
            <Button tone="tonal" onClick={() => setResult(null)}>Receive another delivery</Button>
          </div>
        </Card>
      ) : null}
      <Card padding="regular" label="The delivery">
        <div className="flex flex-col gap-kit-12">
          <Field label="Supplier" value={supplier} onChange={setSupplier} required placeholder="Green Valley Farms" />
          <Field label="Add an item" value={query} onChange={setQuery} placeholder="Find an item to add" search />
          {found.length ? (
            <div className="grid grid-cols-2 gap-kit-8 md:grid-cols-3" data-store-receive-find>
              {found.map((i) => (
                <OptionTile key={i.inventoryItemId} label={i.name} onClick={() => { setLines((ls) => (ls.some((l) => l.item.inventoryItemId === i.inventoryItemId) ? ls : [...ls, { item: i, amount: "", unitCost: "" }])); setQuery(""); }} />
              ))}
            </div>
          ) : null}
        </div>
      </Card>
      {lines.length ? (
        <Card padding="regular" label="Lines">
          <div className="flex flex-col gap-kit-12" data-store-receive-lines>
            {lines.map((l, idx) => (
              <div key={l.item.inventoryItemId} className="grid grid-cols-1 items-end gap-kit-12 md:grid-cols-3">
                <Text variant="row">{l.item.name}</Text>
                <Field label={`Amount, ${unitOf(l.item)}`} value={l.amount} onChange={(v) => setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, amount: v.replace(/[^\d.]/g, "") } : x)))} inputMode="decimal" />
                <Field label={`Price per ${unitOf(l.item)}, UGX`} value={l.unitCost ? Number(l.unitCost).toLocaleString("en-GB") : ""} onChange={(v) => setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, unitCost: v.replace(/[^\d]/g, "") } : x)))} inputMode="numeric" hint={Number(l.amount) && Number(l.unitCost) ? `Line UGX ${Math.round(Number(l.amount) * Number(l.unitCost)).toLocaleString("en-GB")}` : undefined} />
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {failure ? <Banner tone="red" title={failure} /> : null}
      {lines.length ? (
        <Button tone="filled" disabled={busy || !supplier.trim() || lines.some((l) => !Number(l.amount) || !Number(l.unitCost))} onClick={() => void save()}>
          {busy ? "Saving…" : `Receive ${lines.length === 1 ? "1 line" : `${lines.length} lines`}`}
        </Button>
      ) : null}
    </div>
  );
}
