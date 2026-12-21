import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { periodEndFrom, SubscriptionsService } from './subscriptions.service';

/** Регулярні платежі: щогодини продовжує підписки, у яких закінчився період. */
@Injectable()
export class RenewalService {
  private readonly logger = new Logger(RenewalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subs: SubscriptionsService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async renewDue() {
    const due = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', currentPeriodEnd: { lte: new Date() } },
      include: { tier: true },
      take: 500,
    });
    for (const s of due) {
      if (s.cancelAtPeriodEnd || s.tier.archived) {
        await this.prisma.subscription.update({ where: { id: s.id }, data: { status: 'CANCELED' } });
        continue;
      }
      try {
        const tx = await this.subs.charge(s.subscriberId, s.tier, s.tier.priceCents, 'RENEWAL', `Продовження «${s.tier.name}»`);
        await this.prisma.$transaction([
          this.prisma.transaction.update({ where: { id: tx.id }, data: { subscriptionId: s.id } }),
          this.prisma.subscription.update({ where: { id: s.id }, data: { currentPeriodEnd: periodEndFrom(s.currentPeriodEnd) } }),
        ]);
      } catch (e) {
        this.logger.warn(`Не вдалося продовжити ${s.id}: ${(e as Error).message}`);
        await this.prisma.subscription.update({ where: { id: s.id }, data: { status: 'EXPIRED' } });
      }
    }
    if (due.length) this.logger.log(`Оброблено підписок: ${due.length}`);
  }
}
