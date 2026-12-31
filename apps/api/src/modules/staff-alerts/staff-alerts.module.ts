import { Global, Module } from '@nestjs/common';
import { StaffAlertsController } from './staff-alerts.controller';
import { StaffAlertsService } from './staff-alerts.service';
import { AlertMailService } from './alert-mail.service';

/** Global so every engine that knows a cause can raise and clear without a module cycle. */
@Global()
@Module({
  controllers: [StaffAlertsController],
  providers: [StaffAlertsService, AlertMailService],
  exports: [StaffAlertsService],
})
export class StaffAlertsModule {}
