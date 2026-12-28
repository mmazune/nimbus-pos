import { useMemo } from "react";

import { useBoQuery } from "./api";

export type Availability = { state: "AVAILABLE" | "LOW" | "SOLD_OUT"; left: number | null; lowAt?: number | null; source?: string; since?: string | null; byUserId?: string | null };
export type WorkspaceItem = {
  id: string;
  name: string;
  section: "FOOD" | "DRINKS";
  groupId: string | null;
  subgroupId: string | null;
  itemType: "FOOD" | "DRINK";
  station: string | null;
  price: string;
  offer: { price: string; note: string | null } | null;
  servings: Array<{ id: string; label: string | null; format: string; price: string; isDefault?: boolean }>;
  choiceGroups: Array<{ id: string; name: string; min: number; max: number; required: boolean; options: Array<{ id: string; name: string; priceDelta: string }> }>;
  availability: Availability;
};
export type WorkspaceGroup = { id: string; name: string; sortOrder: number; itemIds: string[]; subgroups: Array<{ id: string; name: string; itemIds: string[] }> };
export type Workspace = {
  version: string;
  sections: Array<{ section: "FOOD" | "DRINKS"; groups: WorkspaceGroup[]; ungroupedItemIds: string[] }>;
  items: WorkspaceItem[];
};
export type MenuItemRow = {
  id: string;
  categoryId: string;
  browseGroupId: string | null;
  browseSubgroupId: string | null;
  name: string;
  price: string;
  itemType: "FOOD" | "DRINK";
  station: string | null;
  soldAs: "AS_BOUGHT" | "MEASURE" | "RECIPE" | "NOT_TRACKED";
  stockItemId: string | null;
  isActive: boolean;
  isOffer?: boolean;
  offerPrice?: string | null;
  offerNote?: string | null;
};
export type BrowseGroup = { id: string; section: "FOOD" | "DRINKS"; name: string; sortOrder: number; isActive: boolean; subgroups: Array<{ id: string; name: string }> };
export type RecipeLine = {
  id?: string;
  inventoryItemId: string;
  inventoryItemName?: string;
  qtyPerUnit: string;
  wastePct?: string;
  unit: string;
  notes?: string | null;
  menuItemServingId?: string | null;
  modifierOptionId?: string | null;
  /** The recipe answer names the serving and the choice, not their ids (T9 to add the ids). */
  servingFormat?: string | null;
  servingLabel?: string | null;
  modifierGroupName?: string | null;
  modifierOptionName?: string | null;
};
export type Recipe = {
  menuItem: { id: string; name: string; price: string };
  servings: Array<{ id: string; label: string | null; format: string; price: string; stockAmount?: number | null }>;
  baseIngredients: RecipeLine[];
  modifierIngredients: RecipeLine[];
  servingIngredients: RecipeLine[];
};
export type RecipeCost = {
  sellingPrice: string;
  rows: Array<{ inventoryItemId: string; inventoryItemName: string; unit: string; qtyPerUnit: string; unitCost: string; extendedCost: string; inTotal: boolean; menuItemServingId: string | null; modifierOptionId: string | null }>;
  totalTheoreticalCogs: string;
  margin: string;
  marginPercent: string | null;
};

export const STATIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "KITCHEN", label: "Hot kitchen" },
  { value: "COLD_KITCHEN", label: "Cold kitchen" },
  { value: "BAR", label: "Bar" },
  { value: "DESSERT", label: "Desserts" },
  { value: "NONE", label: "No station" },
];
export const STATION_WORD: Record<string, string> = Object.fromEntries(STATIONS.map((s) => [s.value, s.label]));

export const SOLD_AS: ReadonlyArray<{ value: MenuItemRow["soldAs"]; label: string; second: string }> = [
  { value: "AS_BOUGHT", label: "As bought", second: "A bottle, a packet" },
  { value: "MEASURE", label: "A measure", second: "Tot, glass, scoop" },
  { value: "RECIPE", label: "Made from a recipe", second: "Uses ingredients" },
  { value: "NOT_TRACKED", label: "Not tracked", second: "No stock is counted" },
];
export const SOLD_AS_WORD: Record<string, string> = { AS_BOUGHT: "As bought", MEASURE: "A measure", RECIPE: "Recipe", NOT_TRACKED: "Not tracked" };

export const SECTION_WORD = { FOOD: "Food", DRINKS: "Drinks" } as const;

export function availabilityWord(a: Availability | undefined): { tone: "green" | "amber" | "red"; word: string } {
  if (!a || a.state === "AVAILABLE") return { tone: "green", word: "On" };
  if (a.state === "SOLD_OUT") return { tone: "red", word: "Sold out today" };
  return { tone: "amber", word: a.left !== null && a.left !== undefined ? `${a.left} left` : "Low" };
}

export function useMenu() {
  const ws = useBoQuery<Workspace>(["menu", "workspace"], "/api/menu/workspace", { refetchMs: 30_000 });
  const rows = useBoQuery<MenuItemRow[]>(["menu", "items"], "/api/menu/items");
  const groups = useBoQuery<BrowseGroup[]>(["menu", "groups"], "/api/menu/browse-groups");
  const byId = useMemo(() => new Map((rows.data ?? []).map((r) => [r.id, r])), [rows.data]);
  const wsById = useMemo(() => new Map((ws.data?.items ?? []).map((r) => [r.id, r])), [ws.data]);
  const groupById = useMemo(() => new Map((groups.data ?? []).map((g) => [g.id, g])), [groups.data]);
  return { ws, rows, groups, byId, wsById, groupById };
}

/** "Food › Burgers" for an item. */
export function placeOf(item: { browseGroupId?: string | null; groupId?: string | null; itemType?: string; section?: string }, groupById: Map<string, BrowseGroup>): string {
  const g = groupById.get(item.browseGroupId ?? item.groupId ?? "");
  const section = g ? SECTION_WORD[g.section] : item.section === "DRINKS" || item.itemType === "DRINK" ? "Drinks" : "Food";
  return g ? `${section} › ${g.name}` : section;
}
