import fs from 'node:fs';
import path from 'node:path';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Express, NextFunction, Request, Response } from 'express';
import type { AppEnv } from '../config/env.js';
import { resolveFrontendDir } from './paths.js';

const EXCLUDED_SPA_PREFIX = /^\/(?:api|health)(?:\/|$)/;

/**
 * Applies shared HTTP middleware, validation, CORS, global prefix, and
 * static/SPA fallback configuration to both production and E2E Express apps.
 */
export function configureApp(app: NestExpressApplication): void {
  app.enableShutdownHooks();

  const config = app.get(ConfigService<AppEnv, true>);
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  if (trustProxy > 0) {
    app.set('trust proxy', trustProxy);
  }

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

  const frontendDir = resolveFrontendDir();
  app.useStaticAssets(frontendDir);

  if (fs.existsSync(path.join(frontendDir, 'index.html'))) {
    const expressApp = app.getHttpAdapter().getInstance() as Express;
    expressApp.get(
      '/{*any}',
      (req: Request, res: Response, next: NextFunction) => {
        if (EXCLUDED_SPA_PREFIX.test(req.path)) {
          next();
          return;
        }
        res.sendFile('index.html', { root: frontendDir }, (err) => {
          if (err) {
            next(err);
          }
        });
      },
    );
  }
}
