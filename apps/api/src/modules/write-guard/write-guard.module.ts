import { Module } from '@nestjs/common';
import { ReliabilityModule } from '../reliability/reliability.module';
import { ControlPlaneModule } from '../controlplane/controlplane.module';
import { WriteGuardService } from './write-guard.service';

/**
 * Write guard (was `bg3-reliability`, renamed in K4): one wrap for every risky write.
 *
 * Bundles the M41 IdempotencyService with the M42 MaintenanceWindowService
 * + TrainingSessionService into a single `WriteGuardService`, so a write
 * controller checks its Idempotency-Key, the maintenance window and training
 * mode with one call. The error codes it sends are unchanged.
 */
@Module({
    imports: [ReliabilityModule, ControlPlaneModule],
    providers: [WriteGuardService],
    exports: [WriteGuardService],
})
export class WriteGuardModule { }
