import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { StreamsController } from './streams.controller';
import { StreamsService } from './streams.service';

@Module({ controllers: [StreamsController], providers: [StreamsService, ChatGateway] })
export class StreamsModule {}
