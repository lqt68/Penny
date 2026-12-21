import { Controller, Get, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Public } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

interface Row {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  categorySlug: string | null;
  categoryName: string | null;
  subscriberCount: number;
}

/** Глобальний пошук авторів за ім'ям, нікнеймом або категорією (вимога 14). */
@ApiTags('search')
@Public()
@Controller('search')
export class SearchController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('creators')
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'category', required: false, description: 'slug категорії' })
  async creators(@Query('q') q = '', @Query('category') category?: string) {
    const term = q.trim().slice(0, 60);
    // pg_trgm: нечіткий пошук (стійкий до одруківок) + ILIKE для часткового збігу
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT u.id, u.username, u."displayName", u."avatarUrl", u.bio,
             c.slug AS "categorySlug", c.name AS "categoryName",
             (SELECT COUNT(*)::int FROM "Subscription" s WHERE s."creatorId" = u.id AND s.status = 'ACTIVE') AS "subscriberCount"
      FROM "User" u
      LEFT JOIN "Category" c ON c.id = u."categoryId"
      WHERE u."isCreator" = true
        ${category ? Prisma.sql`AND c.slug = ${category}` : Prisma.empty}
        ${
          term
            ? Prisma.sql`AND (u."displayName" ILIKE ${'%' + term + '%'} OR u.username ILIKE ${'%' + term + '%'}
                OR similarity(u."displayName", ${term}) > 0.2 OR similarity(u.username, ${term}) > 0.2
                OR c.name ILIKE ${'%' + term + '%'})`
            : Prisma.empty
        }
      ORDER BY ${term ? Prisma.sql`GREATEST(similarity(u."displayName", ${term}), similarity(u.username, ${term})) DESC,` : Prisma.empty}
               "subscriberCount" DESC, u."createdAt" DESC
      LIMIT 40`;
    return rows.map((r) => ({
      id: r.id,
      username: r.username,
      displayName: r.displayName,
      avatarUrl: r.avatarUrl,
      bio: r.bio.slice(0, 160),
      category: r.categorySlug ? { slug: r.categorySlug, name: r.categoryName } : null,
      subscriberCount: r.subscriberCount,
    }));
  }
}
