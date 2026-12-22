import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  DEFAULT_DESIGN,
  profileDesignSchema,
  type CreatorProfileDto,
  type ExternalLink,
  type MeDto,
  type UpdateProfileInput,
} from '@penny/shared';
import { toPublicUser, toTier } from '../common/mappers';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async me(userId: string): Promise<MeDto> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, include: { category: true } });
    if (!u) throw new NotFoundException('Користувача не знайдено');
    return {
      ...toPublicUser(u),
      email: u.email,
      bio: u.bio,
      coverUrl: u.coverUrl,
      links: u.links as unknown as ExternalLink[],
      isCreator: u.isCreator,
      category: u.category,
    };
  }

  async update(userId: string, input: UpdateProfileInput) {
    const { categorySlug, links, ...rest } = input;
    let categoryId: string | null | undefined;
    if (categorySlug !== undefined) {
      categoryId = categorySlug ? (await this.prisma.category.findUnique({ where: { slug: categorySlug } }))?.id ?? null : null;
    }
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { ...rest, categoryId, links: links as Prisma.InputJsonValue | undefined },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Нікнейм зайнятий');
      throw e;
    }
    return this.me(userId);
  }

  categories() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  /** Публічна сторінка автора з дизайном, рівнями та станом підписки глядача. */
  async creatorProfile(username: string, viewerId?: string): Promise<CreatorProfileDto> {
    const u = await this.prisma.user.findUnique({
      where: { username },
      include: {
        category: true,
        tiers: { where: { archived: false }, orderBy: { priceCents: 'asc' } },
        _count: { select: { posts: true, subscribers: { where: { status: 'ACTIVE' } } } },
        streams: { where: { status: 'LIVE' }, take: 1, select: { id: true, title: true } },
      },
    });
    if (!u) throw new NotFoundException('Автора не знайдено');
    const parsed = profileDesignSchema.safeParse(u.design);
    const viewerSubscription = viewerId ? await this.subscriptions.findForViewer(viewerId, u.id) : null;
    return {
      ...toPublicUser(u),
      bio: u.bio,
      coverUrl: u.coverUrl,
      links: u.links as unknown as ExternalLink[],
      category: u.category,
      design: parsed.success ? parsed.data : DEFAULT_DESIGN,
      tiers: u.tiers.map((t) => toTier(t)),
      subscriberCount: u._count.subscribers,
      postCount: u._count.posts,
      viewerSubscription,
      liveStream: u.streams[0] ?? null,
    };
  }
}
