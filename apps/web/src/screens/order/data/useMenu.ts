/**
 * The menu for the order screen: one `GET /api/menu/workspace` call, then the changed-since
 * endpoint every few seconds, so a sold-out item turns grey on every open terminal within
 * ten seconds and a "3 left" counts down without reloading the menu.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import { alertsKey, type StaffAlert } from "@/lib/alerts/alerts";

import { applyAvailability, loadAvailabilityChanges, loadMenu, loadStockAvailability, type ApiAvailability, type MenuWorkspace } from "./menu";

/** How often the terminal asks what changed. Two polls fit inside the 10-second promise. */
export const AVAILABILITY_POLL_MS = 4_000;

/** T11: how often the stock answers are read (sold out from stock: warn, block, "We have it"). */
export const STOCK_POLL_MS = 5_000;

/**
 * A stock block carries no time (no availability row is written); the ITEM_SOLD_OUT alert the
 * engine raised at the crossing does, and a waiter is told it (04-alerts.md). Its raise time is the
 * "since"; without the alert, no time is shown (never this terminal's clock).
 */
function withStockSince(changes: Array<{ menuItemId: string; availability: ApiAvailability }>, alerts: readonly StaffAlert[] | undefined) {
  return changes.map((c) => {
    if (c.availability.state !== "SOLD_OUT" || c.availability.since) return c;
    const a = (alerts ?? []).find((x) => x.kind === "ITEM_SOLD_OUT" && x.subjectId === c.menuItemId);
    return a ? { ...c, availability: { ...c.availability, since: a.raisedAt } } : c;
  });
}

export const menuKey = (branchId: string | null | undefined) => ["order-screen", "menu", branchId] as const;

export function useMenu(ctx: { token: string; branchId: string } | null) {
  const qc = useQueryClient();
  const branchId = ctx?.branchId;
  // The server's cursor; until the first answer, a window back from now (re-applying a change is harmless).
  const cursorRef = useRef<string | null>(null);

  const menuQ = useQuery({
    queryKey: menuKey(branchId),
    enabled: Boolean(ctx),
    queryFn: async () => {
      const started = new Date(Date.now() - 60_000).toISOString();
      const menu = await loadMenu(ctx!.token, ctx!.branchId);
      cursorRef.current = cursorRef.current ?? started;
      return menu;
    },
    staleTime: 5 * 60_000,
  });

  useQuery({
    queryKey: ["order-screen", "menu-changes", branchId],
    enabled: Boolean(ctx && menuQ.data),
    refetchInterval: AVAILABILITY_POLL_MS,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const since = cursorRef.current ?? new Date(Date.now() - 60_000).toISOString();
      const res = await loadAvailabilityChanges(ctx!.token, ctx!.branchId, since);
      cursorRef.current = res.cursor;
      if (res.items.length) {
        // A hand change carries no stock reason: it may grey an item, but it never lifts a stock
        // block or a "Check stock" (the stock poll, which merges both, decides those).
        qc.setQueryData<MenuWorkspace>(menuKey(branchId), (cur) =>
          cur
            ? applyAvailability(
                cur,
                res.items.filter((c) => {
                  const now = cur.items[c.menuItemId]?.availability;
                  const fromStock = now?.state === "check" || (now?.state === "soldOut" && now.stock);
                  return !fromStock || c.availability.state === "SOLD_OUT";
                }),
              )
            : cur,
        );
      }
      return res.items.length;
    },
  });

  useQuery({
    queryKey: ["order-screen", "menu-stock", branchId],
    enabled: Boolean(ctx && menuQ.data),
    refetchInterval: STOCK_POLL_MS,
    refetchIntervalInBackground: false,
    retry: false,
    queryFn: async () => {
      const items = await loadStockAvailability(ctx!.token, ctx!.branchId);
      const alerts = qc.getQueryData<StaffAlert[]>(alertsKey(branchId));
      qc.setQueryData<MenuWorkspace>(menuKey(branchId), (cur) => (cur ? applyAvailability(cur, withStockSince(items, alerts)) : cur));
      return items.length;
    },
  });

  return menuQ;
}

/** After a sold-out answer from the server, read what changed now instead of waiting for the next poll. */
export function refreshAvailabilityNow(qc: ReturnType<typeof useQueryClient>, branchId: string | null | undefined) {
  void qc.refetchQueries({ queryKey: ["order-screen", "menu-stock", branchId] });
  return qc.refetchQueries({ queryKey: ["order-screen", "menu-changes", branchId] });
}
