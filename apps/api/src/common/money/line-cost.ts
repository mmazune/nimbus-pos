import { CostState, Prisma, SectionKind } from '@prisma/client';
import { ingredientsForLine } from '../../modules/stock/line-ingredients';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;
type Db = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

/**
 * T16A part 4: every line gets a cost at Send, whatever was sold: a dish by its recipe, a beer or a
 * tot by the shelf, a quick sale too. The ingredients come from the same resolver the stock ledger
 * uses when the line is sent (ingredientsForLine), at the same moving average, so the line and the
 * stock it took agree to the shilling. A cost that is not known says so and is never 0:
 * NOT_KNOWN (nothing to cost it by: the cost stays empty), AT_LEAST (one ingredient has no price:
 * the cost is what is known, "at least ...").
 */
export async function costOfLine(
  db: Db,
  branchId: string,
  line: {
    id: string;
    menuItemId: string;
    menuItemServingId: string | null;
    quantity: number;
    metadata: Prisma.JsonValue | null;
  },
): Promise<{ state: CostState; total: Decimal | null; unit: Decimal | null }> {
  const ings = await ingredientsForLine(db, branchId, line);
  if (ings.length === 0) return { state: 'NOT_KNOWN', total: null, unit: null };
  const stock = await db.inventoryItem.findMany({
    where: { id: { in: ings.map((i) => i.inventoryItemId) } },
    select: { id: true, costPerBase: true },
  });
  const per = new Map(stock.map((s) => [s.id, new Decimal(s.costPerBase)]));
  let total = new Decimal(0);
  let missing = false;
  for (const i of ings) {
    const p = per.get(i.inventoryItemId) ?? new Decimal(0);
    if (p.lte(0)) missing = true;
    total = total.add(p.mul(i.amount));
  }
  total = total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (missing && total.lte(0)) return { state: 'NOT_KNOWN', total: null, unit: null };
  const unit = line.quantity > 0 ? total.div(line.quantity).toDecimalPlaces(2, Decimal.ROUND_HALF_UP) : null;
  return { state: missing ? 'AT_LEAST' : 'KNOWN', total, unit };
}

const SECTION_NAMES: Record<string, string> = {
  FLOOR: 'Floor',
  KITCHEN: 'Kitchen',
  BAR: 'Bar',
};

/**
 * The branch's sections (cost_centers with a kind). A branch without its floor, kitchen and bar
 * sections gets them, so every line can carry two.
 */
export async function sectionsOf(db: Db, ctx: Ctx): Promise<Record<'FLOOR' | 'KITCHEN' | 'BAR', string>> {
  const out: Partial<Record<'FLOOR' | 'KITCHEN' | 'BAR', string>> = {};
  for (const kind of ['FLOOR', 'KITCHEN', 'BAR'] as const) {
    const have = await db.costCenter.findFirst({
      where: { orgId: ctx.organizationId, branchId: ctx.branchId, kind: kind as SectionKind, active: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (have) {
      out[kind] = have.id;
      continue;
    }
    const code = `${kind}-${ctx.branchId.slice(-8).toUpperCase()}`;
    await db.$executeRaw`
      INSERT INTO "cost_centers" ("id", "org_id", "branch_id", "code", "name", "kind", "active", "created_at", "updated_at")
      VALUES (${'cc' + ctx.branchId.slice(-12) + kind.toLowerCase()}, ${ctx.organizationId}, ${ctx.branchId},
              ${code}, ${SECTION_NAMES[kind]}, ${kind}::"SectionKind", true, now(), now())
      ON CONFLICT DO NOTHING`;
    const made = await db.costCenter.findFirstOrThrow({
      where: { orgId: ctx.organizationId, code },
      select: { id: true },
    });
    out[kind] = made.id;
  }
  return out as Record<'FLOOR' | 'KITCHEN' | 'BAR', string>;
}

/**
 * At Send, once per line: who sent it, where it was sold (the floor for a table, the bar for a
 * bill with no table), who made it (the bar for what the bar pours, the kitchen for the rest), and
 * its cost. Lines already costed at Send are not costed again.
 */
export async function freezeAtSend(db: Db, ctx: Ctx, orderId: string, lineIds: string[], userId: string | null) {
  if (lineIds.length === 0) return;
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, select: { tableId: true } });
  const s = await sectionsOf(db, ctx);
  const lines = await db.orderItem.findMany({
    where: { id: { in: lineIds }, orderId },
    select: {
      id: true,
      menuItemId: true,
      menuItemServingId: true,
      quantity: true,
      metadata: true,
      sentById: true,
      netAmount: true,
      subtotal: true,
      menuItem: { select: { station: true, itemType: true } },
    },
  });
  for (const l of lines) {
    const c = await costOfLine(db, ctx.branchId, l);
    const madeAtBar = l.menuItem.station === 'BAR' || (l.menuItem.station === 'NONE' && l.menuItem.itemType === 'DRINK');
    await db.orderItem.update({
      where: { id: l.id },
      data: {
        sentById: l.sentById ?? userId,
        soldSectionId: order.tableId ? s.FLOOR : s.BAR,
        madeSectionId: madeAtBar ? s.BAR : s.KITCHEN,
        costState: c.state,
        costTotal: c.total,
        costUnit: c.unit,
        ...marginOf(l.netAmount ?? l.subtotal, c.state === 'KNOWN' ? c.total : null),
      },
    });
  }
}

/**
 * Every margin on the price without VAT (part 4): the line's net (what the one bill function left
 * after its tax) less its cost. No margin when the cost is not known.
 */
export function marginOf(net: Decimal | Prisma.Decimal | string, cost: Decimal | null) {
  if (cost === null) return { marginTotal: null, marginPct: null };
  const n = new Decimal(net);
  const m = n.sub(cost).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    marginTotal: m,
    marginPct: n.gt(0) ? m.div(n).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP) : null,
  };
}
