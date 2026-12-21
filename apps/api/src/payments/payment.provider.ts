import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface ChargeRequest {
  payerId: string;
  creatorId: string;
  amountCents: number;
  currency: string;
  description: string;
}

export interface ChargeResult {
  status: 'SUCCEEDED' | 'FAILED';
  provider: string;
  externalId: string;
  failureReason?: string;
}

export interface PaymentProvider {
  charge(req: ChargeRequest): Promise<ChargeResult>;
}

/** Імітація платіжної системи: завжди успішно, з ідентифікатором як у справжнього провайдера. */
@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  private readonly logger = new Logger('MockPayments');

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    this.logger.log(`charge ${req.amountCents / 100} ${req.currency}: ${req.description}`);
    return { status: 'SUCCEEDED', provider: 'mock', externalId: `mock_${randomUUID()}` };
  }
}
