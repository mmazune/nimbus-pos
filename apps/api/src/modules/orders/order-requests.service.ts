import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ApprovalRequest, OrderItemVoidReason, OrderStatus, Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { previewDiscount, saveSnapshot, snapshotLines } from '../../common/money/discount-snapshot';
import { ActorLike, assertWaiterOrderOwnership } from '../../common/auth';
import { ApprovalRequestsService } from '../approval-requests';
import { OrdersService } from './orders.service';

type Tx = Prisma.TransactionClient;
type Ctx = { organizationId: string; branchId: string };

export interface VoidAsk {
  reason: OrderItemVoidReason;
  note?: string;
  wasMade: boolean;
  quantity?: number;
}
export interface DiscountAsk {
  type: 'PERCENTAGE' | 'FIXED';
  value: number;
  reason: string;
}

const OPEN = new Set<OrderStatus>(['NEW', 'SENT', 'IN_KITCHEN', 'READY', 'SERVED']);

/**
 * Asking for permission (docs/direction/02-life-cycles.md section 10). A waiter or
 * cashier who may not void a sent line or give a discount asks; the request carries the line,
 * the reason and "was it made?"; a supervisor answers with a PIN on the asking device or from
 * Approvals; it climbs to the managers after the venue's wait. The answer applies the void or
 * the discount inside the approval's own transaction, so it applies exactly once however many
 * taps arrive; a request whose line was meanwhile voided, paid or closed is cancelled, not left
 * waiting. One open request per line (or per bill, for a discount): asking again answers with
 * the request already waiting.
 */
@Injectable()
export class OrderRequestsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly approvals: ApprovalRequestsService,
    private readonly orders: OrdersService,
  ) {}

  onModuleInit() {
    this.approvals.registerEffect('VOID_LINE', {
      stale: (tx, req) => this.voidStale(tx, req),
      approve: async (tx, req, approverId) => {
        const p = req.payload as unknown as { orderId: string; itemId: string } & VoidAsk;
        const result = await this.orders.voidOrderItemInTx(
          tx,
          approverId,
          { organizationId: req.orgId, branchId: req.branchId } as any,
          p.orderId,
          p.itemId,
          { reason: p.reason, note: p.note, wasMade: p.wasMade, quantity: p.quantity },
          {},
          { requestedById: req.requestedById, approvalRequestId: req.id },
        );
        this.pendingAfter.set(req.id, result);
      },
      decline: async () => undefined,
      after: async (req, decision) => {
        const result = this.pendingAfter.get(req.id);
        this.pendingAfter.delete(req.id);
        if (decision !== 'APPROVE' || !result) return;
        const p = req.payload as unknown as { orderId: string };
        await this.orders.afterLineVoid(
          { organizationId: req.orgId, branchId: req.branchId } as any,
          p.orderId,
          result,
        );
      },
    });
    this.approvals.registerEffect('DISCOUNT', {
      stale: (tx, req) => this.discountStale(tx, req),
      approve: async (tx, req, approverId) => {
        const claimed = await tx.discount.updateMany({
          where: { id: req.subjectId, status: 'PENDING' },
          data: { status: 'APPROVED', approvedById: approverId, approvedAt: new Date() },
        });
        if (claimed.count !== 1) throw new ConflictException('The discount is no longer waiting');
        const d = await tx.discount.findUniqueOrThrow({ where: { id: req.subjectId } });
        await this.orders.recalcOrderTotals(d.orderId, tx);
      },
      // T13 (review should-fix 4): a cancelled request takes its discount with it.
      cancel: async (tx, req) => {
        await tx.discount.updateMany({
          where: { id: req.subjectId, status: 'PENDING' },
          data: { status: 'REJECTED' },
        });
      },
      decline: async (tx, req, approverId) => {
        await tx.discount.updateMany({
          where: { id: req.subjectId, status: 'PENDING' },
          data: { status: 'REJECTED', approvedById: approverId, approvedAt: new Date() },
        });
      },
    });
  }

  /** The void's result, kept from the approval's transaction to its after-commit step. */
  private readonly pendingAfter = new Map<string, any>();

  private async lockAskable(tx: Tx, ctx: Ctx, orderId: string, actor: ActorLike) {
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} AND "branch_id" = ${ctx.branchId} FOR UPDATE`;
    const o = await tx.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!o) throw new NotFoundException('Order not found');
    assertWaiterOrderOwnership(actor as any, o);
    if (!OPEN.has(o.status)) throw new ConflictException(`A ${o.status} order cannot change`);
    const paid = await tx.payment.count({
      where: { orderId, status: { in: ['COMPLETED', 'PENDING'] } },
    });
    if (paid > 0) {
      throw new ConflictException({
        code: 'ORDER_HAS_PAYMENT',
        message: 'This bill already has a payment, so it cannot be changed this way.',
      });
    }
    return o;
  }

  /** The request already waiting for this subject, if any (one open request per subject). */
  private async waiting(tx: Tx, ctx: Ctx, kind: 'VOID_LINE' | 'DISCOUNT', subjectId: string) {
    return tx.approvalRequest.findFirst({
      where: { branchId: ctx.branchId, kind, subjectId, status: 'PENDING' },
    });
  }

  /** POST /api/pos/orders/:id/items/:itemId/void-request */
  async askVoid(ctx: Ctx, actor: ActorLike, orderId: string, itemId: string, dto: VoidAsk) {
    if (dto.reason === 'OTHER' && !dto.note?.trim()) {
      throw new BadRequestException('A note is required when the reason is OTHER');
    }
    const { request, again } = await this.prisma.$transaction(
      async (tx) => {
        const o = await this.lockAskable(tx, ctx, orderId, actor);
        const line = await tx.orderItem.findFirst({
          where: { id: itemId, orderId },
          include: { menuItem: { select: { name: true } } },
        });
        if (!line) throw new NotFoundException('Order item not found');
        if (line.voidedAt) throw new ConflictException('This line is already voided');
        if (!line.sentAt) {
          throw new BadRequestException({
            code: 'ITEM_NOT_SENT',
            message: 'This item was never sent. Remove it instead.',
          });
        }
        const qty = dto.quantity ?? line.quantity;
        if (qty > line.quantity) {
          throw new BadRequestException(`Quantity cannot be more than ${line.quantity}`);
        }
        const already = await this.waiting(tx, ctx, 'VOID_LINE', itemId);
        if (already) return { request: already, again: true };
        const value = new Decimal(line.price).mul(qty).toDecimalPlaces(2);
        const req = await this.approvals.open(tx, ctx, {
          kind: 'VOID_LINE',
          level: 'SUPERVISOR',
          subjectType: 'OrderItem',
          subjectId: itemId,
          summary: `Void ${qty} × ${line.menuItem.name} (${dto.wasMade ? 'made' : 'not made'}) on ${o.orderNumber}`,
          amount: value,
          payload: {
            orderId,
            itemId,
            item: line.menuItem.name,
            quantity: qty,
            reason: dto.reason,
            note: dto.note?.trim() || null,
            wasMade: dto.wasMade,
            value: value.toFixed(2),
          } as Prisma.InputJsonValue,
          requestedById: actor.id,
        });
        return { request: req, again: false };
      },
      { timeout: 20_000, maxWait: 20_000 },
    );
    if (!again) {
      await this.audit.log({
        actorUserId: actor.id,
        action: 'VOID_REQUESTED',
        entityType: 'ApprovalRequest',
        entityId: request.id,
        metadata: {
          branchId: ctx.branchId,
          orderId,
          itemId,
          reason: dto.reason,
          wasMade: dto.wasMade,
        },
      });
    }
    return { ...(await this.approvals.get(ctx, request.id)), alreadyAsked: again };
  }

  /** POST /api/pos/orders/:id/discount-request */
  async askDiscount(ctx: Ctx, actor: ActorLike, orderId: string, dto: DiscountAsk) {
    if (dto.type === 'PERCENTAGE' && dto.value > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100');
    }
    if (!dto.reason?.trim()) throw new BadRequestException('Give a reason');
    const { request, again } = await this.prisma.$transaction(
      async (tx) => {
        const o = await this.lockAskable(tx, ctx, orderId, actor);
        const open = await tx.approvalRequest.findFirst({
          where: {
            branchId: ctx.branchId,
            kind: 'DISCOUNT',
            status: 'PENDING',
            payload: { path: ['orderId'], equals: orderId },
          },
        });
        if (open) return { request: open, again: true };
        const value = new Decimal(dto.value);
        // T16A part 3 (S-33): the lines it is asked on, stored with it; the one bill function
        // says what it takes from them.
        const asked = await snapshotLines(tx, orderId);
        const off = new Decimal(previewDiscount(asked, dto.type, value));
        const d = await tx.discount.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            orderId,
            createdById: actor.id,
            type: dto.type,
            value: dto.value,
            reason: dto.reason.trim(),
            status: 'PENDING',
            metadata: { askedOnDevice: true } as Prisma.InputJsonValue,
          },
        });
        await saveSnapshot(tx, d.id, asked);
        const req = await this.approvals.open(tx, ctx, {
          kind: 'DISCOUNT',
          level: 'SUPERVISOR',
          subjectType: 'Discount',
          subjectId: d.id,
          summary: `Discount ${dto.type === 'PERCENTAGE' ? `${dto.value}%` : `UGX ${value.toFixed(0)}`} on ${o.orderNumber}`,
          amount: off.toDecimalPlaces(2),
          payload: {
            orderId,
            discountId: d.id,
            type: dto.type,
            value: value.toFixed(2),
            amount: off.toDecimalPlaces(2).toFixed(2),
            // T13 (review should-fix 3): the bill it was asked on; a changed bill makes it stale.
            subtotal: new Decimal(o.subtotal).toFixed(2),
            reason: dto.reason.trim(),
          } as Prisma.InputJsonValue,
          requestedById: actor.id,
        });
        return { request: req, again: false };
      },
      { timeout: 20_000, maxWait: 20_000 },
    );
    if (!again) {
      await this.audit.log({
        actorUserId: actor.id,
        action: 'DISCOUNT_REQUESTED',
        entityType: 'ApprovalRequest',
        entityId: request.id,
        metadata: { branchId: ctx.branchId, orderId, type: dto.type, value: String(dto.value) },
      });
    }
    return { ...(await this.approvals.get(ctx, request.id)), alreadyAsked: again };
  }

  private async voidStale(tx: Tx, req: ApprovalRequest): Promise<string | null> {
    const p = req.payload as unknown as { orderId: string; itemId: string; quantity: number };
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${p.orderId} FOR UPDATE`;
    const o = await tx.order.findUnique({ where: { id: p.orderId } });
    if (!o || !OPEN.has(o.status)) return `the bill is ${o?.status ?? 'gone'}`;
    const line = await tx.orderItem.findUnique({ where: { id: p.itemId } });
    if (!line || line.voidedAt) return 'the line was voided meanwhile';
    if (line.quantity < p.quantity) return 'the line changed meanwhile';
    const paid = await tx.payment.count({
      where: { orderId: p.orderId, status: { in: ['COMPLETED', 'PENDING'] } },
    });
    if (paid > 0) return 'the bill has a payment now';
    return null;
  }

  private async discountStale(tx: Tx, req: ApprovalRequest): Promise<string | null> {
    const d = await tx.discount.findUnique({ where: { id: req.subjectId } });
    if (!d || d.status !== 'PENDING') return `the discount is ${d?.status ?? 'gone'}`;
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${d.orderId} FOR UPDATE`;
    const o = await tx.order.findUnique({ where: { id: d.orderId } });
    if (!o || !OPEN.has(o.status)) return `the bill is ${o?.status ?? 'gone'}`;
    const askedOn = (req.payload as { subtotal?: string } | null)?.subtotal;
    if (askedOn && !new Decimal(o.subtotal).eq(askedOn)) {
      return 'the bill changed after the discount was asked; ask again on the new bill';
    }
    const paid = await tx.payment.count({
      where: { orderId: d.orderId, status: { in: ['COMPLETED', 'PENDING'] } },
    });
    if (paid > 0) return 'the bill has a payment now';
    return null;
  }
}
