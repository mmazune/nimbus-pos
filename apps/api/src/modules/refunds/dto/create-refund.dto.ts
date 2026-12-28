import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsMoney } from '../../../common/validation/is-money';

export class CreateRefundDto {
  @IsString()
  paymentId!: string;

  /** J1 (T14 asked): a decimal string ("2500", "2500.50"); a JSON number is still taken. */
  @IsMoney({ min: '0.01', max: '9999999999.99' })
  amount!: string;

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

/** J1 (S16 strict, D19): why money agreed for a guest was never sent. */
export class RefundNotSentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}

/** J1 (RF S16 strict): the network's reference for a mobile-money refund that waits for it. */
export class RecordRefundReferenceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reference!: string;
}
