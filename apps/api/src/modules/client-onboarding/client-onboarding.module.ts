import { Module } from '@nestjs/common';
import { ClientOnboardingController } from './client-onboarding.controller';
import { ClientOnboardingService } from './client-onboarding.service';
import { BillingModule } from '../billing/billing.module';
import { AuthModule } from '../auth/auth.module';

@Module({
    // T15 2b(c): AuthModule for the invitation accepted on a venue till
    imports: [BillingModule, AuthModule],
    controllers: [ClientOnboardingController],
    providers: [ClientOnboardingService],
    exports: [ClientOnboardingService],
})
export class ClientOnboardingModule { }
