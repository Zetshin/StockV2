import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { UsersModule } from '../users/users.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsPolicy } from './notifications.policy.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [EventsModule, UsersModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsPolicy],
  exports: [NotificationsService],
})
export class NotificationsModule {}
