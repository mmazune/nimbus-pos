import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateRefundDto {
  @IsString()
  paymentId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsString()
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsString()
  provider?: string;

  /**
   * T15 (RF S16): the mobile-money send's reference, when the money was sent back from the
   * venue's wallet. Kept on the refund; a mobile-money refund without one is marked as
   * waiting for it (D-S16 in reports/T15_REPORT.md).
   */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  reference?: string;

  @IsOptional()
  metadata?: Record<string, unknown>;
}
