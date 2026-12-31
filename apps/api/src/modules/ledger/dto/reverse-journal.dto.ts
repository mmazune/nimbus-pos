import { IsOptional, IsString, Matches } from 'class-validator';

export class ReverseJournalDto {
  @IsOptional()
  @IsString()
  reason?: string;

  /** L1: the day the turning-back is dated (an open day); today in Kampala when left out. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}
