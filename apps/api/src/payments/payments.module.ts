import { Global, Module } from '@nestjs/common';
import { MockPaymentProvider, PAYMENT_PROVIDER } from './payment.provider';

/**
 * Платежі імітуються. Щоб підключити Stripe (test mode), достатньо написати
 * StripePaymentProvider з тим самим інтерфейсом і підмінити useClass тут.
 */
@Global()
@Module({
  providers: [{ provide: PAYMENT_PROVIDER, useClass: MockPaymentProvider }],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentsModule {}
