import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { StreamsService } from './streams.service';

const streamSchema = z.object({
  title: z.string().min(1).max(140),
  description: z.string().max(2000).default(''),
  minTierId: z.string().nullable().default(null),
});

@ApiTags('streams')
@ApiBearerAuth()
@Controller('streams')
export class StreamsController {
  constructor(private readonly streams: StreamsService) {}

  @Public()
  @Get('live')
  live(@CurrentUser() viewer?: AuthUser) {
    return this.streams.list({ status: 'LIVE' }, viewer?.id);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.streams.list({ creatorId: user.id }, user.id);
  }

  @Public()
  @Get('creator/:creatorId')
  byCreator(@Param('creatorId') creatorId: string, @CurrentUser() viewer?: AuthUser) {
    return this.streams.list({ creatorId, status: { not: 'ENDED' } }, viewer?.id);
  }

  @Public()
  @Get(':id')
  one(@Param('id') id: string, @CurrentUser() viewer?: AuthUser) {
    return this.streams.one(id, viewer?.id);
  }

  @Public()
  @Get(':id/messages')
  messages(@Param('id') id: string, @CurrentUser() viewer?: AuthUser) {
    return this.streams.messages(id, viewer?.id);
  }

  @Post()
  @ApiZodBody(streamSchema)
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(streamSchema)) body: z.infer<typeof streamSchema>) {
    return this.streams.create(user.id, body);
  }

  @Post(':id/start')
  start(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.streams.setStatus(user.id, id, 'LIVE');
  }

  @Post(':id/end')
  end(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.streams.setStatus(user.id, id, 'ENDED');
  }

  /** Токен для підключення до кімнати LiveKit. */
  @Post(':id/token')
  token(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.streams.token(id, user);
  }
}
