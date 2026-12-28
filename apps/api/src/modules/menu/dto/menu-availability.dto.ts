import { IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/** Set a number left ("12 goat stews left"). */
export class SetMenuItemLeftDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  left!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  lowAt?: number;
}

export class AvailabilitySinceQueryDto {
  @IsOptional()
  @IsISO8601()
  since?: string;
}
