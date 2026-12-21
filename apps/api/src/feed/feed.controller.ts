import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AccessService } from '../access/access.service';
import { CurrentUser, type AuthUser } from '../common/decorators';
import { PostsService } from '../posts/posts.service';

/** Персоналізована стрічка: лише публікації авторів, яких підтримує користувач (вимога 11). */
@ApiTags('feed')
@ApiBearerAuth()
@Controller('feed')
export class FeedController {
  constructor(
    private readonly posts: PostsService,
    private readonly access: AccessService,
  ) {}

  @Get()
  @ApiQuery({ name: 'cursor', required: false })
  async feed(@CurrentUser() user: AuthUser, @Query('cursor') cursor?: string) {
    const prices = await this.access.viewerTierPrices(user.id);
    if (!prices.size) return { items: [], nextCursor: null };
    return this.posts.page({ authorId: { in: [...prices.keys()] } }, user.id, cursor, prices);
  }
}
