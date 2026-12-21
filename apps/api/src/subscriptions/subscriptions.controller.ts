import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser, type AuthUser } from '../common/decorators';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { SubscriptionsService } from './subscriptions.service';

const subscribeSchema = z.object({ tierId: z.string().min(1) });

@ApiTags('subscriptions')
@ApiBearerAuth()
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subs: SubscriptionsService) {}

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.subs.mine(user.id);
  }

  /** Оформити підписку або змінити рівень. */
  @Post()
  @ApiZodBody(subscribeSchema)
  subscribe(@CurrentUser() user: AuthUser, @Body(new ZodPipe(subscribeSchema)) body: z.infer<typeof subscribeSchema>) {
    return this.subs.subscribe(user.id, body.tierId);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.subs.cancel(user.id, id);
  }
}
