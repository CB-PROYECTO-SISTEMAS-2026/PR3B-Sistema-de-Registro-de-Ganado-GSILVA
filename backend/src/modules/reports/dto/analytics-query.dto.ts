import { IsIn, IsOptional, Matches } from 'class-validator';

export const REPORT_TYPES = ['reproduction', 'production', 'evolution', 'mortality', 'vaccines', 'finance', 'ranking', 'weighting'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export class AnalyticsQueryDto {
  @IsIn(REPORT_TYPES)
  type: ReportType = 'reproduction';

  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}
