import { Module } from '@nestjs/common';
import { TillsController } from './tills.controller';
import { TillsService } from './tills.service';
import { WriteGuardModule } from '../write-guard';
import { ApprovalRequestsModule } from '../approval-requests/approval-requests.module';

@Module({
  imports: [WriteGuardModule, ApprovalRequestsModule],
  controllers: [TillsController],
  providers: [TillsService],
  exports: [TillsService],
})
export class TillsModule {}
