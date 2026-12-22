import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma, Stream, Tier, User } from '@prisma/client';
import type { ChatMessageDto, StreamDto } from '@penny/shared';
import { AccessToken } from 'livekit-server-sdk';
import { AccessService } from '../access/access.service';
import { toPublicUser, toTierRef } from '../common/mappers';
import { PrismaService } from '../prisma/prisma.service';

type StreamRow = Stream & { creator: User; minTier: Tier | null };
const include = { creator: true, minTier: true } satisfies Prisma.StreamInclude;

/** Прямі трансляції через LiveKit (WebRTC) + доступ за рівнем підписки (вимоги 6, 8). */
@Injectable()
export class StreamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly config: ConfigService,
  ) {}

  async toDto(s: StreamRow, viewerId?: string): Promise<StreamDto> {
    const price = await this.access.viewerTierPrice(viewerId, s.creatorId);
    return {
      id: s.id,
      title: s.title,
      description: s.description,
      status: s.status,
      creator: toPublicUser(s.creator),
      requiredTier: toTierRef(s.minTier),
      locked: !AccessService.canAccess({ viewerId, creatorId: s.creatorId, minTier: s.minTier, viewerTierPrice: price }),
      startedAt: s.startedAt?.toISOString() ?? null,
      endedAt: s.endedAt?.toISOString() ?? null,
    };
  }

  async list(where: Prisma.StreamWhereInput, viewerId?: string) {
    const rows = await this.prisma.stream.findMany({ where, include, orderBy: { createdAt: 'desc' }, take: 50 });
    return Promise.all(rows.map((r) => this.toDto(r, viewerId)));
  }

  async get(id: string) {
    const s = await this.prisma.stream.findUnique({ where: { id }, include });
    if (!s) throw new NotFoundException('Трансляцію не знайдено');
    return s;
  }

  async one(id: string, viewerId?: string) {
    return this.toDto(await this.get(id), viewerId);
  }

  async create(userId: string, data: { title: string; description: string; minTierId: string | null }) {
    if (data.minTierId) {
      const tier = await this.prisma.tier.findUnique({ where: { id: data.minTierId } });
      if (!tier || tier.creatorId !== userId) throw new BadRequestException('Невірний рівень доступу');
    }
    const s = await this.prisma.stream.create({ data: { ...data, creatorId: userId }, include });
    return this.toDto(s, userId);
  }

  async setStatus(userId: string, id: string, status: 'LIVE' | 'ENDED') {
    const s = await this.get(id);
    if (s.creatorId !== userId) throw new ForbiddenException('Це трансляція іншого автора');
    if (s.status === status) return this.toDto(s, userId);
    if (s.status === 'ENDED') throw new BadRequestException('Завершену трансляцію не можна почати знову');
    const updated = await this.prisma.stream.update({
      where: { id },
      data: status === 'LIVE' ? { status, startedAt: new Date() } : { status, endedAt: new Date() },
      include,
    });
    return this.toDto(updated, userId);
  }

  /** Токен LiveKit: автор може публікувати відео, підписники з доступом — лише дивитися. */
  async token(id: string, user: { id: string; username: string }) {
    const s = await this.get(id);
    const dto = await this.toDto(s, user.id);
    if (dto.locked) throw new ForbiddenException('Трансляція доступна лише підписникам відповідного рівня');
    if (s.status === 'ENDED') throw new BadRequestException('Трансляція завершена');
    const isOwner = s.creatorId === user.id;
    const at = new AccessToken(this.config.get('LIVEKIT_API_KEY', 'devkey'), this.config.get('LIVEKIT_API_SECRET', 'secret'), {
      identity: user.id,
      name: user.username,
      ttl: '4h',
    });
    at.addGrant({ room: s.roomName, roomJoin: true, canPublish: isOwner, canSubscribe: true, canPublishData: false });
    return { url: this.config.get('LIVEKIT_URL', 'ws://localhost:7880'), token: await at.toJwt(), canPublish: isOwner };
  }

  /** Причина, чому користувач не може писати в чат (null, якщо може). */
  async chatDenial(streamId: string, userId: string) {
    const dto = await this.one(streamId, userId).catch(() => null);
    if (!dto || dto.locked) return 'Немає доступу до чату';
    return dto.status === 'ENDED' ? 'Трансляцію завершено, чат закрито' : null;
  }

  async messages(streamId: string, viewerId?: string): Promise<ChatMessageDto[]> {
    const dto = await this.one(streamId, viewerId);
    if (dto.locked) return [];
    const rows = await this.prisma.chatMessage.findMany({ where: { streamId }, include: { user: true }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.reverse().map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt.toISOString(), user: toPublicUser(m.user) }));
  }

  async addMessage(streamId: string, userId: string, body: string): Promise<ChatMessageDto> {
    const m = await this.prisma.chatMessage.create({ data: { streamId, userId, body }, include: { user: true } });
    return { id: m.id, body: m.body, createdAt: m.createdAt.toISOString(), user: toPublicUser(m.user) };
  }
}
