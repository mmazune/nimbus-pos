import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateOrderDto {
  @IsEnum(['DINE_IN', 'TAKEAWAY'], { message: 'serviceType must be DINE_IN or TAKEAWAY' })
  serviceType!: 'DINE_IN' | 'TAKEAWAY';

  @IsOptional()
  @IsString()
  tableId?: string;

  /**
   * J1 (T14 asked, D12): a table with an open bill takes a new order only when the person says it
   * is a second bill on purpose. Without it the API answers 409 TABLE_HAS_OPEN_ORDER.
   */
  @IsOptional()
  @IsBoolean()
  secondBill?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  metadata?: Record<string, unknown>;

  /** T16A part 4: how many sat down (asked at the first order, never blocking). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  guestCount?: number;

  /** T16A part 7: the takeaway's name and when it should be ready. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  takeawayName?: string;

  @IsOptional()
  @IsDateString()
  readyBy?: string;
}
