import { Controller, Delete, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { StockLogsPolicy } from './stock-logs.policy.js';
import {
  deleteStockLogsQuerySchema,
  listStockLogsQuerySchema,
  myStockLogsQuerySchema,
  type DeleteStockLogsQuery,
  type ListStockLogsQuery,
  type MyStockLogsQuery,
} from './stock-logs.schemas.js';
import { StockLogsService } from './stock-logs.service.js';

@Controller('stock-logs')
export class StockLogsController {
  constructor(private readonly logs: StockLogsService) {}

  @Get('mine')
  @Can(StockLogsPolicy, 'readMine')
  listMine(
    @CurrentUser('id') userId: string,
    @Query({ schema: myStockLogsQuerySchema }) query: MyStockLogsQuery,
  ) {
    return this.logs.listMine(userId, query);
  }

  @Get()
  @Can(StockLogsPolicy, 'readAll')
  list(@Query({ schema: listStockLogsQuerySchema }) query: ListStockLogsQuery) {
    return this.logs.list(query);
  }

  @Delete()
  @Can(StockLogsPolicy, 'deleteRange')
  deleteRange(
    @Query({ schema: deleteStockLogsQuerySchema }) query: DeleteStockLogsQuery,
  ) {
    return this.logs.deleteRange(query);
  }
}
