import {
  IsISO8601,
  IsBoolean,
  Max,
  IsString,
  IsOptional,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';

export class AddOrderItemDto {
  @IsString()
  menuItemId!: string;

  @IsOptional()
  @IsString()
  menuItemServingId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  metadata?: Record<string, unknown>;

  // Which guest at the table the line is for (split by guest)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  guest?: number;

  // Held lines wait for Fire; allergy and takeaway go to the ticket
  @IsOptional()
  @IsBoolean()
  hold?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  allergy?: string;

  @IsOptional()
  @IsBoolean()
  takeaway?: boolean;

  /**
   * When the line was taken on the device (ISO time). A line held on a phone while
   * the connection was down and sent later keeps its own time. At most 12 hours back; never
   * ahead of the server by more than a minute. Omit it and the line is timed on arrival.
   */
  @IsOptional()
  @IsISO8601()
  takenAt?: string;
}
