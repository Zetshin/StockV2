import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gte, lt, type SQL } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { toStockLogDto } from '../db/mappers.js';
import { stockLogs } from '../db/schema.js';
import { EventsService } from '../events/events.service.js';
import type {
  DeleteStockLogsQuery,
  ListStockLogsQuery,
  MyStockLogsQuery,
} from './stock-logs.schemas.js';

@Injectable()
export class StockLogsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly events: EventsService,
  ) {}

  async list(query: ListStockLogsQuery) {
    const conditions: SQL[] = [];
    if (query.since) {
      conditions.push(gte(stockLogs.createdAt, new Date(query.since)));
    }
    if (query.start) {
      conditions.push(gte(stockLogs.createdAt, new Date(query.start)));
    }
    if (query.end) {
      conditions.push(lt(stockLogs.createdAt, new Date(query.end)));
    }
    if (query.user_id) {
      conditions.push(eq(stockLogs.userId, query.user_id));
    }
    if (query.product_id) {
      conditions.push(eq(stockLogs.productId, query.product_id));
    }
    if (query.action_type) {
      conditions.push(eq(stockLogs.actionType, query.action_type));
    }

    const rows = await this.db
      .select()
      .from(stockLogs)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(stockLogs.createdAt))
      .limit(query.limit);
    return rows.map(toStockLogDto);
  }

  async listMine(userId: string, query: MyStockLogsQuery) {
    const since = new Date(
      Date.now() - query.days * 24 * 60 * 60 * 1000,
    );
    const rows = await this.db
      .select()
      .from(stockLogs)
      .where(
        and(eq(stockLogs.userId, userId), gte(stockLogs.createdAt, since)),
      )
      .orderBy(desc(stockLogs.createdAt))
      .limit(query.limit);
    return rows.map(toStockLogDto);
  }

  async deleteRange(query: DeleteStockLogsQuery) {
    const deleted = await this.db
      .delete(stockLogs)
      .where(
        and(
          gte(stockLogs.createdAt, new Date(query.start)),
          lt(stockLogs.createdAt, new Date(query.end)),
        ),
      )
      .returning({ id: stockLogs.id });
    this.events.emit('logs');
    return { deleted: deleted.length };
  }
}
