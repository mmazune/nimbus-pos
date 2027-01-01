import { WriteGuardModule } from '../write-guard';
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
import { BarAndStoreController } from './bar-and-store.controller';
import { BarAndStoreService } from './bar-and-store.service';

@Module({
  imports: [AuthModule, WriteGuardModule],
  controllers: [
    StockController,
    StoresController,
    StockAvailabilityController,
    CostController,
    BarAndStoreController,
  ],
  providers: [
    StockService,
    StoresService,
    StockAvailabilityService,
    CostService,
    ReportBookService,
    BarAndStoreService,
  ],
  exports: [StockService, StoresService, StockAvailabilityService, CostService, ReportBookService],
})
export class StockModule {}
