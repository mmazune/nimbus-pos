/**
 * T8 phase 5 — To buy (drawings To-Buy, To-Buy-Phone): every item in the main store below its
 * minimum, with the amount that fills it to its fill-to less what is already on order, in whole
 * packs. Turning the list into a purchase order is the manager's (`pos:purchasing:write`); the store
 * keeper sees the list and tells the manager (T8 decision 22).
 */
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useMemo } from "react";

import { Button, Card, Row, RowGroup, Text } from "@/components/kit";
import { useTouchHeader } from "@/components/pos-shell/TouchShell";
import { useAuth } from "@/lib/auth/AuthProvider";

import { amountWords, loadLevels, loadToBuy } from "./stock-data";

export function ToBuyScreen() {
  const { accessToken, branchId } = useAuth();
  const router = useRouter();
  const ctx = useMemo(() => (accessToken && branchId ? { token: accessToken, branchId } : null), [accessToken, branchId]);
  const q = useQuery({
    queryKey: ["store", "to-buy", branchId],
    enabled: Boolean(ctx),
    queryFn: async () => {
      const [tb, lv] = await Promise.all([loadToBuy(ctx!), loadLevels(ctx!)]);
      const kind = new Map(lv.levels.map((l) => [l.inventoryItemId, l.kind]));
      return { lines: tb.lines.map((l) => ({ ...l, kind: kind.get(l.inventoryItemId) ?? null })) };
    },
  });
  const lines = q.data?.lines ?? [];
  useTouchHeader({ title: "To buy", summary: q.data ? `${lines.length === 1 ? "1 item" : `${lines.length} items`} below minimum` : undefined, asAt: q.dataUpdatedAt || undefined });
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-kit-14 overflow-y-auto px-kit-16 pb-kit-16 pt-kit-14 sm:px-kit-32 sm:pt-kit-16" data-store-to-buy>
      <div className="flex">
        <Button tone="text" icon="back" onClick={() => void router.push("/store/stock")}>Back to Stock</Button>
      </div>
      <Card padding="regular" label="To buy">
        <div className="flex flex-col gap-kit-8">
          {!q.data ? <Text variant="body" tone="muted">Reading the list…</Text> : lines.length === 0 ? <Text variant="body" tone="muted">Nothing is below its minimum.</Text> : null}
          <RowGroup>
            {lines.map((l) => (
              <Row
                key={l.inventoryItemId}
                title={l.name ?? "An item"}
                line={`${amountWords(l.onHand, l.kind)} on hand · minimum ${amountWords(l.minimum, l.kind)}${l.onOrder ? ` · ${amountWords(l.onOrder, l.kind)} on order` : ""}`}
                trailing={<Text variant="row">{`Buy ${amountWords(l.amount, l.kind)}`}</Text>}
              />
            ))}
          </RowGroup>
          <Text variant="sup" tone="muted">The manager turns these lines into an order for the supplier.</Text>
        </div>
      </Card>
    </div>
  );
}
