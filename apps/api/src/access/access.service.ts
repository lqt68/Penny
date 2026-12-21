import { Injectable } from '@nestjs/common';
import type { Tier } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Правила доступу до контенту (вимоги 8, 12).
 * Рівні впорядковані за ціною: підписка на дорожчий рівень відкриває все з дешевших.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ціна рівня, на який глядач зараз активно підписаний у автора (null — немає підписки). */
  async viewerTierPrice(viewerId: string | undefined, creatorId: string): Promise<number | null> {
    if (!viewerId) return null;
    const sub = await this.prisma.subscription.findUnique({
      where: { subscriberId_creatorId: { subscriberId: viewerId, creatorId } },
      include: { tier: true },
    });
    if (!sub || sub.status !== 'ACTIVE' || sub.currentPeriodEnd < new Date()) return null;
    return sub.tier.priceCents;
  }

  /** Мапа creatorId -> ціна активного рівня глядача (для стрічки з багатьох авторів). */
  async viewerTierPrices(viewerId: string | undefined): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!viewerId) return map;
    const subs = await this.prisma.subscription.findMany({
      where: { subscriberId: viewerId, status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } },
      include: { tier: true },
    });
    for (const s of subs) map.set(s.creatorId, s.tier.priceCents);
    return map;
  }

  static canAccess(opts: { viewerId?: string; creatorId: string; minTier: Tier | null; viewerTierPrice: number | null | undefined }) {
    if (!opts.minTier) return true;
    if (opts.viewerId && opts.viewerId === opts.creatorId) return true;
    return opts.viewerTierPrice != null && opts.viewerTierPrice >= opts.minTier.priceCents;
  }
}
