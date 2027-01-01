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
  ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';
import { TillsService } from './tills.service';
import {
  OpenTillDto,
  SafeDropDto,
  ReconcileTillDto,
  TakeOverDto,
  CheckCountDto,
  PayOutDto,
  CashMoveDto,
} from './dto';
import { DrawerService } from './drawer.service';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { WriteGuardService } from '../write-guard';

@Controller('tills')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class TillsController {
  constructor(
    private readonly tillsService: TillsService,
    private readonly writeGuard: WriteGuardService,
    private readonly drawer: DrawerService,
  ) {}

  @Post('open')
  @Permissions('pos:till:open')
  async openTill(
    @Body() dto: OpenTillDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.writeGuard.guard(
      {
        req,
        scope: 'tills.open',
        routeMethod: 'POST',
        routePath: '/api/tills/open',
        category: null,
        idempotencyMode: 'optional',
        fingerprintSource: dto,
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
      },
      () =>
        this.tillsService.openTill(user.id, ctx, dto, {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        }),
    );
  }

  @Post(':id/safe-drop')
  @Permissions('pos:till:safe-drop')
  @HttpCode(HttpStatus.OK)
  async safeDrop(
    @Param('id') id: string,
    @Body() dto: SafeDropDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    // T19 part 6 (S-12): above 20,000 to the safe, two names.
    if (dto.amount > 20000 || dto.secondPin) {
      if (!dto.secondPin)
        throw new ForbiddenException({
          code: 'SECOND_NAME',
          message: 'More than 20,000 to the safe: a second person types their PIN (S-12)',
        });
      return this.drawer.cashMove(ctx, user.id, id, {
        kind: 'SAFE',
        amount: String(dto.amount),
        reason: dto.reason,
        secondPin: dto.secondPin,
      });
    }
    return this.tillsService.safeDrop(id, user.id, ctx, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /** T19 part 6 (V3-62): two people count; the old till closes, a new one opens in this name. */
  @Post(':id/take-over')
  @Permissions('pos:till:take-over')
  @HttpCode(HttpStatus.OK)
  takeOver(
    @Param('id') id: string,
    @Body() dto: TakeOverDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.drawer.takeOver((req as any).branchContext, user.id, id, dto);
  }

  /** T19 part 6 (B-TIL-009): a surprise count; the answer never says what should be there. */
  @Post(':id/check-count')
  @Permissions('pos:till:check-count')
  @HttpCode(HttpStatus.OK)
  checkCount(
    @Param('id') id: string,
    @Body() dto: CheckCountDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.drawer.checkCount((req as any).branchContext, user.id, id, dto);
  }

  /** T19 part 6 (S-12): a pay-out by hand. */
  @Post(':id/pay-out')
  @Permissions('pos:till:pay-out')
  @HttpCode(HttpStatus.OK)
  payOut(
    @Param('id') id: string,
    @Body() dto: PayOutDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.drawer.payOut((req as any).branchContext, user.id, id, dto);
  }

  /** T19 part 6 (S-12): the safe, a deposit, change money. */
  @Post(':id/cash-move')
  @Permissions('pos:till:cash-move')
  @HttpCode(HttpStatus.OK)
  cashMove(
    @Param('id') id: string,
    @Body() dto: CashMoveDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.drawer.cashMove((req as any).branchContext, user.id, id, {
      ...dto,
      reason: dto.reason ?? '',
    });
  }

  @Post(':id/reconcile')
  @Permissions('pos:till:reconcile')
  @HttpCode(HttpStatus.OK)
  async reconcileTill(
    @Param('id') id: string,
    @Body() dto: ReconcileTillDto,
    @CurrentUser() user: { id: string; permissions?: string[] },
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.writeGuard.guard(
      {
        req,
        scope: 'tills.reconcile',
        routeMethod: 'POST',
        routePath: `/api/tills/${id}/reconcile`,
        category: null,
        idempotencyMode: 'optional',
        fingerprintSource: { id, dto },
        actorUserId: user.id,
        orgId: ctx?.organizationId ?? null,
        branchId: ctx?.branchId ?? null,
      },
      () =>
        this.tillsService.reconcileTill(
          id,
          user.id,
          ctx,
          dto,
          { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
          user.permissions ?? [],
        ),
    );
  }

  @Get('active')
  @Permissions('pos:till:read')
  async getActiveTill(@CurrentUser() user: { id: string }, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.tillsService.getActiveTill(user.id, ctx);
  }

  @Get(':id')
  @Permissions('pos:till:read')
  async getTillById(@Param('id') id: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.tillsService.getTillById(id, ctx);
  }

  @Get(':id/summary')
  @Permissions('pos:till:read')
  async getTillSummary(@Param('id') id: string, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.tillsService.getTillSummary(id, ctx);
  }
}
