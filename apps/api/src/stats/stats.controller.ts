import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { DEFAULT_CURRENCY, type CreatorStatsDto, type TransactionDto } from '@penny/shared';
import { CurrentUser, type AuthUser } from '../common/decorators';
import { toPublicUser } from '../common/mappers';
import { PrismaService } from '../prisma/prisma.service';

/** Історія транзакцій та статистика доходів автора (вимога 10). */
@ApiTags('stats')
@ApiBearerAuth()
@Controller()
export class StatsController {
  constructor(private readonly prisma: PrismaService) {}

  /** role=payer — мої платежі; role=creator — надходження мені як автору. */
  @Get('transactions')
  @ApiQuery({ name: 'role', enum: ['payer', 'creator'], required: false })
  async transactions(@CurrentUser() user: AuthUser, @Query('role') role: 'payer' | 'creator' = 'payer'): Promise<TransactionDto[]> {
    const rows = await this.prisma.transaction.findMany({
      where: role === 'creator' ? { creatorId: user.id } : { payerId: user.id },
      include: { payer: true, creator: true, tier: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map((t) => ({
      id: t.id,
      type: t.type,
      status: t.status,
      amountCents: t.amountCents,
      currency: t.currency,
      createdAt: t.createdAt.toISOString(),
      tierName: t.tier?.name ?? null,
      payer: toPublicUser(t.payer),
      creator: toPublicUser(t.creator),
    }));
  }

  @Get('stats/creator')
  async creatorStats(@CurrentUser() user: AuthUser): Promise<CreatorStatsDto> {
    const [active, total, byMonth, tiers] = await Promise.all([
      this.prisma.subscription.findMany({
        where: { creatorId: user.id, status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } },
        include: { tier: true },
      }),
      this.prisma.transaction.aggregate({ where: { creatorId: user.id, status: 'SUCCEEDED' }, _sum: { amountCents: true } }),
      this.prisma.$queryRaw<{ month: string; amount: bigint }[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS month, SUM("amountCents") AS amount
        FROM "Transaction"
        WHERE "creatorId" = ${user.id} AND status = 'SUCCEEDED' AND "createdAt" > now() - interval '12 months'
        GROUP BY 1 ORDER BY 1`,
      this.prisma.tier.findMany({ where: { creatorId: user.id }, orderBy: { priceCents: 'asc' } }),
    ]);
    const counts = new Map<string, number>();
    for (const s of active) counts.set(s.tierId, (counts.get(s.tierId) ?? 0) + 1);
    return {
      activeSubscribers: active.length,
      monthlyRecurringCents: active.filter((s) => !s.cancelAtPeriodEnd).reduce((sum, s) => sum + s.tier.priceCents, 0),
      totalRevenueCents: total._sum.amountCents ?? 0,
      currency: tiers[0]?.currency ?? DEFAULT_CURRENCY,
      revenueByMonth: byMonth.map((r) => ({ month: r.month, amountCents: Number(r.amount) })),
      subscribersByTier: tiers
        .filter((t) => !t.archived || counts.get(t.id))
        .map((t) => ({ tierId: t.id, tierName: t.name, count: counts.get(t.id) ?? 0 })),
    };
  }
}
