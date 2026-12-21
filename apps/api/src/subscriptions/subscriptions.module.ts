import { Module } from '@nestjs/common';
import { RenewalService } from './renewal.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, RenewalService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
