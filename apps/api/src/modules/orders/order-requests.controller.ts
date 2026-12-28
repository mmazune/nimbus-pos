import { Body, Controller, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { OrderItemVoidReason } from '@prisma/client';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { ActorLike } from '../../common/auth';
import { WriteGuardService } from '../write-guard';
import { OrderRequestsService } from './order-requests.service';

export class VoidAskDto {
  @IsEnum(OrderItemVoidReason)
  reason!: OrderItemVoidReason;

  @ValidateIf((o) => o.reason === OrderItemVoidReason.OTHER || o.note !== undefined)
  @IsString()
  @MaxLength(500)
  note?: string;

  /** Was it made? Decides what is waste, as on the void itself. */
  @IsBoolean()
  wasMade!: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

export class DiscountAskDto {
  @IsIn(['PERCENTAGE', 'FIXED'])
  type!: 'PERCENTAGE' | 'FIXED';

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  value!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/**
 * T13 phase 1 — a waiter or cashier asks for what they may not do alone. Anyone who writes
 * orders may ask (`pos:orders:write`: waiter, cashier, supervisor, manager, owner); a waiter
 * only on their own order. The answer comes through /api/approval-requests (PIN on this device,
 * or from Approvals). An `Idempotency-Key` header makes a resend answer the same way.
 */
@Controller('pos/orders')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class OrderRequestsController {
  constructor(
    private readonly requests: OrderRequestsService,
    private readonly writeGuard: WriteGuardService,
  ) {}

  @Post(':id/items/:itemId/void-request')
  @HttpCode(201)
  @Permissions('pos:orders:write')
  askVoid(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: VoidAskDto,
    @CurrentUser() user: ActorLike,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.writeGuard.guard(
      {
        req,
        scope: 'orders.void-request',
        routeMethod: 'POST',
        routePath: `/api/pos/orders/${id}/items/${itemId}/void-request`,
        category: null,
        fingerprintSource: { id, itemId, dto },
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
      },
      () => this.requests.askVoid(ctx, user, id, itemId, dto),
    );
  }

  @Post(':id/discount-request')
  @HttpCode(201)
  @Permissions('pos:orders:write')
  askDiscount(
    @Param('id') id: string,
    @Body() dto: DiscountAskDto,
    @CurrentUser() user: ActorLike,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.writeGuard.guard(
      {
        req,
        scope: 'orders.discount-request',
        routeMethod: 'POST',
        routePath: `/api/pos/orders/${id}/discount-request`,
        category: null,
        fingerprintSource: { id, dto },
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
      },
      () => this.requests.askDiscount(ctx, user, id, dto),
    );
  }
}
