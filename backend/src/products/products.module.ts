import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ProductsController } from './products.controller.js';
import { ProductsPolicy } from './products.policy.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [EventsModule, NotificationsModule],
  controllers: [ProductsController],
  providers: [ProductsService, ProductsPolicy],
  exports: [ProductsService],
})
export class ProductsModule {}
