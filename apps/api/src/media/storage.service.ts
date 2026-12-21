import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** S3-сумісне сховище (MinIO локально, Cloudflare R2 / AWS S3 у продакшні). */
@Injectable()
export class StorageService {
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

  /** URL для прямого завантаження з браузера (PUT) — файл не проходить через наш сервер. */
  presignPut(key: string, contentType: string) {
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
