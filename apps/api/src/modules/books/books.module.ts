import { Module } from '@nestjs/common';
import { BooksController } from './books.controller';
import { BooksChartService } from './books-chart.service';
import { BooksPeriodsService } from './books-periods.service';
import { BooksJournalsService } from './books-journals.service';
import { BooksReadService } from './books-read.service';

/** L1: the floor of the books (chart, years and months, the one door, reading, the first day). */
@Module({
  controllers: [BooksController],
  providers: [BooksChartService, BooksPeriodsService, BooksJournalsService, BooksReadService],
  exports: [BooksChartService, BooksPeriodsService, BooksJournalsService, BooksReadService],
})
export class BooksModule {}
