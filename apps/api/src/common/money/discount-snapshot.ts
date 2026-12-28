import { Prisma } from '@prisma/client';
import { workOutBill } from './bill';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
type Db = Prisma.TransactionClient;

/**
 * T16A part 3 (S-33): a discount is for what was on the bill when it was asked. These are the
 * lines it is asked on: every live line that is sold (not voided, not given away), at its value
 * now. They are stored with the discount (discount_lines) and its base; what is ordered later is
 * not among them and keeps its price.
 */
export async function snapshotLines(db: Db, orderId: string) {
  const items = await db.orderItem.findMany({
    where: { orderId, voidedAt: null, fate: 'SOLD' },
    select: { id: true, subtotal: true, metadata: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return items
    .filter((i) => !(i.metadata as { given?: unknown } | null)?.given)
    .map((i) => ({ id: i.id, value: new Decimal(i.subtotal) }));
}

/** What a discount would take from those lines, worked out by the one bill function. */
export function previewDiscount(
  lines: { id: string; value: Decimal }[],
  type: 'PERCENTAGE' | 'FIXED',
  value: Decimal | number | string,
): Decimal {
  return workOutBill({
    lines: lines.map((l) => ({
      id: l.id,
      sortKey: l.id,
      gross: l.value,
      ratePct: new Decimal(0),
      treatment: 'EXEMPT' as const,
    })),
    discount: { type, value: new Decimal(value), lines },
    vatRegistered: false,
  }).discount;
}

/** Stores the lines a discount was asked on, and its base. Written once, with the discount. */
export async function saveSnapshot(
  db: Db,
  discountId: string,
  lines: { id: string; value: Decimal }[],
) {
  if (lines.length) {
    await db.discountLine.createMany({
      data: lines.map((l) => ({ discountId, orderItemId: l.id, value: l.value })),
    });
  }
  await db.discount.update({
    where: { id: discountId },
    data: { baseAmount: lines.reduce((s, l) => s.add(l.value), new Decimal(0)) },
  });
}
