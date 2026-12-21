/* Початкові дані: категорії + демо-автор з рівнями, публікаціями та дизайном «Гараж». */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { getTemplate } from '@penny/shared';

const prisma = new PrismaClient();

const categories = [
  ['auto', 'Автомобілі'],
  ['gaming', 'Ігри'],
  ['art', 'Мистецтво'],
  ['music', 'Музика'],
  ['education', 'Освіта'],
  ['tech', 'Технології'],
  ['podcasts', 'Подкасти'],
  ['video', 'Відео'],
] as const;

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

async function main() {
  for (const [slug, name] of categories) {
    await prisma.category.upsert({ where: { slug }, update: { name }, create: { slug, name } });
  }

  const auto = await prisma.category.findUniqueOrThrow({ where: { slug: 'auto' } });
  const passwordHash = await bcrypt.hash('Password123', 10);

  const creator = await prisma.user.upsert({
    where: { email: 'creator@penny.local' },
    update: {},
    create: {
      email: 'creator@penny.local',
      username: 'garage_ua',
      displayName: 'Garage UA',
      passwordHash,
      isCreator: true,
      bio: 'Будую дрифт-кар у гаражі та розповідаю про кожен крок.',
      categoryId: auto.id,
      links: [{ label: 'YouTube', url: 'https://youtube.com' }, { label: 'Instagram', url: 'https://instagram.com' }],
      design: getTemplate('garage')!.design,
    },
  });

  await prisma.user.upsert({
    where: { email: 'fan@penny.local' },
    update: {},
    create: { email: 'fan@penny.local', username: 'fan', displayName: 'Фанат', passwordHash },
  });

  if ((await prisma.tier.count({ where: { creatorId: creator.id } })) === 0) {
    const [basic, pro] = await Promise.all([
      prisma.tier.create({
        data: { creatorId: creator.id, name: 'Механік', priceCents: 5000, perks: ['Доступ до журналу збірки', 'Ім’я в титрах'], position: 0 },
      }),
      prisma.tier.create({
        data: { creatorId: creator.id, name: 'Пілот', priceCents: 15000, perks: ['Все з «Механік»', 'Закриті трансляції', 'Голосування за наступний проєкт'], position: 1 },
      }),
    ]);
    await prisma.post.createMany({
      data: [
        { authorId: creator.id, title: 'Ласкаво просимо до гаража!', excerpt: 'Публічний пост для всіх', content: doc('Це відкрита публікація — її бачать усі.') },
        { authorId: creator.id, title: 'Розбираємо двигун SR20', excerpt: 'Пост для рівня «Механік»', content: doc('Детальний розбір двигуна…'), minTierId: basic.id },
        { authorId: creator.id, title: 'Налаштування турбіни: мої карти', excerpt: 'Ексклюзив для «Пілот»', content: doc('Файли прошивки та налаштування…'), minTierId: pro.id },
      ],
    });
  }

  console.log('Seed done. Логін: creator@penny.local / fan@penny.local, пароль Password123');
}

main().finally(() => prisma.$disconnect());
