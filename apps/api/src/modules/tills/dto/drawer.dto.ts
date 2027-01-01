import {
  IsIn,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

/** T19 part 6: a take-over. Two people count, each with their PIN (V3-62). */
export class TakeOverDto {
  @IsNumberString()
  counted!: string;

  @IsString()
  @Length(4, 12)
  myPin!: string;

  @IsString()
  @Length(4, 12)
  secondPin!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  why?: string;
}

/** T19 part 6: a surprise count, with a second name (B-TIL-009). */
export class CheckCountDto {
  @IsNumberString()
  counted!: string;

  @IsOptional()
  @IsString()
  @Length(4, 12)
  myPin?: string;

  @IsString()
  @Length(4, 12)
  secondPin!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  why?: string;
}

/** T19 part 6: a pay-out by hand (S-12). */
export class PayOutDto {
  @IsNumberString()
  amount!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsString()
  @Length(4, 12)
  secondPin?: string;
}

/** T19 part 6: the safe, a deposit, change money; always two names (S-12). */
export class CashMoveDto {
  @IsIn(['SAFE', 'DEPOSIT', 'CHANGE'])
  kind!: 'SAFE' | 'DEPOSIT' | 'CHANGE';

  @IsNumberString()
  amount!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsString()
  @Length(4, 12)
  secondPin!: string;
}
