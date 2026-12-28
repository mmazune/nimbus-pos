import { Module } from '@nestjs/common';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { ControlPlaneModule } from '../controlplane/controlplane.module';
import { WriteGuardModule } from '../write-guard';

@Module({
  imports: [ControlPlaneModule, WriteGuardModule],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule { }
