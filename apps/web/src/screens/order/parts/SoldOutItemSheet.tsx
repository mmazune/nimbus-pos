/**
 * T11 phase 2 — a waiter taps a grey item: why it is out and since when (02 section 5, point 3).
 * When the stock record is the reason (T9 block mode) a person with the availability right
 * (supervisor, manager; chef and bartender on their own screen) can answer "We have it": it sells
 * until the day closes and the store is asked for a count.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button, Sheet, Text } from "@/components/kit";

import { weHaveIt } from "../../kitchen/kitchen-data";
import { errorWords } from "../../shared/words";
import { soldSince, type MenuItem } from "../data/menu";
import { refreshAvailabilityNow } from "../data/useMenu";

type Props = {
  item: MenuItem;
  placement: "bottom" | "middle";
  ctx: { token: string; branchId: string } | null;
  /** pos:menu:availability:write */
  canAnswer: boolean;
  onClose: () => void;
  onAnswered: (words: string) => void;
};

export function SoldOutItemSheet({ item, placement, ctx, canAnswer, onClose, onAnswered }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const a = item.availability;
  const stock = a.state === "soldOut" && Boolean(a.stock);
  const since = soldSince(item);
  const why = stock
    ? `The store has none left to make it${since ? `, since ${since}` : ""}.`
    : `The kitchen marked it sold out${since ? ` at ${since}` : ""}.`;

  async function answer() {
    if (!ctx || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await weHaveIt(ctx, item.id);
      await refreshAvailabilityNow(qc, ctx.branchId);
      onAnswered(`${item.name} is back on until the day closes. The store is asked to count it.`);
    } catch (e) {
      setFailure(errorWords(e, "That did not go through. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      placement={placement}
      title={`${item.name} · ${stock ? "out of stock" : "sold out"}`}
      summary={why}
      onClose={onClose}
      footer={
        stock && canAnswer ? (
          <>
            <Button tone="text" onClick={onClose}>Cancel</Button>
            <span className="flex-1" />
            <Button tone="filled" data-we-have-it={item.name} disabled={busy} onClick={() => void answer()}>
              {busy ? "Saving…" : "We have it"}
            </Button>
          </>
        ) : (
          <Button tone="tonal" fill onClick={onClose}>Close</Button>
        )
      }
    >
      <div data-soldout-item-sheet={item.name} className="flex flex-col gap-kit-8">
        <Text variant="body">
          {stock
            ? canAnswer
              ? "If the kitchen does have it, “We have it” sells it again until the day closes and asks the store for a count."
              : "Ask the kitchen or a supervisor: if they have it, they can put it back on."
            : "The kitchen puts it back on when there is more."}
        </Text>
        {failure ? <Text variant="body" tone="red">{failure}</Text> : null}
      </div>
    </Sheet>
  );
}
