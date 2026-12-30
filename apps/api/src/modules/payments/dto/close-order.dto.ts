import { IsMoney } from '../../../common/validation/is-money';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
  ArrayMinSize,
  Matches,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CloseOrderPaymentDto {
  @IsEnum(['CASH', 'CARD', 'MOMO', 'BANK_TRANSFER', 'ON_ACCOUNT', 'APP'], {
    message: 'method must be CASH, CARD, MOMO, BANK_TRANSFER, ON_ACCOUNT or APP',
  })
  method!: 'CASH' | 'CARD' | 'MOMO' | 'BANK_TRANSFER' | 'ON_ACCOUNT' | 'APP';

  // T16A part 6 (V3-63, S-3): mobile money or a card slip by its last 4 digits, seen or not seen
  // on the venue's phone. Never a whole number.
  @IsOptional()
  @Matches(/^[0-9]{4}$/, { message: 'last4 is the last 4 digits only' })
  last4?: string;

  @IsOptional()
  @IsEnum(['MTN', 'AIRTEL'])
  network?: 'MTN' | 'AIRTEL';

  @IsOptional()
  @IsEnum(['SEEN', 'NOT_SEEN'])
  seen?: 'SEEN' | 'NOT_SEEN';

  /** The named second person who lets the same digits through a second time today. */
  @IsOptional()
  @IsString()
  @MaxLength(12)
  secondPersonPin?: string;

  /** The supervisor who says yes to "not seen" above the limit. */
  @IsOptional()
  @IsString()
  @MaxLength(12)
  supervisorPin?: string;

  // T16A part 7: pays later, on a customer's account (a manager allows it with their PIN).
  @IsOptional()
  @IsString()
  customerAccountId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  allowedByPin?: string;

  // T16A part 7: the delivery app that will pay us.
  @IsOptional()
  @IsString()
  @MaxLength(60)
  appName?: string;

  // E1F (S5, S6): a decimal string, at most 2 decimals, never above the DECIMAL(12,2) column
  @IsMoney({ min: '0.01', max: '9999999999.99' })
  amount!: string;

  @IsOptional()
  @IsString()
  transactionId?: string;

  @IsOptional()
  metadata?: Record<string, unknown>;
}

export class CloseOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CloseOrderPaymentDto)
  payments!: CloseOrderPaymentDto[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
