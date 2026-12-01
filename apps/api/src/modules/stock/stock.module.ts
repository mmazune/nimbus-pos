import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { StockAvailabilityService } from './stock-availability.service';
import { StockAvailabilityController } from './stock-availability.controller';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

@Module({
  imports: [AuthModule],
  controllers: [StockController, StoresController, StockAvailabilityController],
  providers: [StockService, StoresService, StockAvailabilityService],
  exports: [StockService, StoresService, StockAvailabilityService],
})
export class StockModule {}
