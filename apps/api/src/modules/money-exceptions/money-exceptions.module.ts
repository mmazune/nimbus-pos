import { WriteGuardModule } from '../write-guard';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { MoneyExceptionsController } from './money-exceptions.controller';
import { MoneyExceptionsService } from './money-exceptions.service';

@Module({
  imports: [AuthModule, OrdersModule, WriteGuardModule],
  controllers: [MoneyExceptionsController],
  providers: [MoneyExceptionsService],
})
export class MoneyExceptionsModule {}
