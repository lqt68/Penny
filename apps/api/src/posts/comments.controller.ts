import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { CommentDto } from '@penny/shared';
import type { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { toPublicUser } from '../common/mappers';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';
import { commentSchema } from './posts.schemas';
import { PostsService } from './posts.service';

@ApiTags('comments')
@ApiBearerAuth()
@Controller()
export class CommentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostsService,
  ) {}

  @Public()
  @Get('posts/:id/comments')
  async list(@Param('id') postId: string, @CurrentUser() viewer?: AuthUser): Promise<CommentDto[]> {
    const post = await this.posts.one(postId, viewer?.id);
    if (post.locked) return [];
    const rows = await this.prisma.comment.findMany({ where: { postId }, include: { author: true }, orderBy: { createdAt: 'asc' }, take: 200 });
    return rows.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt.toISOString(), author: toPublicUser(c.author) }));
  }

  @Post('posts/:id/comments')
  @ApiZodBody(commentSchema)
  async create(@CurrentUser() user: AuthUser, @Param('id') postId: string, @Body(new ZodPipe(commentSchema)) body: z.infer<typeof commentSchema>): Promise<CommentDto> {
    await this.posts.assertAccessible(postId, user.id);
    const c = await this.prisma.comment.create({ data: { postId, authorId: user.id, body: body.body }, include: { author: true } });
    return { id: c.id, body: c.body, createdAt: c.createdAt.toISOString(), author: toPublicUser(c.author) };
  }

  /** Видалити може автор коментаря або автор публікації. */
  @Delete('comments/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const c = await this.prisma.comment.findUnique({ where: { id }, include: { post: true } });
    if (!c) throw new NotFoundException('Коментар не знайдено');
    if (c.authorId !== user.id && c.post.authorId !== user.id) throw new ForbiddenException('Видалити можна лише власний коментар');
    await this.prisma.comment.delete({ where: { id } });
  }
}
