import { Prisma } from '@prisma/client';

/**
 * A sent line's stock is taken once, as SALE rows on the line that was sent
 * (its "stock root"). A part split, moved or voided off it later is a new line with no SALE rows
 * of its own; it names its root in `metadata.stockFrom` (older void parts name it in
 * `voidedFrom`). A "not made" void gives back its share of the root's rows over the whole
 * lineage, never more than the lineage has left to give back.
 */
type Meta = { stockFrom?: string; voidedFrom?: string } | null | undefined;

export function stockRootOf(line: { id: string; metadata: unknown }): string {
  const m = line.metadata as Meta;
  return m?.stockFrom ?? m?.voidedFrom ?? line.id;
}

/**
 * Metadata for a new line cut off `source` (a split, move or void part). Only a sent line has
 * taken stock; a part of an unsent line is sent (and takes its own stock) later.
 */
export function partMetadata(source: {
  id: string;
  metadata: unknown;
  sentAt: Date | null;
}): Prisma.InputJsonValue {
  const own = { ...((source.metadata as Prisma.JsonObject | null) ?? {}) };
  if (!source.sentAt) {
    delete own.stockFrom;
    return own as Prisma.InputJsonValue;
  }
  return { ...own, stockFrom: stockRootOf(source) } as Prisma.InputJsonValue;
}

/** Every line of a root's lineage: the root and each part that names it. */
export function lineageWhere(root: string): Prisma.OrderItemWhereInput {
  return {
    OR: [
      { id: root },
      { metadata: { path: ['stockFrom'], equals: root } },
      { metadata: { path: ['voidedFrom'], equals: root } },
    ],
  };
}

/**
 * T16A part 4: what was frozen on a line at Send, and its times, travel with a part split off it
 * (a move to another table, a split bill, a void of one of several). The cost and margin are
 * shared by the caller; the tax is worked out again by the one bill function.
 */
export function partCarries(source: {
  sentById?: string | null;
  soldSectionId?: string | null;
  madeSectionId?: string | null;
  costState?: Prisma.OrderItemCreateInput['costState'];
  readyAt?: Date | null;
  readyById?: string | null;
  collectedAt?: Date | null;
  collectedById?: string | null;
}) {
  return {
    sentById: source.sentById ?? null,
    soldSectionId: source.soldSectionId ?? null,
    madeSectionId: source.madeSectionId ?? null,
    costState: source.costState ?? 'NOT_KNOWN',
    readyAt: source.readyAt ?? null,
    readyById: source.readyById ?? null,
    collectedAt: source.collectedAt ?? null,
    collectedById: source.collectedById ?? null,
  };
}

/**
 * T16A part 8: a part split off a line stays on every kitchen ticket the line is on (not where
 * the line was voided there), so the kitchen sees it with its new table.
 */
export async function keepOnTickets(tx: Prisma.TransactionClient, fromLineId: string, toLineId: string) {
  const on = await tx.kdsTicketItem.findMany({
    where: { orderItemId: fromLineId, voidedAt: null },
    select: { ticketId: true },
  });
  for (const t of on) {
    await tx.kdsTicketItem.create({ data: { ticketId: t.ticketId, orderItemId: toLineId } });
  }
  return on.length;
}
