import os from 'node:os';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './common/configure-app.js';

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

  configureApp(app);

  const port = process.env.PORT ?? 3000;
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);

  // Keep HTTP keep-alive timeouts above cloud load balancer idle limits (60s)
  const server = app.getHttpServer() as {
    keepAliveTimeout?: number;
    headersTimeout?: number;
  };
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const logger = new Logger('Bootstrap');
  logger.log(`Local:  http://localhost:${port}`);
  for (const url of getLanUrls(port)) {
    logger.log(`Mobile: ${url}`);
  }
}

await bootstrap();
