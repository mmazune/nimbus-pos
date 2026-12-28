import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { RefundsService } from './refunds.service';
import {
  CreateRefundDto,
  ApproveRefundDto,
  PostCloseVoidDto,
  RecordRefundReferenceDto,
  RefundNotSentDto,
} from './dto';
import { keyed } from '../../common/idempotent/keyed';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { WriteGuardService, WRITE_CATEGORY } from '../write-guard';

@Controller('pos')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class RefundsController {
  constructor(
    private readonly refundsService: RefundsService,
    private readonly writeGuard: WriteGuardService,
  ) {}

  @Post('orders/:id/refunds')
  @Permissions('pos:refund:create')
  async createRefund(
    @Param('id') orderId: string,
    @Body() dto: CreateRefundDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.writeGuard.guard(
      {
        req,
        scope: 'refunds.create',
        routeMethod: 'POST',
        routePath: `/api/pos/orders/${orderId}/refunds`,
        category: WRITE_CATEGORY.BILLING,
        idempotencyMode: 'optional',
        fingerprintSource: { orderId, dto },
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
        trainingSimulator: (): any => ({
          id: `sim-refund-${Date.now()}`,
          orderId,
          amount: (dto as any).amount,
          status: 'SIMULATED_PENDING_APPROVAL',
        }),
      },
      () =>
        this.refundsService.createRefund(
          user.id,
          ctx,
          orderId,
          dto,
          { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
          user.permissions ?? [],
        ),
    );
  }

  @Post('refunds/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:refund:approve')
  async approveRefund(
    @Param('id') refundId: string,
    @Body() dto: ApproveRefundDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.refundsService.approveRefund(
      user.id,
      ctx,
      refundId,
      dto,
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
      user.permissions ?? [],
    );
  }

  // J1 (RF S16 strict): Money to send back, the work list of whoever gives money back (the
  // refund right, not the wider read right). Declared before `refunds/:id`.
  @Get('refunds/awaiting-reference')
  @Permissions('pos:refund:create')
  async awaitingReference(@Req() req: Request) {
    return this.refundsService.listAwaitingReference((req as any).branchContext);
  }

  /** J1 (D19): money agreed but never sent comes off "Money to send back", with a reason. */
  @Post('refunds/:id/not-sent')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:refund:create')
  async markNotSent(
    @Param('id') refundId: string,
    @Body() dto: RefundNotSentDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'refunds.not-sent', { refundId, dto }, () =>
      this.refundsService.markNotSent(user.id, (req as any).branchContext, refundId, dto.reason, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      }),
    );
  }

  @Post('refunds/:id/reference')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:refund:create')
  async recordReference(
    @Param('id') refundId: string,
    @Body() dto: RecordRefundReferenceDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'refunds.reference', { refundId, dto }, () =>
      this.refundsService.recordReference(
        user.id,
        (req as any).branchContext,
        refundId,
        dto.reference,
        {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        },
      ),
    );
  }

  @Get('refunds/:id')
  @Permissions('pos:refund:read')
  async getRefund(@Param('id') refundId: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.refundsService.getRefund(ctx, refundId);
  }

  @Get('orders/:id/refunds')
  @Permissions('pos:refund:read')
  async listOrderRefunds(@Param('id') orderId: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.refundsService.listOrderRefunds(ctx, orderId);
  }

  @Post('orders/:id/post-close-void')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:void:postclose')
  async postCloseVoid(
    @Param('id') orderId: string,
    @Body() dto: PostCloseVoidDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.refundsService.postCloseVoid(user.id, ctx, orderId, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
