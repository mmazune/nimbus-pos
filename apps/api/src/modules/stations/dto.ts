import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** T16B part 2: a station written or changed. Every field is optional on a change. */
export class StationDto {
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsString() @MaxLength(30) code?: string;
  @IsOptional() @IsIn(['FOOD', 'DRINKS']) kind?: 'FOOD' | 'DRINKS';
  @IsOptional() @IsInt() @Min(0) @Max(999) sortOrder?: number;
  @IsOptional() @IsString() storeId?: string | null;
  @IsOptional() @IsInt() @Min(1) @Max(240) lateMinutes?: number | null;
  @IsOptional() @IsString() printerId?: string | null;
  @IsOptional() @IsString() secondPrinterId?: string | null;
  @IsOptional() screens?: unknown;
}

export class CloseTonightDto {
  @IsOptional() @IsString() sendToId?: string;
  @IsOptional() @IsString() @MaxLength(300) why?: string;
}

export class FoodClosedDto {
  @IsBoolean() closed!: boolean;
}

export class LastOrdersDto {
  @IsInt() @Min(0) @Max(240) minutes!: number;
}

export class ListStationsDto {
  @IsOptional() @IsIn(['true', 'false']) all?: string;
}
