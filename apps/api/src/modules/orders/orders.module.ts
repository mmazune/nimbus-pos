import { Module } from '@nestjs/common';
import { OrdersController, OrderItemVoidController } from './orders.controller';
import { OrdersService } from './orders.service';
import { KdsModule } from '../kds/kds.module';
import { StockModule } from '../stock/stock.module';

@Module({
  imports: [KdsModule, StockModule],
  controllers: [OrdersController, OrderItemVoidController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
