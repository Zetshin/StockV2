import fs from 'node:fs';
import path from 'node:path';
import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { resolveMigrationsDir } from './common/paths.js';
import { validateEnv, type AppEnv } from './config/env.js';
import { relations } from './db/relations.js';
import { EventsModule } from './events/events.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ProductRequestsModule } from './product-requests/product-requests.module.js';
import { ProductsModule } from './products/products.module.js';
import { StockLogsModule } from './stock-logs/stock-logs.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      enabled: Boolean(
        process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET,
      ),
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'backend',
      http: { ignore: ['/health'] },
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<AppEnv, true>) => {
        const dbFile = config.get('DATABASE_FILE', { infer: true });
        if (dbFile !== ':memory:') {
          fs.mkdirSync(path.dirname(dbFile), { recursive: true });
        }
        const url = dbFile === ':memory:' ? ':memory:' : `file:${dbFile}`;
        const db = drizzle({ connection: { url }, relations });
        await db.run(sql`PRAGMA foreign_keys = ON`);
        await migrate(db, { migrationsFolder: resolveMigrationsDir() });
        return { db };
      },
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          ttl: config.get('JWT_EXPIRES_IN', {
            infer: true,
          }) as `${number}${'s' | 'm' | 'h' | 'd'}`,
        },
        refreshToken: false,
      }),
    }),
    AuthorizationModule.forRoot(),
    EventsModule,
    UsersModule,
    AuthModule,
    NotificationsModule,
    ProductsModule,
    StockLogsModule,
    ProductRequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
