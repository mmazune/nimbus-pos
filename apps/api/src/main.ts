import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { guardStartup } from './common/startup/startup-guard';
import { tokenKeys } from './modules/auth/token-keys';

async function bootstrap() {
  // T15 2b(b): production refuses to start with a test switch on or a sandbox payment key, and
  // without its signing key; the key ring is read here so a bad key stops the start, not a login.
  // Both run before the application is loaded, so a refused start opens nothing (no database,
  // no listener).
  guardStartup();
  tokenKeys();
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule);

  const corsOrigins = (
    process.env.API_CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'X-Branch-Id',
      'X-Platform',
      'Idempotency-Key',
      'X-Request-Id',
    ],
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.API_PORT || 3001;
  await app.listen(port);
  console.log(`Nimbus POS API running on http://localhost:${port}`);
}

bootstrap();
