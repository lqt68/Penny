import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, HttpException, HttpStatus } from '@nestjs/common';
import type { Prisma, Subscription, Tier, User } from '@prisma/client';
import { BILLING_PERIOD_DAYS, type SubscriptionDto } from '@penny/shared';
import { toPublicUser, toTier } from '../common/mappers';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/payment.provider';
import { PrismaService } from '../prisma/prisma.service';

type SubWithRefs = Subscription & { tier: Tier; creator: User };
const include = { tier: true, creator: true } satisfies Prisma.SubscriptionInclude;

export const periodEndFrom = (from: Date) => new Date(from.getTime() + BILLING_PERIOD_DAYS * 86_400_000);

/** Оформлення, зміна рівня та скасування підписки (вимога 9). */
@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
  ) {}

  toDto(s: SubWithRefs): SubscriptionDto {
    return {
      id: s.id,
      status: s.status,
      cancelAtPeriodEnd: s.cancelAtPeriodEnd,
      currentPeriodEnd: s.currentPeriodEnd.toISOString(),
      createdAt: s.createdAt.toISOString(),
      tier: toTier(s.tier),
      creator: toPublicUser(s.creator),
    };
  }

  async mine(userId: string) {
    const subs = await this.prisma.subscription.findMany({
      where: { subscriberId: userId },
      include,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
    return subs.map((s) => this.toDto(s));
  }

  async findForViewer(viewerId: string, creatorId: string) {
    const s = await this.prisma.subscription.findUnique({
      where: { subscriberId_creatorId: { subscriberId: viewerId, creatorId } },
      include,
    });
    return s ? this.toDto(s) : null;
  }

  /**
   * Оформити підписку або змінити рівень.
   * - нова / закінчена підписка: оплата повної ціни, новий період 30 днів;
   * - підвищення рівня: доплата пропорційно залишку періоду (UPGRADE);
   * - зниження рівня: застосовується одразу, без повернення коштів;
   * - той самий рівень після скасування: відновлення без оплати.
   */
  async subscribe(userId: string, tierId: string) {
    const tier = await this.prisma.tier.findUnique({ where: { id: tierId } });
    if (!tier || tier.archived) throw new NotFoundException('Рівень не знайдено');
    if (tier.creatorId === userId) throw new BadRequestException('Не можна підписатися на себе');

    const now = new Date();
    const existing = await this.prisma.subscription.findUnique({
      where: { subscriberId_creatorId: { subscriberId: userId, creatorId: tier.creatorId } },
      include: { tier: true },
    });
    const isActive = existing && existing.status === 'ACTIVE' && existing.currentPeriodEnd > now;

    if (!isActive) {
      const tx = await this.charge(userId, tier, tier.priceCents, 'CHARGE', `Підписка «${tier.name}»`);
      const sub = await this.prisma.subscription.upsert({
        where: { subscriberId_creatorId: { subscriberId: userId, creatorId: tier.creatorId } },
        create: { subscriberId: userId, creatorId: tier.creatorId, tierId, currentPeriodEnd: periodEndFrom(now) },
        update: { tierId, status: 'ACTIVE', cancelAtPeriodEnd: false, currentPeriodEnd: periodEndFrom(now) },
        include,
      });
      await this.prisma.transaction.update({ where: { id: tx.id }, data: { subscriptionId: sub.id } });
      return this.toDto(sub);
    }

    if (existing.tierId === tierId) {
      if (!existing.cancelAtPeriodEnd) throw new ConflictException('Ви вже підписані на цей рівень');
      return this.toDto(await this.prisma.subscription.update({ where: { id: existing.id }, data: { cancelAtPeriodEnd: false }, include }));
    }

    const diff = tier.priceCents - existing.tier.priceCents;
    if (diff > 0) {
      const remaining = (existing.currentPeriodEnd.getTime() - now.getTime()) / (BILLING_PERIOD_DAYS * 86_400_000);
      const amount = Math.max(1, Math.round(diff * Math.min(1, remaining)));
      const tx = await this.charge(userId, tier, amount, 'UPGRADE', `Підвищення до «${tier.name}»`);
      await this.prisma.transaction.update({ where: { id: tx.id }, data: { subscriptionId: existing.id } });
    }
    return this.toDto(
      await this.prisma.subscription.update({ where: { id: existing.id }, data: { tierId, cancelAtPeriodEnd: false }, include }),
    );
  }

  /** Скасування: доступ зберігається до кінця оплаченого періоду. */
  async cancel(userId: string, subscriptionId: string) {
    const sub = await this.prisma.subscription.findUnique({ where: { id: subscriptionId } });
    if (!sub) throw new NotFoundException('Підписку не знайдено');
    if (sub.subscriberId !== userId) throw new ForbiddenException('Це підписка іншого користувача');
    return this.toDto(await this.prisma.subscription.update({ where: { id: sub.id }, data: { cancelAtPeriodEnd: true }, include }));
  }

  async charge(payerId: string, tier: Tier, amountCents: number, type: 'CHARGE' | 'UPGRADE' | 'RENEWAL', description: string) {
    const result = await this.payments.charge({ payerId, creatorId: tier.creatorId, amountCents, currency: tier.currency, description });
    const tx = await this.prisma.transaction.create({
      data: {
        payerId,
        creatorId: tier.creatorId,
        tierId: tier.id,
        type,
        status: result.status,
        amountCents,
        currency: tier.currency,
        provider: result.provider,
        externalId: result.externalId,
      },
    });
    if (result.status !== 'SUCCEEDED') throw new HttpException(result.failureReason ?? 'Оплата не пройшла', HttpStatus.PAYMENT_REQUIRED);
    return tx;
  }
}
