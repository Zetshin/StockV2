import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { StockLogsController } from './stock-logs.controller.js';
import { StockLogsPolicy } from './stock-logs.policy.js';
import { StockLogsService } from './stock-logs.service.js';

@Module({
  imports: [EventsModule],
  controllers: [StockLogsController],
  providers: [StockLogsService, StockLogsPolicy],
})
export class StockLogsModule {}
