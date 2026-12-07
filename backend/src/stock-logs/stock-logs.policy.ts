import { Policy } from '@nestjs/authorization';
import type { PublicUser } from '../db/mappers.js';

@Policy()
export class StockLogsPolicy {
  readAll(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }

  readMine(user: PublicUser | null): boolean {
    return !!user;
  }

  deleteRange(user: PublicUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
