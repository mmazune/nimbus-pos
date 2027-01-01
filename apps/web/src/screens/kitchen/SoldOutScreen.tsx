/**
 * Sold out (drawings Kitchen-Sold-Out and Kitchen-Set-Number): the station's items that are out or
 * counted down, and every item when asked. Mark sold out, Back on, and Set a number — each one is
 * the availability route, so every waiter's menu greys out or shows "N left" within seconds.
 * Left out (listed): who marked it (the answer carries only an id).
 * Sold out from stock. An item the store cannot make greys by itself in block mode
 * ("Out of stock", since the ITEM_SOLD_OUT alert) or warns in warn mode ("Check stock"); the chef
 * answers either with "We have it", which lifts it until the day closes and asks for a count.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Button, Card, Field, OptionTile, Pill, Row, RowGroup, Segmented, Sheet, Text } from "@/components/kit";
import { useStations } from "@/components/kitchen/KitchenShell";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { alertsOf, useMyAlerts } from "@/lib/alerts/alerts";
import { useAuth } from "@/lib/auth/AuthProvider";
import { isBartender } from "@/lib/auth/role";
import { loadMenu, soldSince, type MenuItem } from "@/screens/order/data/menu";

import { useWide } from "../floor/useWide";
import { errorWords } from "../shared/words";
import { markAvailable, markSoldOut, setLeft, weHaveIt } from "./kitchen-data";
import { kitchenMenuKey } from "./TicketsScreen";
import { live } from "@/lib/api/live";

const QUICK = [5, 10, 12, 20];

export function SoldOutScreen() {
  const { accessToken, branchId, user } = useAuth();
  const qc = useQueryClient();
  const wide = useWide();
  const stations = useStations();
  const ctx = accessToken && branchId ? { token: accessToken, branchId } : null;
  const [view, setView] = useState<"out" | "all">("out");
  const [find, setFind] = useState("");
  const [setting, setSetting] = useState<MenuItem | null>(null);
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const q = useQuery({ queryKey: kitchenMenuKey(branchId), enabled: Boolean(ctx), queryFn: () => loadMenu(ctx!.token, ctx!.branchId), ...live(5_000) });
  const alerts = useMyAlerts();
  const stockSince = (id: string) => {
    const a = alertsOf(alerts.data, "ITEM_SOLD_OUT").find((x) => x.subjectId === id);
    return a ? hhmm(a.raisedAt) : null;
  };
  const groupName = useMemo(() => {
    const m = new Map<string, string>();
    for (const sec of q.data?.sections ?? []) for (const g of sec.groups) if (g.kind === "plain") for (const id of g.itemIds) if (!m.has(id)) m.set(id, g.name);
    return m;
  }, [q.data]);
  const mine = Object.values(q.data?.items ?? {}).filter((i) => stations.includes(i.station ?? ""));
  const outOrLow = mine.filter((i) => i.availability.state !== "available");
  const needle = find.trim().toLowerCase();
  const listed = (view === "out" ? outOrLow : mine)
    .filter((i) => !needle || i.name.toLowerCase().includes(needle) || i.initials.startsWith(needle))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, view === "all" && !needle ? 60 : 200);

  useTouchHeader({ title: isBartender(user) ? "Bar" : "Kitchen", summary: q.data ? `Sold out and low · ${outOrLow.length}` : undefined, asAt: q.dataUpdatedAt || undefined });

  async function act(id: string, fn: () => Promise<unknown>) {
    setBusy(id);
    setFailure(null);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: kitchenMenuKey(branchId) });
      void qc.invalidateQueries({ queryKey: ["kitchen", "tickets", branchId] });
    } catch (e) {
      setFailure(errorWords(e, "That did not go through. Try again."));
    } finally {
      setBusy(null);
    }
  }

  const n = Number(count.replace(/\D/g, ""));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-kitchen-soldout-screen>
      {/* On a phone the search takes its own full row (it was cut beside the tabs). */}
      <div className="flex flex-col gap-kit-12 sm:flex-row sm:flex-wrap sm:items-end">
        <Segmented
          label="Which items"
          value={view}
          onChange={(k) => setView(k as "out" | "all")}
          options={[
            { key: "out", label: `Out or low · ${outOrLow.length}` },
            { key: "all", label: `All ${mine.length} items` },
          ]}
        />
        <div className="w-full min-w-kit-0 sm:w-auto sm:flex-1">
          <Field label="Find an item" ground="page" value={find} placeholder="Name or first letters" onChange={setFind} />
        </div>
      </div>
      {failure ? <Text variant="body" tone="red">{failure}</Text> : null}
      {!q.data ? (
        <Text variant="body" tone="muted">Reading the menu…</Text>
      ) : listed.length === 0 ? (
        <Card padding="roomy" label="Nothing out">
          <Text variant="body" tone="muted">{view === "out" ? "Nothing is sold out or counted down. Choose All items to mark one." : "No item matches."}</Text>
        </Card>
      ) : (
        <Card padding="none" label="Items">
          <RowGroup>
            {listed.map((i) => {
              const a = i.availability;
              const fromStock = (a.state === "soldOut" && a.stock) || a.state === "check";
              const now =
                a.state === "soldOut" ? <Pill tone="red">{a.stock ? "Out of stock" : "Sold out"}</Pill> : a.state === "check" ? <Pill tone="amber">Check stock</Pill> : a.state === "low" ? <Pill tone="amber">{`${a.left} left`}</Pill> : <Pill tone="green">On</Pill>;
              const since = a.state === "soldOut" && a.stock ? stockSince(i.id) : null;
              const why =
                a.state === "soldOut"
                  ? a.stock
                    ? `The store has none left${since ? ` since ${since}` : ""}`
                    : soldSince(i) ? `Marked at ${soldSince(i)}` : "Marked sold out"
                  : a.state === "check"
                    ? "The store shows none left; waiters can still sell it"
                    : a.state === "low" ? "Counts down with each send" : groupName.get(i.id) ?? "";
              return (
                // On a phone the buttons go under the row (they squeezed the name to one letter a line).
                <div key={i.id} className="flex flex-col gap-kit-8 pb-kit-8 sm:flex-row sm:items-center sm:pb-kit-0 sm:pr-kit-16" data-soldout-row={i.name}>
                  <div className="min-w-kit-0 flex-1">
                    <Row title={i.name} line={[groupName.get(i.id), why].filter(Boolean).filter((v, k, arr) => arr.indexOf(v) === k).join(" · ")} trailing={now} />
                  </div>
                  <div className="flex gap-kit-8 px-kit-16 sm:px-kit-0">
                  <Button tone="tonal" size="laptop" disabled={busy !== null} onClick={() => { setSetting(i); setCount(a.state === "low" ? String(a.left) : ""); }}>
                    Set a number
                  </Button>
                  {fromStock ? (
                    <Button tone="tonal" size="laptop" data-we-have-it={i.name} disabled={busy !== null} onClick={() => void act(i.id, () => weHaveIt(ctx!, i.id))}>We have it</Button>
                  ) : a.state === "soldOut" ? (
                    <Button tone="tonal" size="laptop" disabled={busy !== null} onClick={() => void act(i.id, () => markAvailable(ctx!, i.id))}>Back on</Button>
                  ) : (
                    <Button tone="tonal" size="laptop" disabled={busy !== null} onClick={() => void act(i.id, () => markSoldOut(ctx!, i.id))}>Mark sold out</Button>
                  )}
                  </div>
                </div>
              );
            })}
          </RowGroup>
        </Card>
      )}
      <Text variant="sup" tone="muted">“We have it” sells an item the store shows as empty until the day closes, and asks the store for a count. Sold out greys the item for every waiter at once. A number counts down with each send; at 0 it is sold out. Marks and numbers clear when the day closes.</Text>
      {setting ? (
        <Sheet
          placement={wide.phone ? "bottom" : "middle"}
          title={`How many ${setting.name} are left now?`}
          summary={setting.availability.state === "low" ? `Now ${setting.availability.left} left` : "Counted by hand"}
          onClose={() => setSetting(null)}
          footer={
            <>
              <Button tone="text" onClick={() => setSetting(null)}>Cancel</Button>
              <span className="flex-1" />
              <Button tone="filled" disabled={!count || busy !== null} onClick={() => void act(setting.id, () => setLeft(ctx!, setting.id, n)).then(() => setSetting(null))}>
                {count ? `Set ${n} left` : "Type a number"}
              </Button>
            </>
          }
        >
          <Field label="Left now" value={count} inputMode="numeric" placeholder="For example 12" onChange={(v) => setCount(v.replace(/\D/g, "").slice(0, 3))} />
          <div className="grid grid-cols-4 gap-kit-8">
            {QUICK.map((k) => <OptionTile key={k} label={String(k)} current={n === k && count !== ""} onClick={() => setCount(String(k))} />)}
          </div>
          <Text variant="sup" tone="muted">{`Each send of ${setting.name} takes one. Waiters see “${count ? n : 12} left”; at 0 it greys out.`}</Text>
        </Sheet>
      ) : null}
    </div>
  );
}

function hhmm(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(d);
}
