import { Module } from '@nestjs/common';
import { MoneyCaptureController } from './money-capture.controller';
import { MoneyCaptureService } from './money-capture.service';
import { WaitingListController, WaitingListService } from './waiting-list';

/** T16A: money capture (parts 2, 4, 6, 7 and 8) and the waiting list (part 10). */
@Module({
  controllers: [MoneyCaptureController, WaitingListController],
  providers: [MoneyCaptureService, WaitingListService],
  exports: [MoneyCaptureService],
})
export class MoneyCaptureModule {}
