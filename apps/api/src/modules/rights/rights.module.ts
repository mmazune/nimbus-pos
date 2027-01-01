import { Module } from '@nestjs/common';
import { ApprovalRequestsModule } from '../approval-requests/approval-requests.module';
import { StaffAlertsModule } from '../staff-alerts/staff-alerts.module';
import { RightsController } from './rights.controller';
import { RightsLog } from './rights-log';
import { GrantsService } from './grants.service';
import { StandInsService } from './stand-ins.service';
import { RolesService } from './roles.service';
import { PeopleService } from './people.service';
import { MayService } from './may.service';
import { OpenTonightService } from './open-tonight.service';
import { AuthModule } from '../auth/auth.module';

/** T19: rights handed down, stand-ins, roles the business owns, people stopped, tonight's list. */
@Module({
  imports: [ApprovalRequestsModule, StaffAlertsModule, AuthModule],
  controllers: [RightsController],
  providers: [
    RightsLog,
    GrantsService,
    StandInsService,
    RolesService,
    PeopleService,
    MayService,
    OpenTonightService,
  ],
  exports: [GrantsService, PeopleService, MayService],
})
export class RightsModule {}
