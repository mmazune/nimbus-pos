import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { MoneyCaptureService } from './money-capture.service';

type Me = { id: string; permissions?: string[] };
const ctxOf = (req: Request) => (req as any).branchContext as { organizationId: string; branchId: string };

/** T16A parts 2, 4, 6, 7 and 8. Every route uses a right that exists; none is added here. */
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class MoneyCaptureController {
  constructor(private readonly svc: MoneyCaptureService) {}

  /** Part 6 (V3-63): the supervisor opens 15 minutes of "messages are slow". */
  @Post('pos/mobile-money/slow')
  @Permissions('pos:approvals:answer')
  openSlow(@Body() dto: { reason?: string }, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.openSlow(ctxOf(req), me, dto?.reason);
  }

  /** Part 6: the windows and every bill taken "not seen" in them. */
  @Get('pos/mobile-money/slow')
  @Permissions('pos:payment:read')
  listSlow(@Req() req: Request) {
    return this.svc.listSlow(ctxOf(req));
  }

  /** Part 6 (S-3): who used these four digits today, and for what. */
  @Get('pos/digits/:last4')
  @Permissions('pos:payment:read')
  digits(@Param('last4') last4: string, @Query('kind') kind: string, @Req() req: Request) {
    return this.svc.digits(ctxOf(req), last4, kind === 'CARD' ? 'CARD' : 'MOBILE');
  }

  /** Part 4: the number of guests, changeable, never blocking a sale. */
  @Post('pos/orders/:id/guests')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  guests(@Param('id') id: string, @Body() dto: { count: number }, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.setGuests(ctxOf(req), me, id, Number(dto?.count));
  }

  /** Part 8 (S-11): a dish goes back once, its money and tax from its line. */
  @Post('pos/orders/:id/lines/:itemId/give-back')
  @Permissions('pos:refund:create')
  giveBack(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: { quantity: number; reason: string; paymentId?: string },
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.svc.giveBack(ctxOf(req), me, id, itemId, dto ?? ({} as any));
  }

  /** Part 8 (S-10): a paid bill opened again keeps its payments. A manager's. */
  @Post('pos/orders/:id/reopen')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:approvals:answer-manager')
  reopen(@Param('id') id: string, @Body() dto: { reason: string }, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.reopen(ctxOf(req), me, id, dto?.reason);
  }

  /** Part 2: the tax of a trading day by rate, from its lines less what was given back. */
  @Get('money/day-tax')
  // The people who read the day's money (owner, manager, accountant); K4 retired daily-sales:generate.
  @Permissions('pos:reports:payment-mix:generate')
  dayTax(@Query('day') day: string, @Req() req: Request) {
    return this.svc.dayTax(ctxOf(req), day);
  }

  /** Part 7: a takeaway is handed over only when paid or on an account. */
  @Post('pos/orders/:id/hand-over')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  handOver(@Param('id') id: string, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.handOver(ctxOf(req), me, id);
  }

  /** Part 7: a deposit keeps how it went back. */
  @Post('reservations/deposits/:depositId/return')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:reservation:deposit:record')
  returnDeposit(
    @Param('depositId') depositId: string,
    @Body() dto: { method: string; reference?: string },
    @CurrentUser() me: Me,
    @Req() req: Request,
  ) {
    return this.svc.returnDeposit(ctxOf(req), me, depositId, dto ?? ({} as any));
  }

  /** Part 7: what each delivery app owes us. */
  @Get('money/apps')
  @Permissions('pos:payment:read')
  apps(@Req() req: Request) {
    return this.svc.apps(ctxOf(req));
  }

  /** Part 7: who pays later, and how much is open. */
  @Get('money/pays-later')
  @Permissions('pos:payment:read')
  paysLater(@Req() req: Request) {
    return this.svc.paysLater(ctxOf(req));
  }

  /** Part 7 (S-56, S-60): a manager lets a bill under its agreed spend go, with a reason. */
  @Post('pos/orders/:id/agreed-spend/let-go')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:approvals:answer-manager')
  letGo(@Param('id') id: string, @Body() dto: { reason: string }, @CurrentUser() me: Me, @Req() req: Request) {
    return this.svc.letAgreedGo(ctxOf(req), me, id, dto?.reason);
  }
}
