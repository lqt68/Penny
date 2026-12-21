export const REACTION_TYPES = ['LIKE', 'HEART', 'FIRE', 'CLAP'] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export const REACTION_EMOJI: Record<ReactionType, string> = {
  LIKE: '👍',
  HEART: '❤️',
  FIRE: '🔥',
  CLAP: '👏',
};

/** Тривалість одного розрахункового періоду підписки (імітація місячної оплати). */
export const BILLING_PERIOD_DAYS = 30;

export const DEFAULT_CURRENCY = 'UAH';

export const MAX_UPLOAD_BYTES = {
  IMAGE: 15 * 1024 * 1024,
  VIDEO: 500 * 1024 * 1024,
} as const;

export const ALLOWED_MIME = {
  IMAGE: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  VIDEO: ['video/mp4', 'video/webm', 'video/quicktime'],
} as const;

export function formatMoney(cents: number, currency = DEFAULT_CURRENCY) {
  return new Intl.NumberFormat('uk-UA', { style: 'currency', currency }).format(cents / 100);
}
