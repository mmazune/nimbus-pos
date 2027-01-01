import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { Prisma, DiscountStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { recalcBill } from '../../common/money/bill-store';
import { rightsHere } from '../../common/auth/rights-here';
import { bestLevel } from '../../common/auth/levels';
import { useLimit } from '../../common/auth/limits';
import { previewDiscount, saveSnapshot, snapshotLines } from '../../common/money/discount-snapshot';
import {
  RequestDiscountDto,
  ApproveDiscountDto,
  RejectDiscountDto,
  ListOrderDiscountsQueryDto,
} from './dto';

interface BranchContext {
  branchId: string;
  organizationId: string;
  roleId?: string;
}

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

// Allowed order states for discount requests
const DISCOUNTABLE_STATES = ['NEW', 'SENT', 'IN_KITCHEN', 'READY'];

@Injectable()
export class DiscountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Request Discount ──

  async requestDiscount(
    userId: string,
    ctx: BranchContext,
    orderId: string,
    dto: RequestDiscountDto,
    meta: RequestMeta,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (!DISCOUNTABLE_STATES.includes(order.status)) {
      throw new ConflictException(`Cannot apply discount to order in ${order.status} state`);
    }

    // Validate percentage range
    if (dto.type === 'PERCENTAGE' && dto.value > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100');
    }

    // Read threshold from OrgSettings
    const settings = await this.prisma.orgSettings.findUnique({
      where: { orgId: ctx.organizationId },
    });
    const threshold = settings?.discountApprovalThreshold ?? new Decimal(5000);

    // T16A part 3 (S-33): the discount is for the lines on the bill now; they are stored with it.
    const { discount, effectiveAmount, autoApprove, status } = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
        const lines = await snapshotLines(tx, orderId);
        // What it takes from those lines (used for flagging and audit). For FIXED the threshold
        // compares the value asked, not capped, so a large ask always needs approval.
        const effective = previewDiscount(lines, dto.type, dto.value);
        const thresholdAmount = dto.type === 'FIXED' ? new Decimal(dto.value) : effective;
        let auto = thresholdAmount.lte(threshold);
        // T19 part 4 (S-15): a supervisor's own word counts against her evening limit, with
        // her yes to others; past it the discount waits for the manager.
        if (auto && effective.gt(0)) {
          const here = await rightsHere(tx as any, userId, ctx);
          if (bestLevel(here.jobRoles) === 3) {
            const used = await useLimit(tx, ctx, {
              code: 'GIVE_AWAY',
              userId,
              byUserId: userId,
              amount: effective,
              how: 'own',
              subjectType: 'Order',
              subjectId: orderId,
              orNull: true,
            });
            if (!used) auto = false;
          }
        }
        const st = auto ? DiscountStatus.APPROVED : DiscountStatus.PENDING;
        const d = await tx.discount.create({
          data: {
            orgId: ctx.organizationId,
            branchId: ctx.branchId,
            orderId,
            createdById: userId,
            type: dto.type,
            value: dto.value,
            reason: dto.reason,
            status: st,
            approvedById: auto ? userId : null,
            approvedAt: auto ? new Date() : null,
            metadata: dto.metadata ? (dto.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
          },
        });
        await saveSnapshot(tx, d.id, lines);
        // If auto-approved, the bill is worked out again in the same transaction
        if (auto) await recalcBill(tx, orderId);
        return { discount: d, effectiveAmount: effective, autoApprove: auto, status: st };
      },
    );

    // Flag heavy discount anomaly if above threshold
    if (!autoApprove) {
      await this.flagHeavyDiscount(orderId, effectiveAmount);
    }

    // Audit
    const auditAction = autoApprove ? 'DISCOUNT_AUTO_APPROVED' : 'DISCOUNT_REQUESTED';
    await this.audit.log({
      actorUserId: userId,
      action: auditAction,
      entityType: 'discount',
      entityId: discount.id,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId,
        type: dto.type,
        value: dto.value.toString(),
        discountAmount: effectiveAmount.toString(),
        reason: dto.reason,
        status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return discount;
  }

  // ── Approve Discount ──

  /**
   * T15 (RF probe "an answer always goes through the request"): a discount asked on the device
   * is answered on its request, where the stale-bill check lives; the old routes refuse it.
   */
  private async refuseIfAskedOnRequest(ctx: BranchContext, discountId: string) {
    const open = await this.prisma.approvalRequest.findFirst({
      where: {
        branchId: ctx.branchId,
        subjectType: 'Discount',
        subjectId: discountId,
        status: 'PENDING',
      },
      select: { id: true },
    });
    if (open) {
      throw new ConflictException({
        code: 'ANSWER_THE_REQUEST',
        message: 'This discount was asked on a request: answer it there',
        approvalRequestId: open.id,
      });
    }
  }

  async approveDiscount(
    userId: string,
    ctx: BranchContext,
    discountId: string,
    dto: ApproveDiscountDto,
    meta: RequestMeta,
  ) {
    const discount = await this.prisma.discount.findFirst({
      where: { id: discountId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!discount) throw new NotFoundException('Discount not found');

    if (discount.status !== 'PENDING') {
      throw new ConflictException(`Cannot approve a discount in ${discount.status} status`);
    }
    await this.refuseIfAskedOnRequest(ctx, discountId);

    // Verify order is still in a discountable state
    const order = await this.prisma.order.findUnique({
      where: { id: discount.orderId },
    });
    if (!order || !DISCOUNTABLE_STATES.includes(order.status)) {
      throw new ConflictException('Order is no longer in a state that accepts discounts');
    }

    // Optional manager PIN verification
    let managerPinVerified = false;
    if (dto.managerPin) {
      const manager = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!manager || !manager.quickPinHash) {
        throw new UnauthorizedException('Invalid manager PIN');
      }
      const pinValid = await bcrypt.compare(dto.managerPin, manager.quickPinHash);
      if (!pinValid) {
        throw new UnauthorizedException('Invalid manager PIN');
      }
      managerPinVerified = true;
    }

    // Concurrency-safe claim: the transition only applies while the row is
    // still PENDING, scoped to this branch+org. Two racing approves both pass
    // the precheck above but exactly one conditional update matches — the loser
    // gets a deterministic 409 instead of a duplicate approval/recalc.
    const approvedAt = new Date();
    const claim = await this.prisma.discount.updateMany({
      where: {
        id: discountId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: DiscountStatus.PENDING,
      },
      data: {
        status: DiscountStatus.APPROVED,
        approvedById: userId,
        approvedAt,
        managerPinVerified,
      },
    });
    if (claim.count === 0) {
      throw new ConflictException('Discount was concurrently modified and is no longer pending');
    }
    const updated = {
      ...discount,
      status: DiscountStatus.APPROVED,
      approvedById: userId,
      approvedAt,
      managerPinVerified,
    };

    // Recalculate order totals with the approved discount
    await this.recalcOrderDiscount(discount.orderId);

    await this.audit.log({
      actorUserId: userId,
      action: 'DISCOUNT_APPROVED',
      entityType: 'discount',
      entityId: discountId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: discount.orderId,
        approverUserId: userId,
        managerPinVerified,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  // ── Reject Discount ──

  async rejectDiscount(
    userId: string,
    ctx: BranchContext,
    discountId: string,
    dto: RejectDiscountDto,
    meta: RequestMeta,
  ) {
    const discount = await this.prisma.discount.findFirst({
      where: { id: discountId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!discount) throw new NotFoundException('Discount not found');

    if (discount.status !== 'PENDING') {
      throw new ConflictException(`Cannot reject a discount in ${discount.status} status`);
    }
    await this.refuseIfAskedOnRequest(ctx, discountId);

    // Concurrency-safe claim (see approveDiscount).
    const rejectedAt = new Date();
    const claim = await this.prisma.discount.updateMany({
      where: {
        id: discountId,
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: DiscountStatus.PENDING,
      },
      data: {
        status: DiscountStatus.REJECTED,
        rejectedById: userId,
        rejectedAt,
        rejectionReason: dto.rejectionReason,
      },
    });
    if (claim.count === 0) {
      throw new ConflictException('Discount was concurrently modified and is no longer pending');
    }
    const updated = {
      ...discount,
      status: DiscountStatus.REJECTED,
      rejectedById: userId,
      rejectedAt,
      rejectionReason: dto.rejectionReason,
    };

    // Order totals remain unchanged — rejected discounts have no effect

    await this.audit.log({
      actorUserId: userId,
      action: 'DISCOUNT_REJECTED',
      entityType: 'discount',
      entityId: discountId,
      metadata: {
        orgId: ctx.organizationId,
        branchId: ctx.branchId,
        orderId: discount.orderId,
        rejectorUserId: userId,
        rejectionReason: dto.rejectionReason,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  // ── List Order Discounts ──

  async listOrderDiscounts(ctx: BranchContext, orderId: string, query: ListOrderDiscountsQueryDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, branchId: ctx.branchId, orgId: ctx.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = {
      orderId,
      branchId: ctx.branchId,
      orgId: ctx.organizationId,
    };
    if (query.status) where.status = query.status;

    const [data, total] = await Promise.all([
      this.prisma.discount.findMany({
        where,
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          approvedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          rejectedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.discount.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  // ── Get Discount By ID ──

  async getDiscount(ctx: BranchContext, discountId: string) {
    const discount = await this.prisma.discount.findFirst({
      where: { id: discountId, branchId: ctx.branchId, orgId: ctx.organizationId },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        rejectedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            subtotal: true,
            discount: true,
            total: true,
          },
        },
      },
    });
    if (!discount) throw new NotFoundException('Discount not found');
    return discount;
  }

  // ── List Pending Discounts ──

  async listPendingDiscounts(ctx: BranchContext) {
    return this.prisma.discount.findMany({
      where: {
        branchId: ctx.branchId,
        orgId: ctx.organizationId,
        status: 'PENDING',
      },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        order: { select: { id: true, orderNumber: true, subtotal: true, total: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ── Discount Math ──
  // T16A part 1: the one bill function works out what a discount takes (common/money/bill.ts).

  /** What the discount would take from the lines it is asked on. */
  async discountAmountOn(
    db: Prisma.TransactionClient,
    orderId: string,
    type: 'PERCENTAGE' | 'FIXED',
    value: Decimal,
  ): Promise<Decimal> {
    const snapshot = await snapshotLines(db, orderId);
    return previewDiscount(snapshot, type, value);
  }

  // ── Recalculate Order Discount ──
  // T16A: the newest discount asked that was approved, on the lines it was asked on (S-33).

  async recalcOrderDiscount(orderId: string): Promise<void> {
    await this.prisma.$transaction((tx) => recalcBill(tx, orderId));
  }

  // ── Heavy Discount Anomaly Flag ──

  private async flagHeavyDiscount(orderId: string, _discountAmount: Decimal): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { anomalyFlags: true },
    });
    if (!order) return;

    const existing = (order.anomalyFlags as string[] | null) ?? [];
    if (!existing.includes('HEAVY_DISCOUNT')) {
      await this.prisma.order.update({
        where: { id: orderId },
        data: {
          anomalyFlags: [...existing, 'HEAVY_DISCOUNT'],
        },
      });
    }
  }
}
