import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { Bg3ReliabilityModule } from '../bg3-reliability';
import { SeatingController } from './seating.controller';
import { SeatingService } from './seating.service';

@Module({
  imports: [OrdersModule, Bg3ReliabilityModule],
  controllers: [SeatingController],
  providers: [SeatingService],
  exports: [SeatingService],
})
export class SeatingModule {}
