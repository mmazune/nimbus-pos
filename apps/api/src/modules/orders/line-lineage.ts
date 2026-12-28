import { Prisma } from '@prisma/client';

/**
 * T13 (RT9 F1, F9): a sent line's stock is taken once, as SALE rows on the line that was sent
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
