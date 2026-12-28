import { Module } from '@nestjs/common';
import { AccountsPayableService } from './accounts-payable.service';
import { AccountsPayableController } from './accounts-payable.controller';
import { LedgerModule } from '../ledger/ledger.module';
import { WriteGuardModule } from '../write-guard';

@Module({
  imports: [LedgerModule, WriteGuardModule],
  providers: [AccountsPayableService],
  controllers: [AccountsPayableController],
  exports: [AccountsPayableService],
})
export class AccountsPayableModule { }
