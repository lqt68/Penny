import { ConflictException, Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { User } from '@prisma/client';
import type { RegisterInput, LoginInput } from '@penny/shared';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';

const RESET_TTL_MS = 60 * 60 * 1000;
/** Скільки ще діє старий refresh-токен після ротації: дві вкладки можуть оновитися одночасно з тим самим cookie. */
const REFRESH_GRACE_MS = 30_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async register(input: RegisterInput, userAgent?: string) {
    const email = input.email.toLowerCase();
    const exists = await this.prisma.user.findFirst({ where: { OR: [{ email }, { username: input.username }] } });
    if (exists) throw new ConflictException(exists.email === email ? 'Email вже зареєстровано' : 'Нікнейм зайнятий');
    const user = await this.prisma.user.create({
      data: { email, username: input.username, displayName: input.displayName, passwordHash: await bcrypt.hash(input.password, 12) },
    });
    return this.issue(user, userAgent);
  }

  async login(input: LoginInput, userAgent?: string) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Невірний email або пароль');
    }
    return this.issue(user, userAgent);
  }

  /** Ротація refresh-токена: видається новий, а старий доживає короткий пільговий період. */
  async refresh(refreshToken: string | undefined, userAgent?: string) {
    if (!refreshToken) throw new UnauthorizedException('Сесія відсутня');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: TokenService.hash(refreshToken) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) throw new UnauthorizedException('Сесія завершилась');
    const graceEnd = new Date(Date.now() + REFRESH_GRACE_MS);
    // Умова gt не дає подовжувати пільговий період повторними запитами
    await this.prisma.session.updateMany({ where: { id: session.id, expiresAt: { gt: graceEnd } }, data: { expiresAt: graceEnd } });
    await this.prisma.session.deleteMany({ where: { userId: session.userId, expiresAt: { lt: new Date() } } });
    return this.issue(session.user, userAgent);
  }

  async logout(refreshToken: string | undefined) {
    if (refreshToken) await this.prisma.session.deleteMany({ where: { tokenHash: TokenService.hash(refreshToken) } });
  }

  /** Завжди відповідаємо однаково, щоб не розкривати, чи існує email. */
  async forgotPassword(emailRaw: string) {
    const user = await this.prisma.user.findUnique({ where: { email: emailRaw.toLowerCase() } });
    if (!user) return;
    const { token, hash } = this.tokens.randomToken();
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + RESET_TTL_MS) },
    });
    const link = `${this.config.get('WEB_ORIGIN', 'http://localhost:5173')}/reset-password?token=${token}`;
    await this.mail.send(
      user.email,
      'Відновлення доступу до Penny',
      `<p>Вітаємо, ${user.displayName}!</p><p>Щоб встановити новий пароль, перейдіть за посиланням (діє 1 годину):</p><p><a href="${link}">${link}</a></p><p>Якщо ви не робили цей запит — просто проігноруйте лист.</p>`,
    );
  }

  async resetPassword(token: string, password: string) {
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: TokenService.hash(token) } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Посилання недійсне або застаріло');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash: await bcrypt.hash(password, 12) } }),
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      // Виходимо з усіх пристроїв після зміни пароля
      this.prisma.session.deleteMany({ where: { userId: record.userId } }),
    ]);
  }

  private async issue(user: User, userAgent?: string) {
    const days = Number(this.config.get('JWT_REFRESH_TTL_DAYS', 30));
    const { token: refreshToken, hash } = this.tokens.randomToken();
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    await this.prisma.session.create({ data: { userId: user.id, tokenHash: hash, expiresAt, userAgent } });
    const accessToken = await this.tokens.signAccess({ id: user.id, email: user.email, username: user.username });
    return { accessToken, refreshToken, refreshExpiresAt: expiresAt };
  }
}
