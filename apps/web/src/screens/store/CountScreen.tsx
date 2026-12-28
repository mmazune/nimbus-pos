/**
 * T8 phase 5, T14 lift — Count, blind (drawings Store-Count, Store-Count-Phone): pick the store, start the
 * count; each item is typed as it is on the shelf and saved against the books at that second
 * (selling goes on). The counter sees no expected number while the count is open. Closing it posts
 * the differences and closes any trip that came short into that store. A difference over the
 * venue's limit waits for a manager's note.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Banner, Button, Card, Chip, Key, Pill, Row, RowGroup, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { useWide } from "../floor/useWide";
import { errorWords, shortNumber } from "../shared/words";
import { amountWords, closeCount, codeOf, countLine, getCount, loadLevels, openCount, typedAmount, type Count } from "./stock-data";

export function CountScreen() {
  const { accessToken, branchId } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [count, setCount] = useState<Count | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "green" | "amber" | "red"; text: string } | null>(null);
  const [openOne, setOpenOne] = useState<{ id: string; number: string | null } | null>(null);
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
      const { code, details } = codeOf(e);
      // A store no item was ever put in has nothing on its list: say so, and how items get there.
      setNotice(
        code === "NOTHING_TO_COUNT"
          ? { tone: "amber", text: `No item is kept in the ${store.name} yet, so there is nothing to count. Items join a store when a delivery or a move puts them there.` }
          : { tone: "red", text: errorWords(e, "The count did not start. Try again.") },
      );
      // The refusal names the open count, so the way forward is to open it here.
      const busyOn = code === "ITEM_ON_OPEN_COUNT" ? (details?.items as Array<{ countId?: string; countNumber?: string | number }> | undefined)?.[0] : undefined;
      setOpenOne(busyOn?.countId ? { id: busyOn.countId, number: busyOn.countNumber != null ? String(busyOn.countNumber) : null } : null);
    } finally {
      setBusy(null);
    }
  }

  async function openTheOpenOne() {
    if (!ctx || !openOne) return;
    setBusy("start");
    try {
      setCount(await getCount(ctx, openOne.id));
      setTyped({});
      setNotice(null);
      setOpenOne(null);
    } catch (e) {
      setNotice({ tone: "red", text: errorWords(e, "That count did not open. Try again.") });
    } finally {
      setBusy(null);
    }
  }

  async function save(itemId: string): Promise<boolean> {
    if (!ctx || !count) return false;
    const it = items.find((i) => i.inventoryItemId === itemId);
    setBusy(itemId);
    try {
      const t = typedAmount(typed[itemId] ?? "0", it?.kind);
      await countLine(ctx, count.id, itemId, t.amount, t.unit);
      setCount(await getCount(ctx, count.id));
      return true;
    } catch (e) {
      setNotice({ tone: "red", text: errorWords(e, "Not saved. Try again.") });
      return false;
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
  // T14 (T11 decision 28's lift): the list beside one entry pane, "Item n of N", the kit's keypad.
  const firstOpen = lineIds.find((id) => !saved.has(id)) ?? null;
  const current = picked && lineIds.includes(picked) ? picked : firstOpen;
  const at = current ? lineIds.indexOf(current) + 1 : 0;
  const cur = current ? items.find((i) => i.inventoryItemId === current) : undefined;
  const curTyped = current ? typed[current] ?? "" : "";
  const press = (k: string) => {
    if (!current) return;
    setTyped((t) => {
      const v = t[current] ?? "";
      const next = k === "back" ? v.slice(0, -1) : k === "clear" ? "" : k === "." ? (v.includes(".") ? v : `${v || "0"}.`) : `${v}${k}`.replace(/^0(\d)/, "$1");
      return { ...t, [current]: next.slice(0, 9) };
    });
  };
  const countedWords = (id: string) => {
    const l = count?.lines.find((x) => x.inventoryItemId === id);
    const it = items.find((i) => i.inventoryItemId === id);
    return l && l.counted !== null && l.counted !== undefined ? amountWords(Number(l.counted), it?.kind ?? null) : null;
  };
  async function saveAndNext() {
    if (!current) return;
    const ok = await save(current);
    if (ok) setPicked(lineIds.find((id) => id !== current && !saved.has(id)) ?? null);
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 overflow-y-auto px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-count>
      {notice ? <Banner tone={notice.tone} title={notice.text} /> : null}
      {!count ? (
        <Card padding="regular" label="Start a count">
          <div className="flex flex-col gap-kit-12">
            <Text variant="h" as="h2">{openOne ? "A count is still open" : "Start a count"}</Text>
            {stores.length > 1 ? (
              <div className="flex flex-wrap gap-kit-8" role="group" aria-label="Stores">
                {stores.map((s) => <Chip key={s.id} label={s.name} current={s.id === store?.id} onClick={() => setStoreId(s.id)} />)}
              </div>
            ) : null}
            <Text variant="sup" tone="muted">{openOne ? "Its items cannot go on a second count. Open it, count what is left and close it; then a new count can start." : "A blind count: type what is on the shelf. The books stay hidden until it closes."}</Text>
            {openOne ? (
              // The refused start steps back; the open count is the one action now.
              <Button tone="filled" disabled={busy === "start"} onClick={() => void openTheOpenOne()}>{openOne.number ? `Open count ${shortNumber(openOne.number)} and finish it` : "Open the count still open"}</Button>
            ) : (
              <Button tone="filled" disabled={!store || busy === "start"} onClick={() => void start()}>{`Count the ${store?.name ?? "store"}`}</Button>
            )}
          </div>
        </Card>
      ) : (
        <div className={wide.phone ? "flex flex-col gap-kit-14" : "flex min-h-0 flex-1 items-start gap-kit-20"} data-store-counting={count.id}>
          {wide.phone ? null : (
            <div className="min-w-kit-0 flex-1"><Card padding="regular" label="Items to count">
              <div className="flex min-h-0 flex-col gap-kit-8">
                <Text variant="sup" tone="muted">Selling carries on while you count.</Text>
                <RowGroup>
                  {lineIds.map((id) => {
                    const it = items.find((i) => i.inventoryItemId === id);
                    const done = saved.has(id);
                    return (
                      <div key={id} data-count-item={it?.name}>
                        <Row
                          title={it?.name ?? "An item"}
                          line={unitOf(it?.kind ?? null)}
                          current={id === current}
                          onClick={() => setPicked(id)}
                          trailing={done ? <Pill tone="green">{`${countedWords(id) ?? ""} · Counted`.replace(/^ · /, "")}</Pill> : id === current ? <Pill tone="brand">Now</Pill> : undefined}
                        />
                      </div>
                    );
                  })}
                </RowGroup>
              </div>
            </Card></div>
          )}
          <div className={wide.phone ? undefined : "w-kit-sheet-side flex-none"}><Card padding="regular" label="Count this item">
            <div className="flex flex-col gap-kit-12" data-count-pane data-count-item-now={cur?.name}>
              {current ? (
                <>
                  <Text variant="cap" tone="muted">{`Item ${at} of ${lineIds.length} · ${saved.size} counted`}</Text>
                  <div className="flex items-baseline justify-between gap-kit-12">
                    <Text variant="h" as="h2">{cur?.name ?? "An item"}</Text>
                    <Text variant="sup" tone="muted">{unitOf(cur?.kind ?? null)}</Text>
                  </div>
                  <div className="flex min-h-kit-row items-center justify-end rounded-kit-control bg-kit-field px-kit-16" aria-live="polite" data-count-typed>
                    <span className="text-kit-big text-kit-text">{curTyped || "0"}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-kit-8" data-count-keys>
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", cur?.kind === "COUNT" || !cur?.kind ? "clear" : ".", "0", "back"].map((k) => (
                      <Key key={k} size="pin" label={k === "back" ? "⌫" : k === "clear" ? "Clear" : k} name={k === "back" ? "Delete one digit" : k === "clear" ? "Clear the number" : k === "." ? "Point" : undefined} disabled={busy === current} onPress={() => press(k)} />
                    ))}
                  </div>
                  <Button tone="filled" disabled={busy === current || !curTyped.length} onClick={() => void saveAndNext()}>
                    {busy === current ? "Saving…" : curTyped.length ? `Save ${curTyped} and next` : "Type the count to save"}
                  </Button>
                </>
              ) : (
                <Text variant="body" tone="muted">Every item is counted. Close the count to post the differences.</Text>
              )}
              {/* Close is the one filled action only once every line is counted. */}
              <Button tone={current ? "text" : "filled"} disabled={busy === "close"} onClick={() => void close()}>
                {saved.size >= lineIds.length ? "Close the count" : `Close the count · ${lineIds.length - saved.size} not counted`}
              </Button>
            </div>
          </Card></div>
          {wide.phone ? (
            <Card padding="regular" label="Items to count">
              <RowGroup>
                {lineIds.map((id) => {
                  const it = items.find((i) => i.inventoryItemId === id);
                  return (
                    <div key={id} data-count-item={it?.name}>
                      <Row title={it?.name ?? "An item"} line={unitOf(it?.kind ?? null)} current={id === current} onClick={() => setPicked(id)} trailing={saved.has(id) ? <Pill tone="green">Counted</Pill> : undefined} />
                    </div>
                  );
                })}
              </RowGroup>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
