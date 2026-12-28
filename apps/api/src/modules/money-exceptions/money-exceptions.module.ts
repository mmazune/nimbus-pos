import { Bg3ReliabilityModule } from '../bg3-reliability';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { MoneyExceptionsController } from './money-exceptions.controller';
import { MoneyExceptionsService } from './money-exceptions.service';

@Module({
  imports: [AuthModule, OrdersModule, Bg3ReliabilityModule],
  controllers: [MoneyExceptionsController],
  providers: [MoneyExceptionsService],
})
export class MoneyExceptionsModule {}
