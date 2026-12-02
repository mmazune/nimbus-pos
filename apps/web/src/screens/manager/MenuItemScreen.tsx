import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";

import { Banner, Button, Card, OptionTile, Pill, RoundAction, Row, RowGroup, Text } from "@/components/kit";
import { Fact, SelectInput, TextInput } from "@/components/kit/laptop";
import { boError, useBoQuery, useBoWrite } from "@/lib/backoffice/api";
import { figure, percent, toCents, ugx } from "@/lib/backoffice/money";
import {
  availabilityWord,
  SECTION_WORD,
  SOLD_AS,
  STATIONS,
  useMenu,
  type MenuItemRow,
  type Recipe,
  type RecipeLine,
} from "@/lib/backoffice/menu";
import { costPerDisplayCents, displayUnit, kindOf, useStockItems, type StockItem } from "@/lib/backoffice/stock";
import { BackOfficeShell } from "@/screens/backoffice/BackOfficeShell";
import { Failed, Section, Skeleton } from "@/screens/backoffice/parts";

type SoldAs = MenuItemRow["soldAs"];
type Line = { key: string; inventoryItemId: string; qty: string; unit: string; wastePct: string; notes: string | null };
type Form = {
  name: string;
  price: string;
  groupId: string;
  subgroupId: string;
  station: string;
  soldAs: SoldAs;
  stockItemId: string;
  isActive: boolean;
  isOffer: boolean;
  offerPrice: string;
  offerNote: string;
};

const SERVING_FORMATS = ["SHOT", "SINGLE", "DOUBLE", "GLASS", "BOTTLE", "PINT", "HALF_PINT", "JUG", "CARAFE", "CUP", "FLIGHT", "CUSTOM"].map((v) => ({ value: v, label: v.charAt(0) + v.slice(1).toLowerCase().replace("_", " ") }));
const UNITS: Record<"COUNT" | "WEIGHT" | "VOLUME", readonly string[]> = { COUNT: ["piece"], WEIGHT: ["g", "kg"], VOLUME: ["ml", "l"] };
// Every unit the API knows (apps/api units.ts): a recipe line in "pc" or "cl" gets its exact cost too (T12).
const PER_BASE: Record<string, bigint> = {
  g: 1n, gram: 1n, grams: 1n, kg: 1000n,
  ml: 1n, cl: 10n, l: 1000n, litre: 1000n,
  pc: 1000n, pcs: 1000n, piece: 1000n, pieces: 1000n, each: 1000n, unit: 1000n, slice: 1000n,
};

/** Digits only: "28,000" → "28000". Money is typed in whole shillings. */
function digits(v: string) {
  return v.replace(/[^\d]/g, "");
}

/** Exact cost of `qty unit` of an item, in cents: qty (3 decimals) × base units per unit × cost per base unit. */
function lineCostCents(item: StockItem | undefined, qty: string, unit: string): bigint | null {
  if (!item || !qty || !PER_BASE[unit]) return null;
  const [w, f = ""] = qty.split(".");
  if (!/^\d*$/.test(w) || !/^\d*$/.test(f)) return null;
  const milli = BigInt(w || "0") * 1000n + BigInt((f + "000").slice(0, 3));
  const perDisplayCents = costPerDisplayCents(item); // cents per 1000 base units
  // base units = milli * perBase / 1000; cost = base * perDisplayCents / 1000
  return (milli * PER_BASE[unit] * perDisplayCents + 500_000n) / 1_000_000n;
}

let keySeq = 0;
const newKey = () => `l${(keySeq += 1)}`;

/**
 * A menu item (drawings Manager-Item, Manager-Item-Servings and their phone
 * versions): name, price, group, station, how it is sold, the recipe with its
 * units and cost, servings with their stock amounts, the choices, the offer and
 * today's state. On T2's menu routes and T6's sold-as, recipe and serving routes.
 * The cost shown is the server's, after saving (03 section 5, D18).
 */
export function MenuItemScreen({ itemId }: { itemId: string }) {
  const router = useRouter();
  const isNew = itemId === "new";
  const m = useMenu();
  const stock = useStockItems();
  const row = m.byId.get(itemId);
  const ws = m.wsById.get(itemId);
  const recipe = useBoQuery<Recipe>(["menu", "recipe", itemId], isNew ? null : `/api/inventory/recipes/${itemId}`);
  // T9's cost per serving for the saved item: the recipe at each ingredient's moving average, waste included.
  const served = useBoQuery<{ servings: Array<{ servingId: string | null; servingLabel: string | null; cost: string | null; margin: string | null; marginPercent: string | null }> }>(["cost", "item", itemId], isNew ? null : `/api/cost/items/${itemId}`);
  const stores = useBoQuery<{ stores: Array<{ id: string; name: string; kind: string }>; stations: Array<{ station: string; storeId: string }> }>(["stock", "stores"], "/api/stores");
  const write = useBoWrite([["menu"], ["cost"]]);
  const [form, setForm] = useState<Form | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [said, setSaid] = useState<{ tone: "amber" | "red"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const servingList = useBoQuery<Array<{ id: string; label: string | null; format: string; price: string; stockAmount: number | null }>>(["menu", "servings", itemId], isNew ? null : `/api/menu/items/${itemId}/servings`);
  const [servingEdits, setServingEdits] = useState<Record<string, { price: string; amount: string }>>({});
  const [newServing, setNewServing] = useState<{ format: string; label: string; price: string; amount: string } | null>(null);
  const [choiceIds, setChoiceIds] = useState<string[] | null>(null);
  const allGroups = useBoQuery<Array<{ id: string; name: string; min: number; max: number; isActive: boolean; options: Array<{ name: string }> }>>(["menu", "modifier-groups"], "/api/menu/modifier-groups");

  // Fill the form once from what the server holds.
  const ready = isNew ? Boolean(m.groups.data && m.rows.data) : Boolean(row && recipe.data && m.groups.data);
  useEffect(() => {
    if (!ready || form) return;
    const firstGroup = (m.groups.data ?? []).find((g) => g.isActive);
    setForm(
      isNew
        ? { name: "", price: "", groupId: firstGroup?.id ?? "", subgroupId: "", station: "KITCHEN", soldAs: "RECIPE", stockItemId: "", isActive: true, isOffer: false, offerPrice: "", offerNote: "" }
        : {
            name: row!.name,
            price: digits(String(toCents(row!.price) / 100n)),
            groupId: row!.browseGroupId ?? "",
            subgroupId: row!.browseSubgroupId ?? "",
            station: row!.station ?? "NONE",
            soldAs: row!.soldAs,
            stockItemId: row!.stockItemId ?? "",
            isActive: row!.isActive,
            isOffer: Boolean(row!.isOffer),
            offerPrice: row!.offerPrice ? digits(String(toCents(row!.offerPrice) / 100n)) : "",
            offerNote: row!.offerNote ?? "",
          },
    );
    setLines((recipe.data?.baseIngredients ?? []).map((l) => ({ key: newKey(), inventoryItemId: l.inventoryItemId, qty: l.qtyPerUnit, unit: l.unit, wastePct: l.wastePct ?? "0", notes: l.notes ?? null })));
  }, [ready, form, isNew, row, recipe.data, m.groups.data]);

  useEffect(() => {
    if (choiceIds === null && (isNew || ws)) setChoiceIds((ws?.choiceGroups ?? []).map((g) => g.id));
  }, [choiceIds, isNew, ws]);

  const items = useMemo(() => [...stock.items].sort((a, b) => a.name.localeCompare(b.name)), [stock.items]);
  const group = m.groupById.get(form?.groupId ?? "");
  const groupOptions = (m.groups.data ?? []).filter((g) => g.isActive).sort((a, b) => (a.section === b.section ? a.sortOrder - b.sortOrder : a.section === "FOOD" ? -1 : 1));

  if (!ready || !form) {
    return (
      <BackOfficeShell role="manager" laptopKey="menu" phoneKey="more" panel={{ trail: [{ label: "Menu" }], title: isNew ? "New item" : "Item" }} onPhoneBack={() => void router.push("/manager/menu")}>
        {() => (recipe.isError || m.rows.isError ? <Failed what="This item" onRetry={() => void recipe.refetch()} /> : <Skeleton rows={6} />)}
      </BackOfficeShell>
    );
  }
  const f = form;
  const set = (patch: Partial<Form>) => {
    setSaid(null);
    setForm({ ...f, ...patch });
  };

  const priceCents = toCents(f.price || "0");
  const linesWithCost = lines.map((l) => ({ ...l, cents: lineCostCents(stock.byId.get(l.inventoryItemId), l.qty, l.unit) }));
  const estimate = linesWithCost.reduce((a, l) => a + (l.cents ?? 0n), 0n);
  const missingCost = linesWithCost.some((l) => l.cents === 0n);
  const makeCost = f.soldAs === "RECIPE" ? estimate : f.soldAs === "AS_BOUGHT" && f.stockItemId ? costPerDisplayCents(stock.byId.get(f.stockItemId) ?? { costPerBase: "0" }) : null;
  const station = f.station;
  const storeName = (() => {
    const link = stores.data?.stations.find((s) => s.station === station);
    const st = stores.data?.stores.find((s) => s.id === link?.storeId) ?? stores.data?.stores.find((s) => s.kind === "MAIN");
    return st?.name ?? "Main store";
  })();

  async function save() {
    setSaving(true);
    setSaid(null);
    try {
      if (!f.name.trim()) throw new Error("Give the item a name.");
      if (!f.price) throw new Error("Give the item a price.");
      if (f.soldAs === "RECIPE" && lines.some((l) => !l.inventoryItemId || !l.qty)) throw new Error("Each ingredient needs an item and an amount.");
      if ((f.soldAs === "AS_BOUGHT" || f.soldAs === "MEASURE") && !f.stockItemId) throw new Error("Choose the stock item it is sold from.");
      const g = m.groupById.get(f.groupId);
      const itemType = g?.section === "DRINKS" ? "DRINK" : "FOOD";
      const body = {
        name: f.name.trim(),
        price: Number(f.price),
        station: f.station,
        itemType,
        isActive: f.isActive,
        isOffer: f.isOffer,
        offerPrice: f.isOffer && f.offerPrice ? Number(f.offerPrice) : null,
        offerNote: f.isOffer && f.offerNote.trim() ? f.offerNote.trim() : null,
      };
      let id = itemId;
      if (isNew) {
        // The kitchen-list category (an older list the API still asks for): the one most items in this group use.
        const used = new Map<string, number>();
        for (const r of m.rows.data ?? []) if (r.browseGroupId === f.groupId) used.set(r.categoryId, (used.get(r.categoryId) ?? 0) + 1);
        const categoryId = [...used.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? m.rows.data?.[0]?.categoryId;
        const created = (await write.mutateAsync({ method: "POST", path: "/api/menu/items", body: { ...body, categoryId } })) as { id: string };
        id = created.id;
      } else {
        await write.mutateAsync({ method: "PATCH", path: `/api/menu/items/${id}`, body });
      }
      await write.mutateAsync({ method: "PATCH", path: `/api/menu/items/${id}/browse`, body: { browseGroupId: f.groupId || null, browseSubgroupId: f.subgroupId || null } });
      if (f.soldAs === "RECIPE") {
        // The recipe goes first (sold-as RECIPE needs one). The recipe route replaces every line, so the serving and choice lines go back unchanged.
        // The answer names each serving and choice line's serving or choice, not its id: match them
        // back, and refuse to save rather than turn them into base lines.
        const servingId = (l: RecipeLine) =>
          l.menuItemServingId ?? recipe.data?.servings.find((sv) => (sv.label ?? null) === (l.servingLabel ?? null) && sv.format === l.servingFormat)?.id ?? null;
        const optionId = (l: RecipeLine) =>
          l.modifierOptionId ??
          ws?.choiceGroups.find((g) => g.name === l.modifierGroupName)?.options.find((o) => o.name === l.modifierOptionName)?.id ??
          null;
        const keep = [
          ...(recipe.data?.servingIngredients ?? []).map((l: RecipeLine) => ({ l, menuItemServingId: servingId(l), modifierOptionId: null as string | null })),
          ...(recipe.data?.modifierIngredients ?? []).map((l: RecipeLine) => ({ l, menuItemServingId: null as string | null, modifierOptionId: optionId(l) })),
        ];
        if (keep.some((k) => !k.menuItemServingId && !k.modifierOptionId)) {
          throw new Error("This item's serving or choice lines could not be matched, so the recipe was not saved. The rest of the item was saved.");
        }
        const kept = keep.map(({ l, menuItemServingId, modifierOptionId }) => ({
          inventoryItemId: l.inventoryItemId,
          qtyPerUnit: l.qtyPerUnit,
          unit: l.unit,
          wastePct: l.wastePct ?? "0",
          ...(l.notes ? { notes: l.notes } : {}),
          ...(menuItemServingId ? { menuItemServingId } : {}),
          ...(modifierOptionId ? { modifierOptionId } : {}),
        }));
        await write.mutateAsync({
          method: "POST",
          path: `/api/inventory/recipes/${id}`,
          body: { ingredients: [...lines.map((l) => ({ inventoryItemId: l.inventoryItemId, qtyPerUnit: l.qty, unit: l.unit, wastePct: l.wastePct || "0", ...(l.notes ? { notes: l.notes } : {}) })), ...kept] },
        });
      }
      await write.mutateAsync({
        method: "PATCH",
        path: `/api/menu/items/${id}/sold-as`,
        body: { soldAs: f.soldAs, ...(f.soldAs === "AS_BOUGHT" || f.soldAs === "MEASURE" ? { stockItemId: f.stockItemId } : {}) },
      });
      // Servings: price and stock amount per serving, and a new one (03 section 4; T6 stock amounts).
      const pour = stock.byId.get(f.stockItemId);
      const baseUnit = pour && kindOf(pour) === "VOLUME" ? "ml" : pour && kindOf(pour) === "WEIGHT" ? "g" : "piece";
      for (const [sid, e] of Object.entries(servingEdits)) {
        if (e.price) await write.mutateAsync({ method: "PATCH", path: `/api/menu/items/${id}/servings/${sid}`, body: { price: Number(e.price) } });
        if (e.amount) await write.mutateAsync({ method: "PUT", path: `/api/menu/servings/${sid}/stock-amount`, body: { amount: e.amount, unit: baseUnit } });
      }
      if (newServing && newServing.price) {
        const created = (await write.mutateAsync({
          method: "POST",
          path: `/api/menu/items/${id}/servings`,
          body: { format: newServing.format, label: newServing.label.trim() || undefined, price: Number(newServing.price) },
        })) as { id: string };
        if (newServing.amount) await write.mutateAsync({ method: "PUT", path: `/api/menu/servings/${created.id}/stock-amount`, body: { amount: newServing.amount, unit: baseUnit } });
      }
      // Choices the guest can make: the route replaces the item's list.
      const before = (ws?.choiceGroups ?? []).map((g) => g.id).sort().join(",");
      if (choiceIds && choiceIds.slice().sort().join(",") !== before) {
        await write.mutateAsync({ method: "POST", path: `/api/menu/items/${id}/modifier-groups`, body: { groups: choiceIds.map((groupId, i) => ({ groupId, sortOrder: i })) } });
      }
      setServingEdits({});
      setNewServing(null);
      setSaid({ tone: "amber", text: `${f.name.trim()} saved.` });
      if (isNew) void router.replace(`/manager/menu/items/${id}`);
      else {
        void recipe.refetch();
        void servingList.refetch();
      }
    } catch (e) {
      setSaid({ tone: "red", text: e instanceof Error && !("status" in e) ? e.message : boError(e) });
    } finally {
      setSaving(false);
    }
  }

  async function setToday(soldOut: boolean) {
    setSaid(null);
    try {
      await write.mutateAsync({ method: "POST", path: `/api/menu/items/${itemId}/${soldOut ? "sold-out" : "available"}`, body: {} });
      setSaid({ tone: "amber", text: soldOut ? `${f.name} is sold out for today. Every terminal shows it now.` : `${f.name} is back on the menu.` });
    } catch (e) {
      setSaid({ tone: "red", text: boError(e) });
    }
  }

  const today = availabilityWord(ws?.availability);
  const trail = [{ label: "Menu", onClick: () => void router.push("/manager/menu") }, ...(group ? [{ label: `${SECTION_WORD[group.section]} › ${group.name}` }] : [])];
  const discard = () => {
    setServingEdits({});
    setNewServing(null);
    setChoiceIds(null);
    setForm(null);
    setSaid(null);
  };

  const fields = (phone: boolean) => (
    <div className={phone ? "flex flex-col gap-kit-12" : "grid grid-cols-6 gap-kit-12"}>
      <div className={phone ? "" : "col-span-2"}>
        <TextInput label="Name on the menu" value={f.name} onChange={(v) => set({ name: v })} size={phone ? "touch" : "laptop"} />
      </div>
      <div>
        <TextInput label="Price, UGX" value={f.price ? figure(BigInt(f.price) * 100n) : ""} onChange={(v) => set({ price: digits(v) })} inputMode="numeric" figures size={phone ? "touch" : "laptop"} />
      </div>
      <div className={phone ? "" : "col-span-2"}>
        <SelectInput
          label="Menu and group"
          value={f.groupId}
          onChange={(v) => set({ groupId: v, subgroupId: "" })}
          size={phone ? "touch" : "laptop"}
          options={groupOptions.map((g) => ({ value: g.id, label: `${SECTION_WORD[g.section]} › ${g.name}` }))}
        />
      </div>
      <div>
        <SelectInput label="Order goes to" value={f.station} onChange={(v) => set({ station: v })} size={phone ? "touch" : "laptop"} options={STATIONS} />
      </div>
      {group && group.subgroups.length ? (
        <div className={phone ? "" : "col-span-2"}>
          <SelectInput
            label="Sub-group"
            value={f.subgroupId}
            onChange={(v) => set({ subgroupId: v })}
            size={phone ? "touch" : "laptop"}
            options={[{ value: "", label: "None" }, ...group.subgroups.map((s) => ({ value: s.id, label: s.name }))]}
          />
        </div>
      ) : null}
    </div>
  );

  const howSold = (phone: boolean) => (
    <div className="flex flex-col gap-kit-8">
      <Text variant="sup" strong as="h2">How is it sold?</Text>
      <div className={phone ? "grid grid-cols-2 gap-kit-8" : "grid grid-cols-4 gap-kit-8"}>
        {SOLD_AS.map((s) => (
          <OptionTile key={s.value} label={s.label} second={s.second} current={f.soldAs === s.value} onClick={() => set({ soldAs: s.value })} />
        ))}
      </div>
    </div>
  );

  const stockPick =
    f.soldAs === "AS_BOUGHT" || f.soldAs === "MEASURE" ? (
      <SelectInput
        label={f.soldAs === "MEASURE" ? "Poured from" : "The stock item sold"}
        value={f.stockItemId}
        onChange={(v) => set({ stockItemId: v })}
        options={[{ value: "", label: "Choose a stock item" }, ...items.map((i) => ({ value: i.id, label: `${i.name} · ${displayUnit(i)}` }))]}
      />
    ) : null;

  const recipeTable = (phone: boolean) =>
    f.soldAs !== "RECIPE" ? null : (
      <div className="flex flex-col gap-kit-8">
        <div className="flex items-center justify-between gap-kit-12">
          <Text variant="sup" strong as="h2">{`Recipe for 1 ${f.name.trim().toLowerCase() || "item"}`}</Text>
          <Button tone="text" size={phone ? "touch" : "laptop"} icon="plus" onClick={() => setLines([...lines, { key: newKey(), inventoryItemId: "", qty: "", unit: "g", wastePct: "0", notes: null }])}>
            Add an ingredient
          </Button>
        </div>
        {linesWithCost.length === 0 ? <Text variant="sup" tone="muted">No ingredients yet. Add the first one.</Text> : null}
        {linesWithCost.map((l, idx) => {
          const it = stock.byId.get(l.inventoryItemId);
          const k = it ? kindOf(it) : null;
          const units = k ? UNITS[k] : ["g", "kg", "ml", "l", "piece"];
          return (
            <div key={l.key} className={phone ? "flex flex-col gap-kit-8 rounded-kit-control bg-kit-canvas p-kit-12" : "grid grid-cols-12 items-end gap-kit-8"}>
              <div className={phone ? "" : "col-span-5"}>
                <SelectInput
                  label="Ingredient"
                  quiet={!phone && idx > 0}
                  value={l.inventoryItemId}
                  size={phone ? "touch" : "laptop"}
                  onChange={(v) => {
                    const nk = kindOf(stock.byId.get(v) ?? { stockKind: null, unit: "" });
                    setLines(lines.map((x) => (x.key === l.key ? { ...x, inventoryItemId: v, unit: nk ? UNITS[nk][0] : x.unit } : x)));
                  }}
                  options={[{ value: "", label: "Choose an ingredient" }, ...items.map((i) => ({ value: i.id, label: i.name }))]}
                />
              </div>
              <div className={phone ? "grid grid-cols-2 gap-kit-8" : "col-span-4 grid grid-cols-2 gap-kit-8"}>
                <TextInput label="Amount" quiet={!phone && idx > 0} value={l.qty} figures inputMode="decimal" size={phone ? "touch" : "laptop"} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, qty: v.replace(/[^\d.]/g, "") } : x)))} />
                <SelectInput label="Unit" quiet={!phone && idx > 0} value={l.unit} size={phone ? "touch" : "laptop"} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, unit: v } : x)))} options={units.map((u) => ({ value: u, label: u }))} />
              </div>
              <div className={phone ? "flex items-center justify-between" : "col-span-3 flex items-center justify-end gap-kit-8"}>
                <span data-line-cost className="flex h-kit-field-sm items-center">
                  {l.cents === null ? <Text variant="sup" tone="muted">…</Text> : l.cents === 0n ? <Pill tone="amber">No cost yet</Pill> : <Text variant="body" strong>{figure(l.cents)}</Text>}
                </span>
                <RoundAction icon="close" label={`Remove ${it?.name ?? "this line"}`} size="small" tone="card" onClick={() => setLines(lines.filter((x) => x.key !== l.key))} />
              </div>
            </div>
          );
        })}
        {linesWithCost.length ? (
          <div className="flex items-center justify-between px-kit-4 pt-kit-8">
            <Text variant="body" strong>Cost to make one, as typed</Text>
            <Text variant="body" strong>{figure(estimate)}</Text>
          </div>
        ) : null}
        {(() => {
          const base = served.data?.servings.find((x) => x.servingId === null) ?? served.data?.servings[0];
          if (!base || base.cost === null) return null;
          return (
            <div className="flex items-center justify-between px-kit-4 pt-kit-4" data-served-cost>
              <Text variant="sup" tone="muted">{"As saved, with each line's waste allowed, and its margin"}</Text>
              <Text variant="sup" strong>{`UGX ${figure(toCents(base.cost))}${base.marginPercent !== null ? ` · ${Math.round(Number(base.marginPercent))}% margin` : ""}`}</Text>
            </div>
          );
        })()}
      </div>
    );

  const servings = ws?.servings ?? [];
  // The servings route holds each serving's stock amount (the recipe answer leaves it out).
  const servingRows = servingList.data ?? [];
  const pouredFrom = stock.byId.get(f.stockItemId);
  const pourKind = pouredFrom ? kindOf(pouredFrom) : null;
  const amountUnit = pourKind === "VOLUME" ? "ml" : pourKind === "WEIGHT" ? "g" : "pieces";
  const servingCard =
    f.soldAs === "MEASURE" || servings.length ? (
      <div className="flex flex-col gap-kit-8">
        <div className="flex items-center justify-between gap-kit-12">
          <Text variant="sup" strong as="h2">{pouredFrom ? `Servings · from ${pouredFrom.name}` : "Servings"}</Text>
          {!newServing ? (
            <Button tone="text" size="laptop" icon="plus" onClick={() => setNewServing({ format: "SHOT", label: "", price: "", amount: "" })}>Add a serving</Button>
          ) : null}
        </div>
        {servings.length === 0 && !newServing ? <Text variant="sup" tone="muted">No servings yet. A measure needs at least one (tot, glass, bottle).</Text> : null}
        {servings.map((sv) => {
          const sr = servingRows.find((x) => x.id === sv.id);
          const e = servingEdits[sv.id] ?? { price: "", amount: "" };
          const amount = e.amount ? Number(e.amount) * (pourKind === "COUNT" ? 1000 : 1) : sr?.stockAmount ?? 0;
          const c = pouredFrom && amount ? (BigInt(Math.round(amount)) * costPerDisplayCents(pouredFrom) + 500n) / 1000n : null;
          return (
            <div key={sv.id} className="grid grid-cols-2 items-end gap-kit-8 sm:grid-cols-12">
              <div className="col-span-2 flex sm:col-span-4 min-h-kit-field-sm flex-col justify-end">
                <Text variant="body" strong>{sv.label || sv.format.toLowerCase()}</Text>
                <Text variant="small" tone="muted">{c !== null ? `costs ${figure(c)}` : "no cost yet"}</Text>
              </div>
              <div className="sm:col-span-4">
                <TextInput label={`Takes, ${amountUnit}`} value={e.amount || (sr?.stockAmount ? String(pourKind === "COUNT" ? sr.stockAmount / 1000 : sr.stockAmount) : "")} onChange={(v) => setServingEdits({ ...servingEdits, [sv.id]: { ...e, amount: v.replace(/[^\d.]/g, "") } })} inputMode="decimal" figures />
              </div>
              <div className="sm:col-span-4">
                <TextInput label="Price, UGX" value={e.price ? figure(BigInt(e.price) * 100n) : figure(toCents(sv.price))} onChange={(v) => setServingEdits({ ...servingEdits, [sv.id]: { ...e, price: digits(v) } })} inputMode="numeric" figures />
              </div>
            </div>
          );
        })}
        {newServing ? (
          <div className="grid grid-cols-2 items-end gap-kit-8 sm:grid-cols-12 rounded-kit-control bg-kit-canvas p-kit-12">
            <div className="sm:col-span-3">
              <SelectInput label="Kind" value={newServing.format} onChange={(v) => setNewServing({ ...newServing, format: v })} options={SERVING_FORMATS} />
            </div>
            <div className="sm:col-span-3">
              <TextInput label="Name" value={newServing.label} onChange={(v) => setNewServing({ ...newServing, label: v })} placeholder="Tot" />
            </div>
            <div className="sm:col-span-3">
              <TextInput label={`Takes, ${amountUnit}`} value={newServing.amount} onChange={(v) => setNewServing({ ...newServing, amount: v.replace(/[^\d.]/g, "") })} inputMode="decimal" figures />
            </div>
            <div className="sm:col-span-3">
              <TextInput label="Price, UGX" value={newServing.price ? figure(BigInt(newServing.price) * 100n) : ""} onChange={(v) => setNewServing({ ...newServing, price: digits(v) })} inputMode="numeric" figures />
            </div>
          </div>
        ) : null}
        <Text variant="small" tone="muted">Each serving is a button on the item’s row for the waiter. Saved with the item.</Text>
      </div>
    ) : null;

  const side = (phone: boolean) => (
    <>
      <Section label={f.soldAs === "MEASURE" && servings[0] ? `Cost and margin, a ${(servings[0].label || "serving").toLowerCase()}` : "Cost and margin"} phone={phone}>
        <div className="px-kit-20">
          <Fact label="Sells for" value={ugx(priceCents)} />
          <Fact label="Costs to make" value={makeCost === null ? "Not tracked" : makeCost === 0n ? "No cost yet" : ugx(makeCost)} />
          {makeCost !== null && makeCost > 0n ? (
            <Fact label="Left over" value={`${ugx(priceCents - makeCost)} · ${percent(priceCents - makeCost, priceCents) ?? 0}%`} />
          ) : null}
          <div className="pb-kit-8">
            <Text variant="small" tone="muted">
              {missingCost
                ? "Some ingredients have no cost yet; the accountant sets them."
                : "Ingredient costs come from the accountant: the average of what is in store."}
            </Text>
          </div>
        </div>
      </Section>
      <Section label="Choices the guest can make" phone={phone}>
        {/* T12: one row per group with a plain word for whether the guest gets it on this item; a tap
            switches it (the filled tiles read as buttons and broke the one-filled-button rule). */}
        {(allGroups.data ?? []).filter((g) => g.isActive).length === 0 ? (
          <div className="px-kit-20 pb-kit-8 pt-kit-8"><Text variant="sup" tone="muted">No choice groups are set up yet.</Text></div>
        ) : (
          <RowGroup>
            {(allGroups.data ?? []).filter((g) => g.isActive).map((g) => {
              const on = (choiceIds ?? []).includes(g.id);
              return (
                <Row
                  key={g.id}
                  title={g.name}
                  line={`${g.max === 1 ? "Pick one" : "Any"} · ${g.options.length} choices · tap to ${on ? "take off" : "add"}`}
                  trailing={<Pill tone={on ? "green" : "neutral"}>{on ? "On this item" : "Not on it"}</Pill>}
                  onClick={() => setChoiceIds(on ? (choiceIds ?? []).filter((x) => x !== g.id) : [...(choiceIds ?? []), g.id])}
                />
              );
            })}
          </RowGroup>
        )}
      </Section>
      {!isNew ? (
        <Section label="Today" phone={phone} action={<Pill tone={today.tone}>{today.word}</Pill>}>
          <div className="flex flex-col gap-kit-8 px-kit-20 pb-kit-8 pt-kit-8">
            {ws?.availability.state === "SOLD_OUT" ? (
              <Button tone="tonal" size={phone ? "touch" : "laptop"} onClick={() => void setToday(false)}>Back on the menu</Button>
            ) : (
              <Button tone="danger" size={phone ? "touch" : "laptop"} onClick={() => void setToday(true)}>Mark sold out for today</Button>
            )}
          </div>
        </Section>
      ) : null}
      <Section label="Offer" phone={phone}>
        <div className="flex flex-col gap-kit-12 px-kit-20 pb-kit-8 pt-kit-8">
          <div className="grid grid-cols-2 gap-kit-8">
            <OptionTile label="No offer" current={!f.isOffer} onClick={() => set({ isOffer: false })} />
            <OptionTile label="On offer" current={f.isOffer} onClick={() => set({ isOffer: true })} />
          </div>
          {f.isOffer ? (
            <>
              <TextInput label="Offer price, UGX" value={f.offerPrice ? figure(BigInt(f.offerPrice) * 100n) : ""} onChange={(v) => set({ offerPrice: digits(v) })} inputMode="numeric" figures />
              <TextInput label="What the waiter sees" value={f.offerNote} onChange={(v) => set({ offerNote: v })} placeholder="Two for one until 19:00" />
            </>
          ) : null}
        </div>
      </Section>
      {f.soldAs !== "NOT_TRACKED" ? (
        <Section label="Stock" phone={phone}>
          <div className="px-kit-20 pb-kit-8 pt-kit-4">
            <Text variant="sup">{`When a waiter sends one, its stock leaves ${storeName}. A void marked “not made” puts it back.`}</Text>
          </div>
        </Section>
      ) : null}
    </>
  );

  const buttons = (phone: boolean) => (
    <>
      <Button tone={phone ? "tonal" : "text"} size={phone ? "touch" : "laptop"} fill={phone} onClick={discard} disabled={saving}>Discard changes</Button>
      <Button tone="filled" size={phone ? "touch" : "laptop"} fill={phone} onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save item"}</Button>
    </>
  );

  return (
    <BackOfficeShell
      role="manager"
      laptopKey="menu"
      phoneKey="more"
      panel={{
        trail,
        title: isNew ? "New item" : f.name || "Item",
        status: !isNew ? <Pill tone={f.isActive ? "green" : "neutral"}>{f.isActive ? "On the menu" : "Off the menu"}</Pill> : undefined,
        actions: buttons(false),
      }}
      phoneTitle={isNew ? "New item" : f.name || "Item"}
      phoneSummary={group ? `${SECTION_WORD[group.section]} › ${group.name}` : undefined}
      onPhoneBack={() => void router.push("/manager/menu")}
      phoneFooter={<div className="flex gap-kit-12 bg-kit-card px-kit-16 pb-kit-16 pt-kit-12 shadow-kit-foot">{buttons(true)}</div>}
    >
      {(phone) => (
        <>
          {said ? <Banner tone={said.tone} title={said.text} /> : null}
          {phone ? (
            <>
              <Card label="The item" padding="regular">
                <div className="flex flex-col gap-kit-16">
                  {fields(true)}
                  {howSold(true)}
                  {stockPick}
                </div>
              </Card>
              {f.soldAs === "RECIPE" ? <Card label="Recipe" padding="regular">{recipeTable(true)}</Card> : null}
              {servingCard ? <Card label="Servings" padding="regular">{servingCard}</Card> : null}
              {side(true)}
            </>
          ) : (
            <div className="grid grid-cols-3 items-start gap-kit-20">
              <div className="col-span-2">
                <Card label="The item" size="laptop" padding="roomy">
                  <div className="flex flex-col gap-kit-20">
                    {fields(false)}
                    {howSold(false)}
                    {stockPick}
                    {recipeTable(false)}
                    {servingCard}
                  </div>
                </Card>
              </div>
              <div className="flex flex-col gap-kit-20">{side(false)}</div>
            </div>
          )}
        </>
      )}
    </BackOfficeShell>
  );
}
