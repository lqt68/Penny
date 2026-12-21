import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { toTier } from '../common/mappers';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';

const tierSchema = z.object({
  name: z.string().min(1).max(60),
  description: z.string().max(1000).default(''),
  priceCents: z.number().int().min(100, 'Мінімум 1 грн').max(10_000_00),
  perks: z.array(z.string().min(1).max(120)).max(20).default([]),
  position: z.number().int().min(0).default(0),
});
type TierInput = z.infer<typeof tierSchema>;
const tierUpdateSchema = tierSchema.partial();

/** Багаторівнева система підписок (вимога 7). */
@ApiTags('tiers')
@ApiBearerAuth()
@Controller('tiers')
export class TiersController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('creator/:creatorId')
  async list(@Param('creatorId') creatorId: string) {
    const tiers = await this.prisma.tier.findMany({ where: { creatorId, archived: false }, orderBy: { priceCents: 'asc' } });
    return tiers.map((t) => toTier(t));
  }

  /** Рівні поточного автора з кількістю підписників. */
  @Get('mine')
  async mine(@CurrentUser() user: AuthUser) {
    const tiers = await this.prisma.tier.findMany({
      where: { creatorId: user.id, archived: false },
      orderBy: { priceCents: 'asc' },
      include: { _count: { select: { subscriptions: { where: { status: 'ACTIVE' } } } } },
    });
    return tiers.map((t) => toTier(t, t._count.subscriptions));
  }

  @Post()
  @ApiZodBody(tierSchema)
  async create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(tierSchema)) body: TierInput) {
    // Створення першого рівня автоматично робить користувача автором (вимога 2)
    await this.prisma.user.update({ where: { id: user.id }, data: { isCreator: true } });
    return toTier(await this.prisma.tier.create({ data: { ...body, creatorId: user.id } }));
  }

  @Patch(':id')
  @ApiZodBody(tierUpdateSchema)
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(new ZodPipe(tierUpdateSchema)) body: Partial<TierInput>) {
    await this.own(user.id, id);
    return toTier(await this.prisma.tier.update({ where: { id }, data: body }));
  }

  /** Рівень з підписниками архівується, а не видаляється, щоб не ламати історію платежів. */
  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.own(user.id, id);
    const active = await this.prisma.subscription.count({ where: { tierId: id, status: 'ACTIVE' } });
    const txs = await this.prisma.transaction.count({ where: { tierId: id } });
    if (active || txs) await this.prisma.tier.update({ where: { id }, data: { archived: true } });
    else await this.prisma.tier.delete({ where: { id } });
    return { archived: Boolean(active || txs) };
  }

  private async own(userId: string, id: string) {
    const tier = await this.prisma.tier.findUnique({ where: { id } });
    if (!tier) throw new NotFoundException('Рівень не знайдено');
    if (tier.creatorId !== userId) throw new ForbiddenException();
    return tier;
  }
}
