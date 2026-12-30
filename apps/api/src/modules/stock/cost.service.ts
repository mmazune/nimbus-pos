import { Injectable, NotFoundException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { ingredientsForLine } from './line-ingredients';
import { priceWithoutVat, saleRateOf } from '../../common/money/bill-store';
import { DISPLAY_UNIT } from './units';

type Ctx = { organizationId: string; branchId: string };

export interface ServingCost {
  menuItemId: string;
  name: string;
  servingId: string | null;
  servingLabel: string | null;
  price: string;
  /** T16A part 4: the price without the VAT inside it, and that VAT's rate. */
  priceWithoutVat: string;
  vatPct: string;
  soldAs: string;
  /** Cost of one serving at today's moving average; null when any ingredient has no cost yet. */
  cost: string | null;
  margin: string | null;
  marginPercent: string | null;
  noCostItems: { inventoryItemId: string; name: string }[];
  rows: {
    inventoryItemId: string;
    name: string;
    amount: number;
    displayUnit: string | null;
    costPerBase: string;
    value: string;
  }[];
}

/**
 * Cost (docs/direction/03 section 9, 05 report 22): the moving average cost of each
 * stock item (kept by deliveries, T6), the cost of one serving from its recipe rows and servings
 * (the same resolver the ledger uses, so a double costs its own rows), the margin of each menu
 * item, and the accountant's "No cost yet" list. An item with no cost shows no margin anywhere
 * (02 section 9): a serving touching one has cost null, never a partial sum. Money is Decimal,
 * rounded half up to the shilling only at the value shown.
 */
@Injectable()
export class CostService {
  constructor(private readonly prisma: PrismaService) {}

  private async servingCost(
    ctx: Ctx,
    item: { id: string; name: string; price: Prisma.Decimal; soldAs: string },
    serving: { id: string; label: string | null; price: Prisma.Decimal } | null,
  ): Promise<ServingCost> {
    const ings = await ingredientsForLine(
      this.prisma as unknown as Prisma.TransactionClient,
      ctx.branchId,
      {
        id: 'cost',
        menuItemId: item.id,
        menuItemServingId: serving?.id ?? null,
        quantity: 1,
        metadata: null,
      },
    );
    const stock = await this.prisma.inventoryItem.findMany({
      where: { id: { in: ings.map((i) => i.inventoryItemId) }, branchId: ctx.branchId },
      select: { id: true, name: true, costPerBase: true, stockKind: true },
    });
    const byId = new Map(stock.map((s) => [s.id, s]));
    const price = new Decimal(serving?.price ?? item.price);
    let total = new Decimal(0);
    const noCost: { inventoryItemId: string; name: string }[] = [];
    const rows = ings.map((i) => {
      const s = byId.get(i.inventoryItemId);
      const per = new Decimal(s?.costPerBase ?? 0);
      if (per.lte(0)) noCost.push({ inventoryItemId: i.inventoryItemId, name: s?.name ?? '?' });
      const value = per.mul(i.amount);
      total = total.add(value);
      return {
        inventoryItemId: i.inventoryItemId,
        name: s?.name ?? '?',
        amount: i.amount,
        displayUnit: s?.stockKind ? DISPLAY_UNIT[s.stockKind] : null,
        costPerBase: per.toString(),
        value: value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      };
    });
    const known = ings.length > 0 && noCost.length === 0;
    const cost = known ? total.toDecimalPlaces(0, Decimal.ROUND_HALF_UP) : null;
    // T16A part 4: the margin is on the price without VAT (prices include it).
    const vatPct = await saleRateOf(
      this.prisma as unknown as Prisma.TransactionClient,
      ctx.organizationId,
      ctx.branchId,
      item.id,
    );
    const net = new Decimal(priceWithoutVat(price, vatPct));
    return {
      menuItemId: item.id,
      name: item.name,
      servingId: serving?.id ?? null,
      servingLabel: serving?.label ?? null,
      price: price.toFixed(2),
      soldAs: item.soldAs,
      priceWithoutVat: net.toFixed(2),
      vatPct: new Decimal(vatPct).toFixed(2),
      cost: cost ? cost.toFixed(2) : null,
      margin: cost ? net.sub(cost).toFixed(2) : null,
      marginPercent:
        cost && net.gt(0)
          ? net.sub(cost).div(net).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)
          : null,
      noCostItems: noCost,
      rows,
    };
  }

  /** GET /api/cost/items — cost, price and margin per tracked menu item and serving. */
  async items(ctx: Ctx) {
    const items = await this.prisma.menuItem.findMany({
      where: { branchId: ctx.branchId, orgId: ctx.organizationId, soldAs: { not: 'NOT_TRACKED' } },
      select: {
        id: true,
        name: true,
        price: true,
        soldAs: true,
        servings: {
          where: { isActive: true },
          select: { id: true, label: true, price: true, isDefault: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
    const data: ServingCost[] = [];
    for (const it of items) {
      if (it.servings.length === 0) data.push(await this.servingCost(ctx, it, null));
      for (const sv of it.servings) data.push(await this.servingCost(ctx, it, sv));
    }
    return { data, total: data.length };
  }

  /** GET /api/cost/items/:id — one item's cost, row by row, for each serving. */
  async item(ctx: Ctx, menuItemId: string) {
    const it = await this.prisma.menuItem.findFirst({
      where: { id: menuItemId, branchId: ctx.branchId, orgId: ctx.organizationId },
      select: {
        id: true,
        name: true,
        price: true,
        soldAs: true,
        servings: {
          where: { isActive: true },
          select: { id: true, label: true, price: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!it) throw new NotFoundException('Menu item not found');
    const servings = it.servings.length
      ? await Promise.all(it.servings.map((sv) => this.servingCost(ctx, it, sv)))
      : [await this.servingCost(ctx, it, null)];
    return { menuItemId: it.id, name: it.name, servings };
  }

  /**
   * GET /api/cost/no-cost — the accountant's "No cost yet" list: stock items used by a menu item
   * (by recipe or sold as bought) that have no cost, with the dishes that wait on them.
   */
  async noCost(ctx: Ctx) {
    const stock = await this.prisma.inventoryItem.findMany({
      where: { branchId: ctx.branchId, costPerBase: { lte: 0 } },
      select: { id: true, name: true, stockKind: true },
      orderBy: { name: 'asc' },
    });
    const data = [];
    for (const s of stock) {
      const viaRecipe = await this.prisma.recipeIngredient.findMany({
        where: { branchId: ctx.branchId, inventoryItemId: s.id, menuItem: { soldAs: 'RECIPE' } },
        select: { menuItem: { select: { id: true, name: true } } },
        distinct: ['menuItemId'],
      });
      const direct = await this.prisma.menuItem.findMany({
        where: {
          branchId: ctx.branchId,
          stockItemId: s.id,
          soldAs: { in: ['AS_BOUGHT', 'MEASURE'] },
        },
        select: { id: true, name: true },
      });
      const dishes = [...viaRecipe.map((r) => r.menuItem), ...direct];
      if (dishes.length === 0) continue;
      data.push({ inventoryItemId: s.id, name: s.name, stockKind: s.stockKind, dishes });
    }
    return { data, total: data.length };
  }
}
