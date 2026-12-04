import { Module } from '@nestjs/common';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { StreamRevocations } from './stream-revocations.service.js';

@Module({
  controllers: [EventsController],
  providers: [EventsService, StreamRevocations],
  exports: [EventsService, StreamRevocations],
})
export class EventsModule {}
