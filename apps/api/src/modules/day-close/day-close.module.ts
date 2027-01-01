import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { AuthModule } from '../auth/auth.module';
import { QuickSaleModule } from '../quick-sale/quick-sale.module';
import { DayCloseController } from './day-close.controller';
import { DayCloseService } from './day-close.service';
import { DaysController } from './days.controller';
import { DaysService } from './days.service';
import { HandedInService } from './handed-in.service';
import { PastDaysService } from './past-days.service';

@Module({
  imports: [StockModule, AuthModule, QuickSaleModule],
  controllers: [DayCloseController, DaysController],
  providers: [DayCloseService, DaysService, HandedInService, PastDaysService],
  exports: [DaysService, HandedInService],
})
export class DayCloseModule {}
