/**
 * T8 phase 5 — Count, blind (drawings Store-Count, Store-Count-Phone): pick the store, start the
 * count; each item is typed as it is on the shelf and saved against the books at that second
 * (selling goes on). The counter sees no expected number while the count is open. Closing it posts
 * the differences and closes any trip that came short into that store. A difference over the
 * venue's limit waits for a manager's note.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Chip, Field, Pill, Row, RowGroup, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { errorWords } from "../shared/words";
import { closeCount, codeOf, countLine, getCount, loadLevels, openCount, typedAmount, type Count } from "./stock-data";

export function CountScreen() {
  const { accessToken, branchId } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [count, setCount] = useState<Count | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "green" | "amber" | "red"; text: string } | null>(null);
  const q = useQuery({ queryKey: ["store", "levels", branchId], enabled: Boolean(ctx), queryFn: () => loadLevels(ctx!) });
  const stores = q.data?.stores ?? [];
  const store = stores.find((s) => s.id === (count?.storeId ?? storeId)) ?? stores[0] ?? null;
  const items = (q.data?.levels ?? []).filter((l) => l.storeId === store?.id).sort((a, b) => a.name.localeCompare(b.name));
  const saved = new Set((count?.lines ?? []).filter((l) => l.savedAt || l.counted !== null).map((l) => l.inventoryItemId));

  useTouchHeader({ title: "Count", summary: count ? `${store?.name ?? ""} · ${saved.size} of ${count.lines.length || items.length} counted` : store ? `${store.name}` : undefined });

  async function start() {
    if (!ctx || !store) return;
    setBusy("start");
    setNotice(null);
    try {
      const c = await openCount(ctx, store.id);
      setCount(c);
      setTyped({});
    } catch (e) {
      setNotice({ tone: "red", text: errorWords(e, "The count did not start. Try again.") });
    } finally {
      setBusy(null);
    }
  }

  async function save(itemId: string) {
    if (!ctx || !count) return;
    const it = items.find((i) => i.inventoryItemId === itemId);
    setBusy(itemId);
    try {
      const t = typedAmount(typed[itemId] ?? "0", it?.kind);
      await countLine(ctx, count.id, itemId, t.amount, t.unit);
      setCount(await getCount(ctx, count.id));
    } catch (e) {
      setNotice({ tone: "red", text: errorWords(e, "Not saved. Try again.") });
    } finally {
      setBusy(null);
    }
  }

  async function close() {
    if (!ctx || !count) return;
    setBusy("close");
    setNotice(null);
    try {
      const r = await closeCount(ctx, count.id);
      const trips = r.closedTrips?.length ?? 0;
      setNotice({ tone: "green", text: `The count is closed.${trips ? ` ${trips === 1 ? "1 trip that came short is" : `${trips} trips that came short are`} closed with it.` : ""}` });
      setCount(null);
      await qc.invalidateQueries({ queryKey: ["store"] });
    } catch (e) {
      const { code } = codeOf(e);
      setNotice({ tone: "amber", text: code === "NEEDS_MANAGER_NOTE" ? "A difference is over the limit. It closes once a manager writes a note." : code === "NOT_COUNTED" ? "Count every item first." : errorWords(e, "The count did not close. Try again.") });
    } finally {
      setBusy(null);
    }
  }

  const lineIds = count ? (count.lines.length ? count.lines.map((l) => l.inventoryItemId) : items.map((i) => i.inventoryItemId)) : [];
  const unitOf = (k: string | null) => (k === "WEIGHT" ? "kg" : k === "VOLUME" ? "L" : "pieces");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 overflow-y-auto px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-count>
      {notice ? <Banner tone={notice.tone} title={notice.text} /> : null}
      {!count ? (
        <Card padding="regular" label="Start a count">
          <div className="flex flex-col gap-kit-12">
            <Text variant="h" as="h2">Start a count</Text>
            {stores.length > 1 ? (
              <div className="flex flex-wrap gap-kit-8" role="group" aria-label="Stores">
                {stores.map((s) => <Chip key={s.id} label={s.name} current={s.id === store?.id} onClick={() => setStoreId(s.id)} />)}
              </div>
            ) : null}
            <Text variant="sup" tone="muted">A blind count: type what is on the shelf. The books stay hidden until it closes.</Text>
            <Button tone="filled" disabled={!store || busy === "start"} onClick={() => void start()}>{`Count the ${store?.name ?? "store"}`}</Button>
          </div>
        </Card>
      ) : (
        <Card padding="regular" label="Counting">
          <div className="flex flex-col gap-kit-8" data-store-counting={count.id}>
            <RowGroup>
              {lineIds.map((id) => {
                const it = items.find((i) => i.inventoryItemId === id);
                const done = saved.has(id);
                return (
                  <div key={id} className="grid grid-cols-1 items-end gap-kit-8 py-kit-8 md:grid-cols-3" data-count-item={it?.name}>
                    <div className="flex items-center gap-kit-8">
                      <Text variant="row">{it?.name ?? "An item"}</Text>
                      {done ? <Pill tone="green">Saved</Pill> : null}
                    </div>
                    <Field label={`On the shelf, ${unitOf(it?.kind ?? null)}`} value={typed[id] ?? ""} onChange={(v) => setTyped((t) => ({ ...t, [id]: v.replace(/[^\d.]/g, "") }))} inputMode="decimal" />
                    <Button tone="tonal" disabled={busy === id || !(typed[id] ?? "").length} onClick={() => void save(id)}>{done ? "Save again" : "Save"}</Button>
                  </div>
                );
              })}
            </RowGroup>
            {/* Close is the one filled action only once every line is counted. */}
            <Button tone={saved.size >= lineIds.length ? "filled" : "text"} disabled={busy === "close"} onClick={() => void close()}>
              {saved.size >= lineIds.length ? "Close the count" : `Close the count · ${lineIds.length - saved.size} not counted`}
            </Button>
          </div>
        </Card>
      )}
      {wide.phone ? null : <Row title="Selling goes on while you count" line="Each line is compared with the books at the second it is saved." />}
    </div>
  );
}
