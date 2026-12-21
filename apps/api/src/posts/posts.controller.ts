import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { postSchema, postUpdateSchema, reactionSchema, type PostInput } from './posts.schemas';
import { PostsService } from './posts.service';

@ApiTags('posts')
@ApiBearerAuth()
@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Public()
  @Get('creator/:creatorId')
  @ApiQuery({ name: 'cursor', required: false })
  byCreator(@Param('creatorId') creatorId: string, @CurrentUser() viewer?: AuthUser, @Query('cursor') cursor?: string) {
    return this.posts.byCreator(creatorId, viewer?.id, cursor);
  }

  @Public()
  @Get(':id')
  one(@Param('id') id: string, @CurrentUser() viewer?: AuthUser) {
    return this.posts.one(id, viewer?.id);
  }

  @Post()
  @ApiZodBody(postSchema)
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(postSchema)) body: PostInput) {
    return this.posts.create(user.id, body);
  }

  @Patch(':id')
  @ApiZodBody(postUpdateSchema)
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodPipe(postUpdateSchema)) body: Partial<PostInput>) {
    return this.posts.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.posts.remove(user.id, id);
  }

  /** Поставити або зняти реакцію (toggle). */
  @Post(':id/reactions')
  @ApiZodBody(reactionSchema)
  react(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodPipe(reactionSchema)) body: z.infer<typeof reactionSchema>) {
    return this.posts.toggleReaction(user.id, id, body.type);
  }
}
