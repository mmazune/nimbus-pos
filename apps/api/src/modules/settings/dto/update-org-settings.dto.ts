import {
  IsIn,
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
  Matches,
  IsObject,
  MaxLength,
} from 'class-validator';

/**
 * Partial update for the org settings record.
 * All fields optional — only supplied fields are merged.
 */
export class UpdateOrgSettingsDto {
  /** e.g. "18.00" — Decimal-safe string accepted */
  @IsOptional()
  @IsString()
  vatPercent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  /** e.g. "5000.00" — Decimal-safe string */
  @IsOptional()
  @IsString()
  discountApprovalThreshold?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  reservationHoldMinutes?: number;

  /** Minutes before a request for approval climbs to managers (default 3). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  approvalClimbMinutes?: number;

  /** A till over or short by more than this needs a supervisor's sign-off; e.g. "10000". */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,10}(\.\d{1,2})?$/)
  tillVarianceLimit?: string;

  /** The hour (0–23, Africa/Kampala) a business day ends (default 5). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  businessDayEndsHour?: number;

  /** Sold out from stock for the venue: OFF, WARN (default) or BLOCK. */
  @IsOptional()
  @IsIn(['OFF', 'WARN', 'BLOCK'])
  stockAvailabilityMode?: 'OFF' | 'WARN' | 'BLOCK';

  /** The waiter's cap on an open item's price (above it a supervisor's PIN). */
  @IsOptional()
  @Matches(/^\d{1,10}(\.\d{1,2})?$/)
  openItemCap?: string;

  /** A service charge percentage added to every bill (0 = none). */
  @IsOptional()
  @Matches(/^\d{1,2}(\.\d{1,2})?$/)
  serviceChargePct?: string;

  /** A tip line at payment. */
  @IsOptional()
  @IsBoolean()
  tipsAtPayment?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  receiptFooter?: string;

  /** The venue's header on printed bills and receipts (one line per line). */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  receiptHeader?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  anomalyThresholds?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  platformAccess?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  franchiseWeights?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  showCostToChef?: boolean;

  @IsOptional()
  @IsObject()
  defaults?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  baseCurrencyCode?: string;

  @IsOptional()
  @IsObject()
  taxMatrix?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  rounding?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  bookingPolicies?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  attendance?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  inventoryTolerance?: Record<string, unknown>;
}
