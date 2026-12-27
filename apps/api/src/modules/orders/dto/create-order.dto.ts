import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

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
}
