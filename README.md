# Penny

Платформа підтримки авторів контенту за моделлю підписок (дипломний проєкт).
Автори публікують контент і проводять трансляції, підписники підтримують їх регулярними (імітованими) платежами за рівнями.

## Стек

| Шар | Технології |
| --- | --- |
| Фронтенд | React 19 + Vite (SPA), TypeScript, Tailwind CSS 4, TanStack Query, React Router, TipTap (WYSIWYG), dnd-kit, sonner |
| Бекенд | NestJS 11, TypeScript, Prisma 6, PostgreSQL 16 (pg_trgm для пошуку), Socket.IO (чат), JWT + refresh-cookie |
| Медіа | S3-сумісне сховище (MinIO локально), прямі завантаження за presigned URL з прогресом |
| Стрімінг | LiveKit (WebRTC) |
| Платежі | Імітація через `PaymentProvider` (легко замінити на Stripe test mode) |
| Спільне | `@penny/shared`: Zod-схеми валідації, типи API, схема дизайну профілю та шаблони |

## Структура

```
apps/
  api/        NestJS REST API + WebSocket-чат, Prisma-схема і seed
  web/        React SPA
packages/
  shared/     Спільні Zod-схеми і типи (бекенд і фронтенд валідують однаково)
docker-compose.yml   Postgres, MinIO (збірка pgsty/minio), Mailpit, LiveKit
```

## Запуск локально

Потрібно: Node.js 22, pnpm 10 (`npm i -g pnpm`), Docker Desktop.

```bash
pnpm install
docker compose up -d                  # БД, сховище, пошта, стрімінг
cp apps/api/.env.example apps/api/.env
pnpm db:migrate                       # створює таблиці
pnpm db:seed                          # категорії + демо-дані
pnpm dev                              # API :4000 + SPA :5173
```

Відкрийте http://localhost:5173.

**Демо-акаунти** (пароль `Password123`):
- `creator@penny.local` — автор «Garage UA» з дизайном «Гараж», двома рівнями й публікаціями;
- `fan@penny.local` — підписник.

**Корисні адреси**
- Swagger UI: http://localhost:4000/api/docs
- Пошта (листи відновлення пароля): http://localhost:8025
- Консоль MinIO: http://localhost:9001 (penny / pennysecret). Бакет `penny-media` API створює сам під час старту.
- Prisma Studio: `pnpm db:studio`

### Postman

Імпортуйте `http://localhost:4000/api/docs-json` (Import → Link): Postman створить колекцію з усіма ендпоінтами.
Для захищених запитів: виконайте `POST /api/auth/login`, скопіюйте `accessToken` і вкажіть його як Bearer Token на рівні колекції.

## Відповідність функціональним вимогам

| # | Вимога | Де реалізовано |
| --- | --- | --- |
| 1 | Реєстрація, авторизація, відновлення через email | `api/src/auth` (bcrypt, JWT 15 хв + refresh у httpOnly cookie з ротацією, токени скидання пароля), сторінки `pages/auth` |
| 2 | Єдиний акаунт автор/підписник | одна модель `User` з прапорцем `isCreator`; Студія доступна кожному |
| 3 | Профіль: аватар, біо, посилання | `PATCH /users/me`, `pages/SettingsPage.tsx` |
| 4 | Публікації з WYSIWYG | `api/src/posts`, `components/RichText.tsx` (TipTap, JSON-документ) |
| 5 | Завантаження медіа з прогресом | `api/src/media` (presigned PUT), `lib/upload.ts` + `MediaUploader.tsx` |
| 6 | Трансляції з чатом | `api/src/streams` (токени LiveKit, Socket.IO gateway `/chat`), `pages/LivePage.tsx` |
| 7 | Рівні підписки | `api/src/tiers`, `pages/studio/StudioTiersPage.tsx` |
| 8 | Обмеження доступу за рівнем | `api/src/access/access.service.ts` (ієрархія за ціною) |
| 9 | Оформити / змінити / скасувати | `api/src/subscriptions` (пропорційна доплата за підвищення, скасування в кінці періоду, щогодинне продовження) |
| 10 | Історія транзакцій і статистика | модель `Transaction`, `api/src/stats`, `pages/TransactionsPage.tsx`, `pages/studio/StudioOverviewPage.tsx` |
| 11 | Персоналізована стрічка | `GET /feed`, `pages/HomePage.tsx` |
| 12 | Paywall | закритий контент не віддається API (`content: null, locked: true`), `components/Paywall.tsx` |
| 13 | Коментарі та реакції | `api/src/posts/comments.controller.ts`, `components/Comments.tsx`, `PostCard.tsx` |
| 14 | Пошук авторів | `GET /search/creators` (ILIKE + нечіткий пошук pg_trgm, фільтр за категорією), `pages/ExplorePage.tsx` |
| 15 | Адаптивний SPA | Tailwind, нижня навігація на мобільних |
| 16 | Модалки, лоадери, сповіщення | `components/ui` (`Modal`, `ConfirmModal`, `Spinner`, `ProgressBar`), toasts `sonner` |
| 17 | Редактор дизайну профілю з шаблонами та експортом | `features/design` (блоки, drag-and-drop, тема, шаблони «Гараж», «Геймер», «Художник»), формат `.penny.json` у `packages/shared/src/design` |

## Формат дизайну `.penny.json`

```json
{
  "format": "penny-design",
  "version": 1,
  "exportedAt": "2026-12-21T18:00:00.000Z",
  "design": {
    "version": 1,
    "templateId": "garage",
    "theme": { "colors": { "background": "#0b0b0d", "surface": "#17171c", "text": "#f4f4f5", "muted": "#a1a1aa", "accent": "#ef4444" }, "font": "display", "radius": "none" },
    "blocks": [{ "id": "hero", "type": "hero", "props": { "align": "left", "showAvatar": true } }]
  }
}
```

Типи блоків: `hero`, `about`, `text`, `links`, `tiers`, `posts`, `gallery`, `specs`, `video`, `divider`.
Схема перевіряється Zod і на клієнті (імпорт), і на сервері (`PUT /designs/me`, `POST /designs/me/import`).

## Що далі

- Stripe у тестовому режимі замість `MockPaymentProvider` (`api/src/payments`).
- Підтвердження email при реєстрації.
- PWA (vite-plugin-pwa) та експорт сторінки автора.
- Автотести (Jest для сервісів доступу/підписок, Playwright для ключових сценаріїв).
- Деплой: фронтенд на Vercel, API + Postgres на Railway/Render, медіа на Cloudflare R2.
