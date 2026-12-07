import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { UsersController } from './users.controller.js';
import { UsersPolicy } from './users.policy.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [EventsModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService, UsersPolicy],
  exports: [UsersRepository, UsersService],
})
export class UsersModule {}
