import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ProductRequestsController } from './product-requests.controller.js';
import { ProductRequestsPolicy } from './product-requests.policy.js';
import { ProductRequestsService } from './product-requests.service.js';

@Module({
  imports: [EventsModule, NotificationsModule],
  controllers: [ProductRequestsController],
  providers: [ProductRequestsService, ProductRequestsPolicy],
  exports: [ProductRequestsService],
})
export class ProductRequestsModule {}
