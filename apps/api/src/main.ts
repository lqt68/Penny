import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';

  app.setGlobalPrefix('api');
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cookieParser());
  app.enableCors({ origin, credentials: true });
  app.enableShutdownHooks();

  // Swagger UI: http://localhost:3000/api/docs, JSON для імпорту в Postman: /api/docs-json
  const config = new DocumentBuilder()
    .setTitle('Penny API')
    .setDescription('REST API платформи підтримки авторів Penny')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: 'api/docs-json',
  });

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`Penny API: http://localhost:${port}/api  (docs: /api/docs)`);
}
bootstrap();
