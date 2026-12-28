import { Module } from '@nestjs/common';
import { RefundsController } from './refunds.controller';
import { RefundsService } from './refunds.service';
import { WriteGuardModule } from '../write-guard';
import { ApprovalRequestsModule } from '../approval-requests/approval-requests.module';

@Module({
  imports: [WriteGuardModule, ApprovalRequestsModule],
  controllers: [RefundsController],
  providers: [RefundsService],
  exports: [RefundsService],
})
export class RefundsModule {}
