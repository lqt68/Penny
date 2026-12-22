import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Media, Post, Prisma, ReactionType, Tier, User } from '@prisma/client';
import type { Paginated, PostDto } from '@penny/shared';
import { AccessService } from '../access/access.service';
import { toMedia, toPublicUser, toTierRef } from '../common/mappers';
import { PrismaService } from '../prisma/prisma.service';
import type { PostInput } from './posts.schemas';

type PostRow = Post & { author: User; minTier: Tier | null; media: Media[]; _count: { comments: number } };
const include = {
  author: true,
  minTier: true,
  media: { where: { status: 'READY' }, orderBy: { createdAt: 'asc' } },
  _count: { select: { comments: true } },
} satisfies Prisma.PostInclude;

const PAGE = 20;

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Перетворює записи на DTO з урахуванням paywall (вимоги 8, 12): закритий контент не віддається клієнту. */
  async hydrate(posts: PostRow[], viewerId?: string, prices?: Map<string, number>): Promise<PostDto[]> {
    if (!posts.length) return [];
    const priceMap = prices ?? (await this.access.viewerTierPrices(viewerId));
    const ids = posts.map((p) => p.id);
    const [counts, mine] = await Promise.all([
      this.prisma.reaction.groupBy({ by: ['postId', 'type'], where: { postId: { in: ids } }, _count: true }),
      viewerId ? this.prisma.reaction.findMany({ where: { postId: { in: ids }, userId: viewerId } }) : Promise.resolve([]),
    ]);
    return posts.map((p) => {
      const canAccess = AccessService.canAccess({
        viewerId,
        creatorId: p.authorId,
        minTier: p.minTier,
        viewerTierPrice: priceMap.get(p.authorId),
      });
      const reactions: Partial<Record<ReactionType, number>> = {};
      for (const c of counts) if (c.postId === p.id) reactions[c.type] = c._count;
      return {
        id: p.id,
        title: p.title,
        excerpt: p.excerpt,
        content: canAccess ? p.content : null,
        locked: !canAccess,
        requiredTier: toTierRef(p.minTier),
        author: toPublicUser(p.author),
        // медіа закритого посту теж приховуємо (лише кількість через excerpt)
        media: canAccess ? p.media.map(toMedia) : [],
        publishedAt: p.publishedAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        commentCount: p._count.comments,
        reactions,
        myReactions: mine.filter((r) => r.postId === p.id).map((r) => r.type),
      };
    });
  }

  async page(where: Prisma.PostWhereInput, viewerId: string | undefined, cursor?: string, prices?: Map<string, number>): Promise<Paginated<PostDto>> {
    const rows = await this.prisma.post.findMany({
      where,
      include,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > PAGE;
    const items = await this.hydrate(rows.slice(0, PAGE), viewerId, prices);
    return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
  }

  byCreator(creatorId: string, viewerId?: string, cursor?: string) {
    return this.page({ authorId: creatorId }, viewerId, cursor);
  }

  async one(id: string, viewerId?: string) {
    const p = await this.prisma.post.findUnique({ where: { id }, include });
    if (!p) throw new NotFoundException('Публікацію не знайдено');
    return (await this.hydrate([p], viewerId))[0];
  }

  /** Перевірка доступу для коментарів/реакцій (вимога 13: лише до доступних публікацій). */
  async assertAccessible(postId: string, viewerId: string) {
    const post = await this.one(postId, viewerId);
    if (post.locked) throw new ForbiddenException('Публікація доступна лише підписникам відповідного рівня');
    return post;
  }

  async create(userId: string, input: PostInput) {
    await this.validateTier(userId, input.minTierId);
    const { mediaIds, ...data } = input;
    const post = await this.prisma.post.create({ data: { ...data, content: data.content as Prisma.InputJsonValue, authorId: userId } });
    await this.attachMedia(userId, post.id, mediaIds);
    await this.prisma.user.update({ where: { id: userId }, data: { isCreator: true } });
    return this.one(post.id, userId);
  }

  async update(userId: string, id: string, input: Partial<PostInput>) {
    await this.own(userId, id);
    if (input.minTierId !== undefined) await this.validateTier(userId, input.minTierId);
    const { mediaIds, content, ...data } = input;
    await this.prisma.post.update({
      where: { id },
      data: { ...data, ...(content ? { content: content as Prisma.InputJsonValue } : {}) },
    });
    if (mediaIds) {
      await this.prisma.media.updateMany({ where: { postId: id, id: { notIn: mediaIds } }, data: { postId: null } });
      await this.attachMedia(userId, id, mediaIds);
    }
    return this.one(id, userId);
  }

  async remove(userId: string, id: string) {
    await this.own(userId, id);
    await this.prisma.post.delete({ where: { id } });
  }

  async toggleReaction(userId: string, postId: string, type: ReactionType) {
    await this.assertAccessible(postId, userId);
    const key = { postId_userId_type: { postId, userId, type } };
    const existing = await this.prisma.reaction.findUnique({ where: key });
    if (existing) await this.prisma.reaction.delete({ where: key });
    else await this.prisma.reaction.create({ data: { postId, userId, type } });
    return this.one(postId, userId);
  }

  private async attachMedia(userId: string, postId: string, mediaIds: string[]) {
    if (mediaIds.length) await this.prisma.media.updateMany({ where: { id: { in: mediaIds }, ownerId: userId }, data: { postId } });
  }

  private async validateTier(userId: string, tierId: string | null | undefined) {
    if (!tierId) return;
    const tier = await this.prisma.tier.findUnique({ where: { id: tierId } });
    if (!tier || tier.creatorId !== userId) throw new BadRequestException('Невірний рівень доступу');
  }

  private async own(userId: string, id: string) {
    const p = await this.prisma.post.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Публікацію не знайдено');
    if (p.authorId !== userId) throw new ForbiddenException('Це публікація іншого автора');
    return p;
  }
}
