import type { Media, Tier, User } from '@prisma/client';
import type { MediaDto, PublicUserDto, TierDto } from '@penny/shared';

export const publicUserSelect = { id: true, username: true, displayName: true, avatarUrl: true } as const;

export function toPublicUser(u: Pick<User, 'id' | 'username' | 'displayName' | 'avatarUrl'>): PublicUserDto {
  return { id: u.id, username: u.username, displayName: u.displayName, avatarUrl: u.avatarUrl };
}

export function toTier(t: Tier, subscriberCount?: number): TierDto {
  return {
    id: t.id,
    creatorId: t.creatorId,
    name: t.name,
    description: t.description,
    priceCents: t.priceCents,
    currency: t.currency,
    perks: t.perks,
    position: t.position,
    subscriberCount,
  };
}

export function toTierRef(t: Tier | null) {
  return t ? { id: t.id, name: t.name, priceCents: t.priceCents, currency: t.currency } : null;
}

export function toMedia(m: Media): MediaDto {
  return { id: m.id, url: m.url, kind: m.kind, contentType: m.contentType, size: m.size, status: m.status };
}
