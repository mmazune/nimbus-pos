import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SafeDropDto {
  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  amount!: number;

  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  reason!: string;

  /** T19 part 6 (S-12): above 20,000 to the safe, a second person's PIN. */
  @IsOptional()
  @IsString()
  @Length(4, 12)
  secondPin?: string;
}
