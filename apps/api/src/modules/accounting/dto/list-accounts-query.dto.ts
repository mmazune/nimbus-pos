import { IsOptional, IsString, IsEnum, IsInt, Min, Max, Matches } from 'class-validator';
import { Type } from 'class-transformer';
import { MAX_ACCOUNTING_LIST_PAGE_SIZE } from '../../../common/pagination';

export class ListAccountsQueryDto {
  @IsOptional()
  @IsEnum(['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'])
  accountType?: string;

  @IsOptional()
  @IsEnum(['ACTIVE', 'INACTIVE', 'SYSTEM_LOCKED'])
  status?: string;

  @IsOptional()
  @IsString()
  parentAccountId?: string;

  /** L1 (B-COA-001): the company's chart with each account's balance on this day. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number;

  /** F3 (backend gap batch 3): previously unbounded. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ACCOUNTING_LIST_PAGE_SIZE)
  take?: number;
}
