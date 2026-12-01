import { Bg3ReliabilityModule } from '../bg3-reliability';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { StockAvailabilityService } from './stock-availability.service';
import { StockAvailabilityController } from './stock-availability.controller';
import { CostService } from './cost.service';
import { CostController } from './cost.controller';
import { ReportBookService } from './report-book.service';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

@Module({
  imports: [AuthModule, Bg3ReliabilityModule],
  controllers: [StockController, StoresController, StockAvailabilityController, CostController],
  providers: [
    StockService,
    StoresService,
    StockAvailabilityService,
    CostService,
    ReportBookService,
  ],
  exports: [StockService, StoresService, StockAvailabilityService, CostService, ReportBookService],
})
export class StockModule {}
