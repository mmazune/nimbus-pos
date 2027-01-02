import { rightsHere } from '../../common/auth/rights-here';
import { allocateNumber } from '../../common/numbering/allocate';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrepStation, Prisma, StockCountKind, StoreKind } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { QuickPinService } from '../auth/quick-pin.service';
import { ANSWER_MANAGER_KEY } from '../approval-requests/approval-requests.service';
import { StockService } from './stock.service';
import { toBase } from './units';
import { PinRefusal, underPinTries } from '../../common/pin/pin-on-device';
import { StaffAlertsService } from '../staff-alerts/staff-alerts.service';
import { StockAvailabilityService } from './stock-availability.service';

type Ctx = { organizationId: string; branchId: string };
type Me = { id: string; permissions: string[] };
type AmountIn = { amount: string; unit: string };

const USAGE_TYPES = ['SALE', 'REMAKE', 'WASTE', 'STAFF_MEAL', 'MISSING'] as const;

/** Round a need up to a whole pack (03 section 7). */
export function roundUpToPack(need: number, packSize: number | null | undefined) {
  if (need <= 0) return 0;
  if (!packSize || packSize <= 0) return need;
  return Math.ceil(need / packSize) * packSize;
}

/** Moving weighted average of one base unit; nothing on hand (or less) takes the new price. */
export function movingAverage(onHand: number, avgBefore: Decimal, amount: number, cost: Decimal) {
  if (onHand <= 0) return new Decimal(cost).toDecimalPlaces(6);
  return new Decimal(avgBefore)
    .mul(onHand)
    .add(new Decimal(cost).mul(amount))
    .div(onHand + amount)
    .toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}

/**
 * Stores (03-stock-stores-availability.md sections 2, 7, 8, 9, 10).
 *
 * A branch's stores form a chain: one main store, optional secondary stores, point stores linked
 * to stations; each store but the main feeds from another. A store below an item's minimum gets a
 * suggested request up to its fill-to; requests go REQUESTED -> ISSUED -> RECEIVED with the
 * receiver's PIN, and what was issued but not received stays on the request as that trip's loss.
 * Deliveries move the moving average cost; the top of the chain below minimum is "To buy". Counts
 * are blind by default and never stop selling.
 */
@Injectable()
export class StoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly quickPin: QuickPinService,
    private readonly stock: StockService,
    // Requests, receipts, counts and deliveries raise and clear their alerts.
    @Optional() private readonly alerts?: StaffAlertsService,
    @Optional() private readonly availability?: StockAvailabilityService,
  ) {}

  private reqAlert(id: string) {
    return { subjectType: 'StoreRequest', subjectId: id };
  }

  private async store(ctx: Ctx, id: string) {
    const s = await this.prisma.store.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!s) throw new NotFoundException('Store not found in this branch');
    return s;
  }

  private async item(ctx: Ctx, id: string) {
    const i = await this.prisma.inventoryItem.findFirst({ where: { id, branchId: ctx.branchId } });
    if (!i) throw new NotFoundException('Stock item not found in this branch');
    return i;
  }

  // ── The chain ──

  async listStores(ctx: Ctx) {
    await this.stock.mainStore(this.prisma, ctx);
    const [stores, links] = await Promise.all([
      this.prisma.store.findMany({
        where: { branchId: ctx.branchId },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.stationStore.findMany({ where: { branchId: ctx.branchId } }),
    ]);
    return { stores, stations: links.map((l) => ({ station: l.station, storeId: l.storeId })) };
  }

  async createStore(
    ctx: Ctx,
    me: Me,
    dto: { name: string; kind: StoreKind; feedsFromStoreId?: string },
  ) {
    if (dto.kind === 'MAIN') {
      throw new ConflictException({
        code: 'ONE_MAIN',
        message: 'A branch has one main store; it is made for you',
      });
    }
    const main = await this.stock.mainStore(this.prisma, ctx);
    const feeds = dto.feedsFromStoreId ? await this.store(ctx, dto.feedsFromStoreId) : main;
    if (dto.kind === 'SECONDARY' && feeds.kind !== 'MAIN') {
      throw new BadRequestException({
        code: 'CHAIN',
        message: 'A secondary store feeds from the main store',
      });
    }
    if (feeds.kind === 'POINT') {
      throw new BadRequestException({
        code: 'CHAIN',
        message: 'A point store feeds no other store',
      });
    }
    const created = await this.prisma.store.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        name: dto.name,
        kind: dto.kind,
        feedsFromStoreId: feeds.id,
      },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STORE_CREATED',
      entityType: 'Store',
      entityId: created.id,
      metadata: { branchId: ctx.branchId, kind: dto.kind, feedsFromStoreId: feeds.id },
    });
    return created;
  }

  async linkStation(ctx: Ctx, me: Me, station: PrepStation, storeId: string) {
    if (station === 'NONE') throw new BadRequestException('NONE is not a station');
    await this.store(ctx, storeId);
    const link = await this.prisma.stationStore.upsert({
      where: { branchId_station: { branchId: ctx.branchId, station } },
      update: { storeId },
      create: { branchId: ctx.branchId, station, storeId },
    });
    // T16B part 2: the station record of the same code takes the same store (one answer, not two).
    await this.prisma.station.updateMany({
      where: { branchId: ctx.branchId, code: station },
      data: { storeId },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STATION_STORE_LINKED',
      entityType: 'StationStore',
      entityId: link.id,
      metadata: { branchId: ctx.branchId, station, storeId },
    });
    return link;
  }

  // ── Minimum and fill-to (03 section 7) ──

  async setLevel(
    ctx: Ctx,
    me: Me,
    storeId: string,
    itemId: string,
    dto: { minimum: string; fillTo: string; unit: string },
  ) {
    await this.store(ctx, storeId);
    const item = await this.item(ctx, itemId);
    const minimum = toBase(dto.minimum, dto.unit, item.stockKind);
    const fillTo = toBase(dto.fillTo, dto.unit, item.stockKind);
    if (minimum < 0 || fillTo < minimum) {
      throw new BadRequestException({ code: 'LEVELS', message: 'Fill-to is at least the minimum' });
    }
    const level = await this.prisma.storeLevel.upsert({
      where: { storeId_inventoryItemId: { storeId, inventoryItemId: itemId } },
      update: { minimum, fillTo },
      create: { storeId, inventoryItemId: itemId, minimum, fillTo },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STORE_LEVEL_SET',
      entityType: 'StoreLevel',
      entityId: level.id,
      metadata: { branchId: ctx.branchId, storeId, inventoryItemId: itemId, minimum, fillTo },
    });
    return level;
  }

  /** Issued to this store and not yet received, per item. */
  private async onItsWay(storeId: string) {
    const lines = await this.prisma.storeRequestLine.findMany({
      where: { request: { toStoreId: storeId, status: 'ISSUED' } },
    });
    const m = new Map<string, number>();
    for (const l of lines)
      m.set(l.inventoryItemId, (m.get(l.inventoryItemId) ?? 0) + (l.issued ?? 0));
    return m;
  }

  /** The suggested request: each item below minimum, up to fill-to, less what is on its way. */
  async suggestion(ctx: Ctx, storeId: string) {
    const store = await this.store(ctx, storeId);
    const levels = await this.prisma.storeLevel.findMany({
      where: { storeId, minimum: { not: null }, fillTo: { not: null } },
    });
    const way = await this.onItsWay(storeId);
    const items = await this.prisma.inventoryItem.findMany({
      where: { id: { in: levels.map((l) => l.inventoryItemId) } },
      select: { id: true, name: true, packSize: true, stockKind: true },
    });
    const byId = new Map(items.map((i) => [i.id, i]));
    const lines = levels
      .filter((l) => l.onHand < (l.minimum as number))
      .map((l) => {
        const it = byId.get(l.inventoryItemId)!;
        const onTheWay = way.get(l.inventoryItemId) ?? 0;
        const need = (l.fillTo as number) - l.onHand - onTheWay;
        return {
          inventoryItemId: l.inventoryItemId,
          name: it?.name,
          onHand: l.onHand,
          minimum: l.minimum,
          fillTo: l.fillTo,
          onItsWay: onTheWay,
          need,
          packSize: it?.packSize ?? null,
          amount: roundUpToPack(need, it?.packSize),
        };
      })
      .filter((x) => x.amount > 0);
    return { storeId, feedsFromStoreId: store.feedsFromStoreId, lines };
  }

  // ── Requests between stores (03 section 8) ──

  async createRequest(
    ctx: Ctx,
    me: Me,
    dto: {
      toStoreId: string;
      fromSuggestion?: boolean;
      lines?: ({ inventoryItemId: string } & AmountIn)[];
      note?: string;
    },
  ) {
    const to = await this.store(ctx, dto.toStoreId);
    if (!to.feedsFromStoreId) {
      throw new BadRequestException({
        code: 'NO_FEEDER',
        message: 'The main store buys; it does not ask',
      });
    }
    let lines: { inventoryItemId: string; requested: number }[];
    if (dto.fromSuggestion) {
      lines = (await this.suggestion(ctx, to.id)).lines.map((l) => ({
        inventoryItemId: l.inventoryItemId,
        requested: l.amount,
      }));
      if (lines.length === 0)
        throw new ConflictException({
          code: 'NOTHING_TO_ASK',
          message: 'Nothing is below its minimum',
        });
    } else {
      if (!dto.lines?.length) throw new BadRequestException('Ask for at least one item');
      lines = [];
      for (const l of dto.lines) {
        const item = await this.item(ctx, l.inventoryItemId);
        const requested = toBase(l.amount, l.unit, item.stockKind);
        if (requested <= 0) throw new BadRequestException('Ask for a positive amount');
        lines.push({ inventoryItemId: item.id, requested });
      }
    }
    const req = await this.prisma.storeRequest.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        number: await allocateNumber(this.prisma, 'storeRequest', ctx.branchId),
        fromStoreId: to.feedsFromStoreId,
        toStoreId: to.id,
        suggested: !!dto.fromSuggestion,
        note: dto.note ?? null,
        requestedById: me.id,
        lines: { create: lines },
      },
      include: { lines: true },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STORE_REQUEST_SENT',
      entityType: 'StoreRequest',
      entityId: req.id,
      metadata: {
        branchId: ctx.branchId,
        toStoreId: to.id,
        fromStoreId: to.feedsFromStoreId,
        lines: lines.length,
      },
    });
    await this.alerts?.raise(this.prisma, ctx, {
      kind: 'REQUEST_WAITING',
      ...this.reqAlert(req.id),
      summary: `${to.name} asks for ${lines.length} item${lines.length === 1 ? '' : 's'}`,
      payload: { toStoreId: to.id, fromStoreId: to.feedsFromStoreId, lines: lines.length },
    });
    return req;
  }

  private async request(ctx: Ctx, id: string) {
    const r = await this.prisma.storeRequest.findFirst({
      where: { id, branchId: ctx.branchId },
      include: { lines: true },
    });
    if (!r) throw new NotFoundException('Request not found');
    return r;
  }

  async issue(ctx: Ctx, me: Me, id: string, dto: { lines?: ({ lineId: string } & AmountIn)[] }) {
    const req = await this.request(ctx, id);
    const given = new Map((dto.lines ?? []).map((l) => [l.lineId, l]));
    const issued = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.storeRequest.updateMany({
        where: { id: req.id, status: 'REQUESTED' },
        data: { status: 'ISSUED', issuedById: me.id, issuedAt: new Date() },
      });
      if (claimed.count !== 1) throw new ConflictException(`Request is ${req.status}`);
      for (const line of req.lines) {
        const item = await tx.inventoryItem.findUniqueOrThrow({
          where: { id: line.inventoryItemId },
        });
        const g = given.get(line.id);
        const amount = g ? toBase(g.amount, g.unit, item.stockKind) : line.requested;
        if (amount < 0) throw new BadRequestException('Issue a positive amount, or nothing');
        await tx.storeRequestLine.update({
          where: { id: line.id },
          data: { issued: amount, unitCost: item.costPerBase },
        });
        if (amount > 0) {
          await this.stock.move(tx, ctx, {
            storeId: req.fromStoreId,
            inventoryItemId: line.inventoryItemId,
            amount: -amount,
            type: 'ISSUE_OUT',
            refType: 'StoreRequest',
            refId: req.id,
            userId: me.id,
            unitCost: item.costPerBase,
            dedupeKey: `ISSUE_OUT:${line.id}`,
          });
        }
      }
      return tx.storeRequest.findUniqueOrThrow({ where: { id: req.id }, include: { lines: true } });
    });
    await this.alerts?.clear(this.prisma, ctx, 'REQUEST_WAITING', 'StoreRequest', req.id, 'issued');
    await this.audit.log({
      actorUserId: me.id,
      action: 'STORE_REQUEST_ISSUED',
      entityType: 'StoreRequest',
      entityId: req.id,
      metadata: {
        branchId: ctx.branchId,
        lines: issued.lines.map((l) => ({ id: l.id, issued: l.issued })),
      },
    });
    return issued;
  }

  async decline(ctx: Ctx, me: Me, id: string, note?: string) {
    const req = await this.request(ctx, id);
    const done = await this.prisma.storeRequest.updateMany({
      where: { id: req.id, status: 'REQUESTED' },
      data: { status: 'DECLINED', issuedById: me.id, issuedAt: new Date(), note: note ?? req.note },
    });
    if (done.count !== 1) throw new ConflictException(`Request is ${req.status}`);
    await this.alerts?.clear(
      this.prisma,
      ctx,
      'REQUEST_WAITING',
      'StoreRequest',
      req.id,
      'declined',
    );
    await this.audit.log({
      actorUserId: me.id,
      action: 'STORE_REQUEST_DECLINED',
      entityType: 'StoreRequest',
      entityId: req.id,
      metadata: { branchId: ctx.branchId, note: note ?? null },
    });
    return this.request(ctx, id);
  }

  /** The receiver types their own PIN; it must belong to someone here who may receive. */
  private async receiverFromPin(ctx: Ctx, pin: string, callerId: string) {
    // One check at a time per device; every refusal counts as a try.
    return underPinTries(this.prisma, callerId, ctx.branchId, 'receive', async (tx) => {
      const u = await tx.user.findUnique({
        where: { id: await this.quickPin.ownerOf(tx, ctx.branchId, String(pin)) },
        include: {
          userRoles: {
            include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
          },
          memberships: {
            where: { branchId: ctx.branchId, status: 'ACTIVE' },
            select: { id: true },
          },
        },
      });
      const ok =
        !!u &&
        u.isActive &&
        u.quickPinEnabled &&
        !!u.quickPinHash &&
        u.memberships.length > 0 &&
        !(u.pinLockedUntil && u.pinLockedUntil > new Date()) &&
        (await bcrypt.compare(String(pin), u.quickPinHash));
      if (!ok) {
        return new PinRefusal(
          new UnauthorizedException({
            code: 'PIN_NOT_RECOGNISED',
            message: 'PIN not recognised',
          }),
        );
      }
      // T19-D3: the PIN's owner's rights here, from the one resolver.
      const perms = (await rightsHere(tx as any, u!.id, ctx)).permissions;
      if (!perms.includes('pos:store:request')) {
        return new PinRefusal(
          new ForbiddenException({
            code: 'NOT_A_RECEIVER',
            message: 'This PIN cannot receive for a store',
          }),
        );
      }
      return u!.id;
    });
  }

  /**
   * What was issued arrives in the receiving store's book, and what did not arrive
   * leaves it again as a MISSING movement (reason TRANSIT_LOSS). The shelf reads the same as
   * before, but the loss is now a movement the waste report and the day see.
   */
  private async bookArrival(
    tx: Prisma.TransactionClient,
    ctx: Ctx,
    requestId: string,
    toStoreId: string,
    line: { id: string; inventoryItemId: string },
    issued: number,
    shortBy: number,
    receiverId: string,
    unitCost: Decimal,
  ) {
    if (issued <= 0) return;
    await this.stock.move(tx, ctx, {
      storeId: toStoreId,
      inventoryItemId: line.inventoryItemId,
      amount: issued,
      type: 'ISSUE_IN',
      refType: 'StoreRequest',
      refId: requestId,
      userId: receiverId,
      unitCost,
      dedupeKey: `ISSUE_IN:${line.id}`,
    });
    if (shortBy > 0) {
      await this.stock.move(tx, ctx, {
        storeId: toStoreId,
        inventoryItemId: line.inventoryItemId,
        amount: -shortBy,
        type: 'MISSING',
        reason: 'TRANSIT_LOSS',
        note: 'Issued and did not arrive',
        refType: 'StoreRequest',
        refId: requestId,
        userId: receiverId,
        unitCost,
        dedupeKey: `TRANSIT_LOSS:${line.id}`,
      });
    }
  }

  async receive(
    ctx: Ctx,
    me: Me,
    id: string,
    dto: { pin: string; lines?: ({ lineId: string } & AmountIn)[] },
  ) {
    const req = await this.request(ctx, id);
    if (req.status !== 'ISSUED') throw new ConflictException(`Request is ${req.status}`);
    const receiverId = await this.receiverFromPin(ctx, dto.pin, me.id);
    const given = new Map((dto.lines ?? []).map((l) => [l.lineId, l]));
    const now = new Date();
    const out = await this.prisma.$transaction(async (tx) => {
      let short = false;
      for (const line of req.lines) {
        const item = await tx.inventoryItem.findUniqueOrThrow({
          where: { id: line.inventoryItemId },
        });
        const g = given.get(line.id);
        const issued = line.issued ?? 0;
        const received = g ? toBase(g.amount, g.unit, item.stockKind) : issued;
        if (received < 0 || received > issued) {
          throw new BadRequestException({
            code: 'RECEIVED',
            message: 'Receive between nothing and what was issued',
          });
        }
        const shortBy = issued - received;
        if (shortBy > 0) short = true;
        const unitCost = new Decimal(line.unitCost ?? item.costPerBase);
        await tx.storeRequestLine.update({
          where: { id: line.id },
          data: {
            received,
            shortBy,
            shortValue: shortBy > 0 ? unitCost.mul(shortBy).toDecimalPlaces(2) : null,
          },
        });
        await this.bookArrival(
          tx,
          ctx,
          req.id,
          req.toStoreId,
          line,
          issued,
          shortBy,
          receiverId,
          unitCost,
        );
      }
      const claimed = await tx.storeRequest.updateMany({
        where: { id: req.id, status: 'ISSUED' },
        data: {
          status: short ? 'RECEIVED_SHORT' : 'RECEIVED',
          receivedById: receiverId,
          receivedAt: now,
        },
      });
      if (claimed.count !== 1) throw new ConflictException('Request already received');
      if (short) {
        await this.alerts?.raise(tx, ctx, {
          kind: 'REQUEST_SHORT',
          ...this.reqAlert(req.id),
          summary: 'A store request arrived short',
          payload: { requestId: req.id },
        });
      }
      return tx.storeRequest.findUniqueOrThrow({ where: { id: req.id }, include: { lines: true } });
    });
    await this.audit.log({
      actorUserId: receiverId,
      action:
        out.status === 'RECEIVED_SHORT' ? 'STORE_REQUEST_RECEIVED_SHORT' : 'STORE_REQUEST_RECEIVED',
      entityType: 'StoreRequest',
      entityId: req.id,
      metadata: {
        branchId: ctx.branchId,
        sessionUserId: me.id,
        lines: out.lines.map((l) => ({
          id: l.id,
          issued: l.issued,
          received: l.received,
          shortBy: l.shortBy,
        })),
      },
    });
    return out;
  }

  /** Issued, and nothing came: the whole trip is the loss. */
  async notArrived(ctx: Ctx, me: Me, id: string, pin: string) {
    const req = await this.request(ctx, id);
    if (req.status !== 'ISSUED') throw new ConflictException(`Request is ${req.status}`);
    const receiverId = await this.receiverFromPin(ctx, pin, me.id);
    await this.prisma.$transaction(async (tx) => {
      for (const l of req.lines) {
        const shortBy = l.issued ?? 0;
        const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: l.inventoryItemId } });
        await this.bookArrival(
          tx,
          ctx,
          req.id,
          req.toStoreId,
          l,
          shortBy,
          shortBy,
          receiverId,
          new Decimal(l.unitCost ?? item.costPerBase),
        );
        await tx.storeRequestLine.update({
          where: { id: l.id },
          data: {
            received: 0,
            shortBy,
            shortValue: new Decimal(l.unitCost ?? 0).mul(shortBy).toDecimalPlaces(2),
          },
        });
      }
      const c = await tx.storeRequest.updateMany({
        where: { id: req.id, status: 'ISSUED' },
        data: { status: 'NOT_ARRIVED', receivedById: receiverId, receivedAt: new Date() },
      });
      if (c.count !== 1) throw new ConflictException('Request already answered');
      await this.alerts?.raise(tx, ctx, {
        kind: 'REQUEST_SHORT',
        ...this.reqAlert(req.id),
        summary: 'A store request did not arrive',
        payload: { requestId: req.id, notArrived: true },
      });
    });
    await this.audit.log({
      actorUserId: receiverId,
      action: 'STORE_REQUEST_NOT_ARRIVED',
      entityType: 'StoreRequest',
      entityId: req.id,
      metadata: { branchId: ctx.branchId, sessionUserId: me.id },
    });
    return this.request(ctx, id);
  }

  /** Requests, newest first. `losses=open` lists trips short and not yet closed by a count. */
  async listRequests(ctx: Ctx, q: { status?: string; storeId?: string; losses?: string }) {
    const where: Prisma.StoreRequestWhereInput = { branchId: ctx.branchId };
    if (q.status) where.status = q.status as any;
    if (q.storeId) where.OR = [{ toStoreId: q.storeId }, { fromStoreId: q.storeId }];
    if (q.losses === 'open') {
      where.status = { in: ['RECEIVED_SHORT', 'NOT_ARRIVED'] };
      where.resolvedAt = null;
    }
    const rows = await this.prisma.storeRequest.findMany({
      where,
      include: { lines: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return {
      data: rows.map((r) => ({
        ...r,
        transitLoss: r.lines.reduce((s, l) => s.add(l.shortValue ?? 0), new Decimal(0)).toFixed(2),
      })),
      total: rows.length,
    };
  }

  // ── Deliveries, average cost, To buy, Cost changed (03 section 9) ──

  async createPurchaseOrder(
    ctx: Ctx,
    me: Me,
    dto: {
      supplierName: string;
      lines: ({ inventoryItemId: string; expectedUnitCost: string } & AmountIn)[];
    },
  ) {
    if (!dto.lines?.length) throw new BadRequestException('An order has at least one line');
    const lines = [];
    for (const l of dto.lines) {
      const item = await this.item(ctx, l.inventoryItemId);
      const amount = toBase(l.amount, l.unit, item.stockKind);
      if (amount <= 0) throw new BadRequestException('Order a positive amount');
      lines.push({
        inventoryItemId: item.id,
        amount,
        expectedCostPerBase: new Decimal(l.expectedUnitCost).div(1000).toDecimalPlaces(6),
      });
    }
    const po = await this.prisma.purchaseOrder.create({
      data: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        number: await allocateNumber(this.prisma, 'purchaseOrder', ctx.branchId),
        supplierName: dto.supplierName,
        createdById: me.id,
        lines: { create: lines },
      },
      include: { lines: true },
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'PURCHASE_ORDER_CREATED',
      entityType: 'PurchaseOrder',
      entityId: po.id,
      metadata: { branchId: ctx.branchId, supplierName: dto.supplierName, lines: lines.length },
    });
    return po;
  }

  async receiveDelivery(
    ctx: Ctx,
    me: Me,
    dto: {
      purchaseOrderId?: string;
      supplierName?: string;
      storeId?: string;
      lines: ({
        inventoryItemId: string;
        unitCost: string;
        useBy?: string;
        pieces?: number;
      } & AmountIn)[];
      /** T16B part 5: the half-counted delivery this finishes (its row is taken in, not made again). */
      draftId?: string;
      /** T16B part 5: goods nobody ordered take a second name (a supervisor's PIN), now or after. */
      secondPin?: string;
    },
  ) {
    if (!dto.lines?.length) throw new BadRequestException('A delivery has at least one line');
    const secondById = dto.secondPin
      ? await this.stock.approverFromPin(ctx, dto.secondPin, me.id)
      : null;
    const draft = dto.draftId
      ? await this.prisma.delivery.findFirst({ where: { id: dto.draftId, branchId: ctx.branchId } })
      : null;
    if (dto.draftId && !draft) throw new NotFoundException('No such delivery being counted');
    if (draft && draft.state !== 'COUNTING')
      throw new ConflictException({
        code: 'TAKEN_IN',
        message: 'This delivery was taken in already',
      });
    const store = dto.storeId
      ? await this.store(ctx, dto.storeId)
      : await this.stock.mainStore(this.prisma, ctx);
    const po = dto.purchaseOrderId
      ? await this.prisma.purchaseOrder.findFirst({
          where: { id: dto.purchaseOrderId, branchId: ctx.branchId },
          include: { lines: true },
        })
      : null;
    if (dto.purchaseOrderId && !po) throw new NotFoundException('Purchase order not found');
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { costChangePct: true },
    });
    const changeLimit = new Decimal(settings?.costChangePct ?? 10);

    const delivery = await this.prisma.$transaction(async (tx) => {
      // A purchase order is received once. Under its row lock, a second Receive (a
      // double tap, a retry) finds it RECEIVED and adds nothing. A later part of a short
      // delivery is received as a delivery without the order.
      if (po) {
        await tx.$queryRaw`SELECT "id" FROM "purchase_orders" WHERE "id" = ${po.id} FOR UPDATE`;
        const now = await tx.purchaseOrder.findUniqueOrThrow({
          where: { id: po.id },
          select: { status: true },
        });
        if (now.status === 'RECEIVED') {
          throw new ConflictException({
            code: 'PO_ALREADY_RECEIVED',
            message: 'This purchase order was already received',
          });
        }
      }
      const head = {
        number: await allocateNumber(tx, 'delivery', ctx.branchId),
        storeId: store.id,
        purchaseOrderId: po?.id ?? null,
        supplierName: dto.supplierName ?? po?.supplierName ?? null,
        receivedById: me.id,
        // T16B part 5 (T16B-D26): goods with no order are marked and need a second name.
        notOrdered: !po,
        secondById: po ? null : secondById,
        state: 'TAKEN_IN',
      };
      const d = draft
        ? await tx.delivery.update({
            where: { id: draft.id },
            data: { ...head, draft: Prisma.JsonNull },
          })
        : await tx.delivery.create({
            data: { orgId: ctx.organizationId, branchId: ctx.branchId, ...head },
          });
      if (!po && !secondById)
        await this.alerts?.raise(tx, ctx, {
          kind: 'STOCK_SECOND_NAME' as any,
          subjectType: 'Delivery',
          subjectId: d.id,
          summary: `Goods nobody ordered came in from ${head.supplierName ?? 'a supplier'}: a second name signs them`,
          payload: { deliveryId: d.id, receivedById: me.id },
        });
      // The items' rows are locked (in id order, so two deliveries never deadlock)
      // before their average is read, so deliveries at once each weigh in.
      for (const itemId of [...new Set(dto.lines.map((x) => x.inventoryItemId))].sort()) {
        await tx.$queryRaw`SELECT "id" FROM "inventory_items" WHERE "id" = ${itemId} FOR UPDATE`;
      }
      for (const l of dto.lines) {
        const item = await tx.inventoryItem.findFirst({
          where: { id: l.inventoryItemId, branchId: ctx.branchId },
        });
        if (!item) throw new NotFoundException('Stock item not found in this branch');
        const amount = toBase(l.amount, l.unit, item.stockKind);
        if (amount <= 0) throw new BadRequestException('Receive a positive amount');
        const cost = new Decimal(l.unitCost).div(1000).toDecimalPlaces(6);
        const ordered = po?.lines.find((x) => x.inventoryItemId === item.id) ?? null;
        const onHandAll =
          (
            await tx.storeLevel.aggregate({
              where: { inventoryItemId: item.id },
              _sum: { onHand: true },
            })
          )._sum.onHand ?? 0;
        const avgBefore = new Decimal(item.costPerBase);
        const avgAfter = movingAverage(onHandAll, avgBefore, amount, cost);
        const expected = ordered
          ? new Decimal(ordered.expectedCostPerBase)
          : avgBefore.gt(0)
            ? avgBefore
            : null;
        const changePct =
          expected && expected.gt(0)
            ? cost.sub(expected).div(expected).mul(100).toDecimalPlaces(2)
            : null;
        const costChanged = !!changePct && changePct.abs().gt(changeLimit);
        // A price that moved past the limit is the accountant's COST_CHANGED alert.
        if (costChanged) {
          await this.alerts?.raise(tx, ctx, {
            kind: 'COST_CHANGED',
            subjectType: 'InventoryItem',
            subjectId: item.id,
            summary: `${item.name} delivered at a different price (${changePct!.toFixed(1)}%)`,
            payload: { changePct: changePct!.toFixed(2), deliveryId: d.id },
          });
        }
        const outcome = [
          !ordered
            ? 'NO_ORDER'
            : amount === ordered.amount
              ? 'FULL'
              : amount < ordered.amount
                ? 'SHORT'
                : 'OVER',
          ...(costChanged ? ['PRICE_DIFFERS'] : []),
        ].join(',');
        await tx.deliveryLine.create({
          data: {
            deliveryId: d.id,
            inventoryItemId: item.id,
            amount,
            orderedAmount: ordered?.amount ?? null,
            outcome,
            costPerBase: cost,
            expectedCostPerBase: expected,
            averageBefore: avgBefore,
            averageAfter: avgAfter,
            costChanged,
            changePct,
            useBy: l.useBy ?? null,
            pieces: l.pieces ?? null,
          },
        });
        await tx.inventoryItem.update({ where: { id: item.id }, data: { costPerBase: avgAfter } });
        await this.stock.move(tx, ctx, {
          storeId: store.id,
          inventoryItemId: item.id,
          amount,
          type: 'RECEIVE',
          refType: 'Delivery',
          refId: d.id,
          userId: me.id,
          unitCost: cost,
        });
      }
      if (po) await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'RECEIVED' } });
      return tx.delivery.findUniqueOrThrow({ where: { id: d.id }, include: { lines: true } });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'DELIVERY_RECEIVED',
      entityType: 'Delivery',
      entityId: delivery.id,
      metadata: {
        branchId: ctx.branchId,
        purchaseOrderId: po?.id ?? null,
        lines: delivery.lines.map((l) => ({
          item: l.inventoryItemId,
          amount: l.amount,
          outcome: l.outcome,
        })),
      },
    });
    return delivery;
  }

  /** The top of the chain below minimum: what to buy, up to fill-to, less what is on order. */
  async toBuy(ctx: Ctx) {
    const main = await this.stock.mainStore(this.prisma, ctx);
    const levels = await this.prisma.storeLevel.findMany({
      where: { storeId: main.id, minimum: { not: null }, fillTo: { not: null } },
    });
    const open = await this.prisma.purchaseOrderLine.findMany({
      where: { purchaseOrder: { branchId: ctx.branchId, status: 'OPEN' } },
    });
    const onOrder = new Map<string, number>();
    for (const l of open)
      onOrder.set(l.inventoryItemId, (onOrder.get(l.inventoryItemId) ?? 0) + l.amount);
    const items = await this.prisma.inventoryItem.findMany({
      where: { id: { in: levels.map((l) => l.inventoryItemId) } },
      select: { id: true, name: true, packSize: true },
    });
    const byId = new Map(items.map((i) => [i.id, i]));
    return {
      storeId: main.id,
      lines: levels
        .filter((l) => l.onHand < (l.minimum as number))
        .map((l) => {
          const it = byId.get(l.inventoryItemId);
          const need = (l.fillTo as number) - l.onHand - (onOrder.get(l.inventoryItemId) ?? 0);
          return {
            inventoryItemId: l.inventoryItemId,
            name: it?.name,
            onHand: l.onHand,
            minimum: l.minimum,
            fillTo: l.fillTo,
            onOrder: onOrder.get(l.inventoryItemId) ?? 0,
            amount: roundUpToPack(need, it?.packSize),
          };
        })
        .filter((x) => x.amount > 0),
    };
  }

  async costChanges(ctx: Ctx) {
    const rows = await this.prisma.deliveryLine.findMany({
      where: { costChanged: true, delivery: { branchId: ctx.branchId } },
      include: { delivery: { select: { createdAt: true, supplierName: true } } },
      orderBy: { id: 'desc' },
      take: 100,
    });
    return { data: rows, total: rows.length };
  }

  // ── Counts (03 section 10) ──

  async openCount(
    ctx: Ctx,
    me: Me,
    dto: { storeId: string; kind: StockCountKind; inventoryItemIds?: string[]; blind?: boolean },
  ) {
    await this.store(ctx, dto.storeId);
    const itemIds = dto.inventoryItemIds?.length
      ? dto.inventoryItemIds
      : (await this.prisma.storeLevel.findMany({ where: { storeId: dto.storeId } })).map(
          (l) => l.inventoryItemId,
        );
    if (itemIds.length === 0)
      throw new BadRequestException({
        code: 'NOTHING_TO_COUNT',
        message: 'Nothing to count in this store',
      });
    for (const id of itemIds) await this.item(ctx, id);
    // An item is on at most one open count per store, or each count's close posts its own
    // difference (1,000 g counted at 900 twice would end at 800). Checked and created under the
    // store's lock, so two opens at once cannot both pass.
    const c = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`stock-count-open:${dto.storeId}`}))`;
      const busy = await tx.stockCountLine.findMany({
        where: {
          inventoryItemId: { in: [...new Set(itemIds)] },
          count: { storeId: dto.storeId, status: 'OPEN' },
        },
        select: { inventoryItemId: true, count: { select: { id: true, number: true } } },
      });
      if (busy.length > 0) {
        throw new ConflictException({
          code: 'ITEM_ON_OPEN_COUNT',
          message: 'Some of these items are already on an open count in this store: close it first',
          items: busy.map((b) => ({
            inventoryItemId: b.inventoryItemId,
            countId: b.count.id,
            countNumber: b.count.number,
          })),
        });
      }
      return tx.stockCount.create({
        data: {
          orgId: ctx.organizationId,
          branchId: ctx.branchId,
          number: await allocateNumber(tx, 'stockCount', ctx.branchId),
          storeId: dto.storeId,
          kind: dto.kind,
          blind: dto.blind ?? true,
          openedById: me.id,
          lines: { create: [...new Set(itemIds)].map((inventoryItemId) => ({ inventoryItemId })) },
        },
        include: { lines: true },
      });
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STOCK_COUNT_OPENED',
      entityType: 'StockCount',
      entityId: c.id,
      metadata: {
        branchId: ctx.branchId,
        storeId: dto.storeId,
        kind: dto.kind,
        lines: c.lines.length,
        blind: c.blind,
      },
    });
    return this.shapeCount(c, me);
  }

  /** A blind count shows the counter nothing of the books while it is open. */
  private shapeCount(c: any, me: Me) {
    const hide = c.blind && c.status === 'OPEN' && !me.permissions.includes(ANSWER_MANAGER_KEY);
    return {
      ...c,
      lines: c.lines.map((l: any) =>
        hide
          ? { id: l.id, inventoryItemId: l.inventoryItemId, counted: l.counted, savedAt: l.savedAt }
          : l,
      ),
    };
  }

  private async count(ctx: Ctx, id: string) {
    const c = await this.prisma.stockCount.findFirst({
      where: { id, branchId: ctx.branchId },
      include: { lines: true },
    });
    if (!c) throw new NotFoundException('Count not found');
    return c;
  }

  async getCount(ctx: Ctx, me: Me, id: string) {
    return this.shapeCount(await this.count(ctx, id), me);
  }

  /** Saved against the books at this second; selling goes on. */
  async saveLine(ctx: Ctx, me: Me, id: string, itemId: string, dto: AmountIn) {
    const c = await this.count(ctx, id);
    if (c.status !== 'OPEN') throw new ConflictException('The count is closed');
    const line = c.lines.find((l) => l.inventoryItemId === itemId);
    if (!line) throw new NotFoundException('That item is not on this count');
    const item = await this.item(ctx, itemId);
    const counted = toBase(dto.amount, dto.unit, item.stockKind);
    if (counted < 0) throw new BadRequestException('A count is not negative');
    const level = await this.prisma.storeLevel.findUnique({
      where: { storeId_inventoryItemId: { storeId: c.storeId, inventoryItemId: itemId } },
    });
    const book = level?.onHand ?? 0;
    const difference = counted - book;
    // Saved under the count's row lock, and only while it is open, so a save cannot
    // land on a count that closed a moment before.
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "stock_counts" WHERE "id" = ${c.id} FOR UPDATE`;
      const still = await tx.stockCount.findUniqueOrThrow({
        where: { id: c.id },
        select: { status: true },
      });
      if (still.status !== 'OPEN') throw new ConflictException('The count is closed');
      await tx.stockCountLine.update({
        where: { id: line.id },
        data: {
          counted,
          bookAtSave: book,
          difference,
          value: new Decimal(item.costPerBase).mul(difference).toDecimalPlaces(2),
          savedAt: new Date(),
          savedById: me.id,
        },
      });
    });
    return this.getCount(ctx, me, id);
  }

  async managerNote(ctx: Ctx, me: Me, id: string, note: string) {
    if (!me.permissions.includes(ANSWER_MANAGER_KEY)) {
      throw new ForbiddenException({
        code: 'NEEDS_MANAGER',
        message: 'The manager writes this note',
      });
    }
    const c = await this.count(ctx, id);
    if (c.status !== 'OPEN') throw new ConflictException('The count is closed');
    await this.prisma.stockCount.update({
      where: { id: c.id },
      data: { managerNote: note, managerNoteById: me.id },
    });
    await this.alerts?.clear(
      this.prisma,
      ctx,
      'COUNT_VARIANCE',
      'StockCount',
      c.id,
      'note written',
    );
    await this.audit.log({
      actorUserId: me.id,
      action: 'STOCK_COUNT_MANAGER_NOTE',
      entityType: 'StockCount',
      entityId: c.id,
      metadata: { branchId: ctx.branchId, note },
    });
    return this.getCount(ctx, me, id);
  }

  /** The limit for one line: the larger of pct of the period's usage value and a fixed value. */
  private async lineLimit(
    storeId: string,
    itemId: string,
    costPerBase: Decimal,
    pct: Decimal,
    fixed: Decimal,
  ) {
    const since = new Date(Date.now() - 30 * 24 * 3600_000);
    const usage = await this.prisma.stockMovement.aggregate({
      where: {
        storeId,
        inventoryItemId: itemId,
        type: { in: [...USAGE_TYPES] },
        createdAt: { gte: since },
      },
      _sum: { amount: true },
    });
    const used = Math.abs(usage._sum.amount ?? 0);
    const byUsage = new Decimal(costPerBase).mul(used).mul(pct).div(100);
    return Decimal.max(byUsage, fixed).toDecimalPlaces(2);
  }

  async closeCount(ctx: Ctx, me: Me, id: string) {
    const c = await this.count(ctx, id);
    if (c.status !== 'OPEN') throw new ConflictException('The count is closed');
    const unsaved = c.lines.filter((l) => l.savedAt === null);
    if (unsaved.length) {
      throw new ConflictException({
        code: 'NOT_COUNTED',
        message: 'Count every line first',
        lines: unsaved.map((l) => l.inventoryItemId),
      });
    }
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
      select: { countVariancePct: true, countVarianceValue: true },
    });
    const pct = new Decimal(settings?.countVariancePct ?? 2);
    const fixed = new Decimal(settings?.countVarianceValue ?? 20000);
    const over: { inventoryItemId: string; value: string; limit: string }[] = [];
    for (const l of c.lines) {
      const item = await this.prisma.inventoryItem.findUniqueOrThrow({
        where: { id: l.inventoryItemId },
      });
      const limit = await this.lineLimit(
        c.storeId,
        l.inventoryItemId,
        item.costPerBase,
        pct,
        fixed,
      );
      if (new Decimal(l.value ?? 0).abs().gt(limit)) {
        over.push({
          inventoryItemId: l.inventoryItemId,
          value: new Decimal(l.value ?? 0).toFixed(2),
          limit: limit.toFixed(2),
        });
      }
    }
    if (over.length && !c.managerNote) {
      await this.alerts?.raise(this.prisma, ctx, {
        kind: 'COUNT_VARIANCE',
        subjectType: 'StockCount',
        subjectId: c.id,
        summary: "A count found a difference above the limit; it needs the manager's note",
        payload: { lines: over },
      });
      throw new ConflictException({
        code: 'NEEDS_MANAGER_NOTE',
        message:
          'A difference is above the limit; the manager writes a note before the count closes',
        lines: over,
      });
    }
    const now = new Date();
    const closed = await this.prisma.$transaction(async (tx) => {
      // The count's row lock, then its lines as they are now (a save may have landed
      // since they were read above).
      await tx.$queryRaw`SELECT "id" FROM "stock_counts" WHERE "id" = ${c.id} FOR UPDATE`;
      const claimed = await tx.stockCount.updateMany({
        where: { id: c.id, status: 'OPEN' },
        data: { status: 'CLOSED', closedById: me.id, closedAt: now },
      });
      if (claimed.count !== 1) throw new ConflictException('The count is closed');
      const freshLines = await tx.stockCountLine.findMany({ where: { countId: c.id } });
      // The limit and the note are checked again on the lines as they are under the lock;
      // a line saved after the first check never posts without its note.
      const locked = await tx.stockCount.findUniqueOrThrow({
        where: { id: c.id },
        select: { managerNote: true, managerNoteById: true },
      });
      if (freshLines.some((l) => l.savedAt === null)) {
        throw new ConflictException({
          code: 'NOT_COUNTED',
          message: 'Count every line first',
          lines: freshLines.filter((l) => l.savedAt === null).map((l) => l.inventoryItemId),
        });
      }
      const overNow: { inventoryItemId: string; value: string; limit: string }[] = [];
      for (const l of freshLines) {
        const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: l.inventoryItemId } });
        const limit = await this.lineLimit(
          c.storeId,
          l.inventoryItemId,
          item.costPerBase,
          pct,
          fixed,
        );
        if (new Decimal(l.value ?? 0).abs().gt(limit)) {
          overNow.push({
            inventoryItemId: l.inventoryItemId,
            value: new Decimal(l.value ?? 0).toFixed(2),
            limit: limit.toFixed(2),
          });
        }
      }
      if (overNow.length && !locked.managerNote) {
        throw new ConflictException({
          code: 'NEEDS_MANAGER_NOTE',
          message:
            'A difference is above the limit; the manager writes a note before the count closes',
          lines: overNow,
        });
      }
      await this.availability?.afterCountClosed(
        tx,
        ctx,
        c.id,
        c.storeId,
        freshLines.map((l) => l.inventoryItemId),
      );
      for (const l of freshLines) {
        if (!l.difference) continue;
        await this.stock.move(tx, ctx, {
          storeId: c.storeId,
          inventoryItemId: l.inventoryItemId,
          amount: l.difference,
          type: 'COUNT_ADJUST',
          refType: 'StockCount',
          refId: c.id,
          note: locked.managerNote,
          userId: me.id,
          approvedById: locked.managerNoteById,
          dedupeKey: `COUNT:${c.id}:${l.inventoryItemId}`,
        });
      }
      // A count of the receiving store closes the trips that arrived short for these items.
      const items = c.lines.map((l) => l.inventoryItemId);
      const trips = await tx.storeRequest.findMany({
        where: {
          branchId: ctx.branchId,
          toStoreId: c.storeId,
          status: { in: ['RECEIVED_SHORT', 'NOT_ARRIVED'] },
          resolvedAt: null,
          receivedAt: { lte: now },
          lines: { some: { inventoryItemId: { in: items }, shortBy: { gt: 0 } } },
        },
        select: { id: true },
      });
      if (trips.length) {
        await tx.storeRequest.updateMany({
          where: { id: { in: trips.map((t) => t.id) } },
          data: { resolvedAt: now, resolvedByCountId: c.id },
        });
      }
      return {
        count: await tx.stockCount.findUniqueOrThrow({
          where: { id: c.id },
          include: { lines: true },
        }),
        closedTrips: trips.map((t) => t.id),
      };
    });
    await this.audit.log({
      actorUserId: me.id,
      action: 'STOCK_COUNT_CLOSED',
      entityType: 'StockCount',
      entityId: c.id,
      metadata: {
        branchId: ctx.branchId,
        adjustments: c.lines.filter((l) => l.difference).length,
        overLimit: over.length,
        closedTrips: closed.closedTrips,
      },
    });
    return { ...this.shapeCount(closed.count, me), closedTrips: closed.closedTrips };
  }
}
