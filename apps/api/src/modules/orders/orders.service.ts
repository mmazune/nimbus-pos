import { billFingerprint } from '../printing/bill-hash';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { assertDayOpen } from '../../common/day/day-open';
import { clock } from '../../common/clock';
import { refuseOutOfHours } from '../dishes/send-rules';
import { recalcBill } from '../../common/money/bill-store';
import { freezeAtSend } from '../../common/money/line-cost';
import { assertNoPendingPayment } from '../../common/pay/payment-guards';
import { allocateOrderNumber } from './order-number';
import { partCarries, partMetadata } from './line-lineage';
import { StockService } from '../stock/stock.service';
import { happyHourPrice } from '../money-exceptions/happy-hour';
import { StockAvailabilityService } from '../stock/stock-availability.service';
import { recipeRowsForLine } from '../stock/line-ingredients';
import { allowedActions } from './allowed-actions';
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma, OrderStatus, ShiftStatus, TableStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { KdsService, KDS_BEFORE_READ } from '../kds/kds.service';
import {
  closeOrderInTx,
  completeSeatedReservationsInTx,
  releaseTableIfIdleInTx,
} from './order-close';
import {
  giveBackForVoid,
  MENU_AVAILABILITY_CHANGED,
  MenuAvailabilityChangedEvent,
  takeAvailabilityForSend,
  SkippedLine,
  availabilityView,
} from '../menu/availability-engine';
import {
  ORDER_CLOSED,
  ORDER_LINES_SENT,
  ORDER_LINE_VOIDED,
  OrderClosedEvent,
  OrderLinesSentEvent,
  OrderLineVoidedEvent,
} from './order-events';
import {
  ActorLike,
  assertWaiterOrderOwnership,
  assertWaiterTransitionAllowed,
  isWaiterOnly,
} from '../../common/auth';
import {
  CreateOrderDto,
  AddOrderItemDto,
  UpdateOrderItemDto,
  TransitionOrderDto,
  ListOrdersQueryDto,
  VoidOrderItemDto,
} from './dto';

interface BranchContext {
  branchId: string;
  organizationId: string;
  roleId?: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
  /** Actor with role information. Required for waiter-scope enforcement. */
  actor?: ActorLike;
}

// ── State Machine ──

const VALID_TRANSITIONS: Record<string, string[]> = {
  NEW: ['SENT', 'VOIDED'],
  SENT: ['IN_KITCHEN', 'VOIDED'],
  IN_KITCHEN: ['READY', 'VOIDED'],
  READY: ['SERVED', 'VOIDED'],
  SERVED: ['CLOSED'],
  VOIDED: [],
  CLOSED: [],
};

// Lines may be added, and sent, while the order is in any of these states.
// A fire can be undone for this long, on the server clock.
export const FIRE_UNDO_MS = 3000;

const SENDABLE_STATES: OrderStatus[] = [
  OrderStatus.NEW,
  OrderStatus.SENT,
  OrderStatus.IN_KITCHEN,
  OrderStatus.READY,
  OrderStatus.SERVED,
];

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly kdsService: KdsService,
    private readonly eventEmitter: EventEmitter2,
    // The send writes its stock rows in its own transaction. Optional so unit tests
    // that build OrdersService alone still can.
    @Optional() private readonly stock?: StockService,
    @Optional() private readonly stockAvailability?: StockAvailabilityService,
    // "Bill changed" (global module; optional for unit tests built alone).
    @Optional() private readonly alerts?: StaffAlertsService,
  ) {}

  // ── Order Number Generation ──
  // Every order is numbered by allocateOrderNumber (branch advisory lock + numeric
  // MAX over `ORD-<digits>` only), inside the transaction that creates it. The old "newest by
  // created_at, plus one" read a split child `ORD-n-S1` as n and proposed a number that existed,
  // so every later order answered 500 (T5 decision 20, RT6 R2).

  // ── Waiter MVP guard helpers ──

  /**
   * Enforce that waiter-only actors have an OPEN shift on this branch before
   * performing operational writes. Owners/managers/cashiers are exempt.
   * Throws 409 SHIFT_NOT_OPEN otherwise.
   */
  private async assertWaiterShiftOpen(
    actor: ActorLike | undefined,
    ctx: BranchContext,
  ): Promise<void> {
    if (!actor || !isWaiterOnly(actor)) return;
    const openShift = await this.prisma.shift.findFirst({
      where: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        openedById: actor.id,
        status: ShiftStatus.OPEN,
      },
      select: { id: true },
    });
    if (!openShift) {
      throw new ConflictException({
        code: 'SHIFT_NOT_OPEN',
        message: 'Waiter must open a shift before performing this action',
      });
    }
  }

  /**
   * Auto-occupy: when a dine-in order with a table becomes operationally
   * active (SENT), flip the table to OCCUPIED.
   */
  private async autoOccupyTable(tableId: string | null | undefined): Promise<void> {
    if (!tableId) return;
    await this.prisma.table.updateMany({
      where: { id: tableId, status: { not: TableStatus.OCCUPIED } },
      data: { status: TableStatus.OCCUPIED },
    });
  }

  // ── Create Order ──

  async createOrder(userId: string, ctx: BranchContext, dto: CreateOrderDto, meta: RequestMeta) {
    // Waiter MVP: require an open shift for waiter-only actors
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    // Validate TAKEAWAY has no table
    if (dto.serviceType === 'TAKEAWAY' && dto.tableId) {
      throw new BadRequestException('Takeaway orders must not have a tableId');
    }

    // Validate DINE_IN table if provided
    if (dto.tableId) {
      const table = await this.prisma.table.findFirst({
        where: { id: dto.tableId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!table) throw new NotFoundException('Table not found in this branch');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      // T21A part 2: the day this bill belongs to (the night it opened on), from the one function.
      const dayNowHere = await assertDayOpen(tx, ctx, { userId });
      // J1 (T14 asked, D12): a table with an open bill takes no second order unless the person
      // says it is a second bill (`secondBill: true`, kept in the ORDER_CREATED audit row). A
      // split (split-items, split by guest) makes a second bill by its own routes. The table's
      // lock makes two waiters who open the same table at once get one order and one refusal.
      if (dto.tableId && dto.secondBill !== true) {
        await tx.$queryRaw`SELECT "id" FROM "tables" WHERE "id" = ${dto.tableId} FOR UPDATE`;
        const open = await tx.order.findFirst({
          where: {
            tableId: dto.tableId,
            branchId: ctx.branchId,
            status: { notIn: [OrderStatus.CLOSED, OrderStatus.VOIDED] },
          },
          select: { id: true, orderNumber: true },
        });
        if (open) {
          throw new ConflictException({
            code: 'TABLE_HAS_OPEN_ORDER',
            message: `This table already has an open bill (${open.orderNumber})`,
            orderId: open.id,
          });
        }
      }
      const orderNumber = await allocateOrderNumber(tx, ctx.branchId);
      // T16A part 7: a takeaway gets its own number of the day, from 101 (under the branch lock
      // the allocator above holds).
      const tradingDay = dayNowHere.day;
      let takeawayNo: number | null = null;
      if (dto.serviceType === 'TAKEAWAY') {
        const last = await tx.order.aggregate({
          where: { branchId: ctx.branchId, tradingDay, takeawayNo: { not: null } },
          _max: { takeawayNo: true },
        });
        takeawayNo = Math.max(100, last._max.takeawayNo ?? 100) + 1;
      }
      return tx.order.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          userId,
          tableId: dto.tableId ?? null,
          orderNumber,
          serviceType: dto.serviceType,
          notes: dto.notes ?? null,
          metadata: dto.metadata ? (dto.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
          tradingDay,
          guestCount: dto.guestCount ?? null,
          takeawayNo,
          takeawayName: dto.takeawayName?.trim() || null,
          readyBy: dto.readyBy ? new Date(dto.readyBy) : null,
        },
      });
    });
    const orderNumber = order.orderNumber;

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_CREATED',
      entityType: 'order',
      entityId: order.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderNumber,
        serviceType: dto.serviceType,
        tableId: dto.tableId ?? null,
        ...(dto.tableId && dto.secondBill === true ? { secondBill: true } : {}),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return order;
  }

  // ── Get Order ──

  async getOrder(ctx: BranchContext, orderId: string, actor?: ActorLike) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: {
        items: {
          include: {
            menuItem: { select: { id: true, name: true, station: true } },
            menuItemServing: { select: { id: true, format: true, label: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        table: { select: { id: true, label: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    if (actor) assertWaiterOrderOwnership(actor, order);

    // An unsent line whose item is sold out is flagged; Send will skip it.
    const unsentItemIds = [
      ...new Set(order.items.filter((i) => !i.sentAt && !i.voidedAt).map((i) => i.menuItemId)),
    ];
    const rows = unsentItemIds.length
      ? await this.prisma.menuItemAvailability.findMany({
          where: { menuItemId: { in: unsentItemIds } },
        })
      : [];
    const byItem = new Map(rows.map((r) => [r.menuItemId, availabilityView(r)]));
    // What this person may do to this order now (screens stop guessing).
    const paidCount = await this.prisma.payment.count({
      where: { orderId: order.id, status: 'COMPLETED' },
    });
    // T13 phase 4 (additive): the printed bill's number and version, and whether it changed since.
    const lastBill = await this.prisma.billPrint.findFirst({
      where: { orderId: order.id },
      orderBy: { version: 'desc' },
      select: { id: true, billNumber: true, version: true, linesHash: true, createdAt: true },
    });
    const bill = lastBill
      ? {
          billPrintId: lastBill.id,
          billNumber: lastBill.billNumber,
          version: lastBill.version,
          printedAt: lastBill.createdAt,
          changed: lastBill.linesHash !== billFingerprint(order.items, order.total),
        }
      : null;
    return {
      ...order,
      bill,
      allowedActions: actor
        ? allowedActions(
            {
              status: order.status,
              userId: order.userId,
              tableId: order.tableId,
              items: order.items,
              paidCount,
            },
            actor as any,
          )
        : [],
      items: order.items.map((i) => {
        const view = !i.sentAt && !i.voidedAt ? byItem.get(i.menuItemId) : undefined;
        return {
          ...i,
          unsendable: view?.state === 'SOLD_OUT',
          ...(view?.state === 'SOLD_OUT' ? { unsendableReason: 'SOLD_OUT' } : {}),
        };
      }),
    };
  }

  // ── List Orders ──

  async listOrders(ctx: BranchContext, query: ListOrdersQueryDto, actor?: ActorLike) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.OrderWhereInput = {
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
    };
    if (query.status) where.status = query.status as OrderStatus;
    if (query.serviceType)
      where.serviceType = query.serviceType as Prisma.OrderWhereInput['serviceType'];
    if (query.tableId) where.tableId = query.tableId;

    // Waiter MVP: support userId filter with literal `me`
    if (query.userId) {
      const resolved = query.userId === 'me' ? actor?.id : query.userId;
      if (resolved) where.userId = resolved;
    }

    // Waiter MVP: support excludeStatus to hide e.g. NEW drafts
    if (query.excludeStatus && query.excludeStatus.length > 0) {
      where.status = {
        ...(typeof where.status === 'string'
          ? { equals: where.status }
          : (where.status as object) || {}),
        notIn: query.excludeStatus as OrderStatus[],
      } as Prisma.EnumOrderStatusFilter;
    }

    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          items: { select: { id: true } },
          table: { select: { id: true, label: true } },
          user: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  // ── Compute Line Pricing ──

  private async computeLinePricing(
    ctx: BranchContext,
    menuItemId: string,
    menuItemServingId: string | null | undefined,
    quantity: number,
    modifierMeta?: Record<string, unknown>,
    // Optional transaction client. Existing callers omit it and keep using db.
    client?: Prisma.TransactionClient,
    // An offer price agreed when the line was added stays on later edits.
    lockedOfferBase?: Decimal | string | null,
  ): Promise<{
    price: Decimal;
    subtotal: Decimal;
    normalPrice: Decimal | null;
    offerBasePrice: Decimal | null;
    costUnit: Decimal | null;
    costTotal: Decimal | null;
    marginTotal: Decimal | null;
    marginPct: Decimal | null;
  }> {
    const db = client ?? this.prisma;
    const menuItem = await db.menuItem.findFirst({
      where: { id: menuItemId, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: { servings: true },
    });
    if (!menuItem) throw new NotFoundException('Menu item not found in this branch');
    if (!menuItem.isActive) {
      throw new ConflictException({
        code: 'MENU_ITEM_UNAVAILABLE',
        message: 'This menu item is not currently available.',
      });
    }

    // Determine base price from serving or item
    let unitPrice = menuItem.price;
    // Offers. The offer replaces the item's own price; a chosen serving keeps
    // its serving price. The normal price is kept beside the line.
    let offerBase: Decimal | null = null;
    if (lockedOfferBase !== undefined && lockedOfferBase !== null) {
      // A price agreed when the line was added stays (T15: with or without a serving; before
      // T15 a serving line never had one, so nothing that existed changes).
      offerBase = new Decimal(lockedOfferBase);
    } else if (!menuItemServingId) {
      if (menuItem.isOffer && menuItem.offerPrice !== null) {
        offerBase = new Decimal(menuItem.offerPrice);
      } else {
        // A happy-hour price for this item now is an offer like any other; the
        // normal price stays beside the line and the price is locked on later edits.
        const hh = await happyHourPrice(db, ctx.branchId, menuItemId, new Date());
        if (hh) offerBase = hh.price;
      }
    } else {
      // A serving takes the happy price set for that serving, never the
      // item's (a double is not charged the single's happy price). The serving's own price
      // stays beside the line as its normal price.
      const hh = await happyHourPrice(db, ctx.branchId, menuItemId, new Date(), menuItemServingId);
      if (hh) offerBase = hh.price;
    }

    if (menuItemServingId) {
      const serving = menuItem.servings.find((s) => s.id === menuItemServingId);
      if (!serving) {
        throw new BadRequestException('Serving not found for this menu item');
      }
      if (!serving.isActive) {
        throw new ConflictException({
          code: 'MENU_SERVING_INACTIVE',
          message: 'This serving is not currently available.',
        });
      }
      unitPrice = serving.price;
    }

    // Add modifier price deltas
    let modifierDelta = new Decimal(0);
    if (modifierMeta && Array.isArray((modifierMeta as any).selectedModifiers)) {
      const selectedModifiers = (modifierMeta as any).selectedModifiers as {
        modifierOptionId: string;
      }[];
      const optionIds = [
        ...new Set(selectedModifiers.map((m) => m.modifierOptionId).filter(Boolean)),
      ];
      if (optionIds.length > 0) {
        const assignedGroups = await db.menuItemOnGroup.findMany({
          where: { itemId: menuItem.id },
          select: { groupId: true },
        });
        const assignedGroupIds = new Set(assignedGroups.map((assignment) => assignment.groupId));
        const options = await db.modifierOption.findMany({
          where: {
            id: { in: optionIds },
            group: { branchId: ctx.branchId, orgId: ctx.organizationId },
          },
          include: { group: { select: { id: true, isActive: true } } },
        });
        if (options.length !== optionIds.length) {
          throw new BadRequestException({
            code: 'MODIFIER_OPTION_NOT_FOUND',
            message: 'One or more selected modifier options were not found for this branch.',
          });
        }
        const inactiveOption = options.find((opt) => !opt.isActive || !opt.group.isActive);
        if (inactiveOption) {
          throw new ConflictException({
            code: 'MODIFIER_OPTION_INACTIVE',
            message: 'One or more selected modifier options are not currently available.',
          });
        }
        const unassignedOption = options.find((opt) => !assignedGroupIds.has(opt.group.id));
        if (unassignedOption) {
          throw new BadRequestException({
            code: 'MODIFIER_NOT_ASSIGNED_TO_ITEM',
            message: 'One or more selected modifiers are not assigned to this menu item.',
          });
        }
        for (const opt of options) {
          modifierDelta = modifierDelta.add(opt.priceDelta);
        }
      }
    }

    const normalUnit = new Decimal(unitPrice).add(modifierDelta);
    const effectivePrice = offerBase ? offerBase.add(modifierDelta) : normalUnit;
    const lineSubtotal = effectivePrice.mul(quantity);

    // Compute cost snapshot from M8 recipes
    let costUnit: Decimal | null = null;
    let costTotal: Decimal | null = null;
    let marginTotal: Decimal | null = null;
    let marginPct: Decimal | null = null;

    // T6 (servings fault): a serving with its own recipe rows (a double) costs those rows; only
    // a serving without rows falls back to the base rows. Chosen extras add theirs.
    const selectedModifierIds =
      modifierMeta && Array.isArray((modifierMeta as any).selectedModifiers)
        ? ((modifierMeta as any).selectedModifiers as { modifierOptionId: string }[])
            .map((m) => m.modifierOptionId)
            .filter(Boolean)
        : [];
    const recipeIngredients = await recipeRowsForLine(
      db as Prisma.TransactionClient,
      ctx.branchId,
      menuItemId,
      menuItemServingId ?? null,
      selectedModifierIds,
    );

    if (recipeIngredients.length > 0) {
      let baseCost = new Decimal(0);
      for (const ri of recipeIngredients) {
        // An item with a stock kind is costed like the ledger (whole base units x the
        // average cost of one), so the line's cost and its stock rows agree.
        if (ri.amountBase != null && ri.inventoryItem.stockKind) {
          baseCost = baseCost.add(new Decimal(ri.inventoryItem.costPerBase).mul(ri.amountBase));
          continue;
        }
        const effectiveQty = new Decimal(ri.qtyPerUnit).mul(
          new Decimal(1).add(new Decimal(ri.wastePct).div(100)),
        );
        baseCost = baseCost.add(effectiveQty.mul(ri.inventoryItem.theoreticalUnitCost));
      }

      costUnit = baseCost.toDecimalPlaces(2);
      costTotal = baseCost.mul(quantity).toDecimalPlaces(2);
      marginTotal = lineSubtotal.sub(costTotal).toDecimalPlaces(2);
      marginPct = lineSubtotal.gt(0)
        ? marginTotal.div(lineSubtotal).mul(100).toDecimalPlaces(2)
        : new Decimal(0);
    }

    return {
      price: effectivePrice.toDecimalPlaces(2),
      subtotal: lineSubtotal.toDecimalPlaces(2),
      normalPrice: offerBase ? normalUnit.toDecimalPlaces(2) : null,
      offerBasePrice: offerBase ? offerBase.toDecimalPlaces(2) : null,
      costUnit,
      costTotal,
      marginTotal,
      marginPct,
    };
  }

  // ── Recalculate Order Totals ──

  // Public so the seating moves recompute totals the same way.
  // T16A part 1: the one bill function works it out (common/money/bill-store.ts).
  async recalcOrderTotals(orderId: string, client?: Prisma.TransactionClient): Promise<void> {
    if (client) {
      await recalcBill(client, orderId);
      return;
    }
    await this.prisma.$transaction((tx) => recalcBill(tx, orderId));
  }

  // ── Add Item ──

  async addOrderItem(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: AddOrderItemDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    const quantity = dto.quantity ?? 1;
    // A line taken on the device while the connection was down keeps its own time.
    let takenAt: Date | null = null;
    if (dto.takenAt) {
      takenAt = new Date(dto.takenAt);
      const now = Date.now();
      if (takenAt.getTime() > now + 60_000 || takenAt.getTime() < now - 12 * 3600_000) {
        throw new BadRequestException({
          code: 'TAKEN_AT_OUT_OF_RANGE',
          message: 'takenAt must be within the last 12 hours and not in the future',
        });
      }
    }

    // The status is judged under the order's row lock, and the line and the new
    // totals are written in the same transaction, so a line cannot land on an order that a
    // payment is closing at that moment.
    const { item, pricing } = await this.prisma.$transaction(async (tx) => {
      await assertDayOpen(tx, ctx, { orderId }); // A closed day takes no more sales
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const locked = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!locked) throw new NotFoundException('Order not found');
      if (locked.status === 'CLOSED' || locked.status === 'VOIDED') {
        throw new ConflictException(`Cannot add items to a ${locked.status} order`);
      }

      // A sold-out item cannot be added; its button is grey for everyone.
      const availability = await tx.menuItemAvailability.findUnique({
        where: { menuItemId: dto.menuItemId },
        select: { state: true, since: true },
      });
      if (availability?.state === 'SOLD_OUT') {
        throw new ConflictException({
          code: 'ITEM_SOLD_OUT',
          message: 'This item is sold out.',
          menuItemId: dto.menuItemId,
          since: availability.since,
        });
      }

      const linePricing = await this.computeLinePricing(
        ctx,
        dto.menuItemId,
        dto.menuItemServingId,
        quantity,
        dto.metadata as Record<string, unknown> | undefined,
        tx,
      );

      const created = await tx.orderItem.create({
        data: {
          ...(takenAt ? { createdAt: takenAt } : {}),
          orderId,
          menuItemId: dto.menuItemId,
          menuItemServingId: dto.menuItemServingId ?? null,
          quantity,
          price: linePricing.price,
          subtotal: linePricing.subtotal,
          normalPrice: linePricing.normalPrice,
          offerBasePrice: linePricing.offerBasePrice,
          guest: dto.guest ?? null,
          heldAt: dto.hold ? new Date() : null,
          allergy: dto.allergy?.trim() || null,
          takeaway: dto.takeaway ?? false,
          notes: dto.notes ?? null,
          metadata: dto.metadata ? (dto.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
          costUnit: linePricing.costUnit,
          costTotal: linePricing.costTotal,
          marginTotal: linePricing.marginTotal,
          marginPct: linePricing.marginPct,
        },
      });
      await this.recalcOrderTotals(orderId, tx);
      // An allergy said at this table is kept for every later round.
      const allergy = dto.allergy?.trim().toLowerCase();
      if (allergy && !locked.allergies.includes(allergy)) {
        await tx.order.update({
          where: { id: orderId },
          data: { allergies: { set: [...locked.allergies, allergy] } },
        });
      }
      return { item: created, pricing: linePricing };
    });

    // A line added after the bill was printed — the tile says "Bill changed".
    if (this.alerts && (await this.prisma.billPrint.count({ where: { orderId } })) > 0) {
      await this.alerts.raise(this.prisma, ctx, {
        kind: 'BILL_CHANGED',
        subjectType: 'Order',
        subjectId: orderId,
        summary: `${order.orderNumber}: ordered after the bill was printed`,
        payload: { orderId },
      });
    }

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_ITEM_ADDED',
      entityType: 'orderItem',
      entityId: item.id,
      metadata: {
        orderId,
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        menuItemId: dto.menuItemId,
        quantity,
        price: pricing.price.toString(),
        subtotal: pricing.subtotal.toString(),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // A line priced by a happy hour is written down (Exceptions report).
    if (pricing.offerBasePrice && pricing.normalPrice) {
      const hh = await happyHourPrice(
        this.prisma,
        ctx.branchId,
        dto.menuItemId,
        new Date(),
        dto.menuItemServingId ?? null,
      );
      if (hh && hh.price.eq(pricing.offerBasePrice)) {
        await this.audit.log({
          actorUserId: userId,
          action: 'HAPPY_HOUR_PRICE',
          entityType: 'orderItem',
          entityId: item.id,
          metadata: {
            orderId,
            branchId: ctx.branchId,
            reason: 'happy hour',
            value: new Decimal(pricing.normalPrice)
              .sub(pricing.offerBasePrice)
              .mul(quantity)
              .toFixed(2),
            detail: {
              happyHourId: hh.id,
              menuItemServingId: dto.menuItemServingId ?? null,
              normal: pricing.normalPrice.toString(),
              happy: hh.price.toFixed(2),
            },
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
    }

    return item;
  }

  // ── Update Item ──

  async updateOrderItem(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemId: string,
    dto: UpdateOrderItemDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    if (order.status === 'CLOSED' || order.status === 'VOIDED') {
      throw new ConflictException(`Cannot update items on a ${order.status} order`);
    }

    const existingItem = await this.prisma.orderItem.findFirst({
      where: { id: itemId, orderId },
    });
    if (!existingItem) throw new NotFoundException('Order item not found');
    if (existingItem.voidedAt) {
      throw new ConflictException('This item was voided and cannot be changed');
    }
    // A sent line is changed only by a void (pos:order:item:void, with a reason).
    if (existingItem.sentAt) {
      throw new ConflictException({
        code: 'ITEM_ALREADY_SENT',
        message: 'This item was already sent. Ask a supervisor to void it instead.',
      });
    }

    const quantity = dto.quantity ?? existingItem.quantity;
    // A price set by an exception (a supervisor's price change, an on-the-house or
    // staff-meal line, an open item) is the line's price; an edit never re-prices it from the
    // menu, and the edit's metadata never drops the record of it.
    const before = (existingItem.metadata as Record<string, unknown> | null) ?? {};
    const KEPT = ['priceChange', 'given', 'openItem'] as const;
    const exception = KEPT.some((k) => before[k] !== undefined);
    // Its quantity is part of what was approved (an open item's cap, a supervisor's price): a
    // different quantity is a new line, added the way the first one was.
    if (exception && quantity !== existingItem.quantity) {
      throw new ConflictException({
        code: 'EXCEPTION_LINE_QUANTITY',
        message: 'This line was priced as an exception; add the extra as a new line instead.',
      });
    }
    const metadata =
      dto.metadata !== undefined
        ? {
            ...((dto.metadata as Record<string, unknown> | null) ?? {}),
            ...Object.fromEntries(
              KEPT.filter((k) => before[k] !== undefined).map((k) => [k, before[k]]),
            ),
          }
        : (existingItem.metadata as Record<string, unknown> | null);

    const pricing = exception
      ? {
          ...(await this.computeLinePricing(
            ctx,
            existingItem.menuItemId,
            existingItem.menuItemServingId,
            quantity,
            metadata as Record<string, unknown> | undefined,
            undefined,
            existingItem.offerBasePrice,
          )),
          price: new Decimal(existingItem.price),
          subtotal: new Decimal(existingItem.price).mul(quantity).toDecimalPlaces(2),
          normalPrice: existingItem.normalPrice,
          offerBasePrice: existingItem.offerBasePrice,
        }
      : await this.computeLinePricing(
          ctx,
          existingItem.menuItemId,
          existingItem.menuItemServingId,
          quantity,
          metadata as Record<string, unknown> | undefined,
          undefined,
          existingItem.offerBasePrice,
        );

    const updated = await this.prisma.orderItem.update({
      where: { id: itemId },
      data: {
        quantity,
        notes: dto.notes !== undefined ? dto.notes : existingItem.notes,
        metadata:
          dto.metadata !== undefined
            ? ((metadata as Prisma.InputJsonValue) ?? Prisma.JsonNull)
            : undefined,
        price: pricing.price,
        subtotal: pricing.subtotal,
        normalPrice: pricing.normalPrice,
        offerBasePrice: pricing.offerBasePrice,
        costUnit: pricing.costUnit,
        costTotal: pricing.costTotal,
        marginTotal: pricing.marginTotal,
        marginPct: pricing.marginPct,
      },
    });

    await this.recalcOrderTotals(orderId);

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_ITEM_UPDATED',
      entityType: 'orderItem',
      entityId: itemId,
      metadata: {
        orderId,
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
        quantity,
        price: pricing.price.toString(),
        subtotal: pricing.subtotal.toString(),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  // ── Delete Item ──

  async deleteOrderItem(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemId: string,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    if (order.status === 'CLOSED' || order.status === 'VOIDED') {
      throw new ConflictException(`Cannot remove items from a ${order.status} order`);
    }

    const item = await this.prisma.orderItem.findFirst({
      where: { id: itemId, orderId },
    });
    if (!item) throw new NotFoundException('Order item not found');
    if (item.sentAt) {
      throw new ConflictException({
        code: 'ITEM_ALREADY_SENT',
        message: 'This item was already sent. Ask a supervisor to void it instead.',
      });
    }

    await this.prisma.orderItem.delete({ where: { id: itemId } });
    await this.recalcOrderTotals(orderId);

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_ITEM_REMOVED',
      entityType: 'orderItem',
      entityId: itemId,
      metadata: {
        orderId,
        // This used to omit branchId entirely, making the event structurally
        // invisible to the branch-scoped audit-timeline endpoint (which unconditionally
        // ANDs `metadata.branchId = X-Branch-Id`).
        branchId: ctx.branchId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.closeIfSettled(userId, ctx, orderId, meta);
    return { deleted: true };
  }

  /**
   * E1F (S9): money that arrived while lines were still unsent leaves the order open; once
   * the last unsent line is sent or removed and the payments cover the bill, it closes here,
   * through the close door, so it never sits paid and open with no way out.
   */
  /** A pending payment confirmed or its method changed may settle the bill. */
  async settleIfPaid(userId: string, ctx: BranchContext, orderId: string, meta: RequestMeta) {
    return this.closeIfSettled(userId, ctx, orderId, meta);
  }

  private async closeIfSettled(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    meta: RequestMeta,
  ): Promise<void> {
    const paidRows = await this.prisma.payment.count({ where: { orderId, status: 'COMPLETED' } });
    if (paidRows === 0) return;
    const closed = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      if (
        order.status === OrderStatus.NEW ||
        order.status === OrderStatus.CLOSED ||
        order.status === OrderStatus.VOIDED
      )
        return null;
      const lines = await tx.orderItem.findMany({
        where: { orderId, voidedAt: null },
        select: { sentAt: true },
      });
      if (lines.length === 0 || lines.some((l) => !l.sentAt)) return null;
      const paid = await tx.payment.aggregate({
        where: { orderId, status: 'COMPLETED' },
        _sum: { amount: true },
      });
      if (new Decimal(paid._sum.amount ?? 0).lt(order.total)) return null;
      return closeOrderInTx(tx, {
        orderId,
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        userId,
        source: 'auto-settle',
        auditAction: 'ORDER_AUTO_SETTLED',
        auditMetadata: { trigger: 'settled_after_lines_sent_or_removed' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    });
    if (closed?.event)
      this.eventEmitter.emit(ORDER_CLOSED, closed.event satisfies OrderClosedEvent);
  }

  // ── State Transitions ──

  private validateTransition(current: string, target: string): void {
    const allowed = VALID_TRANSITIONS[current];
    if (!allowed || !allowed.includes(target)) {
      throw new ConflictException(`Invalid transition from ${current} to ${target}`);
    }
  }

  private async transitionOrder(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    targetStatus: OrderStatus,
    auditAction: string,
    meta: RequestMeta,
    reason?: string,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) {
      assertWaiterOrderOwnership(meta.actor, order);
      assertWaiterTransitionAllowed(meta.actor, targetStatus);
    }
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    this.validateTransition(order.status, targetStatus);

    // Closing goes through the one close door (table, reservation, audit, all in one
    // transaction). It writes its own audit row, so this method returns straight after it.
    if (targetStatus === OrderStatus.CLOSED) {
      const closed = await this.prisma.$transaction((tx) =>
        closeOrderInTx(tx, {
          orderId,
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          userId,
          source: 'transition',
          auditAction,
          auditMetadata: { previousStatus: order.status, reason: reason ?? null },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        }),
      );
      if (closed.event)
        this.eventEmitter.emit(ORDER_CLOSED, closed.event satisfies OrderClosedEvent);
      return this.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: targetStatus },
    });

    // Waiter MVP — auto-occupy on SENT.
    if (targetStatus === OrderStatus.SENT && order.serviceType === 'DINE_IN') {
      await this.autoOccupyTable(order.tableId);
    }

    await this.audit.log({
      actorUserId: userId,
      action: auditAction,
      entityType: 'order',
      entityId: orderId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        previousStatus: order.status,
        newStatus: targetStatus,
        reason: reason ?? null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  /**
   * Send by line. Stamps every line that is not yet sent and not voided, moves
   * NEW → SENT the first time (later sends leave the status alone) and makes kitchen/bar
   * tickets for exactly the lines just sent. Everything happens under a row lock on the
   * order, and `kds_ticket_items.order_item_id` is unique, so a doubled or retried send
   * cannot ticket a line twice: the second one finds nothing unsent and answers 409.
   */
  async sendOrder(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: TransitionOrderDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) {
      assertWaiterOrderOwnership(meta.actor, order);
      assertWaiterTransitionAllowed(meta.actor, OrderStatus.SENT);
    }
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    const sent = await this.prisma.$transaction((tx) =>
      this.sendInTx(tx, userId, ctx, orderId, { kind: 'send', reason: dto.reason ?? null }, meta),
    );
    // A plain send either sends something or throws; null is only for a fire with nothing due.
    if (!sent) throw new ConflictException('There is nothing new to send on this order.');
    const result = sent;
    await this.afterSend(userId, ctx, orderId, result, meta);
    const sentOrder = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    return { ...sentOrder, sent: result.lineIds, skipped: result.skipped, held: result.held };
  }

  /**
   * The body of a send, inside the caller's transaction, under the order's row lock.
   * kind 'send': every unsent live line that is not held (T2 phase 3: Send skips held lines).
   * kind 'fire': the held lines whose fire has come due (fireAt <= now), and only those.
   */
  private async sendInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    ctx: BranchContext,
    orderId: string,
    mode: { kind: 'send'; reason: string | null } | { kind: 'fire'; now: Date },
    meta: RequestMeta,
  ) {
    // A closed day takes no more sends. A held line firing on its own clock is
    // not refused here: the day close lists unsent lines as loose ends, so none is left.
    if (mode.kind === 'send') await assertDayOpen(tx, ctx, { orderId });
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const locked = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!SENDABLE_STATES.includes(locked.status)) {
      if (mode.kind === 'fire') return null;
      throw new ConflictException(`Cannot send items on a ${locked.status} order`);
    }

    const where: Prisma.OrderItemWhereInput =
      mode.kind === 'send'
        ? { orderId, sentAt: null, voidedAt: null, heldAt: null }
        : {
            orderId,
            sentAt: null,
            voidedAt: null,
            heldAt: { not: null },
            fireAt: { lte: mode.now },
          };
    const unsent = await tx.orderItem.findMany({
      where,
      select: {
        id: true,
        menuItemId: true,
        menuItemServingId: true,
        metadata: true,
        quantity: true,
        fireId: true,
        menuItem: { select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const held =
      mode.kind === 'send'
        ? (
            await tx.orderItem.findMany({
              where: { orderId, sentAt: null, voidedAt: null, heldAt: { not: null } },
              select: { id: true },
            })
          ).map((h) => h.id)
        : [];
    if (unsent.length === 0) {
      if (mode.kind === 'fire') return null;
      throw new ConflictException({
        code: 'NOTHING_TO_SEND',
        message: held.length
          ? 'Only held lines are left. Fire them when the table is ready.'
          : 'There is nothing new to send on this order.',
      });
    }

    // T16B parts 3 and 4: a dish outside its hours, food while the kitchen is closed for food,
    // anything after last orders, is not sent; the answer says when it can be.
    if (mode.kind === 'send') await refuseOutOfHours(tx, ctx, unsent, clock.now());

    // Sold-out lines are skipped and reported; counted items lose portions
    // with a guarded update, so two sends racing for the last one cannot both take it.
    // T9 phase 2 (03 section 6): in BLOCK mode a line whose dish cannot be made from the
    // station's store is refused — only that line — before any counted portion is taken.
    let candidates = unsent;
    let stockSkipped: SkippedLine[] = [];
    let blockChecked = new Set<string>();
    if (this.stockAvailability) {
      const b = await this.stockAvailability.blockForSend(
        tx,
        ctx,
        unsent.map((l) => ({
          id: l.id,
          menuItemId: l.menuItemId,
          menuItemServingId: l.menuItemServingId,
          quantity: l.quantity,
          metadata: l.metadata,
          name: l.menuItem.name,
        })),
      );
      stockSkipped = b.skipped;
      blockChecked = new Set(b.checkedIds);
      const ok = new Set(b.sendIds);
      candidates = unsent.filter((l) => ok.has(l.id));
    }
    const take = await takeAvailabilityForSend(
      tx,
      ctx,
      orderId,
      userId,
      candidates.map((l) => ({
        id: l.id,
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        name: l.menuItem.name,
      })),
    );
    take.skipped = [...stockSkipped, ...take.skipped];
    if (take.sendIds.length === 0 && mode.kind === 'send') {
      throw new ConflictException({
        code: 'NOTHING_SENDABLE',
        message: `Nothing could be sent: ${[...new Set(take.skipped.map((k) => k.name))].join(', ')} sold out or not enough left.`,
        skipped: take.skipped,
      });
    }
    const sendSet = new Set(take.sendIds);
    const lineIds = unsent.filter((l) => sendSet.has(l.id)).map((l) => l.id);
    if (mode.kind === 'fire' && take.skipped.length > 0) {
      // A fired line whose dish ran out goes back to held; the order flags it unsendable.
      await tx.orderItem.updateMany({
        where: { id: { in: take.skipped.map((k) => k.orderItemId) } },
        data: { fireAt: null, fireId: null },
      });
    }

    let tickets: { id: string; station: string }[] = [];
    let firstSend = false;
    if (lineIds.length > 0) {
      await tx.orderItem.updateMany({
        where: { id: { in: lineIds }, sentAt: null },
        data: { sentAt: new Date() },
      });
      // T16A part 4: by whom, the two sections and the cost, frozen at Send.
      await freezeAtSend(tx, ctx, orderId, lineIds, userId);

      firstSend = locked.status === OrderStatus.NEW;
      if (firstSend) {
        await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.SENT } });
      }
      // E1F (S10): the table is occupied inside the send, under its row lock, so a close that
      // commits right after cannot be overtaken by a late "occupied".
      if (firstSend && locked.serviceType === 'DINE_IN' && locked.tableId) {
        await tx.$queryRaw`SELECT "id" FROM "tables" WHERE "id" = ${locked.tableId} FOR UPDATE`;
        await tx.table.updateMany({
          where: { id: locked.tableId, status: { not: TableStatus.OCCUPIED } },
          data: { status: TableStatus.OCCUPIED },
        });
      }

      const fireId = mode.kind === 'fire' ? (unsent.find((l) => l.fireId)?.fireId ?? null) : null;
      tickets = await this.kdsService.createTicketsForLines(tx, ctx, orderId, lineIds, { fireId });
      // T16B part 3: a sold line keeps the recipe version it was made from and the price row
      // it was sold on (the table price live when it went, at the amount on the line).
      await tx.$executeRaw`
        UPDATE "order_items" oi SET "recipe_version_id" = rv."id"
          FROM "recipe_versions" rv
         WHERE oi."id" = ANY(${lineIds}::text[]) AND oi."recipe_version_id" IS NULL
           AND rv."menu_item_id" = oi."menu_item_id" AND rv."state"::text = 'LIVE'`;
      await tx.$executeRaw`
        UPDATE "order_items" oi SET "menu_item_price_id" = p."id"
          FROM "menu_item_prices" p
         WHERE oi."id" = ANY(${lineIds}::text[]) AND oi."menu_item_price_id" IS NULL
           AND p."menu_item_id" = oi."menu_item_id" AND p."channel" = 'TABLE'
           AND p."state"::text = 'LIVE' AND p."option_id" IS NULL
           AND p."serving_id" IS NOT DISTINCT FROM oi."menu_item_serving_id"`;

      // Stock leaves with the send, in this transaction. A stock fault never stops a
      // dish reaching the kitchen (R18): it rolls back to the savepoint, is logged, and the
      // after-commit listener tries again (idempotent).
      if (this.stock) {
        await tx.$executeRawUnsafe('SAVEPOINT stock_on_send');
        try {
          await this.stock.recordSaleInTx(tx, ctx, lineIds);
          await tx.$executeRawUnsafe('RELEASE SAVEPOINT stock_on_send');
        } catch (err) {
          // A line checked against the shelf (BLOCK) never goes without its stock: the
          // send is refused and nothing of it is written. Other lines keep R18 (the dish goes,
          // the listener writes the stock after).
          if (lineIds.some((id) => blockChecked.has(id))) {
            throw new ConflictException({
              code: 'STOCK_NOT_WRITTEN',
              message: 'The stock for this send could not be written; send again',
            });
          }
          await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT stock_on_send');
          this.logger.warn(`stock on send ${orderId}: ${(err as Error).message}`);
        }
      }
    }

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        action: mode.kind === 'send' ? 'ORDER_SENT' : 'ORDER_FIRE_SENT',
        entityType: 'order',
        entityId: orderId,
        metadata: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          previousStatus: locked.status,
          newStatus: firstSend ? OrderStatus.SENT : locked.status,
          reason: mode.kind === 'send' ? mode.reason : 'fire',
          lineCount: lineIds.length,
          orderItemIds: lineIds,
          ticketIds: tickets.map((t) => t.id),
          skipped: take.skipped.map((k) => ({ orderItemId: k.orderItemId, reason: k.reason })),
          held,
        },
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });
    return {
      lineIds,
      tickets,
      firstSend,
      skipped: take.skipped,
      changed: take.changedItemIds,
      held,
    };
  }

  private async afterSend(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    result: { lineIds: string[]; tickets: { id: string; station: string }[]; changed: string[] },
    meta: RequestMeta,
  ) {
    if (result.tickets.length > 0) this.kdsService.announceTickets(ctx, orderId, result.tickets);
    if (result.lineIds.length > 0) {
      this.eventEmitter.emit(ORDER_LINES_SENT, {
        orderId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        orderItemIds: result.lineIds,
        ticketIds: result.tickets.map((t) => t.id),
      } satisfies OrderLinesSentEvent);
    }
    if (result.changed.length > 0) {
      this.eventEmitter.emit(MENU_AVAILABILITY_CHANGED, {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        menuItemIds: result.changed,
      } satisfies MenuAvailabilityChangedEvent);
    }
    await this.closeIfSettled(userId, ctx, orderId, meta);
  }

  // ── Hold and fire ──

  /** A held line waits; Send skips it. Hold or unhold an unsent line. */
  async setLineHeld(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemId: string,
    held: boolean,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const line = await tx.orderItem.findFirst({ where: { id: itemId, orderId } });
      if (!line) throw new NotFoundException('Order item not found');
      if (line.sentAt || line.voidedAt)
        throw new ConflictException('Only an unsent line can be held');
      const updated = await tx.orderItem.update({
        where: { id: itemId },
        data: held
          ? { heldAt: line.heldAt ?? new Date() }
          : { heldAt: null, fireAt: null, fireId: null },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: held ? 'ORDER_ITEM_HELD' : 'ORDER_ITEM_UNHELD',
          entityType: 'orderItem',
          entityId: itemId,
          metadata: { orgId: ctx.organizationId, branchId: ctx.branchId, orderId },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
      return updated;
    });
  }

  /**
   * Fire held lines. They go to the kitchen after FIRE_UNDO_MS on the server clock, so the fire
   * can be undone until then and the kitchen never sees a ticket that is taken back.
   */
  async fireOrder(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemIds: string[] | undefined,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    const res = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const locked = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      if (!SENDABLE_STATES.includes(locked.status)) {
        throw new ConflictException(`Cannot fire on a ${locked.status} order`);
      }
      const lines = await tx.orderItem.findMany({
        where: {
          orderId,
          sentAt: null,
          voidedAt: null,
          heldAt: { not: null },
          fireAt: null,
          ...(itemIds?.length ? { id: { in: itemIds } } : {}),
        },
        select: { id: true },
      });
      if (lines.length === 0) {
        throw new ConflictException({
          code: 'NOTHING_TO_FIRE',
          message: 'There is nothing held to fire.',
        });
      }
      const fireId = randomUUID();
      const fireAt = new Date(Date.now() + FIRE_UNDO_MS);
      await tx.orderItem.updateMany({
        where: { id: { in: lines.map((l) => l.id) }, fireAt: null },
        data: { fireAt, fireId },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'ORDER_FIRED',
          entityType: 'order',
          entityId: orderId,
          metadata: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            fireId,
            fireAt: fireAt.toISOString(),
            orderItemIds: lines.map((l) => l.id),
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
      return { fireId, fireAt, itemIds: lines.map((l) => l.id) };
    });
    // Best effort: send it out as soon as the undo window has passed. Every read of the
    // kitchen queue, the ready list and the floor also sends out what is due, so a restart
    // in between loses nothing.
    const timer = setTimeout(() => {
      this.releaseDueFires(ctx.branchId, orderId).catch((e) =>
        this.logger.warn(`fire release for ${orderId} failed: ${String(e)}`),
      );
    }, FIRE_UNDO_MS + 50);
    timer.unref?.();
    return { ...res, undoUntil: res.fireAt };
  }

  /** Undo a fire inside its window: the lines go back to held and nothing reaches the kitchen. */
  async undoFire(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    fireId: string,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    const tooLate = () =>
      new ConflictException({
        code: 'FIRE_TOO_LATE',
        message: 'Too late to undo: the fire has gone to the kitchen.',
      });
    const res = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const lines = await tx.orderItem.findMany({ where: { orderId, fireId, sentAt: null } });
      const now = new Date();
      if (lines.length === 0 || lines.some((l) => !l.fireAt || l.fireAt <= now)) {
        return null;
      }
      await tx.orderItem.updateMany({
        where: { id: { in: lines.map((l) => l.id) }, fireId, sentAt: null },
        data: { fireAt: null, fireId: null },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'ORDER_FIRE_UNDONE',
          entityType: 'order',
          entityId: orderId,
          metadata: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            fireId,
            orderItemIds: lines.map((l) => l.id),
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
      return { undone: true, fireId, itemIds: lines.map((l) => l.id) };
    });
    if (res) return res;
    // The window has passed. "Gone to the kitchen" must be true when it is said,
    // so what is due on this order is sent out before the answer, not by the timer or the
    // next read of the queue a moment later.
    await this.releaseDueFires(ctx.branchId, orderId);
    throw tooLate();
  }

  /** The kitchen queue is about to be read: send out the fires that are due first. */
  @OnEvent(KDS_BEFORE_READ, { promisify: true })
  async onKdsBeforeRead(payload: { branchId: string }): Promise<void> {
    await this.releaseDueFires(payload.branchId);
  }

  /** Sends every fire whose undo window has passed, in this branch (or on one order). */
  async releaseDueFires(branchId: string, orderId?: string): Promise<number> {
    const now = new Date();
    const due = await this.prisma.orderItem.findMany({
      where: {
        sentAt: null,
        voidedAt: null,
        fireAt: { lte: now },
        order: { branchId, ...(orderId ? { id: orderId } : {}) },
      },
      select: { order: { select: { id: true, orgId: true, userId: true } } },
      distinct: ['orderId'],
    });
    let released = 0;
    for (const d of due) {
      const ctx = { branchId, organizationId: d.order.orgId };
      const result = await this.prisma.$transaction((tx) =>
        this.sendInTx(tx, d.order.userId, ctx, d.order.id, { kind: 'fire', now }, {}),
      );
      if (result) {
        released += result.lineIds.length;
        await this.afterSend(d.order.userId, ctx, d.order.id, result, {});
      }
    }
    return released;
  }

  async markInKitchen(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: TransitionOrderDto,
    meta: RequestMeta,
  ) {
    return this.transitionOrder(
      userId,
      ctx,
      orderId,
      OrderStatus.IN_KITCHEN,
      'ORDER_IN_KITCHEN',
      meta,
      dto.reason,
    );
  }

  async markReady(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: TransitionOrderDto,
    meta: RequestMeta,
  ) {
    return this.transitionOrder(
      userId,
      ctx,
      orderId,
      OrderStatus.READY,
      'ORDER_READY',
      meta,
      dto.reason,
    );
  }

  async markServed(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: TransitionOrderDto,
    meta: RequestMeta,
  ) {
    return this.transitionOrder(
      userId,
      ctx,
      orderId,
      OrderStatus.SERVED,
      'ORDER_SERVED',
      meta,
      dto.reason,
    );
  }

  async voidOrder(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: TransitionOrderDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) {
      assertWaiterOrderOwnership(meta.actor, order);
      assertWaiterTransitionAllowed(meta.actor, 'VOIDED');
    }

    // E1F (B4, S2, S3, S8): judged and written under the order's row lock, in the lock order
    // order -> reservation -> table that the close door uses.
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
      const locked = await tx.order.findFirst({
        where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
      });
      if (!locked) throw new NotFoundException('Order not found');

      // Ruling R-a (default taken): an order left open at zero after its last line was
      // voided may be voided from SERVED too, so it is never stuck on the table.
      const zeroServed = locked.status === OrderStatus.SERVED && new Decimal(locked.total).eq(0);
      if (!zeroServed) this.validateTransition(locked.status, 'VOIDED');

      const postKitchen = ['IN_KITCHEN', 'READY'].includes(locked.status);
      if (postKitchen && !dto.reason) {
        throw new BadRequestException('Post-kitchen void requires a reason');
      }

      const paid = await tx.payment.count({ where: { orderId, status: 'COMPLETED' } });
      if (paid > 0) {
        throw new ConflictException({
          code: 'ORDER_HAS_PAYMENT',
          message: 'This order already has a payment, so it cannot be voided.',
        });
      }
      // A mobile-money payment still waiting would be taken on a voided bill.
      const waiting = await tx.payment.count({ where: { orderId: orderId, status: 'PENDING' } });
      if (waiting > 0) {
        throw new ConflictException({
          code: 'PAYMENT_PENDING',
          message: 'A payment is waiting on this bill. Confirm it or change its method first.',
        });
      }

      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: locked.status },
        data: { status: OrderStatus.VOIDED },
      });
      if (claimed.count !== 1) throw new ConflictException('The order changed; try again');

      // Ruling R-c (default taken): a seated reservation on a voided order is completed.
      const completed = await completeSeatedReservationsInTx(tx, {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId,
        actorUserId: userId,
        auditUserId: userId,
        source: 'order-void',
        message: 'Reservation completed because its order was voided',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      const tableFreed =
        locked.serviceType === 'DINE_IN' && locked.tableId
          ? await releaseTableIfIdleInTx(tx, locked.tableId, orderId)
          : false;

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'ORDER_VOIDED',
          entityType: 'order',
          entityId: orderId,
          metadata: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            previousStatus: locked.status,
            postKitchenVoid: postKitchen,
            zeroTotalVoid: zeroServed,
            reason: dto.reason ?? null,
            tableFreed,
            completedReservationIds: completed,
          },
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
        },
      });
      return tx.order.findUniqueOrThrow({ where: { id: orderId } });
    });

    return result;
  }

  // ── Void one line ──
  // A sent line is never deleted: it stays on the order with who, when, why and whether it
  // was made, leaves the totals, and shows as voided on its ticket. Part of a quantity splits
  // the line in two. Refused: a line never sent (remove it instead), an order that is closed or
  // voided, an order that already has a posted payment. Voiding a voided line changes nothing.
  async voidOrderItem(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemId: string,
    dto: VoidOrderItemDto,
    meta: RequestMeta,
  ) {
    if (dto.reason === 'OTHER' && !dto.note?.trim()) {
      throw new BadRequestException('A note is required when the reason is OTHER');
    }

    const result = await this.prisma.$transaction((tx) =>
      this.voidOrderItemInTx(tx, userId, ctx, orderId, itemId, dto, meta),
    );
    return this.afterLineVoid(ctx, orderId, result);
  }

  /**
   * The void itself, in the caller's transaction (a void approved on a request runs
   * inside the approval's transaction, so it applies exactly once). `asked` names the asker and
   * the request on the audit row. The caller emits the events after commit (afterLineVoid).
   */
  async voidOrderItemInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    ctx: BranchContext,
    orderId: string,
    itemId: string,
    dto: VoidOrderItemDto,
    meta: RequestMeta,
    asked?: { requestedById: string; approvalRequestId: string },
  ) {
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const order = await tx.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === OrderStatus.CLOSED || order.status === OrderStatus.VOIDED) {
      throw new ConflictException(`Cannot void items on a ${order.status} order`);
    }

    const item = await tx.orderItem.findFirst({ where: { id: itemId, orderId } });
    if (!item) throw new NotFoundException('Order item not found');
    if (item.voidedAt) return { item, unchanged: true, event: null as string | null };
    if (!item.sentAt) {
      throw new BadRequestException({
        code: 'ITEM_NOT_SENT',
        message: 'This item was never sent. Remove it instead.',
      });
    }

    const posted = await tx.payment.count({ where: { orderId, status: 'COMPLETED' } });
    if (posted > 0) {
      throw new ConflictException({
        code: 'ORDER_HAS_PAYMENT',
        message: 'This order already has a payment, so a line cannot be voided.',
      });
    }
    // A payment marked pending asks the old total; lowering the bill under it would leave
    // it with no way to settle. Confirm it, change its method or cancel it first.
    await assertNoPendingPayment(tx, orderId);
    // E1F (S11): a payment already asked of the guest's phone would settle the old total.
    const pendingIntents = await tx.paymentIntent.count({
      where: { orderId, status: { in: ['PENDING', 'REQUIRES_ACTION'] } },
    });
    if (pendingIntents > 0) {
      throw new ConflictException({
        code: 'PAYMENT_PENDING',
        message:
          'A mobile-money payment is waiting on this order. Cancel it before voiding a line.',
      });
    }

    const voidQty = dto.quantity ?? item.quantity;
    if (voidQty > item.quantity) {
      throw new BadRequestException(`Quantity cannot be more than ${item.quantity}`);
    }

    const now = new Date();
    const voidFields = {
      voidedAt: now,
      voidedById: userId,
      voidReason: dto.reason,
      voidNote: dto.note?.trim() || null,
      wasMade: dto.wasMade,
    };

    let voided = item;
    if (voidQty === item.quantity) {
      voided = await tx.orderItem.update({ where: { id: itemId }, data: voidFields });
      await tx.kdsTicketItem.updateMany({
        where: { orderItemId: itemId },
        data: { voidedAt: now, voidReason: dto.reason, wasMade: dto.wasMade },
      });
    } else {
      // Split: the original keeps what is still wanted; a new line carries the voided part.
      const remaining = item.quantity - voidQty;
      const unit = new Decimal(item.price);
      await tx.orderItem.update({
        where: { id: itemId },
        data: {
          quantity: remaining,
          subtotal: unit.mul(remaining).toDecimalPlaces(2),
          costTotal: item.costUnit
            ? new Decimal(item.costUnit).mul(remaining).toDecimalPlaces(2)
            : null,
        },
      });
      voided = await tx.orderItem.create({
        data: {
          orderId,
          menuItemId: item.menuItemId,
          menuItemServingId: item.menuItemServingId,
          quantity: voidQty,
          price: item.price,
          subtotal: unit.mul(voidQty).toDecimalPlaces(2),
          normalPrice: item.normalPrice,
          offerBasePrice: item.offerBasePrice,
          guest: item.guest,
          allergy: item.allergy,
          takeaway: item.takeaway,
          notes: item.notes,
          // The voided part names the line it came from, so its stock is given
          // back as its share of that line's own sale rows.
          // And names the line that was sent (its stock root).
          metadata: {
            ...(partMetadata(item) as Prisma.JsonObject),
            voidedFrom: item.id,
          } as Prisma.InputJsonValue,
          costUnit: item.costUnit,
          costTotal: item.costUnit
            ? new Decimal(item.costUnit).mul(voidQty).toDecimalPlaces(2)
            : null,
          sentAt: item.sentAt,
          // T16A part 4: what was frozen at Send stays on the voided part too.
          ...partCarries(item),
          ...voidFields,
        },
      });
      // The voided part shows on the same ticket as the line it came from.
      const ticketItem = await tx.kdsTicketItem.findFirst({ where: { orderItemId: itemId } });
      if (ticketItem) {
        await tx.kdsTicketItem.create({
          data: {
            ticketId: ticketItem.ticketId,
            orderItemId: voided.id,
            voidedAt: now,
            voidReason: dto.reason,
            wasMade: dto.wasMade,
          },
        });
      }
    }

    await this.recalcOrderTotals(orderId, tx);

    // "not made" gives the portions back to the number, if there is one.
    const gaveBack =
      dto.wasMade === false
        ? await giveBackForVoid(tx, ctx, item.menuItemId, voidQty, userId, orderId, voided.id)
        : false;
    // The stock a "not made" line took comes back in this same transaction; if it cannot,
    // the void does not happen (before, a fault after commit was only logged).
    if (dto.wasMade === false && this.stock) {
      await this.stock.reverseIfNotMadeInTx(tx, ctx, voided.id);
    }

    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        action: 'ORDER_ITEM_VOIDED',
        entityType: 'orderItem',
        entityId: voided.id,
        metadata: {
          // A void approved on a request names who asked and the request.
          ...(asked ?? {}),
          orderId,
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          sourceItemId: itemId,
          menuItemId: item.menuItemId,
          quantityVoided: voidQty,
          quantityBefore: item.quantity,
          reason: dto.reason,
          note: dto.note?.trim() || null,
          wasMade: dto.wasMade,
          amountRemoved: new Decimal(item.price).mul(voidQty).toDecimalPlaces(2).toString(),
        },
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });
    return {
      item: voided,
      unchanged: false,
      event: voided.id as string | null,
      gaveBack: gaveBack ? item.menuItemId : null,
    };
  }

  /** After a line void commits: stock given back and screens told (never inside the write). */
  async afterLineVoid(
    ctx: BranchContext,
    orderId: string,
    result: { item: any; unchanged: boolean; event: string | null; gaveBack?: string | null },
  ) {
    if ('gaveBack' in result && result.gaveBack) {
      this.eventEmitter.emit(MENU_AVAILABILITY_CHANGED, {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        menuItemIds: [result.gaveBack],
      } satisfies MenuAvailabilityChangedEvent);
    }

    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { id: true, subtotal: true, discount: true, total: true, status: true },
    });
    if (result.event) {
      this.eventEmitter.emit(ORDER_LINE_VOIDED, {
        orderId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        orderItemId: result.event,
      } satisfies OrderLineVoidedEvent);
    }
    return { item: result.item, order, unchanged: result.unchanged };
  }

  // ── Request Bill (Waiter MVP) ──
  // Records an explicit "bill requested" audit event so the cashier flow can
  // pick it up later. Does NOT mutate payment state or order status.
  async requestBill(userId: string, ctx: BranchContext, orderId: string, meta: RequestMeta) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (meta.actor) assertWaiterOrderOwnership(meta.actor, order);
    await this.assertWaiterShiftOpen(meta.actor, ctx);

    if (order.status === OrderStatus.CLOSED || order.status === OrderStatus.VOIDED) {
      throw new ConflictException(`Cannot request bill on a ${order.status} order`);
    }

    await this.audit.log({
      actorUserId: userId,
      action: 'ORDER_BILL_REQUESTED',
      entityType: 'order',
      entityId: orderId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderNumber: order.orderNumber,
        status: order.status,
        tableId: order.tableId,
        total: order.total?.toString?.() ?? null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      billRequested: true,
      requestedAt: new Date().toISOString(),
    };
  }
}
