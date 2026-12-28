import { IsString, IsOptional, IsNumber, Matches, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class RecordDepositDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  method?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reference?: string;

  @IsOptional()
  @IsString()
  paymentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  /** T16A part 6 (S-3): the last 4 digits of the mobile money message; never the full number. */
  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'last4 is the last 4 digits' })
  last4?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  network?: string;

  /** The named second person who lets digits already used today through (their own PIN). */
  @IsOptional()
  @IsString()
  @MaxLength(12)
  secondPersonPin?: string;
}
