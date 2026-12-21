import { z } from 'zod';

/**
 * Дизайн профілю автора — це JSON-документ: тема + впорядкований список блоків.
 * Цей самий документ є «власним форматом застосунку» (.penny.json) для експорту/імпорту.
 */

export const DESIGN_FORMAT = 'penny-design' as const;
export const DESIGN_VERSION = 1 as const;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Колір у форматі #RRGGBB');

export const themeSchema = z.object({
  colors: z.object({
    background: color,
    surface: color,
    text: color,
    muted: color,
    accent: color,
  }),
  font: z.enum(['sans', 'serif', 'mono', 'display']),
  radius: z.enum(['none', 'md', 'xl']),
  backgroundImage: z.url().nullable().optional(),
});
export type DesignTheme = z.infer<typeof themeSchema>;

const base = { id: z.string().min(1).max(40), hidden: z.boolean().optional() };

export const heroBlock = z.object({
  ...base,
  type: z.literal('hero'),
  props: z.object({
    title: z.string().max(120).optional(),
    subtitle: z.string().max(240).optional(),
    coverUrl: z.url().nullable().optional(),
    align: z.enum(['left', 'center']).default('center'),
    showAvatar: z.boolean().default(true),
  }),
});

export const aboutBlock = z.object({
  ...base,
  type: z.literal('about'),
  props: z.object({ heading: z.string().max(80).default('Про мене') }),
});

export const textBlock = z.object({
  ...base,
  type: z.literal('text'),
  props: z.object({ heading: z.string().max(80).optional(), body: z.string().max(5000) }),
});

export const linksBlock = z.object({
  ...base,
  type: z.literal('links'),
  props: z.object({ heading: z.string().max(80).default('Посилання'), style: z.enum(['buttons', 'list']).default('buttons') }),
});

export const tiersBlock = z.object({
  ...base,
  type: z.literal('tiers'),
  props: z.object({ heading: z.string().max(80).default('Рівні підтримки') }),
});

export const postsBlock = z.object({
  ...base,
  type: z.literal('posts'),
  props: z.object({ heading: z.string().max(80).default('Публікації'), limit: z.number().int().min(1).max(50).default(10) }),
});

export const galleryBlock = z.object({
  ...base,
  type: z.literal('gallery'),
  props: z.object({
    heading: z.string().max(80).optional(),
    images: z.array(z.object({ url: z.url(), caption: z.string().max(120).optional() })).max(24),
    columns: z.number().int().min(1).max(4).default(3),
  }),
});

/** Таблиця характеристик — напр. для автомобільного креатора (двигун, потужність, 0-100). */
export const specsBlock = z.object({
  ...base,
  type: z.literal('specs'),
  props: z.object({
    heading: z.string().max(80).default('Характеристики'),
    items: z.array(z.object({ label: z.string().max(40), value: z.string().max(80) })).max(30),
  }),
});

export const videoBlock = z.object({
  ...base,
  type: z.literal('video'),
  props: z.object({ heading: z.string().max(80).optional(), url: z.url() }),
});

export const dividerBlock = z.object({
  ...base,
  type: z.literal('divider'),
  props: z.object({ style: z.enum(['line', 'space', 'stripes']).default('line') }),
});

export const designBlockSchema = z.discriminatedUnion('type', [
  heroBlock,
  aboutBlock,
  textBlock,
  linksBlock,
  tiersBlock,
  postsBlock,
  galleryBlock,
  specsBlock,
  videoBlock,
  dividerBlock,
]);
export type DesignBlock = z.infer<typeof designBlockSchema>;
export type DesignBlockType = DesignBlock['type'];

export const profileDesignSchema = z.object({
  version: z.literal(DESIGN_VERSION),
  templateId: z.string().max(40).optional(),
  theme: themeSchema,
  blocks: z.array(designBlockSchema).max(40),
});
export type ProfileDesign = z.infer<typeof profileDesignSchema>;

/** Файл експорту (.penny.json) — обгортка з метаданими навколо дизайну. */
export const designExportSchema = z.object({
  format: z.literal(DESIGN_FORMAT),
  version: z.literal(DESIGN_VERSION),
  exportedAt: z.string(),
  name: z.string().max(80).optional(),
  design: profileDesignSchema,
});
export type DesignExport = z.infer<typeof designExportSchema>;

export const BLOCK_LABELS: Record<DesignBlockType, string> = {
  hero: 'Обкладинка',
  about: 'Про автора',
  text: 'Текст',
  links: 'Посилання',
  tiers: 'Рівні підписки',
  posts: 'Публікації',
  gallery: 'Галерея',
  specs: 'Характеристики',
  video: 'Відео',
  divider: 'Розділювач',
};

export function newBlockId() {
  return Math.random().toString(36).slice(2, 10);
}

/** Блок за замовчуванням для кнопки «Додати блок» у редакторі. */
export function createBlock(type: DesignBlockType): DesignBlock {
  const id = newBlockId();
  switch (type) {
    case 'hero':
      return { id, type, props: { align: 'center', showAvatar: true } };
    case 'about':
      return { id, type, props: { heading: 'Про мене' } };
    case 'text':
      return { id, type, props: { heading: 'Заголовок', body: 'Ваш текст…' } };
    case 'links':
      return { id, type, props: { heading: 'Посилання', style: 'buttons' } };
    case 'tiers':
      return { id, type, props: { heading: 'Рівні підтримки' } };
    case 'posts':
      return { id, type, props: { heading: 'Публікації', limit: 10 } };
    case 'gallery':
      return { id, type, props: { images: [], columns: 3 } };
    case 'specs':
      return { id, type, props: { heading: 'Характеристики', items: [{ label: 'Параметр', value: 'Значення' }] } };
    case 'video':
      return { id, type, props: { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } };
    case 'divider':
      return { id, type, props: { style: 'line' } };
  }
}
