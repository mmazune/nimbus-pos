import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { StockAvailabilityService } from './stock-availability.service';
import { StockAvailabilityController } from './stock-availability.controller';
import { CostService } from './cost.service';
import { CostController } from './cost.controller';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

@Module({
  imports: [AuthModule],
  controllers: [StockController, StoresController, StockAvailabilityController, CostController],
  providers: [StockService, StoresService, StockAvailabilityService, CostService],
  exports: [StockService, StoresService, StockAvailabilityService, CostService],
})
export class StockModule {}
