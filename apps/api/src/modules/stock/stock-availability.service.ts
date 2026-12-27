import { rightsHere } from '../../common/auth/rights-here';
import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { JobRole, PrepStation, Prisma, StockAvailabilityMode } from '@prisma/client';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { businessDayOf } from '../approval-requests/business-day';
import { ingredientsForLine, LineForStock } from './line-ingredients';
import {
  MENU_AVAILABILITY_CHANGED,
  MenuAvailabilityChangedEvent,
} from '../menu/availability-engine';
import { VENUE_STOCK_MODE_CHANGED, VenueStockModeChangedEvent } from './venue-stock-mode.event';

type Db = Prisma.TransactionClient | PrismaService;
type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

export const DEFAULT_LOW_SERVINGS = 5;
/** Who may say "We have it" (03 section 11: chef, bartender, supervisor, manager). */
const WE_HAVE_IT_ROLES = new Set<JobRole>(['CHEF', 'BARTENDER', 'SUPERVISOR', 'MANAGER', 'OWNER']);

export interface StockAnswer {
  /** Servings that can be made from the station's store now; null when the item is not tracked. */
  left: number | null;
  limitedBy: string | null;
  storeId: string | null;
  mode: StockAvailabilityMode;
  lowServings: number;
  /** "We have it" was said today: a stock block does not apply until day close. */
  overriddenToday: boolean;
}

export interface StockSkip {
  orderItemId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  reason: 'NO_STOCK';
  left: number;
  message: string;
}

/**
 * T9 phase 2 — sold out from stock (docs/direction/03-stock-stores-availability.md section 6,
 * item 3): servings left = the smallest over the item's ingredients of
 * floor(on hand in the station's store ÷ amount per serving); mode OFF, WARN (default) or BLOCK
 * per venue with a per-item override; "We have it" clears a block until day close and opens a
 * count task; a send in BLOCK refuses only the line that cannot be made. It also raises and
 * clears the stock alerts of 04-alerts.md (ITEM_LOW, ITEM_SOLD_OUT, STORE_LOW, TO_BUY,
 * STOCK_NEGATIVE) whenever a stock row moves.
 */
@Injectable()
export class StockAvailabilityService {
  private readonly logger = new Logger(StockAvailabilityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly alerts: StaffAlertsService,
  ) {}

  private async venueMode(db: Db, ctx: Ctx): Promise<StockAvailabilityMode> {
    const s = await db.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { stockAvailabilityMode: true },
    });
    return s?.stockAvailabilityMode ?? 'WARN';
  }

  /** The station's store without creating one (no main store yet = nothing is stocked). */
  private async storeIdFor(db: Db, ctx: Ctx, station: PrepStation | null) {
    if (station) {
      const link = await db.stationStore.findUnique({
        where: { branchId_station: { branchId: ctx.branchId, station } },
      });
      // T13 (RT9 F24): as the sale resolves it — a put-away store is skipped for the main one.
      if (link) {
        const store = await db.store.findUnique({
          where: { id: link.storeId },
          select: { isActive: true },
        });
        if (store?.isActive) return link.storeId;
      }
    }
    const main = await db.store.findFirst({
      where: { branchId: ctx.branchId, kind: 'MAIN', isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return main?.id ?? null;
  }

  private async onHand(db: Db, storeId: string, inventoryItemId: string) {
    const l = await db.storeLevel.findUnique({
      where: { storeId_inventoryItemId: { storeId, inventoryItemId } },
      select: { onHand: true },
    });
    return l?.onHand ?? 0;
  }

  async overriddenToday(db: Db, ctx: Ctx, menuItemId: string) {
    const s = await db.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { businessDayEndsHour: true },
    });
    const day = businessDayOf(new Date(), s?.businessDayEndsHour ?? 5);
    const o = await db.stockAvailabilityOverride.findUnique({
      where: { menuItemId_businessDay: { menuItemId, businessDay: day } },
    });
    return !!o && !o.clearedAt;
  }

  /** One item's stock answer. */
  async answer(
    db: Db,
    ctx: Ctx,
    menuItemId: string,
    servingId: string | null = null,
  ): Promise<StockAnswer> {
    const item = await db.menuItem.findFirst({
      where: { id: menuItemId, branchId: ctx.branchId },
      select: {
        id: true,
        station: true,
        soldAs: true,
        stockAvailabilityMode: true,
        lowServings: true,
      },
    });
    if (!item) throw new NotFoundException('Menu item not found');
    const mode = item.stockAvailabilityMode ?? (await this.venueMode(db, ctx));
    const lowServings = item.lowServings ?? DEFAULT_LOW_SERVINGS;
    const none = {
      left: null,
      limitedBy: null,
      storeId: null,
      mode,
      lowServings,
      overriddenToday: false,
    };
    if (item.soldAs === 'NOT_TRACKED') return none;
    const storeId = await this.storeIdFor(db, ctx, item.station);
    if (!storeId) return none;
    const one = await ingredientsForLine(db as Tx, ctx.branchId, {
      id: 'servings-left',
      menuItemId,
      menuItemServingId: servingId,
      quantity: 1,
      metadata: null,
    });
    if (one.length === 0) return { ...none, storeId };
    let left = Number.POSITIVE_INFINITY;
    let limitedBy: string | null = null;
    for (const ing of one) {
      const can = Math.floor((await this.onHand(db, storeId, ing.inventoryItemId)) / ing.amount);
      if (can < left) {
        left = can;
        limitedBy = ing.inventoryItemId;
      }
    }
    return {
      left: Math.max(0, left),
      limitedBy,
      storeId,
      mode,
      lowServings,
      overriddenToday: await this.overriddenToday(db, ctx, menuItemId),
    };
  }

  /**
   * The additive fields the menu's availability answer gains: `stock` (servings left, mode, the
   * low mark) and, where stock is the strongest reason, `source: STOCK` with its state. MANUAL
   * and COUNT stay stronger (03 section 6: "the strongest wins in that order").
   */
  merge<V extends { state: string; left: number | null; source: string | null }>(
    view: V,
    s: StockAnswer,
  ) {
    const stock = {
      left: s.left,
      mode: s.mode,
      lowServings: s.lowServings,
      overriddenToday: s.overriddenToday,
      checkStock: s.mode === 'WARN' && s.left === 0,
    };
    const strongerSaysSo = view.state === 'SOLD_OUT' || view.left !== null;
    if (s.mode === 'OFF' || s.left === null || strongerSaysSo) return { ...view, stock };
    if (s.mode === 'BLOCK' && s.left === 0 && !s.overriddenToday) {
      return { ...view, state: 'SOLD_OUT', left: 0, source: 'STOCK', stock };
    }
    if (s.left <= s.lowServings) {
      return { ...view, state: 'LOW', left: s.left, source: 'STOCK', stock };
    }
    return { ...view, stock };
  }

  /**
   * In the send's transaction: which lines a BLOCK-mode item cannot make. Each line takes its
   * ingredients from what is left after the lines before it; the store levels are locked first
   * (in a fixed order), so two sends at once cannot both take the last portion.
   */
  async blockForSend(
    tx: Tx,
    ctx: Ctx,
    lines: (LineForStock & { name: string })[],
  ): Promise<{ sendIds: string[]; skipped: StockSkip[]; checkedIds: string[] }> {
    const venue = await this.venueMode(tx, ctx);
    const plan: {
      line: (typeof lines)[number];
      storeId: string;
      needs: { id: string; amount: number }[];
    }[] = [];
    // RF S9: every level this send will write, checked or not, so all are locked in one sorted
    // pass before any write (two sends never take them in opposite orders).
    const touched: string[] = [];
    const sendIds: string[] = [];
    for (const line of lines) {
      const item = await tx.menuItem.findUnique({
        where: { id: line.menuItemId },
        select: { station: true, soldAs: true, stockAvailabilityMode: true },
      });
      if (!item || item.soldAs === 'NOT_TRACKED') {
        sendIds.push(line.id);
        continue;
      }
      const mode = item.stockAvailabilityMode ?? venue;
      const storeId = await this.storeIdFor(tx, ctx, item.station);
      const needs = storeId
        ? (await ingredientsForLine(tx, ctx.branchId, line)).map((i) => ({
            id: i.inventoryItemId,
            amount: i.amount,
          }))
        : [];
      for (const n of needs) touched.push(`${storeId}|${n.id}`);
      if (mode !== 'BLOCK' || !storeId || (await this.overriddenToday(tx, ctx, line.menuItemId))) {
        sendIds.push(line.id);
        continue;
      }
      plan.push({ line, storeId, needs });
    }
    const keys = [...new Set(touched)].sort();
    const left = new Map<string, number>();
    for (const k of keys) {
      const [storeId, itemId] = k.split('|');
      await tx.$queryRaw`SELECT "id" FROM "store_levels"
        WHERE "store_id" = ${storeId} AND "inventory_item_id" = ${itemId} FOR UPDATE`;
      left.set(k, await this.onHand(tx, storeId, itemId));
    }
    const skipped: StockSkip[] = [];
    for (const p of plan) {
      const ok = p.needs.every((n) => (left.get(`${p.storeId}|${n.id}`) ?? 0) >= n.amount);
      if (ok) {
        for (const n of p.needs)
          left.set(`${p.storeId}|${n.id}`, left.get(`${p.storeId}|${n.id}`)! - n.amount);
        sendIds.push(p.line.id);
      } else {
        const servings = Math.min(
          ...p.needs.map((n) =>
            Math.floor((left.get(`${p.storeId}|${n.id}`) ?? 0) / (n.amount / p.line.quantity)),
          ),
        );
        skipped.push({
          orderItemId: p.line.id,
          menuItemId: p.line.menuItemId,
          name: p.line.name,
          quantity: p.line.quantity,
          reason: 'NO_STOCK',
          left: Math.max(0, servings),
          message: `${p.line.name} cannot be made: not enough in stock`,
        });
      }
    }
    return { sendIds, skipped, checkedIds: plan.map((p) => p.line.id) };
  }

  /** "We have it": clears a stock block on this item until day close and opens a count task. */
  async weHaveIt(ctx: Ctx, me: { id: string; roles: JobRole[] }, menuItemId: string) {
    // T13 (RT9 F30): the job roles that apply in this branch, not every role the person holds.
    const here = (await rightsHere(this.prisma, me.id, ctx)).jobRoles;
    if (!here.some((r) => WE_HAVE_IT_ROLES.has(r))) {
      throw new ForbiddenException({
        code: 'WE_HAVE_IT_ROLES',
        message: 'A chef, bartender, supervisor or manager says "We have it".',
      });
    }
    const before = await this.answer(this.prisma, ctx, menuItemId);
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { businessDayEndsHour: true },
    });
    const day = businessDayOf(new Date(), settings?.businessDayEndsHour ?? 5);
    const tasks = await this.prisma.$transaction(async (tx) => {
      await tx.stockAvailabilityOverride.upsert({
        where: { menuItemId_businessDay: { menuItemId, businessDay: day } },
        update: { clearedAt: null, byUserId: me.id },
        create: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          menuItemId,
          businessDay: day,
          byUserId: me.id,
        },
      });
      // A count task for each ingredient that reads zero or less in the station's store.
      const opened: { id: string; inventoryItemId: string }[] = [];
      if (before.storeId) {
        const one = await ingredientsForLine(tx, ctx.branchId, {
          id: 'we-have-it',
          menuItemId,
          menuItemServingId: null,
          quantity: 1,
          metadata: null,
        });
        for (const ing of one) {
          const onHand = await this.onHand(tx, before.storeId, ing.inventoryItemId);
          if (onHand >= ing.amount) continue;
          const existing = await tx.countTask.findFirst({
            where: {
              branchId: ctx.branchId,
              storeId: before.storeId,
              inventoryItemId: ing.inventoryItemId,
              status: 'OPEN',
            },
          });
          const t =
            existing ??
            (await tx.countTask.create({
              data: {
                orgId: ctx.organizationId,
                branchId: ctx.branchId,
                storeId: before.storeId,
                inventoryItemId: ing.inventoryItemId,
                reason: 'WE_HAVE_IT',
                openedById: me.id,
                menuItemId,
              },
            }));
          opened.push({ id: t.id, inventoryItemId: ing.inventoryItemId });
        }
      }
      await this.evaluateItem(tx, ctx, menuItemId);
      return opened;
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STOCK_WE_HAVE_IT',
      entityType: 'MenuItem',
      entityId: menuItemId,
      metadata: {
        branchId: ctx.branchId,
        businessDay: day,
        servingsLeft: before.left,
        countTasks: tasks,
      },
    });
    return {
      menuItemId,
      businessDay: day,
      countTasks: tasks,
      stock: await this.answer(this.prisma, ctx, menuItemId),
    };
  }

  /** PUT /api/menu/items/:id/stock-mode — the item's own mode (null = the venue's) and low mark. */
  async setItemMode(
    ctx: Ctx,
    menuItemId: string,
    dto: { mode?: StockAvailabilityMode | null; lowServings?: number | null },
  ) {
    const item = await this.prisma.menuItem.findFirst({
      where: { id: menuItemId, branchId: ctx.branchId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Menu item not found');
    await this.prisma.menuItem.update({
      where: { id: menuItemId },
      data: {
        ...(dto.mode !== undefined ? { stockAvailabilityMode: dto.mode } : {}),
        ...(dto.lowServings !== undefined ? { lowServings: dto.lowServings } : {}),
      },
    });
    await this.evaluateItem(this.prisma, ctx, menuItemId);
    return { menuItemId, stock: await this.answer(this.prisma, ctx, menuItemId) };
  }

  async countTasks(ctx: Ctx, status: 'OPEN' | 'DONE' | undefined) {
    const rows = await this.prisma.countTask.findMany({
      where: { branchId: ctx.branchId, orgId: ctx.organizationId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return { data: rows, total: rows.length };
  }

  // ── Alerts (04-alerts.md) ──

  /** Sold out or a number set by hand, or a count reaching zero: the item alerts follow. */
  @OnEvent(MENU_AVAILABILITY_CHANGED, { async: true, promisify: true })
  async onAvailabilityChanged(e: MenuAvailabilityChangedEvent) {
    const ctx = { organizationId: e.orgId, branchId: e.branchId };
    for (const id of e.menuItemIds) {
      try {
        await this.evaluateItem(this.prisma, ctx, id);
      } catch {
        /* an alert never breaks the change that caused it */
      }
    }
  }

  /**
   * T15 phase 1 (a): the venue's mode changed (PATCH /api/settings). Every tracked item in every
   * branch that follows the venue's mode (its own mode is null) is evaluated again, so a switch to
   * BLOCK raises ITEM_SOLD_OUT for each item at zero and a switch away clears it. Items with their
   * own mode are untouched. One organisation's evaluations run one at a time (an advisory lock),
   * so with two switches at once the last evaluation reads the mode that won.
   */
  @OnEvent(VENUE_STOCK_MODE_CHANGED, { async: true, promisify: true })
  async onVenueModeChanged(e: VenueStockModeChangedEvent) {
    // One short transaction per branch, so one busy branch never holds the others' alerts.
    const branches = await this.prisma.menuItem.groupBy({
      by: ['branchId'],
      where: { orgId: e.orgId, stockAvailabilityMode: null, soldAs: { not: 'NOT_TRACKED' } },
    });
    for (const { branchId } of branches) {
      try {
        await this.prisma.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`venue-stock-mode:${branchId}`}))`;
            const items = await tx.menuItem.findMany({
              where: {
                orgId: e.orgId,
                branchId,
                stockAvailabilityMode: null,
                soldAs: { not: 'NOT_TRACKED' },
              },
              select: { id: true },
              orderBy: { id: 'asc' },
            });
            for (const it of items) {
              await this.evaluateItem(tx, { organizationId: e.orgId, branchId }, it.id);
            }
          },
          { timeout: 60_000, maxWait: 15_000 },
        );
      } catch (err) {
        // An alert never breaks the change that caused it, but it is never lost in silence.
        this.logger.error(
          `venue stock mode ${e.from ?? '-'}→${e.to}: alerts for branch ${branchId} not re-read: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }

  /** ITEM_LOW and ITEM_SOLD_OUT for one menu item, from every source of its availability. */
  async evaluateItem(db: Db, ctx: Ctx, menuItemId: string) {
    const item = await db.menuItem.findFirst({
      where: { id: menuItemId, branchId: ctx.branchId },
      select: { id: true, name: true },
    });
    if (!item) return;
    const row = await db.menuItemAvailability.findUnique({ where: { menuItemId } });
    const s = await this.answer(db, ctx, menuItemId);
    const manualOut = row?.state === 'SOLD_OUT';
    const countLeft = row && row.state !== 'SOLD_OUT' ? row.left : null;
    const stockOut = s.mode === 'BLOCK' && s.left === 0 && !s.overriddenToday;
    const soldOut = manualOut || stockOut;
    const left = countLeft ?? (s.mode !== 'OFF' ? s.left : null);
    const low =
      !soldOut && left !== null && left <= (countLeft !== null ? (row?.lowAt ?? 5) : s.lowServings);
    const subject = { subjectType: 'MenuItem', subjectId: menuItemId };
    await this.alerts.set(db, ctx, soldOut, {
      kind: 'ITEM_SOLD_OUT',
      ...subject,
      summary: `${item.name} is sold out`,
      payload: { source: manualOut ? row?.source : 'STOCK' },
    });
    await this.alerts.set(db, ctx, low, {
      kind: 'ITEM_LOW',
      ...subject,
      summary: `${item.name}: ${left} left`,
      payload: { left, source: countLeft !== null ? 'COUNT' : 'STOCK' },
    });
  }

  /** After a stock row moves: the store's own alerts, then every menu item made from it there. */
  async afterMove(tx: Tx, ctx: Ctx, storeId: string, inventoryItemId: string) {
    const [store, level, item] = await Promise.all([
      tx.store.findUnique({ where: { id: storeId }, select: { id: true, name: true, kind: true } }),
      tx.storeLevel.findUnique({
        where: { storeId_inventoryItemId: { storeId, inventoryItemId } },
      }),
      tx.inventoryItem.findUnique({ where: { id: inventoryItemId }, select: { name: true } }),
    ]);
    if (!store) return;
    const onHand = level?.onHand ?? 0;
    const subject = { subjectType: 'StoreItem', subjectId: `${storeId}:${inventoryItemId}` };
    const below = level?.minimum != null && onHand < level.minimum;
    await this.alerts.set(tx, ctx, below && store.kind !== 'MAIN', {
      kind: 'STORE_LOW',
      ...subject,
      summary: `${item?.name ?? 'An item'} is below its minimum in ${store.name}`,
      payload: { storeId, inventoryItemId, onHand, minimum: level?.minimum ?? null },
    });
    await this.alerts.set(tx, ctx, below && store.kind === 'MAIN', {
      kind: 'TO_BUY',
      ...subject,
      summary: `${item?.name ?? 'An item'} is below its minimum in ${store.name}: to buy`,
      payload: { storeId, inventoryItemId, onHand, minimum: level?.minimum ?? null },
    });
    await this.alerts.set(tx, ctx, onHand < 0, {
      kind: 'STOCK_NEGATIVE',
      ...subject,
      summary: `${item?.name ?? 'An item'} reads below zero in ${store.name}`,
      payload: { storeId, inventoryItemId, onHand },
    });
    if (onHand < 0) await this.openCountTask(tx, ctx, storeId, inventoryItemId, 'NEGATIVE', null);

    // Menu items made from this stock item whose station takes from this store.
    const viaRecipe = await tx.recipeIngredient.findMany({
      where: { branchId: ctx.branchId, inventoryItemId },
      select: { menuItemId: true },
      distinct: ['menuItemId'],
    });
    const direct = await tx.menuItem.findMany({
      where: { branchId: ctx.branchId, stockItemId: inventoryItemId },
      select: { id: true },
    });
    const ids = [...new Set([...viaRecipe.map((r) => r.menuItemId), ...direct.map((d) => d.id)])];
    for (const id of ids) {
      const mi = await tx.menuItem.findUnique({
        where: { id },
        select: { station: true, soldAs: true },
      });
      if (!mi || mi.soldAs === 'NOT_TRACKED') continue;
      if ((await this.storeIdFor(tx, ctx, mi.station)) !== storeId) continue;
      await this.evaluateItem(tx, ctx, id);
    }
  }

  async openCountTask(
    db: Db,
    ctx: Ctx,
    storeId: string,
    inventoryItemId: string,
    reason: 'WE_HAVE_IT' | 'MISSING' | 'NEGATIVE' | 'CALENDAR',
    openedById: string | null,
  ) {
    const open = await db.countTask.findFirst({
      where: { branchId: ctx.branchId, storeId, inventoryItemId, status: 'OPEN' },
      select: { id: true },
    });
    if (open) return open.id;
    const t = await db.countTask.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        storeId,
        inventoryItemId,
        reason,
        openedById,
      },
    });
    return t.id;
  }

  /** A count of a store closed: its tasks for those items are done; the negative and missing alerts clear. */
  async afterCountClosed(tx: Tx, ctx: Ctx, countId: string, storeId: string, itemIds: string[]) {
    await tx.countTask.updateMany({
      where: { branchId: ctx.branchId, storeId, inventoryItemId: { in: itemIds }, status: 'OPEN' },
      data: { status: 'DONE', doneAt: new Date(), countId },
    });
    for (const id of itemIds) {
      await this.alerts.clear(
        tx,
        ctx,
        'STOCK_MISSING',
        'StoreItem',
        `${storeId}:${id}`,
        'count done',
      );
    }
  }
}
