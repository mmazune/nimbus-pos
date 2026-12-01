import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { DayCloseController } from './day-close.controller';
import { DayCloseService } from './day-close.service';

@Module({
  imports: [StockModule],
  controllers: [DayCloseController],
  providers: [DayCloseService],
})
export class DayCloseModule {}
