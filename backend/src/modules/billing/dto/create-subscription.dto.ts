import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import type { BillingPeriod } from '../../../generated/prisma/enums';

export class CreateSubscriptionDto {
  @IsString()
  @IsNotEmpty()
  planKey: string;

  @IsIn(['MONTHLY', 'YEARLY'])
  billingPeriod: BillingPeriod;
}
