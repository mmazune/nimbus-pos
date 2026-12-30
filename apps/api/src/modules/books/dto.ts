import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum BooksAccountType {
  ASSET = 'ASSET',
  LIABILITY = 'LIABILITY',
  EQUITY = 'EQUITY',
  REVENUE = 'REVENUE',
  EXPENSE = 'EXPENSE',
}

/** B-COA-004: rename, or move under another account. The type changes only while it has no line. */
export class EditAccountDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  formalName?: string;

  @IsOptional()
  @IsString()
  parentAccountId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsEnum(BooksAccountType)
  accountType?: BooksAccountType;
}

/** One line of the first day. Checked by the service line by line (it says what is wrong, it does not refuse). */
export class OpeningRowDto {
  @IsOptional()
  @IsString()
  kind?: 'BALANCE' | 'OPEN_SUPPLIER_INVOICE' | 'OPEN_CUSTOMER_INVOICE';

  @IsOptional()
  @IsString()
  account?: string;

  @IsOptional()
  @IsString()
  side?: string;

  @IsOptional()
  @IsString()
  amount?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  party?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reference?: string;
}

export class OpeningDto {
  /** The day the figures stand on: the day before the books' first day. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asAt!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => OpeningRowDto)
  rows!: OpeningRowDto[];
}

export class OpeningCsvDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asAt!: string;

  /** The file's text: a head line kind,account,side,amount,party,reference, then one line each. */
  @IsString()
  @MaxLength(2_000_000)
  csv!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  fileName?: string;
}

export class LedgerQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  /** The section. */
  @IsOptional()
  @IsString()
  costCenterId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  take?: number;
}

export class TrialBalanceQueryDto {
  /** The day the trial balance stands on; today (Kampala) when left out. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  asAt?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  costCenterId?: string;
}

export class MergeDto {
  @IsString()
  @IsNotEmpty()
  intoId!: string;

  /** A merge has no undo, so it is asked twice. */
  @IsOptional()
  @IsBoolean()
  sure?: boolean;
}

export class MakeYearDto {
  /** Any day of the year to make, "2026-11-05"; today (Kampala) when left out. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  day?: string;
}

export class ReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class PutAwayDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
