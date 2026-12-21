import { BadRequestException, Body, Controller, Get, Header, Put, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_DESIGN,
  DESIGN_FORMAT,
  DESIGN_TEMPLATES,
  DESIGN_VERSION,
  designExportSchema,
  profileDesignSchema,
  type DesignExport,
  type ProfileDesign,
} from '@penny/shared';
import type { Response } from 'express';
import { CurrentUser, Public, type AuthUser } from '../common/decorators';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Редактор дизайну профілю автора (вимога 17).
 * Дизайн — JSON за схемою profileDesignSchema; експорт — файл .penny.json (власний формат застосунку).
 */
@ApiTags('designs')
@ApiBearerAuth()
@Controller('designs')
export class DesignsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('templates')
  templates() {
    return DESIGN_TEMPLATES;
  }

  @Get('me')
  async mine(@CurrentUser() user: AuthUser): Promise<ProfileDesign> {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { design: true } });
    const parsed = profileDesignSchema.safeParse(u.design);
    return parsed.success ? parsed.data : DEFAULT_DESIGN;
  }

  @Put('me')
  @ApiZodBody(profileDesignSchema)
  async save(@CurrentUser() user: AuthUser, @Body(new ZodPipe(profileDesignSchema)) design: ProfileDesign) {
    await this.prisma.user.update({ where: { id: user.id }, data: { design: design as Prisma.InputJsonValue } });
    return design;
  }

  /** Експорт у власний формат застосунку: файл penny-design-<нік>.penny.json */
  @Get('me/export')
  @Header('Content-Type', 'application/json; charset=utf-8')
  async export(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response): Promise<DesignExport> {
    const design = await this.mine(user);
    res.setHeader('Content-Disposition', `attachment; filename="penny-design-${user.username}.penny.json"`);
    return { format: DESIGN_FORMAT, version: DESIGN_VERSION, exportedAt: new Date().toISOString(), name: user.username, design };
  }

  /** Імпорт раніше експортованого файлу (перевіряється формат і версія). */
  @Post('me/import')
  @ApiZodBody(designExportSchema)
  async import(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const parsed = designExportSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Файл не є дизайном Penny або має непідтримувану версію');
    return this.save(user, new ZodPipe(profileDesignSchema).transform(parsed.data.design));
  }
}
