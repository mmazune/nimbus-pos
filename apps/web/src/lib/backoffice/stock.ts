import { useMemo } from "react";

import { useBoQuery } from "./api";
import { figure, toCents } from "./money";

/** An inventory (stock) item as `GET /api/inventory/items` answers it. */
export type StockItem = {
  id: string;
  name: string;
  sku?: string | null;
  unit: string;
  category?: string | null;
  theoreticalUnitCost?: string | null;
  reorderLevel?: string | null;
  stockKind: "COUNT" | "WEIGHT" | "VOLUME" | null;
  packSize?: number | null;
  costPerBase: string;
  isActive: boolean;
};

export type Level = { storeId: string; inventoryItemId: string; name: string; kind: StockItem["stockKind"]; onHand: number; negative: boolean; value?: string };
export type Levels = { stores: Array<{ id: string; name: string; kind: string; feedsFromStoreId: string | null }>; levels: Level[] };
export type CostChange = {
  id: string;
  inventoryItemId: string;
  outcome?: string;
  averageBefore?: string;
  averageAfter?: string;
  unitCost?: string;
  changePct?: string | number;
  costChanged?: boolean;
  createdAt?: string;
  delivery?: { createdAt: string; supplierName: string | null };
};
export type Movement = {
  id: string;
  type: string;
  amount: number;
  storeId: string;
  inventoryItemId: string;
  reason?: string | null;
  note?: string | null;
  unitCost?: string | null;
  value?: string | null;
  userId?: string | null;
  createdAt: string;
};

const KIND_OF_UNIT: Record<string, StockItem["stockKind"]> = {
  g: "WEIGHT", gram: "WEIGHT", grams: "WEIGHT", kg: "WEIGHT",
  ml: "VOLUME", cl: "VOLUME", l: "VOLUME", litre: "VOLUME",
  pc: "COUNT", pcs: "COUNT", piece: "COUNT", pieces: "COUNT", each: "COUNT", unit: "COUNT", slice: "COUNT",
};
const DISPLAY: Record<"COUNT" | "WEIGHT" | "VOLUME", string> = { COUNT: "piece", WEIGHT: "kg", VOLUME: "L" };

/** The kind an item is counted by: its own, or the one its unit names. */
export function kindOf(item: Pick<StockItem, "stockKind" | "unit">): StockItem["stockKind"] {
  return item.stockKind ?? KIND_OF_UNIT[item.unit.trim().toLowerCase()] ?? null;
}

/** The unit amounts are shown in: piece, kg or L (03 section 3); the item's own word if it has no kind. */
export function displayUnit(item: Pick<StockItem, "stockKind" | "unit">): string {
  const k = kindOf(item);
  return k ? DISPLAY[k] : item.unit;
}

/** Whole base units (thousandths of the display unit) → "1.5", "40". */
export function amountText(base: number): string {
  const neg = base < 0;
  const abs = Math.abs(base);
  const whole = Math.floor(abs / 1000);
  const frac = abs % 1000;
  const f = frac ? `.${String(frac).padStart(3, "0").replace(/0+$/, "")}` : "";
  return `${neg ? "−" : ""}${whole.toLocaleString("en-GB")}${f}`;
}

/** Cost a display unit: cost per base unit × 1000, exact in cents. */
export function costPerDisplayCents(item: Pick<StockItem, "costPerBase">): bigint {
  // costPerBase has up to 6 decimals; × 1000 then to cents.
  const [w, f = ""] = String(item.costPerBase || "0").split(".");
  const micro = BigInt(w || "0") * 1_000_000n + BigInt((f + "000000").slice(0, 6));
  // micro-shillings per base unit × 1000 base units = milli-shillings… → cents: micro*1000/10_000
  return (micro * 1000n + 5000n) / 10_000n;
}

/** A per-base-unit price ("18", "18.5", "0.123456") → cents per display unit (× 1000), exact. */
export function perBaseToDisplayCents(perBase: string | null | undefined): bigint {
  return costPerDisplayCents({ costPerBase: perBase ?? "0" });
}

export function hasCost(item: Pick<StockItem, "costPerBase">): boolean {
  return costPerDisplayCents(item) > 0n;
}

export function costText(item: Pick<StockItem, "costPerBase">): string {
  return figure(costPerDisplayCents(item));
}

export function useStockItems(enabled = true) {
  const q = useBoQuery<StockItem[]>(["stock", "items"], enabled ? "/api/inventory/items" : null);
  const byId = useMemo(() => new Map((q.data ?? []).map((i) => [i.id, i])), [q.data]);
  return { query: q, items: (q.data ?? []).filter((i) => i.isActive), byId };
}

export function useLevels() {
  return useBoQuery<Levels>(["stock", "levels"], "/api/stock/levels");
}

export function useCostChanges() {
  return useBoQuery<{ data: CostChange[]; total: number }>(["stock", "cost-changes"], "/api/cost-changes");
}

/** Σ value of levels, in cents. */
export function sumValue(levels: readonly Level[]): bigint {
  return levels.reduce((a, l) => a + toCents(l.value), 0n);
}

/** "1.5 kg", "1 piece", "3 pieces", "0 pieces". */
export function withUnit(base: number, unit: string): string {
  const word = unit === "piece" && base !== 1000 && base !== -1000 ? "pieces" : unit;
  return `${amountText(base)} ${word}`.trim();
}
