/**
 * T8 phase 4 — the kitchen's three additions (drawings Kitchen-Low-Stock, Kitchen-Opening,
 * Kitchen-Remake; phone sizes too).
 *
 * Low stock: one banner on Tickets when the station's store is below its minimums (T6's levels and
 * the suggested request); it names the items and opens the store, where the request is ready.
 * Opening: yesterday's sold-out list (T2's reset) — "still sold out?" — Still out marks it sold out
 * again, Back on leaves it on. Remake: a sent line made again; its ingredients leave the store again
 * with the reason (T6's remake), the guest is not charged twice.
 *
 * Differences from the drawings (T8 decisions 18–19): remake makes the whole line again (the route
 * takes a line, not a number of portions, so "How many 1 of 2" is left out); the opening list shows
 * no "by Ruth A." (the reset rows carry no person) and comes from the last reset, whenever it was.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

import { Banner, Button, Card, OptionTile, Segmented, Sheet, Text } from "@/components/kit";
import { apiRequest } from "@/lib/api/client";

import { alertsOf, useMyAlerts } from "@/lib/alerts/alerts";

import { amountWords, listRequests, loadLevels, loadStores, loadSuggestion, storeForStations, type Ctx } from "../store/stock-data";
import { errorWords } from "../shared/words";
import { markAvailable, markSoldOut, type KitchenLine, type KitchenTicket } from "./kitchen-data";

/**
 * T11 phase 3: the banner reads the alert engine (T9). STORE_LOW is raised once when an item of
 * this station's store falls below its minimum and clears itself when it is back above, so the
 * banner comes and goes with no one dismissing it. A request this station sent that the store
 * keeper has not answered yet shows as a second line ("requests waiting", 04-alerts.md).
 */
export function LowStockBanner({ ctx, stations }: { ctx: Ctx | null; stations: readonly string[] }) {
  const router = useRouter();
  const alerts = useMyAlerts();
  const storeQ = useQuery({
    queryKey: ["kitchen", "station-store", ctx?.branchId, stations.join(",")],
    enabled: Boolean(ctx),
    // The suggestion is read live (every 30 s): T9 raises STORE_LOW only when stock moves, not when a
    // minimum is set, so the alert alone would miss an item set low by hand (T11 decision 19).
    refetchInterval: 30_000,
    queryFn: async () => {
      const store = storeForStations(await loadStores(ctx!), stations);
      if (!store) return null;
      const [lv, sug] = await Promise.all([loadLevels(ctx!), store.feedsFromStoreId ? loadSuggestion(ctx!, store.id) : Promise.resolve(null)]);
      return { store, kind: new Map(lv.levels.map((l) => [l.inventoryItemId, l.kind])), suggested: sug?.lines ?? [] };
    },
  });
  const store = storeQ.data?.store ?? null;
  const waitingQ = useQuery({
    queryKey: ["kitchen", "requests-waiting", ctx?.branchId, store?.id],
    enabled: Boolean(ctx && store),
    refetchInterval: 10_000,
    queryFn: () => listRequests(ctx!, { status: "REQUESTED", storeId: store!.id }),
  });
  if (!store) return null;
  const fromAlerts = alertsOf(alerts.data, "STORE_LOW").filter((a) => (a.payload as { storeId?: string } | null)?.storeId === store.id);
  const alerted = new Set(fromAlerts.map((a) => (a.payload as { inventoryItemId?: string } | null)?.inventoryItemId));
  // One row per item: the alert's words, or the live suggestion's for an item not yet alerted.
  const low = [
    ...fromAlerts,
    ...(storeQ.data?.suggested ?? [])
      .filter((l) => !alerted.has(l.inventoryItemId))
      .map((l) => ({ summary: `${l.name ?? "An item"} is below its minimum in ${store.name}`, payload: { inventoryItemId: l.inventoryItemId, onHand: l.onHand, minimum: l.minimum } as Record<string, unknown> })),
  ];
  const waiting = (waitingQ.data ?? []).filter((r) => r.toStoreId === store.id && r.status === "REQUESTED");
  if (low.length === 0 && waiting.length === 0) return null;
  const words = low
    .slice(0, 3)
    .map((a) => {
      const p = (a.payload ?? {}) as { inventoryItemId?: string; onHand?: number | string; minimum?: number | string | null };
      const kind = p.inventoryItemId ? storeQ.data?.kind.get(p.inventoryItemId) ?? null : null;
      const name = a.summary.replace(/ is below its minimum in .*$/, "");
      return p.minimum !== undefined && p.minimum !== null ? `${name} ${amountWords(Number(p.onHand ?? 0), kind)} (minimum ${amountWords(Number(p.minimum), kind)})` : name;
    })
    .join(" · ");
  const oldest = waiting.reduce<string | null>((o, r) => (!r.createdAt ? o : !o || r.createdAt < o ? r.createdAt : o), null);
  const minutes = oldest ? Math.max(0, Math.round((Date.now() - new Date(oldest).getTime()) / 60_000)) : null;
  const waitWords = waiting.length
    ? `${waiting.length === 1 ? "Your request" : `${waiting.length} requests`} to the store ${waiting.length === 1 ? "is" : "are"} waiting${minutes !== null ? ` · ${minutes} min` : ""}.`
    : "";
  return (
    <div data-kitchen-low-stock data-kitchen-alerts={low.length} data-kitchen-waiting={waiting.length}>
      <Banner
        tone="amber"
        title={low.length ? `The ${store.name} is low on ${low.length === 1 ? "1 item" : `${low.length} items`}` : waitWords}
        detail={low.length ? [`${words}${low.length > 3 ? ` · and ${low.length - 3} more` : ""}.`, waitWords || (store.feedsFromStoreId ? "A request is ready." : "")].filter(Boolean).join(" ") : undefined}
        action={{ label: waiting.length && !low.length ? "Look at the store" : "Look at the request", onClick: () => void router.push("/kitchen/store") }}
      />
    </div>
  );
}

type Yesterday = { resetAt: string | null; batchId: string | null; cleared: Array<{ menuItemId: string; name?: string; station?: string | null; wasState?: string; wasLeft?: number | null }> };

export function OpeningList({ ctx, canWrite, stations, onShown }: { ctx: Ctx | null; canWrite: boolean; stations: readonly string[]; onShown?: (shown: boolean) => void }) {
  const qc = useQueryClient();
  const [answered, setAnswered] = useState<Record<string, "out" | "on">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(() => {
    try {
      return typeof window === "undefined" ? null : window.localStorage.getItem("nimbus.kitchen.openingDone");
    } catch {
      return null;
    }
  });
  const q = useQuery({
    queryKey: ["kitchen", "yesterday", ctx?.branchId],
    enabled: Boolean(ctx && canWrite),
    queryFn: () => apiRequest<Yesterday>("/api/menu/availability/yesterday", ctx!),
    staleTime: 60_000,
  });
  const y = q.data;
  // The reset puts back on everything that was off or counted down; each one is asked about.
  // Only this screen's stations: the bar is never asked about a kitchen dish.
  const items = (y?.cleared ?? []).filter((c) => !c.station || stations.includes(c.station));
  const showing = Boolean(y?.batchId && items.length > 0 && closed !== y?.batchId);
  // The list's Done is the screen's one filled button while it shows (the tickets' Ready steps back).
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => onShown?.(showing), [showing, onShown]);
  if (!y?.batchId || !showing) return null;
  const done = () => {
    try {
      window.localStorage.setItem("nimbus.kitchen.openingDone", y.batchId as string);
    } catch {
      /* storage blocked */
    }
    setClosed(y.batchId);
  };
  const still = Object.values(answered).filter((a) => a === "out").length;
  return (
    <Card padding="regular" label="Still sold out?">
      <div className="flex flex-col gap-kit-8" data-kitchen-opening>
        <Text variant="h" as="h2">Still sold out?</Text>
        <Text variant="sup" tone="muted">{`Yesterday closed with ${items.length === 1 ? "this item" : `these ${items.length} items`} off. Tell the waiters what you have today.`}</Text>
        {items.map((c) => (
          <div key={c.menuItemId} className="flex flex-wrap items-center gap-kit-8 border-t border-kit-line pt-kit-8" data-opening-item={c.name}>
            <div className="flex min-w-kit-0 flex-1 flex-col">
              <Text variant="row">{c.name ?? "An item"}</Text>
              <Text variant="sup" tone="muted">{c.wasState === "SOLD_OUT" ? `Sold out when the day closed${y.resetAt ? ` (${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(new Date(y.resetAt))})` : ""}` : c.wasLeft !== null && c.wasLeft !== undefined ? `${c.wasLeft} left when the day closed` : "Off when the day closed"}</Text>
            </div>
            <Segmented
              label={`${c.name ?? "The item"} today`}
              options={[
                { key: "on", label: "Back on" },
                { key: "out", label: "Still out" },
              ]}
              value={answered[c.menuItemId] ?? "on"}
              onChange={async (k) => {
                if (!ctx || busy) return;
                if (k === "on") {
                  if (answered[c.menuItemId] === "out") await markAvailable(ctx, c.menuItemId).catch(() => undefined);
                  setAnswered((a) => ({ ...a, [c.menuItemId]: "on" }));
                  return;
                }
                setBusy(c.menuItemId);
                setFailure(null);
                try {
                  await markSoldOut(ctx, c.menuItemId);
                  setAnswered((a) => ({ ...a, [c.menuItemId]: "out" }));
                  await qc.invalidateQueries({ queryKey: ["kitchen", "menu", ctx.branchId] });
                } catch (e) {
                  setFailure(errorWords(e, "That did not go through. Try again."));
                } finally {
                  setBusy(null);
                }
              }}
            />
          </div>
        ))}
        {failure ? <Text variant="sup" tone="red">{failure}</Text> : null}
        <div className="flex gap-kit-8">
          <Button tone="text" onClick={done}>Not now</Button>
          <span className="flex-1" />
          <Button tone="filled" onClick={done}>{`Done${still ? ` · ${still} still out` : ""}`}</Button>
        </div>
      </div>
    </Card>
  );
}

const REASONS = ["Burnt", "Dropped", "Cooked wrong", "Something else"] as const;

export function RemakeSheet({ ctx, ticket, placement, onClose, onDone }: { ctx: Ctx; ticket: KitchenTicket; placement: "middle" | "bottom"; onClose: () => void; onDone: (words: string) => void }) {
  const live = ticket.lines.filter((l) => !l.voided);
  const [line, setLine] = useState<KitchenLine | null>(live.length === 1 ? live[0] : null);
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  async function go() {
    if (!line || !reason) return;
    setBusy(true);
    setFailure(null);
    try {
      await apiRequest(`/api/pos/orders/${ticket.orderId}/lines/${line.orderItemId}/remake`, { ...ctx, method: "POST", body: { note: reason } });
      onDone(`${line.quantity} ${line.name} made again. The stock left the store again as kitchen error.`);
    } catch (e) {
      setFailure(errorWords(e, "That did not go through. Try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet
      placement={placement}
      title={`Remake on ${ticket.table ?? "this ticket"}`}
      summary={line ? [line.name, line.serving, line.notes].filter(Boolean).join(" · ") : "Which line?"}
      onClose={onClose}
      footer={
        <>
          <Button tone="text" onClick={onClose}>Cancel</Button>
          <span className="flex-1" />
          <Button tone="filled" disabled={!line || !reason || busy} onClick={() => void go()}>
            {busy ? "Saving…" : line ? `Remake ${line.quantity} ${line.name}` : "Remake"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-kit-12" data-kitchen-remake>
        {live.length > 1 ? (
          <>
            <Text variant="sup" strong>Which line</Text>
            <div className="grid grid-cols-1 gap-kit-8 sm:grid-cols-2">
              {live.map((l) => (
                <OptionTile key={l.id} label={`${l.quantity} ${l.name}`} current={line?.id === l.id} onClick={() => setLine(l)} />
              ))}
            </div>
          </>
        ) : null}
        <Text variant="sup" strong>What happened</Text>
        <div className="grid grid-cols-2 gap-kit-8">
          {REASONS.map((r) => (
            <OptionTile key={r} label={r} current={reason === r} onClick={() => setReason(r)} />
          ))}
        </div>
        <Text variant="sup" tone="muted">
          The ingredients leave the kitchen store again, marked kitchen error, and show on the waste report. The guest is not charged twice. The ticket keeps its time.
        </Text>
        {failure ? <Text variant="sup" tone="red">{failure}</Text> : null}
      </div>
    </Sheet>
  );
}
