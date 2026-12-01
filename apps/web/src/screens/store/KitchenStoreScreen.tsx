/**
 * T8 phase 5 — the chef's and bartender's Store (drawings Kitchen-Store, Chef-Request-Phone,
 * Request-Received-Short, Chef-Waste-Phone; the kitchen's bar gains Store).
 *
 * The station's own store: what is below its minimum, with the suggested request ready (T6:
 * up to fill to, less what is on its way, in whole packs) — one tap asks the store it is fed from.
 * Requests on their way are received here with the receiver's own PIN; one that came short shows
 * its loss. Take out of stock for what leaves unsold.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Pill, Row, RowGroup, Text } from "@/components/kit";
import { useStations } from "@/components/kitchen/KitchenShell";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { errorWords } from "../shared/words";
import { ReceiveSheet, TakeOutSheet } from "./StockSheets";
import { amountWords, askFromSuggestion, listRequests, loadLevels, loadStores, loadSuggestion, storeForStations, type StoreRequest } from "./stock-data";

const STATUS: Record<string, { word: string; tone: "brand" | "amber" | "green" | "red" | "neutral" }> = {
  REQUESTED: { word: "Waiting for the store", tone: "brand" },
  ISSUED: { word: "On its way", tone: "amber" },
  RECEIVED: { word: "Received", tone: "green" },
  RECEIVED_SHORT: { word: "Received short", tone: "red" },
  DECLINED: { word: "Declined", tone: "neutral" },
  NOT_ARRIVED: { word: "Did not arrive", tone: "red" },
};

export function KitchenStoreScreen() {
  const { accessToken, branchId, user } = useAuth();
  const qc = useQueryClient();
  const stations = useStations();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [receiving, setReceiving] = useState<StoreRequest | null>(null);
  const [takingOut, setTakingOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const canAsk = Boolean(user?.permissions?.includes("pos:store:request"));
  const canTakeOut = Boolean(user?.permissions?.includes("pos:stock:take-out"));

  const q = useQuery({
    queryKey: ["kitchen", "store", branchId, stations.join(",")],
    enabled: Boolean(ctx),
    refetchInterval: 15_000,
    queryFn: async () => {
      const data = await loadStores(ctx!);
      const store = storeForStations(data, stations);
      const [lv, sug, reqs] = await Promise.all([
        loadLevels(ctx!),
        store?.feedsFromStoreId ? loadSuggestion(ctx!, store.id) : Promise.resolve(null),
        store ? listRequests(ctx!, { storeId: store.id }) : Promise.resolve([] as StoreRequest[]),
      ]);
      const feeder = data.stores.find((s) => s.id === store?.feedsFromStoreId) ?? null;
      return { store, feeder, levels: lv.levels, suggestion: sug?.lines ?? [], requests: reqs.filter((r) => r.toStoreId === store?.id) };
    },
  });
  const d = q.data;
  const names = useMemo(() => new Map((d?.levels ?? []).map((l) => [l.inventoryItemId, { name: l.name, kind: l.kind }])), [d?.levels]);
  const mine = (d?.levels ?? []).filter((l) => l.storeId === d?.store?.id);
  const lowIds = new Set((d?.suggestion ?? []).map((l) => l.inventoryItemId));
  const open = (d?.requests ?? []).filter((r) => r.status === "REQUESTED" || r.status === "ISSUED");
  const recent = (d?.requests ?? []).filter((r) => r.status !== "REQUESTED" && r.status !== "ISSUED").slice(0, 5);

  useTouchHeader({ title: "Store", summary: d?.store ? `${d.store.name}${d.suggestion.length ? ` · ${d.suggestion.length} low` : ""}` : undefined, asAt: q.dataUpdatedAt || undefined });

  async function ask() {
    if (!ctx || !d?.store) return;
    setBusy(true);
    setFailure(null);
    try {
      await askFromSuggestion(ctx, d.store.id);
      setNotice(`Asked the ${d.feeder?.name ?? "store"} for ${d.suggestion.length === 1 ? "1 item" : `${d.suggestion.length} items`}.`);
      await qc.invalidateQueries({ queryKey: ["kitchen", "store"] });
      await qc.invalidateQueries({ queryKey: ["kitchen", "low-stock"] });
    } catch (e) {
      setFailure(errorWords(e, "The request was not sent. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const lineWords = (r: StoreRequest) =>
    r.lines.map((l) => `${names.get(l.inventoryItemId)?.name ?? "An item"} ${amountWords(r.status === "REQUESTED" ? l.requested : l.issued ?? l.requested, names.get(l.inventoryItemId)?.kind)}`).join(" · ");

  if (q.isError) {
    return (
      <div className="p-kit-24">
        <Card padding="roomy" label="The store did not load">
          <div className="flex flex-col items-start gap-kit-12">
            <Text variant="h">The store did not load</Text>
            <Button tone="tonal" onClick={() => void q.refetch()}>Try again</Button>
          </div>
        </Card>
      </div>
    );
  }
  if (!d) return <div className="p-kit-24"><Text variant="body" tone="muted">Reading the store…</Text></div>;

  const ready = (
    <Card padding="regular" label="Running low">
      <div className="flex flex-col gap-kit-8" data-kitchen-store-suggestion>
        <Text variant="h" as="h2">{d.suggestion.length ? `Running low · ${d.suggestion.length}` : "Nothing is low"}</Text>
        {d.suggestion.length ? (
          <>
            <RowGroup>
              {d.suggestion.map((l) => {
                const kind = names.get(l.inventoryItemId)?.kind;
                return <Row key={l.inventoryItemId} title={l.name ?? "An item"} line={`${amountWords(l.onHand, kind)} here · minimum ${amountWords(l.minimum, kind)}${l.onItsWay ? ` · ${amountWords(l.onItsWay, kind)} on its way` : ""}`} trailing={<Text variant="body" tone="muted">{amountWords(l.amount, kind)}</Text>} />;
              })}
            </RowGroup>
            <Text variant="sup" tone="muted">The amount on the right is asked for: up to the item’s full level, in whole packs.</Text>
            {canAsk ? (
              <Button tone="filled" disabled={busy} onClick={() => void ask()}>
                {busy ? "Asking…" : `Ask the ${d.feeder?.name ?? "store"}`}
              </Button>
            ) : null}
          </>
        ) : (
          <Text variant="sup" tone="muted">Every item is at or above its minimum.</Text>
        )}
      </div>
    </Card>
  );

  const trips = (
    <Card padding="regular" label="Requests">
      <div className="flex flex-col gap-kit-8" data-kitchen-store-requests>
        <Text variant="h" as="h2">Requests</Text>
        {open.length + recent.length === 0 ? <Text variant="sup" tone="muted">No requests yet.</Text> : null}
        <RowGroup>
          {[...open, ...recent].map((r) => (
            <Row
              key={r.id}
              title={lineWords(r)}
              line={[
                r.status === "RECEIVED_SHORT"
                  ? `${r.lines.filter((l) => (l.shortBy ?? 0) > 0).map((l) => `${amountWords(l.shortBy, names.get(l.inventoryItemId)?.kind)} short`).join(", ")}${Number(r.transitLoss ?? 0) > 0 ? `, UGX ${Math.round(Number(r.transitLoss)).toLocaleString("en-GB")} on the trip` : ""}`
                  : STATUS[r.status]?.word ?? r.status,
              ].join(" · ")}
              trailing={r.status === "ISSUED" && canAsk ? <Button tone="tonal" size="laptop" onClick={() => { setNotice(null); setReceiving(r); }}>Receive</Button> : <Pill tone={STATUS[r.status]?.tone ?? "neutral"}>{STATUS[r.status]?.word ?? r.status}</Pill>}
            />
          ))}
        </RowGroup>
      </div>
    </Card>
  );

  const stock = (
    <Card padding="regular" label="In this store">
      <div className="flex flex-col gap-kit-8" data-kitchen-store-stock>
        <div className="flex flex-col gap-kit-8 sm:flex-row sm:items-center sm:justify-between">
          <Text variant="h" as="h2">{`In the ${d.store?.name ?? "store"}`}</Text>
          {canTakeOut ? <Button tone="tonal" size="laptop" onClick={() => { setNotice(null); setTakingOut(true); }}>Take out of stock</Button> : null}
        </div>
        <RowGroup>
          {mine.slice(0, 12).map((l) => (
            <Row
              key={l.inventoryItemId}
              title={l.name}
              line={lowIds.has(l.inventoryItemId) ? `${amountWords(l.onHand, l.kind)} · below its minimum` : amountWords(l.onHand, l.kind)}
              trailing={l.onHand < 0 ? <Pill tone="red">Below zero</Pill> : lowIds.has(l.inventoryItemId) ? <Pill tone="amber">Low</Pill> : <Pill tone="green">In stock</Pill>}
            />
          ))}
        </RowGroup>
        {mine.length === 0 ? <Text variant="sup" tone="muted">Nothing is kept in this store yet.</Text> : null}
      </div>
    </Card>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-kitchen-store>
      {notice ? <Banner tone="green" title={notice} /> : null}
      {failure ? <Banner tone="red" title={failure} /> : null}
      {!d.store ? (
        <Text variant="body" tone="muted">No store is set up for this station yet. A manager sets the stores up.</Text>
      ) : wide.phone ? (
        <>
          {ready}
          {trips}
          {stock}
        </>
      ) : (
        <div className="grid min-h-0 grid-cols-2 gap-kit-16">
          <div className="flex flex-col gap-kit-16">
            {ready}
            {trips}
          </div>
          {stock}
        </div>
      )}
      {receiving && ctx ? (
        <ReceiveSheet
          ctx={ctx}
          placement={wide.phone ? "bottom" : "middle"}
          request={receiving}
          names={names}
          onClose={() => setReceiving(null)}
          onDone={(r) => {
            setReceiving(null);
            setNotice(r.status === "RECEIVED_SHORT" ? "Received short. The gap stays on the trip until a count of this store." : "Received in full.");
            void qc.invalidateQueries({ queryKey: ["kitchen", "store"] });
          }}
        />
      ) : null}
      {takingOut && ctx ? (
        <TakeOutSheet
          ctx={ctx}
          placement={wide.phone ? "bottom" : "middle"}
          items={mine.length ? mine : d.levels}
          onClose={() => setTakingOut(false)}
          onDone={(w) => {
            setTakingOut(false);
            setNotice(w);
            void qc.invalidateQueries({ queryKey: ["kitchen", "store"] });
          }}
        />
      ) : null}
    </div>
  );
}
