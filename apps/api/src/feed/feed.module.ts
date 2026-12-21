import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module';
import { FeedController } from './feed.controller';

@Module({ imports: [PostsModule], controllers: [FeedController] })
export class FeedModule {}
