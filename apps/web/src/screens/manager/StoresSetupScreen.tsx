import { useRouter } from "next/router";
import { useState } from "react";

import { Banner, Button, Card, Field, OptionTile, Pill, Row, RowGroup, Sheet, Text } from "@/components/kit";
import { SelectInput, SheetLayer, TextInput } from "@/components/kit/laptop";
import { boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { STATION_WORD } from "@/lib/backoffice/menu";
import { withUnit, amountText, displayUnit, useStockItems } from "@/lib/backoffice/stock";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, Skeleton } from "@/screens/backoffice/parts";

type Store = { id: string; name: string; kind: "MAIN" | "SECONDARY" | "POINT"; feedsFromStoreId: string | null; isActive: boolean };
type Stores = { stores: Store[]; stations: Array<{ station: string; storeId: string }> };
type Suggestion = { storeId: string; lines: Array<{ inventoryItemId: string; name?: string; onHand: number; minimum: number; fillTo: number; onItsWay: number; amount: number }> };

const KIND_WORD = { MAIN: "Main store", SECONDARY: "Second store", POINT: "Point store" } as const;
const STATIONS = ["KITCHEN", "COLD_KITCHEN", "BAR", "DESSERT"] as const;

/**
 * Stores set-up (drawings Stores-Setup, Stores-Setup-Phone): the chain of stores
 * (main, an optional second, point stores) and what feeds each; which station
 * takes from which store; and an item's minimum and fill-to in a store, with the
 * items below their minimum now. On T6's stores routes.
 */
export function StoresSetupScreen() {
  const router = useRouter();
  const stores = useBoQuery<Stores>(["stock", "stores"], "/api/stores");
  const list = (stores.data?.stores ?? []).filter((s) => s.isActive);
  const chosen = list.find((s) => s.id === router.query.store) ?? list[0];
  const below = useBoQuery<Suggestion>(["stock", "suggestion", chosen?.id], chosen ? `/api/stores/${chosen.id}/suggestion` : null);
  const items = useStockItems();
  const write = useBoWrite([["stock"]]);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"SECONDARY" | "POINT">("POINT");
  const [feeds, setFeeds] = useState("");
  const [lvl, setLvl] = useState({ itemId: "", minimum: "", fillTo: "" });

  async function run(w: Parameters<typeof write.mutateAsync>[0], ok: string) {
    setSaid(null);
    try {
      await write.mutateAsync(w);
      setSaid({ tone: "amber", text: ok });
      return true;
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
      return false;
    }
  }
  const storeName = (id: string | null | undefined) => list.find((s) => s.id === id)?.name ?? "Main store";
  const main = list.find((s) => s.kind === "MAIN");
  const item = items.byId.get(lvl.itemId);
  const unit = item ? displayUnit(item) : "";

  const chain = (phone: boolean) => (
    <Card label="Stores" size={phone ? "touch" : "laptop"}>
      <RowGroup>
        {list.map((s) => (
          <Row
            key={s.id}
            title={s.name}
            line={s.kind === "MAIN" ? "Main store · deliveries arrive here" : `${KIND_WORD[s.kind]} · fed from ${storeName(s.feedsFromStoreId)}`}
            current={s.id === chosen?.id}
            chevron
            onClick={() => void router.replace({ pathname: router.pathname, query: { store: s.id } }, undefined, { shallow: true })}
          />
        ))}
      </RowGroup>
      <div className="p-kit-16">
        <Button tone="tonal" size={phone ? "touch" : "laptop"} icon="plus" onClick={() => { setName(""); setFeeds(main?.id ?? ""); setSheet(true); }}>New store</Button>
      </div>
    </Card>
  );

  const stationsCard = (phone: boolean) => (
    <Card label="Which station takes from which store" size={phone ? "touch" : "laptop"} padding="roomy">
      <div className="flex flex-col gap-kit-12">
        <Text variant="cap" tone="muted" as="h2">Which station takes from which store</Text>
        {STATIONS.map((st) => {
          const link = stores.data?.stations.find((l) => l.station === st);
          return (
            <SelectInput
              key={st}
              label={STATION_WORD[st]}
              size={phone ? "touch" : "laptop"}
              value={link?.storeId ?? main?.id ?? ""}
              onChange={(v) => void run({ method: "PUT", path: `/api/stores/stations/${st}`, body: { storeId: v } }, `${STATION_WORD[st]} now takes from ${storeName(v)}.`)}
              options={list.map((s) => ({ value: s.id, label: s.name }))}
            />
          );
        })}
        <Text variant="small" tone="muted">A station with no store of its own takes from the main store. A sale is never stopped by the stock record.</Text>
      </div>
    </Card>
  );

  const levelsCard = (phone: boolean) =>
    !chosen ? null : (
      <Card label={`Minimum and fill-to in ${chosen.name}`} size={phone ? "touch" : "laptop"} padding="roomy">
        <div className="flex flex-col gap-kit-12">
          <Text variant="cap" tone="muted" as="h2">{`Minimum and fill-to · ${chosen.name}`}</Text>
          <SelectInput
            label="Item"
            size={phone ? "touch" : "laptop"}
            value={lvl.itemId}
            onChange={(v) => setLvl({ ...lvl, itemId: v })}
            options={[{ value: "", label: "Choose an item" }, ...[...items.items].sort((a, b) => a.name.localeCompare(b.name)).map((i) => ({ value: i.id, label: `${i.name} · ${displayUnit(i)}` }))]}
          />
          <div className="grid grid-cols-2 gap-kit-8">
            <TextInput label={`Minimum${unit ? `, ${unit}` : ""}`} value={lvl.minimum} onChange={(v) => setLvl({ ...lvl, minimum: v.replace(/[^\d.]/g, "") })} inputMode="decimal" figures size={phone ? "touch" : "laptop"} />
            <TextInput label={`Fill to${unit ? `, ${unit}` : ""}`} value={lvl.fillTo} onChange={(v) => setLvl({ ...lvl, fillTo: v.replace(/[^\d.]/g, "") })} inputMode="decimal" figures size={phone ? "touch" : "laptop"} />
          </div>
          <Button
            tone="filled"
            size={phone ? "touch" : "laptop"}
            disabled={!item || !lvl.minimum || !lvl.fillTo || write.isPending}
            onClick={() =>
              void run(
                { method: "PUT", path: `/api/stores/${chosen.id}/levels/${lvl.itemId}`, body: { minimum: lvl.minimum, fillTo: lvl.fillTo, unit: unit === "L" ? "l" : unit } },
                `${item?.name}: below ${lvl.minimum} ${unit} it goes on the list, filled to ${lvl.fillTo} ${unit}.`,
              ).then((ok) => ok && setLvl({ itemId: "", minimum: "", fillTo: "" }))
            }
          >
            Save minimum and fill-to
          </Button>
          <Text variant="sup" strong>Below minimum now</Text>
          {(below.data?.lines ?? []).length === 0 ? (
            <Text variant="sup" tone="muted">Nothing in this store is below its minimum.</Text>
          ) : (
            <RowGroup>
              {below.data!.lines.map((l) => {
                const it = items.byId.get(l.inventoryItemId);
                const u = it ? displayUnit(it) : "";
                return (
                  <Row
                    key={l.inventoryItemId}
                    title={l.name ?? it?.name ?? "Item"}
                    line={`${withUnit(l.onHand, u)} · minimum ${amountText(l.minimum)} · fill to ${amountText(l.fillTo)}`}
                    trailing={<Pill tone="amber">{`Needs ${withUnit(l.amount, u)}`}</Pill>}
                  />
                );
              })}
            </RowGroup>
          )}
        </div>
      </Card>
    );

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="stock"
      phoneKey="more"
      panel={{ trail: [{ label: "Stock", onClick: () => void router.push("/manager/stock") }], title: "Stores set-up", meta: `${list.length} store${list.length === 1 ? "" : "s"}` }}
      phoneTitle="Stores set-up"
      phoneSummary={`${list.length} stores`}
      onPhoneBack={() => void router.push("/manager/more")}
    >
      {(phone) => (
        <>
          {said ? <Banner tone={said.tone} title={said.text} /> : null}
          {stores.isError ? (
            <Failed what="The stores" onRetry={() => void stores.refetch()} />
          ) : !stores.data ? (
            <Skeleton rows={5} />
          ) : phone ? (
            <>
              {chain(true)}
              {stationsCard(true)}
              {levelsCard(true)}
            </>
          ) : (
            <div className="grid grid-cols-3 items-start gap-kit-20">
              <div className="flex flex-col gap-kit-20">
                {chain(false)}
                {stationsCard(false)}
              </div>
              <div className="col-span-2">{levelsCard(false)}</div>
            </div>
          )}
          {sheet ? (
            <SheetLayer>
              <Sheet
                placement={phone ? "bottom" : "side"}
                title="New store"
                onClose={() => setSheet(false)}
                footer={
                  <>
                    <Button tone="text" onClick={() => setSheet(false)}>Cancel</Button>
                    <Button
                      tone="filled"
                      fill
                      disabled={!name.trim() || write.isPending}
                      onClick={() => void run({ method: "POST", path: "/api/stores", body: { name: name.trim(), kind, feedsFromStoreId: feeds || undefined } }, `${name.trim()} added.`).then((ok) => ok && setSheet(false))}
                    >
                      Add the store
                    </Button>
                  </>
                }
              >
                <Field label="Name" value={name} onChange={setName} placeholder="Kitchen store" />
                <div className="grid grid-cols-2 gap-kit-8">
                  <OptionTile label="Point store" second="Beside a station" current={kind === "POINT"} onClick={() => setKind("POINT")} />
                  <OptionTile label="Second store" second="Between main and points" current={kind === "SECONDARY"} onClick={() => setKind("SECONDARY")} />
                </div>
                <SelectInput label="Fed from" value={feeds} onChange={setFeeds} options={list.filter((s) => s.kind !== "POINT").map((s) => ({ value: s.id, label: s.name }))} />
              </Sheet>
            </SheetLayer>
          ) : null}
        </>
      )}
    </BackOfficeShell>
  );
}
