import type { ProfileDesign } from './schema';

export interface DesignTemplate {
  id: string;
  name: string;
  description: string;
  design: ProfileDesign;
}

const standardBlocks = (): ProfileDesign['blocks'] => [
  { id: 'hero', type: 'hero', props: { align: 'center', showAvatar: true } },
  { id: 'about', type: 'about', props: { heading: 'Про мене' } },
  { id: 'links', type: 'links', props: { heading: 'Посилання', style: 'buttons' } },
  { id: 'tiers', type: 'tiers', props: { heading: 'Рівні підтримки' } },
  { id: 'posts', type: 'posts', props: { heading: 'Публікації', limit: 10 } },
];

export const DESIGN_TEMPLATES: DesignTemplate[] = [
  {
    id: 'classic',
    name: 'Класичний',
    description: 'Світлий універсальний шаблон',
    design: {
      version: 1,
      templateId: 'classic',
      theme: {
        colors: { background: '#f8fafc', surface: '#ffffff', text: '#0f172a', muted: '#64748b', accent: '#f97316' },
        font: 'sans',
        radius: 'xl',
      },
      blocks: standardBlocks(),
    },
  },
  {
    id: 'garage',
    name: 'Гараж (автомобільний)',
    description: 'Темний шаблон для автокреаторів: характеристики авто, галерея проєктів',
    design: {
      version: 1,
      templateId: 'garage',
      theme: {
        colors: { background: '#0b0b0d', surface: '#17171c', text: '#f4f4f5', muted: '#a1a1aa', accent: '#ef4444' },
        font: 'display',
        radius: 'none',
      },
      blocks: [
        { id: 'hero', type: 'hero', props: { title: 'Мій гараж', subtitle: 'Проєкти, тюнінг і тест-драйви', align: 'left', showAvatar: true } },
        { id: 'div1', type: 'divider', props: { style: 'stripes' } },
        {
          id: 'specs',
          type: 'specs',
          props: {
            heading: 'Поточний проєкт',
            items: [
              { label: 'Авто', value: 'Nissan Silvia S15' },
              { label: 'Двигун', value: 'SR20DET' },
              { label: 'Потужність', value: '320 к.с.' },
              { label: '0–100 км/год', value: '5.1 с' },
            ],
          },
        },
        { id: 'gallery', type: 'gallery', props: { heading: 'Галерея', images: [], columns: 3 } },
        { id: 'about', type: 'about', props: { heading: 'Про гараж' } },
        { id: 'tiers', type: 'tiers', props: { heading: 'Стань частиною команди' } },
        { id: 'posts', type: 'posts', props: { heading: 'Журнал збірки', limit: 10 } },
        { id: 'links', type: 'links', props: { heading: 'Соцмережі', style: 'list' } },
      ],
    },
  },
  {
    id: 'gamer',
    name: 'Геймер',
    description: 'Неонова тема для стрімерів та геймерів',
    design: {
      version: 1,
      templateId: 'gamer',
      theme: {
        colors: { background: '#0d0221', surface: '#1a0b3b', text: '#ede9fe', muted: '#a78bfa', accent: '#22d3ee' },
        font: 'mono',
        radius: 'md',
      },
      blocks: standardBlocks(),
    },
  },
  {
    id: 'artist',
    name: 'Художник',
    description: 'Теплий шаблон з акцентом на галерею робіт',
    design: {
      version: 1,
      templateId: 'artist',
      theme: {
        colors: { background: '#fdf6ec', surface: '#fffbf5', text: '#3b2f2f', muted: '#8b7355', accent: '#b45309' },
        font: 'serif',
        radius: 'md',
      },
      blocks: [
        { id: 'hero', type: 'hero', props: { align: 'center', showAvatar: true } },
        { id: 'gallery', type: 'gallery', props: { heading: 'Роботи', images: [], columns: 3 } },
        { id: 'about', type: 'about', props: { heading: 'Про мене' } },
        { id: 'tiers', type: 'tiers', props: { heading: 'Підтримати' } },
        { id: 'posts', type: 'posts', props: { heading: 'Нове', limit: 10 } },
      ],
    },
  },
];

export const DEFAULT_DESIGN: ProfileDesign = DESIGN_TEMPLATES[0].design;

export function getTemplate(id: string) {
  return DESIGN_TEMPLATES.find((t) => t.id === id);
}
