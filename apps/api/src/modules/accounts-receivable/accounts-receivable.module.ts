import { Module } from '@nestjs/common';
import { AccountsReceivableService } from './accounts-receivable.service';
import { AccountsReceivableController } from './accounts-receivable.controller';
import { LedgerModule } from '../ledger/ledger.module';
import { WriteGuardModule } from '../write-guard';

@Module({
  imports: [LedgerModule, WriteGuardModule],
  controllers: [AccountsReceivableController],
  providers: [AccountsReceivableService],
  exports: [AccountsReceivableService],
})
export class AccountsReceivableModule { }
