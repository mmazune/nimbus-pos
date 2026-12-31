import { Module } from '@nestjs/common';
import { TillsController } from './tills.controller';
import { TillsService } from './tills.service';
import { WriteGuardModule } from '../write-guard';
import { ApprovalRequestsModule } from '../approval-requests/approval-requests.module';
import { AuthModule } from '../auth/auth.module';
import { DrawerService } from './drawer.service';

@Module({
  imports: [WriteGuardModule, ApprovalRequestsModule, AuthModule],
  controllers: [TillsController],
  providers: [TillsService, DrawerService],
  exports: [TillsService],
})
export class TillsModule {}
