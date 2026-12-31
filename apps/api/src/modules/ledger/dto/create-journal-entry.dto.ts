import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsEnum,
  IsDateString,
  IsNotEmpty,
  ArrayMinSize,
  Matches,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

enum JournalLineDirectionDto {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

/** L1: who we owe or who owes us. There is no staff word (G-13). */
export enum PartyTypeDto {
  SUPPLIER = 'SUPPLIER',
  CUSTOMER = 'CUSTOMER',
  DELIVERY_APP = 'DELIVERY_APP',
  OWNER = 'OWNER',
  LENDER = 'LENDER',
  AUTHORITY = 'AUTHORITY',
  RELATED_COMPANY = 'RELATED_COMPANY',
}

export class CreateJournalLineDto {
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @IsOptional()
  @IsString()
  costCenterId?: string;

  @IsEnum(JournalLineDirectionDto)
  direction!: JournalLineDirectionDto;

  @IsNotEmpty()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message: 'amount must be a decimal with up to 2 decimal places',
  })
  amount!: string;

  @IsOptional()
  @IsString()
  description?: string;

  // L1: who we owe or who owes us (never a member of staff, G-13), and the tax group.
  @IsOptional()
  @IsEnum(PartyTypeDto)
  partyType?: PartyTypeDto;

  @IsOptional()
  @IsString()
  partyId?: string;

  @IsOptional()
  @IsString()
  taxCodeId?: string;
}

export class CreateJournalEntryDto {
  /** L1 (B-JRN-003): write it and leave it a draft. Default: post it at once (B-JRN-004). */
  @IsOptional()
  @IsBoolean()
  draft?: boolean;

  /** L1: a key that makes a second press harmless. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  key?: string;

  @IsDateString()
  journalDate!: string;

  @IsOptional()
  @IsString()
  sourceKey?: string;

  @IsOptional()
  @IsString()
  sourceDocumentId?: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  fiscalPeriodId?: string;

  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => CreateJournalLineDto)
  lines!: CreateJournalLineDto[];
}
