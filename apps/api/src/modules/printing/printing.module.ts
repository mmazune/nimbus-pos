import { Module } from '@nestjs/common';
import { Bg3ReliabilityModule } from '../bg3-reliability';
import { PrintingController } from './printing.controller';
import { PrintingService } from './printing.service';

/** T13 phase 4 — bills, receipts and print queues (no device driver). */
@Module({
  imports: [Bg3ReliabilityModule],
  controllers: [PrintingController],
  providers: [PrintingService],
  exports: [PrintingService],
})
export class PrintingModule {}
