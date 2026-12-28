import { Module } from '@nestjs/common';
import { OrdersController, OrderItemVoidController } from './orders.controller';
import { OrdersService } from './orders.service';
import { KdsModule } from '../kds/kds.module';
import { StockModule } from '../stock/stock.module';
import { ApprovalRequestsModule } from '../approval-requests/approval-requests.module';
import { WriteGuardModule } from '../write-guard';
import { OrderRequestsController } from './order-requests.controller';
import { OrderRequestsService } from './order-requests.service';

@Module({
  // T13 phase 1: a waiter or cashier asks for a void or a discount (ApprovalRequests answers).
  imports: [KdsModule, StockModule, ApprovalRequestsModule, WriteGuardModule],
  controllers: [OrdersController, OrderItemVoidController, OrderRequestsController],
  providers: [OrdersService, OrderRequestsService],
  exports: [OrdersService],
})
export class OrdersModule {}
