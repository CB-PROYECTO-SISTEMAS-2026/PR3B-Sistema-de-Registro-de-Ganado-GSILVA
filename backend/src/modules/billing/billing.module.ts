import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PaymentProvider } from './payment-provider';
import { PlanAccessService } from './plan-access.service';
import { PlanFeatureGuard } from './plan-feature.guard';
import { StripePaymentProvider } from './stripe-payment.provider';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';

@Module({
  imports: [AuthModule],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, PlanAccessService, PlanFeatureGuard, { provide: PaymentProvider, useClass: StripePaymentProvider }],
  exports: [PlanAccessService, PlanFeatureGuard],
})
export class BillingModule {}
