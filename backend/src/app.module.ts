import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv, type AppEnv } from './config/env.js';
import { DrizzleConfigService } from './db/drizzle-config.service.js';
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
      useClass: DrizzleConfigService,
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
