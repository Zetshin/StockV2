import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import './auth.types.js';
import { JwtAuth, SseQueryJwtProvider } from './jwt-auth.provider.js';

@Module({
  imports: [UsersModule, EventsModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuth, SseQueryJwtProvider],
  exports: [AuthService],
})
export class AuthModule {}
