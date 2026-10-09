import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PaymentProvider } from './payment-provider';
import { StripePaymentProvider } from './stripe-payment.provider';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';

@Module({
  imports: [AuthModule],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, { provide: PaymentProvider, useClass: StripePaymentProvider }],
  exports: [SubscriptionService],
})
export class BillingModule {}
