import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { MtnAdapter } from './adapters/mtn.adapter';
import { WriteGuardModule } from '../write-guard';
import { AuthModule } from '../auth/auth.module';

@Module({
  // T16A part 6: a second person's or a supervisor's PIN is checked on the paying device.
  imports: [WriteGuardModule, AuthModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, MtnAdapter],
  exports: [PaymentsService],
})
export class PaymentsModule { }
