import { Global, Module } from '@nestjs/common';
import { MoneyCaptureModule } from '../modules/money-capture/money-capture.module';
import { MeasuresController } from './measures.controller';
import { MeasuresService } from './measures.service';
import { DayFlagsService } from './day-flags.service';
import { DayTotalsService } from './day-totals.service';
import { MeasuresCompareService } from './measures-compare.service';
import { TrailService } from './trail.service';
import { RegistersService } from './registers.service';

/**
 * T17 parts 4 to 9: the register of measures and what stands on it. Global, so every page's
 * service reads its figures from `MeasuresService` (part 6) without a module cycle.
 */
@Global()
@Module({
  imports: [MoneyCaptureModule],
  controllers: [MeasuresController],
  providers: [
    MeasuresService,
    DayFlagsService,
    DayTotalsService,
    MeasuresCompareService,
    TrailService,
    RegistersService,
  ],
  exports: [MeasuresService, DayTotalsService, DayFlagsService, RegistersService],
})
export class MeasuresModule {}
