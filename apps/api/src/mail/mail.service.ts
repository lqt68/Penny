import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;

  constructor(private readonly config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: config.get('SMTP_HOST', 'localhost'),
      port: Number(config.get('SMTP_PORT', 1025)),
      auth: config.get('SMTP_USER') ? { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASS') } : undefined,
    });
  }

  async send(to: string, subject: string, html: string) {
    try {
      await this.transporter.sendMail({ from: this.config.get('MAIL_FROM', 'Penny <no-reply@penny.local>'), to, subject, html });
    } catch (e) {
      // У dev-режимі без SMTP просто логуємо лист, щоб не блокувати роботу.
      this.logger.warn(`Не вдалося надіслати лист на ${to}: ${(e as Error).message}\n${html}`);
    }
  }
}
