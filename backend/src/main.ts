import os from 'node:os';
import { Logger, StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { resolveFrontendDir } from './common/paths.js';

function getLanUrls(port: number | string): string[] {
  const urls: string[] = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  return urls;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableShutdownHooks();
  app.useBodyParser('json', { limit: '512kb' });
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const corsOrigins = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (corsOrigins.length > 0) {
    app.enableCors({ origin: corsOrigins });
  }

  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.useStaticAssets(resolveFrontendDir());

  const port = process.env.PORT ?? 3000;
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);

  const logger = new Logger('Bootstrap');
  logger.log(`Local:  http://localhost:${port}`);
  for (const url of getLanUrls(port)) {
    logger.log(`Mobile: ${url}`);
  }
}

await bootstrap();
