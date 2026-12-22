import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ALLOWED_MIME, MAX_UPLOAD_BYTES } from '@penny/shared';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { CurrentUser, type AuthUser } from '../common/decorators';
import { toMedia } from '../common/mappers';
import { ApiZodBody, ZodPipe } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';

const presignSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1),
  size: z.number().int().positive(),
});

/**
 * Завантаження медіа (вимога 5) у два кроки:
 * 1) POST /media/presign → { uploadUrl, media } — клієнт робить PUT напряму в сховище і показує прогрес;
 * 2) POST /media/:id/complete → сервер перевіряє файл і ставить статус READY.
 */
@ApiTags('media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Post('presign')
  @ApiZodBody(presignSchema)
  async presign(@CurrentUser() user: AuthUser, @Body(new ZodPipe(presignSchema)) body: z.infer<typeof presignSchema>) {
    const kind = (ALLOWED_MIME.IMAGE as readonly string[]).includes(body.contentType)
      ? 'IMAGE'
      : (ALLOWED_MIME.VIDEO as readonly string[]).includes(body.contentType)
        ? 'VIDEO'
        : null;
    if (!kind) throw new BadRequestException('Непідтримуваний тип файлу');
    if (body.size > MAX_UPLOAD_BYTES[kind]) throw new BadRequestException(`Файл завеликий (макс. ${MAX_UPLOAD_BYTES[kind] / 1024 / 1024} МБ)`);

    const ext = body.filename.includes('.') ? body.filename.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
    const key = `${user.id}/${randomUUID()}.${ext}`;
    const media = await this.prisma.media.create({
      data: { ownerId: user.id, key, url: this.storage.publicUrlFor(key), kind, contentType: body.contentType, size: body.size },
    });
    return { uploadUrl: await this.storage.presignPut(key, body.contentType), media: toMedia(media) };
  }

  @Post(':id/complete')
  async complete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const media = await this.prisma.media.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('Файл не знайдено');
    if (media.ownerId !== user.id) throw new ForbiddenException('Це файл іншого користувача');
    const head = await this.storage.head(media.key);
    if (!head) throw new BadRequestException('Файл ще не завантажено');
    return toMedia(await this.prisma.media.update({ where: { id }, data: { status: 'READY', size: head.size } }));
  }

  @Get('mine')
  async mine(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.media.findMany({ where: { ownerId: user.id, status: 'READY' }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.map(toMedia);
  }
}
