import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import type { AuthUser } from '../common/decorators';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  signAccess(user: AuthUser) {
    return this.jwt.signAsync(
      { sub: user.id, email: user.email, username: user.username },
      { secret: this.accessSecret, expiresIn: this.config.get('JWT_ACCESS_TTL', '15m') },
    );
  }

  async verifyAccess(token: string): Promise<AuthUser | null> {
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; email: string; username: string }>(token, { secret: this.accessSecret });
      return { id: p.sub, email: p.email, username: p.username };
    } catch {
      return null;
    }
  }

  /** Випадковий непрозорий токен (refresh / reset) + його SHA-256 хеш для зберігання в БД. */
  randomToken() {
    const token = randomBytes(32).toString('base64url');
    return { token, hash: TokenService.hash(token) };
  }

  static hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private get accessSecret() {
    return this.config.get<string>('JWT_ACCESS_SECRET', 'change-me-access');
  }
}
