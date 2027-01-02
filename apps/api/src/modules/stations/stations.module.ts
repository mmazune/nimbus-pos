import { Global, Module } from '@nestjs/common';
import { StationsController } from './stations.controller';
import { StationsService } from './stations.service';
import { KitchenActsController } from './kitchen-acts.controller';
import { KitchenActsService } from './kitchen-acts.service';

/** T16B part 2. Global so the kitchen, the day's close and the menu reach it without a cycle. */
@Global()
@Module({
  controllers: [StationsController, KitchenActsController],
  providers: [StationsService, KitchenActsService],
  exports: [StationsService],
})
export class StationsModule {}
