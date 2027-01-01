import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class RecipeLineDto {
  @IsString() inventoryItemId!: string;
  @IsNumberString() amount!: string;
  @IsString() @MaxLength(10) unit!: string;
  @IsOptional()
  @IsIn(['AS_BOUGHT', 'CLEANED', 'COOKED', 'ON_THE_PLATE'])
  weightWord?: 'AS_BOUGHT' | 'CLEANED' | 'COOKED' | 'ON_THE_PLATE';
  @IsOptional() @IsNumberString() yieldPercent?: string;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

export class SellHoursDto {
  @IsOptional() @IsArray() @IsInt({ each: true }) days?: number[];
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
}

export class WriteDishDto {
  @IsString() @MaxLength(80) name!: string;
  @IsOptional() @IsString() @MaxLength(40) kitchenName?: string;
  @IsString() categoryId!: string;
  @IsOptional() @IsString() stationId?: string;
  @IsOptional() @IsInt() @Min(1) @Max(240) usualMinutes?: number;
  @IsOptional() @ValidateNested() @Type(() => SellHoursDto) sellHours?: SellHoursDto;
  @IsOptional() @IsString() photoDocumentId?: string;
  @IsOptional() @IsBoolean() isAlcohol?: boolean;
  @IsOptional() @IsIn(['FOOD', 'DRINK']) itemType?: 'FOOD' | 'DRINK';
  @IsOptional() choices?: unknown;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) allergensAdded?: string[];
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipeLineDto)
  recipe?: RecipeLineDto[];
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class RewriteDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => RecipeLineDto) lines!: RecipeLineDto[];
  @IsOptional() @IsIn(['FROM_NOW_ON', 'CORRECTION']) kind?: 'FROM_NOW_ON' | 'CORRECTION';
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class YesNoDto {
  @IsBoolean() yes!: boolean;
  @IsOptional() @IsString() @MaxLength(300) why?: string;
}

export class WeighPartDto {
  @IsString() inventoryItemId!: string;
  @IsNumber() @Min(0) grams!: number;
}

export class WeighDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => WeighPartDto) parts!: WeighPartDto[];
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class PriceDto {
  @IsNumberString() amount!: string;
  @IsOptional() @IsString() @MaxLength(40) channel?: string;
  @IsOptional() @IsString() servingId?: string;
  @IsOptional() @IsString() optionId?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) fromDay?: string;
  @IsOptional() @IsBoolean() tonight?: boolean;
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class RestDto {
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) untilDay?: string;
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class WordsDto {
  @IsOptional() @IsString() @MaxLength(300) words?: string;
}

export class AllergyDto {
  @IsString() @MaxLength(40) allergen!: string;
  @IsOptional() @IsBoolean() remove?: boolean;
}
