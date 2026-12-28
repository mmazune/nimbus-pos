import { keyed } from '../../common/idempotent/keyed';
import { WriteGuardService } from '../write-guard';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { OrdersService } from './orders.service';
import {
  CreateOrderDto,
  AddOrderItemDto,
  UpdateOrderItemDto,
  TransitionOrderDto,
  ListOrdersQueryDto,
  VoidOrderItemDto,
} from './dto';
import { JwtAuthGuard, PermissionGuard, BranchContextGuard } from '../../common/guards';
import { CurrentUser, Permissions, RequireBranchContext } from '../../common/decorators';
import { ActorLike } from '../../common/auth';

type WaiterActor = ActorLike & { id: string; email?: string };

@Controller('pos/orders')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    // T13 phase 3: open, add, send and void take an Idempotency-Key (a dropped connection).
    private readonly writeGuard: WriteGuardService,
  ) {}

  // E1F (review ruling 4): the line void under the same prefix as every other order route.
  // The first path, /api/orders/:orderId/items/:itemId/void, stays so no caller breaks.
  @Post(':id/items/:itemId/void')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:order:item:void')
  async voidOrderItem(
    @Param('id') orderId: string,
    @Param('itemId') itemId: string,
    @Body() dto: VoidOrderItemDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.void-line', { orderId, itemId, dto }, () =>
      this.ordersService.voidOrderItem(user.id, ctx, orderId, itemId, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }

  @Post()
  @Permissions('pos:orders:write')
  async createOrder(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.open', { dto }, () =>
      this.ordersService.createOrder(user.id, ctx, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }

  @Get()
  @Permissions('pos:orders:read')
  async listOrders(
    @Query() query: ListOrdersQueryDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.listOrders(ctx, query, user);
  }

  @Get(':id')
  @Permissions('pos:orders:read')
  async getOrder(@Param('id') id: string, @CurrentUser() user: WaiterActor, @Req() req: Request) {
    const ctx = (req as any).branchContext;
    return this.ordersService.getOrder(ctx, id, user);
  }

  @Post(':id/items')
  @Permissions('pos:orders:write')
  async addOrderItem(
    @Param('id') id: string,
    @Body() dto: AddOrderItemDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.add', { id, dto }, () =>
      this.ordersService.addOrderItem(user.id, ctx, id, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }

  @Patch(':id/items/:itemId')
  @Permissions('pos:orders:write')
  async updateOrderItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateOrderItemDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.updateOrderItem(user.id, ctx, id, itemId, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  @Delete(':id/items/:itemId')
  @Permissions('pos:orders:write')
  async deleteOrderItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.deleteOrderItem(user.id, ctx, id, itemId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  async sendOrder(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.send', { id, dto }, () =>
      this.ordersService.sendOrder(user.id, ctx, id, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }

  @Post(':id/in-kitchen')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  async markInKitchen(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.markInKitchen(user.id, ctx, id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  @Post(':id/ready')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  async markReady(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.markReady(user.id, ctx, id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  @Post(':id/mark-served')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  async markServed(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.markServed(user.id, ctx, id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  // Waiter MVP — explicit "please bring the bill" signal. Does not mutate
  // payment state; cashier flow picks it up via the audit timeline.
  @Post(':id/request-bill')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:write')
  async requestBill(
    @Param('id') id: string,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return this.ordersService.requestBill(user.id, ctx, id, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      actor: user,
    });
  }

  // M13: close-order endpoint moved to PaymentsController (POST /pos/orders/:id/close with payment body)

  @Post(':id/void')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:orders:void')
  async voidOrder(
    @Param('id') id: string,
    @Body() dto: TransitionOrderDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.void', { id, dto }, () =>
      this.ordersService.voidOrder(user.id, ctx, id, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }
}

/**
 * E1 — void one sent line. `POST /api/orders/:orderId/items/:itemId/void`.
 * Separate from `pos/orders` so the path is exactly the one the contract names. Needs
 * `pos:order:item:void` (Owner, Manager, Supervisor); a waiter or cashier gets 403.
 */
@Controller('orders')
@UseGuards(JwtAuthGuard, PermissionGuard, BranchContextGuard)
@RequireBranchContext()
export class OrderItemVoidController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly writeGuard: WriteGuardService,
  ) {}

  @Post(':orderId/items/:itemId/void')
  @HttpCode(HttpStatus.OK)
  @Permissions('pos:order:item:void')
  async voidOrderItem(
    @Param('orderId') orderId: string,
    @Param('itemId') itemId: string,
    @Body() dto: VoidOrderItemDto,
    @CurrentUser() user: WaiterActor,
    @Req() req: Request,
  ) {
    const ctx = (req as any).branchContext;
    return keyed(this.writeGuard, req, 'pos.orders.void-line', { orderId, itemId, dto }, () =>
      this.ordersService.voidOrderItem(user.id, ctx, orderId, itemId, dto, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        actor: user,
      }),
    );
  }
}
