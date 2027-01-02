import { Global, Module } from '@nestjs/common';
import { DishesController } from './dishes.controller';
import { DishesService } from './dishes.service';

/** T16B part 3. Global so the day's close starts the prices whose day has come. */
@Global()
@Module({
  controllers: [DishesController],
  providers: [DishesService],
  exports: [DishesService],
})
export class DishesModule {}
