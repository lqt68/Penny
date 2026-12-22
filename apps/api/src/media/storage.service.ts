import { CreateBucketCommand, HeadBucketCommand, HeadObjectCommand, PutBucketPolicyCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** S3-сумісне сховище (MinIO локально, Cloudflare R2 / AWS S3 у продакшні). */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  readonly bucket: string;
  private readonly publicUrl: string;

  constructor(config: ConfigService) {
    this.bucket = config.get('S3_BUCKET', 'penny-media');
    this.publicUrl = config.get('S3_PUBLIC_URL', `http://localhost:9000/${this.bucket}`);
    this.s3 = new S3Client({
      endpoint: config.get('S3_ENDPOINT', 'http://localhost:9000'),
      region: config.get('S3_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: { accessKeyId: config.get('S3_ACCESS_KEY', 'penny'), secretAccessKey: config.get('S3_SECRET_KEY', 'pennysecret') },
    });
  }

  /**
   * Під час старту створює бакет (якщо його немає) і відкриває файли на читання за прямим URL.
   * Так локально не потрібен окремий контейнер з mc. У продакшні (R2/S3) вимкніть: S3_AUTO_CREATE_BUCKET=false.
   */
  private bucketReady = process.env.S3_AUTO_CREATE_BUCKET === 'false';

  async onModuleInit() {
    await this.ensureBucket();
  }

  /** Повторна спроба при першому завантаженні, якщо MinIO стартував пізніше за API. */
  async ensureBucket() {
    if (this.bucketReady) return;
    try {
      const exists = await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket })).then(() => true, () => false);
      if (!exists) {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Створено бакет ${this.bucket}`);
      }
      const policy = {
        Version: '2012-10-17',
        Statement: [{ Effect: 'Allow', Principal: { AWS: ['*'] }, Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${this.bucket}/*`] }],
      };
      await this.s3.send(new PutBucketPolicyCommand({ Bucket: this.bucket, Policy: JSON.stringify(policy) }));
      this.bucketReady = true;
    } catch (e) {
      this.logger.warn(`Сховище недоступне (${(e as Error).message}). Завантаження файлів не працюватиме, доки не запуститься MinIO.`);
    }
  }

  /** URL для прямого завантаження з браузера (PUT) — файл не проходить через наш сервер. */
  async presignPut(key: string, contentType: string) {
    await this.ensureBucket();
    return getSignedUrl(this.s3, new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }), { expiresIn: 900 });
  }

  async head(key: string) {
    try {
      const r = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: r.ContentLength ?? 0, contentType: r.ContentType };
    } catch {
      return null;
    }
  }

  publicUrlFor(key: string) {
    return `${this.publicUrl}/${key}`;
  }
}
