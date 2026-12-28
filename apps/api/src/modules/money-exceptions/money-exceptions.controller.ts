import { keyed } from '../../common/idempotent/keyed';
import { WriteGuardService } from '../write-guard';
import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaymentMethod, PrepStation } from '@prisma/client';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { MoneyExceptionsService } from './money-exceptions.service';

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;
const METHODS = ['CASH', 'CARD', 'MOMO', 'BANK_TRANSFER'];

export class OpenItemDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Matches(MONEY) price!: string;
  @IsOptional() @IsInt() @Min(1) @Max(99) quantity?: number;
  @IsOptional() @IsIn(['KITCHEN', 'BAR', 'COLD_KITCHEN', 'DESSERT']) station?: PrepStation;
  @IsOptional() @IsString() @MaxLength(12) supervisorPin?: string;
  /** T15 phase 1 (c): the seat, 1 to 50, as `guest` on any other line. */
  @IsOptional() @IsInt() @Min(1) @Max(50) guest?: number;
}
export class PriceChangeDto {
  @Matches(MONEY) price!: string;
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
  @IsString() @MaxLength(12) supervisorPin!: string;
}
export class GiveAwayDto {
  @IsIn(['ON_THE_HOUSE', 'STAFF_MEAL']) kind!: 'ON_THE_HOUSE' | 'STAFF_MEAL';
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
  @IsOptional() @IsString() @MaxLength(80) forWhom?: string;
}
export class TipDto {
  @Matches(MONEY) amount!: string;
  @IsIn(METHODS) method!: PaymentMethod;
}
export class PendingDto {
  @Matches(MONEY) amount!: string;
  @IsOptional() @Matches(/^\+256 ?7\d{2} ?\d{3} ?\d{3}$/) payerPhone?: string;
}
export class ConfirmDto {
  @IsString() @MinLength(4) @MaxLength(60) reference!: string;
}
/** RF S1: a pending payment the guest never made is cancelled, with why. */
export class CancelPendingDto {
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
}
export class ChangeMethodDto {
  @IsIn(METHODS) method!: PaymentMethod;
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
  @IsOptional() @IsString() @MaxLength(12) supervisorPin?: string;
  @IsOptional() @IsString() @MaxLength(60) reference?: string;
}
export class NoSaleDto {
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
}
export class HappyHourDto {
  @IsString() menuItemId!: string;
  @Matches(MONEY) price!: string;
  @IsArray() @ArrayMinSize(1) @IsInt({ each: true }) days!: number[];
  @Matches(/^\d{2}:\d{2}$/) from!: string;
  @Matches(/^\d{2}:\d{2}$/) to!: string;
  /** T15 phase 1 (b): set = this serving only, at this price; omitted = the item without one. */
  @IsOptional() @IsString() menuItemServingId?: string;
}

type Me = {
  id: string;
  permissions?: string[];
  roles?: ({ jobRole?: string | null } | null)[];
};
const ctx = (req: Request) => (req as any).branchContext;
const me = (u: Me) => ({ id: u.id, permissions: u.permissions ?? [], roles: u.roles ?? [] });

/** T9 phase 5 — money exceptions (07 "Money" and "Sensitive actions"). */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class MoneyExceptionsController {
  constructor(
    private readonly svc: MoneyExceptionsService,
    // T13 phases 1 and 3: payment writes take an Idempotency-Key.
    private readonly writeGuard: WriteGuardService,
  ) {}

  @Post('pos/orders/:id/open-item')
  @Permissions('pos:orders:write')
  openItem(
    @Param('id') id: string,
    @Body() dto: OpenItemDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.svc.openItem(ctx(req), me(u), id, dto);
  }

  @Post('pos/orders/:id/lines/:itemId/price')
  @HttpCode(200)
  @Permissions('pos:orders:write')
  price(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: PriceChangeDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.svc.changePrice(ctx(req), me(u), id, itemId, dto);
  }

  @Post('pos/orders/:id/lines/:itemId/give')
  @HttpCode(200)
  @Permissions('pos:orders:write')
  give(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: GiveAwayDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.svc.giveAway(ctx(req), me(u), id, itemId, dto);
  }

  @Post('pos/orders/:id/tip')
  @Permissions('pos:payment:create')
  tip(@Param('id') id: string, @Body() dto: TipDto, @CurrentUser() u: Me, @Req() req: Request) {
    return keyed(this.writeGuard, req, 'pos.tip', { id, dto }, () =>
      this.svc.tip(ctx(req), me(u), id, dto),
    );
  }

  @Post('pos/orders/:id/payments/pending')
  @Permissions('pos:payment:create')
  pending(
    @Param('id') id: string,
    @Body() dto: PendingDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'pos.payment.pending', { id, dto }, () =>
      this.svc.pendingPayment(ctx(req), me(u), id, dto),
    );
  }

  @Post('payments/:id/confirm-pending')
  @HttpCode(200)
  @Permissions('pos:payment:create')
  confirm(
    @Param('id') id: string,
    @Body() dto: ConfirmDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'pos.payment.confirm-pending', { id, dto }, () =>
      this.svc.confirmPending(ctx(req), me(u), id, dto.reference),
    );
  }

  // RF S1: the way out for a pending payment that will never arrive (the guest's phone never
  // paid): it becomes FAILED with the reason, and the bill can change, be paid or close again.
  @Post('payments/:id/cancel-pending')
  @HttpCode(200)
  @Permissions('pos:payment:cancel')
  cancelPending(
    @Param('id') id: string,
    @Body() dto: CancelPendingDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'pos.payment.cancel-pending', { id, dto }, () =>
      this.svc.cancelPending(ctx(req), me(u), id, dto.reason),
    );
  }

  @Post('payments/:id/change-method')
  @HttpCode(200)
  // T9 self-review: settling or changing a payment is a payment write (cashier, manager, owner).
  @Permissions('pos:payment:create')
  changeMethod(
    @Param('id') id: string,
    @Body() dto: ChangeMethodDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return keyed(this.writeGuard, req, 'pos.payment.change-method', { id, dto }, () =>
      this.svc.changeMethod(ctx(req), me(u), id, dto),
    );
  }

  @Post('tills/:id/no-sale')
  @HttpCode(200)
  @Permissions('pos:till:open')
  noSale(
    @Param('id') id: string,
    @Body() dto: NoSaleDto,
    @CurrentUser() u: Me,
    @Req() req: Request,
  ) {
    return this.svc.noSale(ctx(req), me(u), id, dto.reason);
  }

  @Post('happy-hours')
  @Permissions('pos:menu:write')
  setHappyHour(@Body() dto: HappyHourDto, @CurrentUser() u: Me, @Req() req: Request) {
    return this.svc.setHappyHour(ctx(req), me(u), dto);
  }

  @Get('happy-hours')
  @Permissions('pos:menu:read')
  happyHours(@Req() req: Request) {
    return this.svc.listHappyHours(ctx(req));
  }
}
