/**
 * The store keeper's Stock (drawings Store-Stock, Take-Out-Terminal; phone sizes).
 * One store at a time: each item's amount on hand; a chosen item opens beside the list with its
 * minimum and fill to (set them here) and every movement that moved it in any store (sale, remake,
 * take-out, issue, receive, count), newest first, each with its store. Take out of stock and To buy are one tap away.
 *
 * Left out (T8 decision 20): the minimum and fill to of an item that is not below its minimum are
 * not shown — `GET /api/stock/levels` does not answer them (only the suggestion does, for the low
 * ones); setting them works for every item. Listed.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Chip, Field, Pill, Row, RowGroup, Text } from "@/components/kit";
import { alertsOf, useMyAlerts } from "@/lib/alerts/alerts";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { errorWords } from "../shared/words";
import { TakeOutSheet } from "./StockSheets";
import { amountWords, loadLevels, loadMovements, loadSuggestion, setLevels, typedAmount, type Level } from "./stock-data";
import { live } from "@/lib/api/live";

const MOVE_WORD: Record<string, string> = {
  RECEIVE: "Delivery received",
  ISSUE_OUT: "Issued to a station",
  ISSUE_IN: "Received from the store",
  SALE: "Sold",
  SALE_REVERSAL: "Void, not made: back",
  REMAKE: "Remake, kitchen error",
  WASTE: "Taken out, spoiled or broken",
  STAFF_MEAL: "Staff meal",
  ON_THE_HOUSE: "On the house",
  MISSING: "Missing",
  FOUND: "Found",
  COUNT_ADJUST: "Count difference",
  RETURN_TO_SUPPLIER: "Returned to supplier",
  OPENING: "Opening amount",
};

function when(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(new Date(iso));
}

export function StockScreen() {
  const { accessToken, branchId, user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [takingOut, setTakingOut] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const canLevels = Boolean(user?.permissions?.includes("pos:store:levels:write"));
  const canTakeOut = Boolean(user?.permissions?.includes("pos:stock:take-out"));
  const canToBuy = Boolean(user?.permissions?.includes("pos:purchasing:read"));

  const q = useQuery({ queryKey: ["store", "levels", branchId], enabled: Boolean(ctx), ...live(15_000), queryFn: () => loadLevels(ctx!) });
  const stores = q.data?.stores ?? [];
  const store = stores.find((s) => s.id === storeId) ?? stores.find((s) => s.kind === "MAIN") ?? stores[0] ?? null;
  // An item below its minimum in this store is also told by the alert engine (STORE_LOW, TO_BUY).
  const alerts = useMyAlerts();
  const lowAlerts = new Set(
    alertsOf(alerts.data, "STORE_LOW", "TO_BUY")
      .map((a) => a.payload as { storeId?: string; inventoryItemId?: string } | null)
      .filter((p) => p?.storeId === store?.id && p?.inventoryItemId)
      .map((p) => p!.inventoryItemId as string),
  );
  const rows = (q.data?.levels ?? []).filter((l) => l.storeId === store?.id).sort((a, b) => a.name.localeCompare(b.name));
  const item = rows.find((l) => l.inventoryItemId === itemId) ?? null;
  const sugQ = useQuery({ queryKey: ["store", "suggestion", branchId, store?.id], enabled: Boolean(ctx && store?.feedsFromStoreId), queryFn: () => loadSuggestion(ctx!, store!.id) });
  const low = new Map((sugQ.data?.lines ?? []).map((l) => [l.inventoryItemId, l]));
  const movesQ = useQuery({ queryKey: ["store", "movements", branchId, item?.inventoryItemId], enabled: Boolean(ctx && item), queryFn: () => loadMovements(ctx!, { inventoryItemId: item!.inventoryItemId, take: 30 }) });

  useTouchHeader({ title: "Stock", summary: store ? `${store.name} · ${rows.length === 1 ? "1 item" : `${rows.length} items`}` : undefined, asAt: q.dataUpdatedAt || undefined });

  const panel = item ? (
    <ItemPanel
      key={item.inventoryItemId}
      item={item}
      low={low.get(item.inventoryItemId) ?? null}
      canLevels={canLevels && Boolean(store)}
      moves={(movesQ.data ?? []).map((m) => ({ ...m, storeName: stores.find((x) => x.id === m.storeId)?.name ?? null }))}
      onSave={async (minimum, fillTo) => {
        if (!ctx || !store) return;
        const a = typedAmount(minimum, item.kind);
        const b = typedAmount(fillTo, item.kind);
        await setLevels(ctx, store.id, item.inventoryItemId, a.amount, b.amount, a.unit);
        setNotice(`${item.name}: minimum and fill to saved.`);
        await qc.invalidateQueries({ queryKey: ["store"] });
      }}
    />
  ) : (
    <Text variant="body" tone="muted">Choose an item to see its levels and every movement.</Text>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-stock>
      {notice ? <Banner tone="green" title={notice} /> : null}
      <div className="flex flex-col gap-kit-8 sm:flex-row sm:items-center">
        {/* One store is a name, not a choice (a lone chip read as a button). */}
        {stores.length > 1 ? (
          <div className="flex flex-wrap gap-kit-8" role="group" aria-label="Stores">
            {stores.map((s) => <Chip key={s.id} label={s.name} current={s.id === store?.id} onClick={() => { setStoreId(s.id); setItemId(null); }} />)}
          </div>
        ) : (
          <Text variant="row">{store?.name ?? ""}</Text>
        )}
        <span className="hidden flex-1 sm:block" />
        <div className="grid grid-cols-2 gap-kit-8 sm:flex">
        {canToBuy ? <Button tone="tonal" onClick={() => void router.push("/store/to-buy")}>To buy</Button> : null}
        {canTakeOut ? <Button tone="tonal" onClick={() => { setNotice(null); setTakingOut(true); }}>Take out of stock</Button> : null}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-kit-20">
        <div className={["min-h-0 min-w-kit-0 flex-1 overflow-y-auto", wide.phone && item ? "hidden" : ""].join(" ")}>
          <Card padding="regular" label="Items">
            {!q.data ? <Text variant="body" tone="muted">Reading the stock…</Text> : rows.length === 0 ? <Text variant="body" tone="muted">Nothing is kept in this store yet.</Text> : null}
            <RowGroup>
              {rows.map((l) => {
                const lo = low.get(l.inventoryItemId);
                const alerted = lowAlerts.has(l.inventoryItemId);
                return (
                  <Row
                    key={l.inventoryItemId}
                    title={l.name}
                    line={lo ? `Below its minimum of ${amountWords(lo.minimum, l.kind)} · fill to ${amountWords(lo.fillTo, l.kind)}` : l.negative ? "Below zero: count it" : undefined}
                    trailing={l.negative ? <Pill tone="red">{`Below zero · ${amountWords(l.onHand, l.kind)}`}</Pill> : lo || alerted ? <Pill tone="amber">{`Low · ${amountWords(l.onHand, l.kind)}`}</Pill> : <Text variant="row">{amountWords(l.onHand, l.kind)}</Text>}
                    current={l.inventoryItemId === item?.inventoryItemId}
                    chevron
                    onClick={() => setItemId(l.inventoryItemId)}
                  />
                );
              })}
            </RowGroup>
          </Card>
        </div>
        {wide.phone ? (
          item ? (
            <div className="flex w-full flex-col gap-kit-12">
              <Button tone="text" onClick={() => setItemId(null)}>Back to the items</Button>
              <Card padding="regular" label={item.name}>{panel}</Card>
            </div>
          ) : null
        ) : (
          <aside className="w-kit-sheet-wide-gap flex-none overflow-y-auto">
            <Card padding="roomy" label="The item">{panel}</Card>
          </aside>
        )}
      </div>
      {takingOut && ctx ? (
        <TakeOutSheet
          ctx={ctx}
          placement={wide.phone ? "bottom" : "middle"}
          items={rows}
          onClose={() => setTakingOut(false)}
          onDone={(w) => {
            setTakingOut(false);
            setNotice(w);
            void qc.invalidateQueries({ queryKey: ["store"] });
          }}
        />
      ) : null}
    </div>
  );
}

function ItemPanel({ item, low, canLevels, moves, onSave }: { item: Level; low: { minimum: number; fillTo: number } | null; canLevels: boolean; moves: Array<{ id: string; type: string; amount: number; createdAt: string; note?: string | null; storeName?: string | null }>; onSave: (minimum: string, fillTo: string) => Promise<void> }) {
  const [minimum, setMinimum] = useState(low ? String(low.minimum / 1000) : "");
  const [fillTo, setFillTo] = useState(low ? String(low.fillTo / 1000) : "");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const unit = item.kind === "WEIGHT" ? "kg" : item.kind === "VOLUME" ? "L" : "pieces";
  return (
    <div className="flex flex-col gap-kit-12" data-store-item={item.name}>
      <Text variant="h" as="h2">{item.name}</Text>
      <Text variant="body">{`${amountWords(item.onHand, item.kind)} on hand`}</Text>
      {canLevels ? (
        <>
          <div className="grid grid-cols-2 gap-kit-12">
            <Field label={`Minimum, ${unit}`} value={minimum} onChange={(v) => setMinimum(v.replace(/[^\d.]/g, ""))} inputMode="decimal" />
            <Field label={`Fill to, ${unit}`} value={fillTo} onChange={(v) => setFillTo(v.replace(/[^\d.]/g, ""))} inputMode="decimal" />
          </div>
          <Text variant="sup" tone="muted">Below the minimum the item joins the suggested request, up to the fill to.</Text>
          {failure ? <Text variant="sup" tone="red">{failure}</Text> : null}
          <Button
            tone="filled"
            disabled={busy || !minimum || !fillTo || Number(fillTo) < Number(minimum)}
            onClick={async () => {
              setBusy(true);
              setFailure(null);
              try {
                await onSave(minimum, fillTo);
              } catch (e) {
                setFailure(errorWords(e, "Not saved. Try again."));
              } finally {
                setBusy(false);
              }
            }}
          >
            Save the levels
          </Button>
        </>
      ) : null}
      <Text variant="row">Movements</Text>
      <RowGroup>
        {moves.map((m) => (
          <Row key={m.id} title={MOVE_WORD[m.type] ?? m.type} line={[m.storeName, when(m.createdAt), m.note].filter(Boolean).join(" · ")} trailing={<Text variant="row" tone={m.amount < 0 ? "red" : "green"}>{`${m.amount > 0 ? "+" : ""}${amountWords(m.amount, item.kind)}`}</Text>} />
        ))}
      </RowGroup>
      {moves.length === 0 ? <Text variant="sup" tone="muted">No movement yet.</Text> : null}
    </div>
  );
}
