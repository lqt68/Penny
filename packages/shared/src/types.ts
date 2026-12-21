/** Типи відповідей API, спільні для фронтенду і бекенду. */
import type { ExternalLink } from './auth';
import type { ProfileDesign } from './design/schema';
import type { ReactionType } from './constants';

export interface CategoryDto { id: string; slug: string; name: string }

export interface PublicUserDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface MeDto extends PublicUserDto {
  email: string;
  bio: string;
  coverUrl: string | null;
  links: ExternalLink[];
  isCreator: boolean;
  category: CategoryDto | null;
}

export interface TierDto {
  id: string;
  creatorId: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  perks: string[];
  position: number;
  subscriberCount?: number;
}

export interface CreatorProfileDto extends PublicUserDto {
  bio: string;
  coverUrl: string | null;
  links: ExternalLink[];
  category: CategoryDto | null;
  design: ProfileDesign;
  tiers: TierDto[];
  subscriberCount: number;
  postCount: number;
  /** Поточна підписка глядача на цього автора (якщо є). */
  viewerSubscription: SubscriptionDto | null;
  liveStream: { id: string; title: string } | null;
}

export type SubscriptionStatus = 'ACTIVE' | 'CANCELED' | 'EXPIRED';

export interface SubscriptionDto {
  id: string;
  status: SubscriptionStatus;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string;
  createdAt: string;
  tier: TierDto;
  creator: PublicUserDto;
}

export interface TransactionDto {
  id: string;
  type: 'CHARGE' | 'UPGRADE' | 'RENEWAL' | 'REFUND';
  status: 'SUCCEEDED' | 'FAILED';
  amountCents: number;
  currency: string;
  createdAt: string;
  tierName: string | null;
  payer: PublicUserDto;
  creator: PublicUserDto;
}

export interface MediaDto {
  id: string;
  url: string;
  kind: 'IMAGE' | 'VIDEO';
  contentType: string;
  size: number;
  status: 'PENDING' | 'READY';
}

export interface PostDto {
  id: string;
  title: string;
  excerpt: string;
  /** TipTap JSON; null, якщо контент закритий paywall'ом. */
  content: unknown | null;
  locked: boolean;
  requiredTier: Pick<TierDto, 'id' | 'name' | 'priceCents' | 'currency'> | null;
  author: PublicUserDto;
  media: MediaDto[];
  publishedAt: string;
  updatedAt: string;
  commentCount: number;
  reactions: Partial<Record<ReactionType, number>>;
  myReactions: ReactionType[];
}

export interface CommentDto {
  id: string;
  body: string;
  createdAt: string;
  author: PublicUserDto;
}

export interface StreamDto {
  id: string;
  title: string;
  description: string;
  status: 'SCHEDULED' | 'LIVE' | 'ENDED';
  creator: PublicUserDto;
  requiredTier: Pick<TierDto, 'id' | 'name' | 'priceCents' | 'currency'> | null;
  locked: boolean;
  startedAt: string | null;
  endedAt: string | null;
}

export interface ChatMessageDto {
  id: string;
  body: string;
  createdAt: string;
  user: PublicUserDto;
}

export interface CreatorStatsDto {
  activeSubscribers: number;
  monthlyRecurringCents: number;
  totalRevenueCents: number;
  currency: string;
  revenueByMonth: { month: string; amountCents: number }[];
  subscribersByTier: { tierId: string; tierName: string; count: number }[];
}

export interface Paginated<T> { items: T[]; nextCursor: string | null }
