import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { shareByValue } from './bill';

type Tx = Prisma.TransactionClient;

export interface RefundShare {
  orderItemId: string;
  /** A share of an amount gives no unit back: the dish stays sold, part of its price returns. */
  quantity: number;
  amount: Decimal;
  tax: Decimal;
  taxRatePct: Decimal | null;
  taxTreatment: any;
}

/**
 * T19 0b (V3-49): money handed back with no dish named (a refund of an amount, a void after
 * closing) is shared over the bill's lines by what each line still holds (its payable less what
 * already went back on it), whole shillings, the last line taking the remainder. Each share
 * carries the tax that line kept, in proportion: a line given back whole gives back its whole
 * tax. So day-tax, the register, the receipt and the refund paper read the same rows.
 *
 * Read under the order's row lock (the callers take it), so two shares at once see each other.
 */
export async function refundShares(tx: Tx, orderId: string, amount: Decimal): Promise<RefundShare[]> {
  const lines = await tx.$queryRaw<
    {
      id: string;
      payable: string;
      tax: string;
      rate: string | null;
      treatment: string | null;
      back_amount: string;
      back_tax: string;
    }[]
  >`
    SELECT i.id, COALESCE(i.payable, i.subtotal)::text AS payable, COALESCE(i.tax_amount, 0)::text AS tax,
           i.tax_rate_pct::text AS rate, i.tax_treatment::text AS treatment,
           COALESCE((SELECT sum(l.amount) FROM refund_lines l JOIN refunds r ON r.id = l.refund_id
                      WHERE l.order_item_id = i.id AND r.status IN ('PENDING', 'APPROVED', 'COMPLETED')), 0)::text AS back_amount,
           COALESCE((SELECT sum(l.tax) FROM refund_lines l JOIN refunds r ON r.id = l.refund_id
                      WHERE l.order_item_id = i.id AND r.status IN ('PENDING', 'APPROVED', 'COMPLETED')), 0)::text AS back_tax
      FROM order_items i
     WHERE i.order_id = ${orderId} AND i.voided_at IS NULL
     ORDER BY i.created_at, i.id`;
  const rows = lines
    .map((l) => ({
      ...l,
      left: Decimal.max(new Decimal(l.payable).sub(l.back_amount), 0),
      leftTax: Decimal.max(new Decimal(l.tax).sub(l.back_tax), 0),
    }))
    .filter((l) => l.left.gt(0));
  const room = rows.reduce((s, l) => s.add(l.left), new Decimal(0));
  // More back than the lines still hold (a tip, a rounding): what fits is shared, and the rest is
  // one share on the last line with no tax. A bill with no lines at all keeps a refund with none.
  const fits = Decimal.min(amount, room);
  const shares = shareByValue(
    fits,
    rows.map((l) => l.left),
    0,
    rows.map((l) => l.left),
  );
  const out: RefundShare[] = [];
  rows.forEach((l, i) => {
    const a = shares[i];
    if (a.lte(0)) return;
    const tax = a.eq(l.left)
      ? l.leftTax
      : l.left.gt(0)
        ? l.leftTax.mul(a).div(l.left).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        : new Decimal(0);
    out.push({
      orderItemId: l.id,
      quantity: 0,
      amount: a,
      tax,
      taxRatePct: l.rate == null ? null : new Decimal(l.rate),
      taxTreatment: l.treatment,
    });
  });
  const over = amount.sub(fits);
  if (over.gt(0)) {
    const last = lines[lines.length - 1];
    if (last)
      out.push({
        orderItemId: last.id,
        quantity: 0,
        amount: over,
        tax: new Decimal(0),
        taxRatePct: last.rate == null ? null : new Decimal(last.rate),
        taxTreatment: last.treatment,
      });
  }
  return out;
}
