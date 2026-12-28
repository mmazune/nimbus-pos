import { Module } from '@nestjs/common';
import { WriteGuardModule } from '../write-guard';
import { PrintingController } from './printing.controller';
import { PrintingService } from './printing.service';

/** T13 phase 4 — bills, receipts and print queues (no device driver). */
@Module({
  imports: [WriteGuardModule],
  controllers: [PrintingController],
  providers: [PrintingService],
  exports: [PrintingService],
})
export class PrintingModule {}
